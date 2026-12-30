import { Injectable, BadRequestException, NotFoundException, UnauthorizedException, OnModuleInit, OnModuleDestroy, Logger, Optional } from '@nestjs/common';
import { createHmac, randomBytes, scryptSync } from 'crypto';
import * as net from 'net';
import { Queue } from 'bullmq';
import { DatabaseService } from '../database/database.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';
import { sendSmtpMail } from './smtp.helper';
import { SCDB_MOROCCO_RADARS } from './scdb-morocco-radars';

interface Pt {
  ts: number;
  lat: number;
  lng: number;
  speed: number;
  ignition: boolean;
  fuel: number | null;
}

const toRad = (d: number) => (d * Math.PI) / 180;
function haversineKm(a: Pt, b: Pt) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const MOVE_KMH = 3;
const STOP_GAP_MS = 3 * 60 * 1000;
const CO2_KG_PER_LITER_DIESEL = 2.68;

@Injectable()
export class FleetIntelService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FleetIntelService.name);
  private cronTimer: NodeJS.Timeout | null = null;
  private gprsQueue: Queue | null = null;
  private notifiedWaAlertIds = new Set<string>();
  private notifiedMaintKeys = new Set<string>();

  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly telemetryGateway?: TelemetryGateway,
  ) {}

  onModuleInit() {
    const redisHost = process.env.REDIS_HOST || '127.0.0.1';
    const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
    this.gprsQueue = new Queue('gprs_commands', { connection: { host: redisHost, port: redisPort } });
    this.seedScdbRadarsIfEmpty().catch((err) => this.logger.warn(`Radar seed warning: ${err?.message}`));
    this.cronTimer = setInterval(() => {
      this.runScheduledTick().catch((err) => this.logger.warn(`Cron tick error: ${err?.message}`));
    }, 60_000);
  }

  private seedingRadars: Promise<void> | null = null;

  private async seedScdbRadarsIfEmpty() {
    if (this.seedingRadars) return this.seedingRadars;
    this.seedingRadars = (async () => {
      await this.db.query(`
        CREATE TABLE IF NOT EXISTS public.radars (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          tenant_id UUID,
          name VARCHAR(150) NOT NULL,
          radar_type VARCHAR(30) NOT NULL DEFAULT 'speed',
          speed_limit INT NOT NULL DEFAULT 60,
          latitude DOUBLE PRECISION NOT NULL,
          longitude DOUBLE PRECISION NOT NULL,
          radius_m INT NOT NULL DEFAULT 150,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await this.db.query(`
        CREATE TABLE IF NOT EXISTS public.radar_alerts (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          tenant_id UUID NOT NULL,
          vehicle_id UUID NOT NULL,
          radar_id UUID,
          vehicle_name VARCHAR(150),
          radar_name VARCHAR(150),
          speed_kmh NUMERIC(6,1) NOT NULL,
          speed_limit INT NOT NULL,
          excess_kmh NUMERIC(6,1) NOT NULL,
          latitude DOUBLE PRECISION NOT NULL,
          longitude DOUBLE PRECISION NOT NULL,
          is_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      const cnt = await this.db.queryOne<{ cnt: string }>(`SELECT COUNT(*) AS cnt FROM public.radars`);
      if (Number(cnt?.cnt || 0) > 0 || !SCDB_MOROCCO_RADARS.length) return;

      const chunkSize = 100;
      for (let i = 0; i < SCDB_MOROCCO_RADARS.length; i += chunkSize) {
        const chunk = SCDB_MOROCCO_RADARS.slice(i, i + chunkSize);
        const values: string[] = [];
        const params: any[] = [];
        chunk.forEach((r, idx) => {
          const b = idx * 4;
          values.push(`(NULL, $${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, 180)`);
        });
        // Build flat params with 5 placeholders per row
        values.length = 0;
        chunk.forEach((r, idx) => {
          const b = idx * 5;
          values.push(`(NULL, $${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, 180)`);
          params.push(r.name, r.radar_type || 'speed', Number(r.speed_limit || 60), Number(r.latitude), Number(r.longitude));
        });
        await this.db.query(
          `INSERT INTO public.radars (tenant_id, name, radar_type, speed_limit, latitude, longitude, radius_m) VALUES ${values.join(',')}`,
          params,
        );
      }
      this.logger.log(`✅ Seeded ${SCDB_MOROCCO_RADARS.length} SCDB Morocco radars into PostgreSQL`);
    })().finally(() => {
      this.seedingRadars = null;
    });
    return this.seedingRadars;
  }

  async onModuleDestroy() {
    if (this.cronTimer) clearInterval(this.cronTimer);
    if (this.gprsQueue) await this.gprsQueue.close().catch(() => {});
  }

  private async runScheduledTick() {
    // 1. Promote & dispatch due scheduled GPRS commands
    const { rows: dueCmds } = await this.db.query(
      `UPDATE public.command_logs
       SET status = 'queued'
       WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= now()
       RETURNING id, tenant_id, vehicle_id, command_payload`,
    );
    for (const cmd of dueCmds) {
      await this.dispatchCommandToTcp(cmd.id, cmd.vehicle_id, cmd.command_payload, cmd.tenant_id);
    }

    // 1b. Check Document Expiries (30 / 15 / 7 days) & Anti-Theft across tenants
    this.checkAllTenantsDocumentsAndSecurity().catch(() => {});

    // 2. Process due scheduled reports
    const { rows: due } = await this.db.query(
      `SELECT * FROM public.scheduled_reports
       WHERE is_active = TRUE AND (
         last_sent_at IS NULL
         OR (frequency = 'daily' AND last_sent_at <= now() - interval '23 hours')
         OR (frequency = 'weekly' AND last_sent_at <= now() - interval '6 days 23 hours')
         OR (frequency = 'monthly' AND last_sent_at <= now() - interval '29 days')
       )
       LIMIT 10`,
    );

    if (!due.length) return;

    for (const r of due) {
      try {
        const smtpCfg = await this.getTenantSmtpConfig(r.tenant_id);
        const v = await this.db.queryOne<{ id: string }>(
          `SELECT id FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL LIMIT 1`,
          [r.tenant_id],
        );
        if (!v) continue;
        const rep = await this.getReport(r.tenant_id, v.id, r.report_type || 'general', 7, 90, 5);
        const rows = rep?.rows || [];
        const csv = rows.length
          ? [
              Object.keys(rows[0]).join(','),
              ...rows.map((x: any) => Object.values(x).map((val) => `"${String(val ?? '')}"`).join(',')),
            ].join('\n')
          : 'Aucune donnée';

        if (!smtpCfg) {
          await this.db.query(
            `UPDATE public.scheduled_reports SET last_error = $1 WHERE id = $2`,
            ['Gmail / SMTP non configuré dans WhatsApp & SaaS', r.id],
          );
          continue;
        }

        await sendSmtpMail(
          smtpCfg,
          r.email,
          `[SFTMGPS] ${r.name}`,
          `Rapport automatique SFTMGPS (${r.report_type} • ${r.frequency}).\nNombre de lignes : ${rows.length}`,
          `sftmgps-${r.report_type}.csv`,
          csv,
        );

        await this.db.query(
          `UPDATE public.scheduled_reports SET last_sent_at = now(), last_error = NULL WHERE id = $1`,
          [r.id],
        );
      } catch (err: any) {
        await this.db.query(
          `UPDATE public.scheduled_reports SET last_error = $1 WHERE id = $2`,
          [String(err?.message || 'Erreur SMTP').slice(0, 240), r.id],
        );
      }
    }
  }

  private async loadPoints(tenantId: string, vehicleId: string, days: number): Promise<Pt[]> {
    const owned = await this.db.queryOne(
      `SELECT id FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [vehicleId, tenantId],
    );
    if (!owned) throw new NotFoundException('Véhicule introuvable.');

    const { rows } = await this.db.query(
      `SELECT EXTRACT(EPOCH FROM timestamp) * 1000 AS ts,
              latitude::float AS lat, longitude::float AS lng,
              speed::float AS speed, ignition,
              fuel_level::float AS fuel
       FROM public.gps_telemetry
       WHERE vehicle_id = $1 AND timestamp >= now() - ($2 || ' days')::interval
       ORDER BY timestamp ASC
       LIMIT 20000`,
      [vehicleId, String(days)],
    );
    return rows.map((r: any) => ({
      ts: Number(r.ts),
      lat: r.lat,
      lng: r.lng,
      speed: r.speed || 0,
      ignition: !!r.ignition,
      fuel: r.fuel && r.fuel > 0 ? r.fuel : null,
    }));
  }

  // ─── Trips & Stops detection (Wialon / Navixy style) ───────────────────────
  private detectTrips(points: Pt[]) {
    const trips: any[] = [];
    const stops: any[] = [];
    let cur: { start: Pt; last: Pt; dist: number; max: number; sum: number; n: number } | null = null;
    let stopStart: Pt | null = null;
    let idleMs = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[i - 1];
      const moving = p.speed > MOVE_KMH;

      if (moving) {
        if (stopStart && prev) {
          const dur = p.ts - stopStart.ts;
          if (dur >= STOP_GAP_MS) {
            stops.push({
              start: stopStart.ts,
              end: p.ts,
              durationMin: Math.round(dur / 60000),
              lat: stopStart.lat,
              lng: stopStart.lng,
              ignitionOn: stopStart.ignition,
            });
          }
        }
        stopStart = null;
        if (!cur) {
          cur = { start: p, last: p, dist: 0, max: p.speed, sum: p.speed, n: 1 };
        } else {
          cur.dist += haversineKm(cur.last, p);
          cur.max = Math.max(cur.max, p.speed);
          cur.sum += p.speed;
          cur.n += 1;
          cur.last = p;
        }
      } else {
        if (prev && p.ignition && prev.speed <= MOVE_KMH) idleMs += p.ts - prev.ts;
        if (!stopStart) stopStart = p;
        if (cur && p.ts - cur.last.ts >= STOP_GAP_MS) {
          trips.push(this.closeTrip(cur));
          cur = null;
        }
      }
    }
    if (cur) trips.push(this.closeTrip(cur));
    return { trips, stops, idleMinutes: Math.round(idleMs / 60000) };
  }

  private closeTrip(c: { start: Pt; last: Pt; dist: number; max: number; sum: number; n: number }) {
    const durMin = Math.max(1, Math.round((c.last.ts - c.start.ts) / 60000));
    return {
      start: c.start.ts,
      end: c.last.ts,
      durationMin: durMin,
      distanceKm: Math.round(c.dist * 100) / 100,
      maxSpeed: Math.round(c.max),
      avgSpeed: Math.round(c.sum / c.n),
      from: { lat: c.start.lat, lng: c.start.lng },
      to: { lat: c.last.lat, lng: c.last.lng },
    };
  }

  async getTrips(tenantId: string, vehicleId: string, days: number) {
    const points = await this.loadPoints(tenantId, vehicleId, days);
    const { trips, stops, idleMinutes } = this.detectTrips(points);
    const totalKm = trips.reduce((a, t) => a + t.distanceKm, 0);
    const drivingMin = trips.reduce((a, t) => a + t.durationMin, 0);
    return {
      points: points.length,
      trips: trips.reverse(),
      stops: stops.reverse(),
      summary: {
        tripCount: trips.length,
        stopCount: stops.length,
        totalKm: Math.round(totalKm * 10) / 10,
        drivingMinutes: drivingMin,
        idleMinutes,
        maxSpeed: trips.reduce((a, t) => Math.max(a, t.maxSpeed), 0),
      },
    };
  }

  // ─── GPSWOX Report Builder (General / Travel sheet / Over- & Underspeeds) ───
  async getReport(
    tenantId: string,
    vehicleId: string,
    type: string,
    days: number,
    speedLimit: number,
    minStopMin: number,
  ) {
    const points = await this.loadPoints(tenantId, vehicleId, days);
    const { trips, stops, idleMinutes } = this.detectTrips(points);
    const fmt = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

    if (type === 'general' || type === 'general_merged' || type === 'general_shift') {
      const totalKm = trips.reduce((a, t) => a + t.distanceKm, 0);
      const drivingMin = trips.reduce((a, t) => a + t.durationMin, 0);
      const speeds = points.filter((p) => p.speed > MOVE_KMH).map((p) => p.speed);
      const fuels = points.filter((p) => p.fuel !== null).map((p) => p.fuel as number);
      return {
        type,
        rows: [
          { metric: 'Distance totale (km)', value: Math.round(totalKm * 10) / 10 },
          { metric: 'Vitesse max (km/h)', value: Math.round(Math.max(0, ...speeds)) },
          {
            metric: 'Vitesse moyenne (km/h)',
            value: speeds.length ? Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length) : 0,
          },
          { metric: 'Durée de conduite (min)', value: drivingMin },
          { metric: 'Ralenti moteur (min)', value: idleMinutes },
          { metric: 'Nombre de trajets', value: trips.length },
          { metric: 'Nombre d’arrêts', value: stops.length },
          {
            metric: 'Carburant consommé estimé (L)',
            value: fuels.length > 1 ? Math.round(Math.max(0, fuels[0] - fuels[fuels.length - 1]) * 10) / 10 : 0,
          },
        ],
      };
    }

    if (type === 'travel_sheet' || type === 'drives_stops' || type === 'drive_time' || type === 'stops_only') {
      const rows: any[] = [];
      if (type !== 'stops_only') {
        for (const t of trips) {
          rows.push({
            type: 'Trajet',
            debut: fmt(t.start),
            fin: fmt(t.end),
            duree_min: t.durationMin,
            distance_km: t.distanceKm,
            vitesse_max: t.maxSpeed,
            position: `${t.from.lat.toFixed(5)},${t.from.lng.toFixed(5)} → ${t.to.lat.toFixed(5)},${t.to.lng.toFixed(5)}`,
          });
        }
      }
      if (type !== 'drive_time') {
        for (const s of stops.filter((x) => x.durationMin >= minStopMin)) {
          rows.push({
            type: 'Arrêt',
            debut: fmt(s.start),
            fin: fmt(s.end),
            duree_min: s.durationMin,
            distance_km: 0,
            vitesse_max: 0,
            position: `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`,
          });
        }
      }
      rows.sort((a, b) => (a.debut < b.debut ? 1 : -1));
      return { type, rows };
    }

    if (type === 'business_trips' || type === 'private_trips') {
      const cat = type === 'business_trips' ? 'business' : 'private';
      const { rows } = await this.db.query(
        `SELECT trip_date AS date, category AS categorie, driver_name AS chauffeur, client_name AS client, distance_km::float AS distance_km, notes
         FROM public.trip_logbook
         WHERE tenant_id = $1 AND vehicle_id = $2 AND category = $3
         ORDER BY trip_date DESC LIMIT 200`,
        [tenantId, vehicleId, cat],
      );
      return { type, rows };
    }

    if (type === 'speed_report') {
      return {
        type,
        rows: points.slice(-150).reverse().map((p) => ({
          date: fmt(p.ts),
          vitesse_kmh: Math.round(p.speed),
          contact: p.ignition ? 'ON' : 'OFF',
          position: `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`,
        })),
      };
    }

    if (type === 'overspeeds' || type === 'underspeeds') {
      const over = type === 'overspeeds';
      const rows: any[] = [];
      let cur: { start: Pt; peak: number; last: Pt } | null = null;
      const violates = (p: Pt) => (over ? p.speed > speedLimit : p.speed > MOVE_KMH && p.speed < speedLimit);
      for (const p of points) {
        if (violates(p)) {
          if (!cur) cur = { start: p, peak: p.speed, last: p };
          else {
            cur.peak = over ? Math.max(cur.peak, p.speed) : Math.min(cur.peak, p.speed);
            cur.last = p;
          }
        } else if (cur) {
          rows.push({
            debut: fmt(cur.start.ts),
            fin: fmt(cur.last.ts),
            duree_min: Math.max(1, Math.round((cur.last.ts - cur.start.ts) / 60000)),
            vitesse_extreme: Math.round(cur.peak),
            ecart_kmh: Math.round(Math.abs(cur.peak - speedLimit)),
            position: `${cur.start.lat.toFixed(5)},${cur.start.lng.toFixed(5)}`,
          });
          cur = null;
        }
      }
      if (cur) {
        rows.push({
          debut: fmt(cur.start.ts),
          fin: fmt(cur.last.ts),
          duree_min: Math.max(1, Math.round((cur.last.ts - cur.start.ts) / 60000)),
          vitesse_extreme: Math.round(cur.peak),
          ecart_kmh: Math.round(Math.abs(cur.peak - speedLimit)),
          position: `${cur.start.lat.toFixed(5)},${cur.start.lng.toFixed(5)}`,
        });
      }
      return { type, speedLimit, rows: rows.reverse() };
    }

    if (type === 'events') {
      const { rows } = await this.db.query(
        `SELECT type AS evenement, severity AS gravite, message, created_at AS date
         FROM public.alerts
         WHERE tenant_id = $1 AND vehicle_id = $2 AND created_at >= now() - ($3 || ' days')::interval
         ORDER BY created_at DESC LIMIT 200`,
        [tenantId, vehicleId, String(days)],
      );
      return {
        type,
        rows: rows.map((r: any) => ({
          evenement: r.evenement,
          gravite: r.gravite,
          message: r.message,
          date: new Date(r.date).toISOString().replace('T', ' ').slice(0, 19),
        })),
      };
    }

    if (type === 'fuel' || type === 'fuel_fillings' || type === 'fuel_thefts') {
      const f = await this.getFuelEvents(tenantId, vehicleId, days);
      const filtered =
        type === 'fuel_fillings'
          ? f.events.filter((e: any) => e.type === 'fill')
          : type === 'fuel_thefts'
            ? f.events.filter((e: any) => e.type !== 'fill')
            : f.events;
      return {
        type,
        rows: filtered.map((e: any) => ({
          evenement: e.type === 'fill' ? 'Remplissage' : 'Vol / Chute',
          volume_litres: e.liters,
          avant_L: e.fromLiters,
          apres_L: e.toLiters,
          date: fmt(e.ts),
          position: `${e.lat.toFixed(5)},${e.lng.toFixed(5)}`,
        })),
      };
    }

    if (type === 'odometer' || type === 'engine_hours' || type === 'work_hours') {
      const byDay: Record<string, { km: number; engMin: number; last?: Pt }> = {};
      for (const p of points) {
        const day = new Date(p.ts).toISOString().slice(0, 10);
        if (!byDay[day]) byDay[day] = { km: 0, engMin: 0 };
        const d = byDay[day];
        if (d.last) {
          d.km += haversineKm(d.last, p);
          if (p.ignition) d.engMin += Math.min(10, (p.ts - d.last.ts) / 60000);
        }
        d.last = p;
      }
      return {
        type,
        rows: Object.entries(byDay)
          .sort((a, b) => (a[0] < b[0] ? 1 : -1))
          .map(([jour, d]) =>
            type === 'odometer'
              ? { jour, distance_km: Math.round(d.km * 10) / 10 }
              : { jour, heures_moteur: Math.round((d.engMin / 60) * 10) / 10, minutes_moteur: Math.round(d.engMin) },
          ),
      };
    }

    if (type === 'geofences' || type === 'geofence_in_out') {
      const { rows } = await this.db.query(
        `SELECT type AS action, message, created_at AS date
         FROM public.alerts
         WHERE tenant_id = $1 AND vehicle_id = $2 AND type ILIKE '%geofence%'
           AND created_at >= now() - ($3 || ' days')::interval
         ORDER BY created_at DESC LIMIT 200`,
        [tenantId, vehicleId, String(days)],
      );
      return {
        type,
        rows: rows.map((r: any) => ({
          action: r.action,
          message: r.message,
          date: new Date(r.date).toISOString().replace('T', ' ').slice(0, 19),
        })),
      };
    }

    if (type === 'ignition_on_off') {
      const rows: any[] = [];
      for (let i = 1; i < points.length; i++) {
        if (points[i].ignition !== points[i - 1].ignition) {
          rows.push({
            etat: points[i].ignition ? 'Contact ON' : 'Contact OFF',
            date: fmt(points[i].ts),
            position: `${points[i].lat.toFixed(5)},${points[i].lng.toFixed(5)}`,
          });
        }
      }
      return { type, rows: rows.reverse() };
    }

    if (type === 'sent_commands') {
      const { rows } = await this.db.query(
        `SELECT command_type AS type, command_payload AS commande, status AS statut, created_at AS date
         FROM public.command_logs WHERE tenant_id = $1 AND vehicle_id = $2 ORDER BY created_at DESC LIMIT 100`,
        [tenantId, vehicleId],
      );
      return { type, rows };
    }

    if (type === 'expenses_report') {
      const { rows } = await this.db.query(
        `SELECT category AS categorie, amount::float AS montant, description, expense_date AS date
         FROM public.fleet_expenses WHERE tenant_id = $1 AND vehicle_id = $2 ORDER BY expense_date DESC LIMIT 100`,
        [tenantId, vehicleId],
      );
      return { type, rows };
    }

    if (type === 'rag_driver') {
      return { type, rows: await this.getSafetyScores(tenantId, days) };
    }

    if (type === 'temperature' || type === 'last_location' || type === 'offline_objects') {
      const diag = await this.getDiagnosticsAndColdChain(tenantId);
      const filtered =
        type === 'offline_objects'
          ? diag.filter((d) => !d.lastSeen || Date.now() - new Date(d.lastSeen).getTime() > 3600_000)
          : diag;
      return { type, rows: filtered };
    }

    throw new BadRequestException('Type de rapport inconnu.');
  }

  // ─── Fuel fillings & theft detection (Wialon style) ────────────────────────
  async getFuelEvents(tenantId: string, vehicleId: string, days: number) {
    const points = (await this.loadPoints(tenantId, vehicleId, days)).filter((p) => p.fuel !== null);
    const events: any[] = [];
    let consumed = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const delta = (b.fuel as number) - (a.fuel as number);
      if (delta >= 5) {
        events.push({ type: 'fill', ts: b.ts, liters: Math.round(delta * 10) / 10, lat: b.lat, lng: b.lng, level: b.fuel });
      } else if (delta <= -6 && b.speed <= 3) {
        events.push({
          type: 'theft_suspect',
          ts: b.ts,
          liters: Math.round(Math.abs(delta) * 10) / 10,
          lat: b.lat,
          lng: b.lng,
          level: b.fuel,
        });
      } else if (delta < 0) {
        consumed += Math.abs(delta);
      }
    }
    const { trips } = this.detectTrips(await this.loadPoints(tenantId, vehicleId, days));
    const km = trips.reduce((a, t) => a + t.distanceKm, 0);
    return {
      events: events.reverse(),
      summary: {
        filledLiters: Math.round(events.filter((e) => e.type === 'fill').reduce((a, e) => a + e.liters, 0) * 10) / 10,
        suspectLiters:
          Math.round(events.filter((e) => e.type === 'theft_suspect').reduce((a, e) => a + e.liters, 0) * 10) / 10,
        consumedLiters: Math.round(consumed * 10) / 10,
        distanceKm: Math.round(km * 10) / 10,
        lPer100: km > 1 ? Math.round((consumed / km) * 1000) / 10 : null,
      },
    };
  }

  // ─── CO2 sustainability report (Samsara style) ─────────────────────────────
  async getSustainability(tenantId: string, days: number) {
    const { rows: vehicles } = await this.db.query(
      `SELECT id, name, license_plate FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );
    const out: any[] = [];
    for (const v of vehicles) {
      const pts = await this.loadPoints(tenantId, v.id, days);
      const { trips, idleMinutes } = this.detectTrips(pts);
      const km = trips.reduce((a, t) => a + t.distanceKm, 0);
      const fuelPts = pts.filter((p) => p.fuel !== null);
      let liters = 0;
      for (let i = 1; i < fuelPts.length; i++) {
        const d = (fuelPts[i].fuel as number) - (fuelPts[i - 1].fuel as number);
        if (d < 0 && d > -6) liters += Math.abs(d);
      }
      if (liters === 0) liters = (km * 8.5) / 100;
      const idleLiters = (idleMinutes / 60) * 0.9;
      const co2 = (liters + idleLiters) * CO2_KG_PER_LITER_DIESEL;
      out.push({
        vehicleId: v.id,
        name: v.name,
        licensePlate: v.license_plate,
        distanceKm: Math.round(km * 10) / 10,
        fuelLiters: Math.round(liters * 10) / 10,
        idleMinutes,
        idleLiters: Math.round(idleLiters * 10) / 10,
        co2Kg: Math.round(co2 * 10) / 10,
        co2PerKm: km > 0.5 ? Math.round((co2 / km) * 1000) / 1000 : null,
      });
    }
    out.sort((a, b) => b.co2Kg - a.co2Kg);
    const total = out.reduce((a, v) => a + v.co2Kg, 0);
    return {
      vehicles: out,
      totalCo2Kg: Math.round(total * 10) / 10,
      treesToOffset: Math.ceil(total / 21),
      factor: CO2_KG_PER_LITER_DIESEL,
    };
  }

  // ─── Vehicle inspections / DVIR (Samsara style) ────────────────────────────
  async listInspections(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT i.*, v.name AS vehicle_name
       FROM public.vehicle_inspections i
       JOIN public.vehicles v ON v.id = i.vehicle_id
       WHERE i.tenant_id = $1
       ORDER BY i.created_at DESC
       LIMIT 60`,
      [tenantId],
    );
    return rows;
  }

  async createInspection(tenantId: string, dto: any) {
    if (!dto.vehicle_id) throw new BadRequestException('Véhicule requis.');
    const checklist = dto.checklist || {};
    const failed = Object.entries(checklist)
      .filter(([, ok]) => ok === false)
      .map(([k]) => k);
    const status = failed.length > 0 || dto.defects ? 'defect' : 'ok';
    const created = await this.db.queryOne(
      `INSERT INTO public.vehicle_inspections
         (tenant_id, vehicle_id, driver_name, inspection_type, checklist, defects, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.driver_name || null,
        dto.inspection_type || 'pre_trip',
        JSON.stringify(checklist),
        dto.defects || (failed.length ? `Points défaillants : ${failed.join(', ')}` : null),
        status,
      ],
    );
    if (status === 'defect') {
      const v = await this.db.queryOne<{ name: string }>(
        `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
        [dto.vehicle_id],
      );
      const detail = dto.defects || failed.join(', ') || 'Anomalie signalée';
      this.sendWhatsAppAlert(
        tenantId,
        `🔧 ANOMALIE DVIR (${v?.name || 'Véhicule'}) : ${detail}${dto.driver_name ? ` — Chauffeur: ${dto.driver_name}` : ''}`,
        undefined,
        'dvir',
      ).catch(() => {});
    }
    return created;
  }

  async resolveInspection(tenantId: string, id: string) {
    return this.db.queryOne(
      `UPDATE public.vehicle_inspections
       SET status = 'resolved', resolved_at = now()
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [id, tenantId],
    );
  }

  async deleteInspection(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.vehicle_inspections WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── Service intervals (km / days based preventive maintenance) ────────────
  private async currentOdometer(vehicleId: string): Promise<number> {
    const r = await this.db.queryOne<{ odometer: number | null }>(
      `SELECT odometer::float AS odometer FROM public.gps_telemetry
       WHERE vehicle_id = $1 AND odometer IS NOT NULL AND odometer > 0
       ORDER BY timestamp DESC LIMIT 1`,
      [vehicleId],
    );
    if (r?.odometer) return r.odometer;
    const v = await this.db.queryOne<{ off: number | null }>(
      `SELECT odometer_offset::float AS off FROM public.vehicles WHERE id = $1`,
      [vehicleId],
    );
    return v?.off || 0;
  }

  private async currentEngineHours(vehicleId: string): Promise<number> {
    const row = await this.db.queryOne<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM public.gps_telemetry WHERE vehicle_id = $1 AND ignition = TRUE`,
      [vehicleId],
    );
    return Math.round((Number(row?.cnt || 0) * 0.5 / 60) * 10) / 10;
  }

  async listServiceIntervals(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT s.*, s.every_km::float AS every_km, s.last_service_km::float AS last_service_km,
              s.every_hours::float AS every_hours, s.last_service_hours::float AS last_service_hours,
              v.name AS vehicle_name
       FROM public.service_intervals s
       JOIN public.vehicles v ON v.id = s.vehicle_id
       WHERE s.tenant_id = $1
       ORDER BY s.created_at DESC`,
      [tenantId],
    );
    const result = [];
    for (const s of rows) {
      const odo = await this.currentOdometer(s.vehicle_id);
      const hrs = await this.currentEngineHours(s.vehicle_id);
      const kmRemaining = s.every_km ? s.last_service_km + s.every_km - odo : null;
      const hoursRemaining = s.every_hours ? s.last_service_hours + s.every_hours - hrs : null;
      const nextDate = s.every_days
        ? new Date(new Date(s.last_service_date).getTime() + s.every_days * 86400000)
        : null;
      const daysRemaining = nextDate ? Math.ceil((nextDate.getTime() - Date.now()) / 86400000) : null;
      const overdue =
        (kmRemaining !== null && kmRemaining <= 0) ||
        (hoursRemaining !== null && hoursRemaining <= 0) ||
        (daysRemaining !== null && daysRemaining <= 0);
      const soon =
        (kmRemaining !== null && kmRemaining <= 500) ||
        (hoursRemaining !== null && hoursRemaining <= 25) ||
        (daysRemaining !== null && daysRemaining <= 14);
      result.push({
        ...s,
        currentOdometer: Math.round(odo),
        currentEngineHours: hrs,
        kmRemaining: kmRemaining !== null ? Math.round(kmRemaining) : null,
        hoursRemaining: hoursRemaining !== null ? Math.round(hoursRemaining * 10) / 10 : null,
        daysRemaining,
        status: overdue ? 'overdue' : soon ? 'soon' : 'ok',
      });
    }
    return result;
  }

  async createServiceInterval(tenantId: string, dto: any) {
    if (!dto.vehicle_id || !dto.name) throw new BadRequestException('Véhicule et nom requis.');
    if (!dto.every_km && !dto.every_days && !dto.every_hours) {
      throw new BadRequestException('Définissez un intervalle km, heures moteur ou jours.');
    }
    const odo = await this.currentOdometer(dto.vehicle_id);
    const hrs = await this.currentEngineHours(dto.vehicle_id);
    return this.db.queryOne(
      `INSERT INTO public.service_intervals
         (tenant_id, vehicle_id, name, every_km, every_days, every_hours, last_service_km, last_service_hours, renew_auto)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.name,
        dto.every_km || null,
        dto.every_days || null,
        dto.every_hours || null,
        odo,
        hrs,
        dto.renew_auto !== false,
      ],
    );
  }

  async markServiceDone(tenantId: string, id: string) {
    const s = await this.db.queryOne<{ vehicle_id: string }>(
      `SELECT vehicle_id FROM public.service_intervals WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!s) throw new NotFoundException('Intervalle introuvable.');
    const odo = await this.currentOdometer(s.vehicle_id);
    const hrs = await this.currentEngineHours(s.vehicle_id);
    return this.db.queryOne(
      `UPDATE public.service_intervals
       SET last_service_km = $1, last_service_hours = $2, last_service_date = CURRENT_DATE
       WHERE id = $3 AND tenant_id = $4 RETURNING *`,
      [odo, hrs, id, tenantId],
    );
  }

  async deleteServiceInterval(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.service_intervals WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── HOS / Tachograph Driving Hours Compliance (Samsara / Wialon) ─────────
  async getDrivingHours(tenantId: string, days: number) {
    const { rows: vehicles } = await this.db.query(
      `SELECT id, name, license_plate FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );
    const dailyLimitMinutes = 9 * 60 * Math.max(1, days === 1 ? 1 : Math.min(days, 7));
    const out: any[] = [];

    for (const v of vehicles) {
      const pts = await this.loadPoints(tenantId, v.id, days);
      const { trips, idleMinutes } = this.detectTrips(pts);
      const drivingMinutes = trips.reduce((a, t) => a + t.durationMin, 0);
      const drivingHours = Math.round((drivingMinutes / 60) * 10) / 10;
      const limitHours = Math.round((dailyLimitMinutes / 60) * 10) / 10;
      const pct = Math.min(100, Math.round((drivingMinutes / dailyLimitMinutes) * 100));
      const complianceStatus =
        drivingMinutes >= dailyLimitMinutes
          ? 'exceeded'
          : drivingMinutes >= dailyLimitMinutes * 0.8
            ? 'warning'
            : 'compliant';

      out.push({
        vehicleId: v.id,
        name: v.name,
        licensePlate: v.license_plate,
        drivingMinutes,
        drivingHours,
        idleMinutes,
        limitHours,
        usagePct: pct,
        complianceStatus,
      });
    }

    return out.sort((a, b) => b.drivingMinutes - a.drivingMinutes);
  }

  // ─── Samsara AI Safety Score + Wialon Weighted Eco-Driving ─────────────────
  async getSafetyScores(tenantId: string, days: number) {
    const { rows: vehicles } = await this.db.query(
      `SELECT id, name, license_plate FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );
    const out: any[] = [];

    for (const v of vehicles) {
      const pts = await this.loadPoints(tenantId, v.id, days);
      let harshBraking = 0;
      let rapidAccel = 0;
      let overspeed = 0;
      let idleEvents = 0;

      for (let i = 1; i < pts.length; i++) {
        const dtSec = Math.max(1, (pts[i].ts - pts[i - 1].ts) / 1000);
        if (dtSec <= 30) {
          const dv = pts[i].speed - pts[i - 1].speed;
          if (dv <= -18) harshBraking++;
          else if (dv >= 18) rapidAccel++;
        }
        if (pts[i].speed > 115) overspeed++;
        if (pts[i].ignition && pts[i].speed <= 2) idleEvents++;
      }

      const penalty =
        harshBraking * 4 + rapidAccel * 3 + Math.min(25, Math.floor(overspeed / 2) * 3) + Math.min(15, Math.floor(idleEvents / 20));
      const safetyScore = Math.max(35, Math.min(100, 100 - penalty));
      const grade =
        safetyScore >= 92 ? 'A+' : safetyScore >= 85 ? 'A' : safetyScore >= 75 ? 'B' : safetyScore >= 60 ? 'C' : 'D';
      const coachingTip =
        overspeed > 4
          ? 'Réduire les pointes > 115 km/h sur autoroute'
          : harshBraking > 3
            ? 'Anticiper le freinage pour économiser plaquettes & carburant'
            : rapidAccel > 3
              ? 'Adopter une accélération progressive au démarrage'
              : 'Conduite exemplaire — éco-conduite optimale';

      out.push({
        vehicleId: v.id,
        name: v.name,
        licensePlate: v.license_plate,
        safetyScore,
        grade,
        harshBraking,
        rapidAccel,
        overspeed,
        idleMinutes: Math.round(idleEvents * 0.5),
        coachingTip,
      });
    }

    return out.sort((a, b) => a.safetyScore - b.safetyScore);
  }

  // ─── Samsara OBD-II / EV + Navixy Cold-Chain Diagnostics ───────────────────
  async getDiagnosticsAndColdChain(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT v.id, v.name, v.license_plate,
              t.speed::float AS speed, t.ignition, t.fuel_level::float AS fuel_level,
              t.attributes, t.timestamp
       FROM public.vehicles v
       LEFT JOIN LATERAL (
         SELECT speed, ignition, fuel_level, attributes, timestamp
         FROM public.gps_telemetry
         WHERE vehicle_id = v.id
         ORDER BY timestamp DESC
         LIMIT 1
       ) t ON TRUE
       WHERE v.tenant_id = $1 AND v.deleted_at IS NULL
       ORDER BY v.name ASC`,
      [tenantId],
    );

    return rows.map((r: any) => {
      const raw = r.attributes && typeof r.attributes === 'object' ? r.attributes : {};
      const batteryPct =
        typeof raw.batteryLevel === 'number'
          ? Math.round(raw.batteryLevel)
          : typeof raw.battery === 'number'
            ? Math.round(raw.battery)
            : null;
      const fuelLiters = r.fuel_level !== null && r.fuel_level !== undefined ? Math.round(r.fuel_level * 10) / 10 : null;
      const tempC =
        typeof raw.temperature === 'number'
          ? raw.temperature
          : typeof raw.temp === 'number'
            ? raw.temp
            : null;
      const dtcCount = typeof raw.dtc_count === 'number' ? raw.dtc_count : 0;
      const coldChainStatus =
        tempC === null ? 'N/A' : tempC > 8 || tempC < -25 ? 'Alerte' : 'Normal';

      return {
        vehicleId: r.id,
        name: r.name,
        licensePlate: r.license_plate,
        ignition: !!r.ignition,
        speed: Math.round((r.speed || 0) * 10) / 10,
        batteryPct,
        fuelLiters,
        tempC,
        coldChainStatus,
        dtcCount,
        engineHealth: dtcCount > 0 ? 'Vérifier OBD' : 'Optimal',
        lastSeen: r.timestamp,
      };
    });
  }

  // ─── GPSWOX / Navixy Automation Alert Rules Engine ─────────────────────────
  private async ensureAlertRulesTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.alert_rules (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        name VARCHAR(150) NOT NULL,
        type VARCHAR(50),
        rule_type VARCHAR(50),
        threshold NUMERIC(10,2),
        threshold_value NUMERIC(10,2),
        severity VARCHAR(20) NOT NULL DEFAULT 'warning',
        notify_sound BOOLEAN NOT NULL DEFAULT true,
        notify_email BOOLEAN NOT NULL DEFAULT false,
        notify_sms BOOLEAN NOT NULL DEFAULT false,
        notify_webhook BOOLEAN NOT NULL DEFAULT false,
        notify_whatsapp BOOLEAN NOT NULL DEFAULT true,
        schedule_grid JSONB DEFAULT '{}'::jsonb,
        vehicle_id UUID,
        last_triggered_at TIMESTAMPTZ,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS rule_type VARCHAR(50);
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS threshold_value NUMERIC(10,2);
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS notify_webhook BOOLEAN NOT NULL DEFAULT false;
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS notify_whatsapp BOOLEAN NOT NULL DEFAULT true;
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS schedule_grid JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS vehicle_id UUID;
      ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS last_triggered_at TIMESTAMPTZ;
      ALTER TABLE public.alert_rules ALTER COLUMN type DROP NOT NULL;
    `);
  }

  async listAlertRules(tenantId: string) {
    await this.ensureAlertRulesTable();
    const { rows } = await this.db.query(
      `SELECT r.*,
              COALESCE(r.rule_type, r.type) AS rule_type,
              COALESCE(r.threshold_value, r.threshold)::float AS threshold_value,
              v.name AS vehicle_name
       FROM public.alert_rules r
       LEFT JOIN public.vehicles v ON v.id = r.vehicle_id
       WHERE r.tenant_id = $1
       ORDER BY r.created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createAlertRule(tenantId: string, dto: any) {
    if (!dto?.name?.trim() || !dto?.rule_type) {
      throw new BadRequestException('Nom et type de règle requis.');
    }
    await this.ensureAlertRulesTable();
    const th =
      dto.threshold_value !== undefined && dto.threshold_value !== '' && dto.threshold_value !== null
        ? Number(dto.threshold_value)
        : null;
    return this.db.queryOne(
      `INSERT INTO public.alert_rules
         (tenant_id, name, type, rule_type, threshold, threshold_value, notify_email, notify_webhook, notify_whatsapp, schedule_grid, vehicle_id, is_active)
       VALUES ($1, $2, $3, $3, $4, $4, $5, $6, $7, $8::jsonb, $9, TRUE)
       RETURNING *, COALESCE(rule_type, type) AS rule_type, COALESCE(threshold_value, threshold)::float AS threshold_value`,
      [
        tenantId,
        dto.name.trim(),
        dto.rule_type,
        th,
        dto.notify_email !== false,
        !!dto.notify_webhook,
        dto.notify_whatsapp !== false,
        JSON.stringify(dto.schedule_grid || { preset: 'always', startHour: 0, endHour: 24, days: [1, 2, 3, 4, 5, 6, 7] }),
        dto.vehicle_id || null,
      ],
    );
  }

  async toggleAlertRule(tenantId: string, id: string) {
    await this.ensureAlertRulesTable();
    const updated = await this.db.queryOne(
      `UPDATE public.alert_rules
       SET is_active = NOT is_active
       WHERE id = $1 AND tenant_id = $2
       RETURNING *, COALESCE(rule_type, type) AS rule_type, COALESCE(threshold_value, threshold)::float AS threshold_value`,
      [id, tenantId],
    );
    if (!updated) throw new NotFoundException('Règle introuvable.');
    return updated;
  }

  async deleteAlertRule(tenantId: string, id: string) {
    await this.ensureAlertRulesTable();
    await this.db.query(`DELETE FROM public.alert_rules WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async evaluateAlertRulesForTenant(tenantId: string) {
    const rules = (await this.listAlertRules(tenantId).catch(() => [])).filter((r: any) => r.is_active);
    if (!rules.length) return;

    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay(); // 0=Sun, 6=Sat

    for (const rule of rules) {
      const preset = rule.schedule_grid?.preset || 'always';
      if (preset === 'workdays' && (day === 0 || day === 6 || hour < 8 || hour >= 19)) continue;
      if (preset === 'night' && hour >= 6 && hour < 20) continue;
      if (preset === 'weekend' && day !== 0 && day !== 6) continue;

      if (rule.last_triggered_at && Date.now() - new Date(rule.last_triggered_at).getTime() < 15 * 60000) {
        continue;
      }

      const th = Number(rule.threshold_value || 0);
      const { rows: vehicles } = await this.db.query<any>(
        `SELECT v.id, v.name,
                g.speed::float AS speed, g.ignition, g.fuel_level::float AS fuel, g.attributes, g.timestamp
         FROM public.vehicles v
         LEFT JOIN LATERAL (
           SELECT speed, ignition, fuel_level, attributes, timestamp
           FROM public.gps_telemetry
           WHERE vehicle_id = v.id
           ORDER BY timestamp DESC LIMIT 1
         ) g ON true
         WHERE v.tenant_id = $1 AND v.deleted_at IS NULL ${rule.vehicle_id ? 'AND v.id = $2' : ''}`,
        rule.vehicle_id ? [tenantId, rule.vehicle_id] : [tenantId],
      );

      for (const v of vehicles) {
        let hitMsg = '';
        if (rule.rule_type === 'overspeed' && th > 0 && Number(v.speed || 0) > th) {
          hitMsg = `⚡ RÈGLE "${rule.name}" (${v.name}) : Survitesse ${Math.round(v.speed)} km/h > ${th} km/h.`;
        } else if (rule.rule_type === 'offline_minutes' && th > 0 && v.timestamp) {
          const mins = Math.round((Date.now() - new Date(v.timestamp).getTime()) / 60000);
          if (mins >= th) {
            hitMsg = `⚡ RÈGLE "${rule.name}" (${v.name}) : Hors-ligne depuis ${mins} min (seuil ${th} min).`;
          }
        } else if (rule.rule_type === 'cold_chain' && th !== 0 && v.attributes) {
          const temp = this.extractTempFromAttributes(v.attributes);
          if (temp !== null && temp > th) {
            hitMsg = `⚡ RÈGLE "${rule.name}" (${v.name}) : Température ${temp}°C > ${th}°C.`;
          }
        }

        if (hitMsg) {
          await this.db.query(`UPDATE public.alert_rules SET last_triggered_at = now() WHERE id = $1`, [rule.id]);
          await this.db.query(
            `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
             VALUES ($1, $2, 'custom_rule', 'warning', $3, now())`,
            [tenantId, v.id, hitMsg],
          );
          if (rule.notify_whatsapp !== false) {
            this.sendWhatsAppAlert(tenantId, hitMsg, undefined, 'radar').catch(() => {});
          }
          if (rule.notify_webhook) {
            this.dispatchWebhook(tenantId, 'custom_rule', { rule: rule.name, vehicle: v.name, message: hitMsg }).catch(() => {});
          }
          break;
        }
      }
    }
  }

  // ─── GPSWOX Scheduled Reports ─────────────────────────────────────────────
  async listScheduledReports(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM public.scheduled_reports WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createScheduledReport(tenantId: string, dto: any) {
    if (!dto.name || !dto.email) throw new BadRequestException('Nom et email requis.');
    return this.db.queryOne(
      `INSERT INTO public.scheduled_reports (tenant_id, name, report_type, frequency, format, email, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE) RETURNING *`,
      [
        tenantId,
        dto.name,
        dto.report_type || 'trips',
        dto.frequency || 'weekly',
        dto.format || 'pdf',
        dto.email,
      ],
    );
  }

  async toggleScheduledReport(tenantId: string, id: string) {
    const row = await this.db.queryOne(
      `UPDATE public.scheduled_reports SET is_active = NOT is_active WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId],
    );
    if (!row) throw new NotFoundException('Rapport planifié introuvable.');
    return row;
  }

  async deleteScheduledReport(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.scheduled_reports WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── GPSWOX Driver Logbook (Business / Private / Client Trips) ────────────
  async listTripLogbook(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT l.*, l.distance_km::float AS distance_km, v.name AS vehicle_name
       FROM public.trip_logbook l
       JOIN public.vehicles v ON v.id = l.vehicle_id
       WHERE l.tenant_id = $1
       ORDER BY l.trip_date DESC, l.created_at DESC
       LIMIT 100`,
      [tenantId],
    );
    return rows;
  }

  async createTripLogbookEntry(tenantId: string, dto: any) {
    if (!dto.vehicle_id) throw new BadRequestException('Véhicule requis.');
    return this.db.queryOne(
      `INSERT INTO public.trip_logbook (tenant_id, vehicle_id, driver_name, category, client_name, distance_km, notes, trip_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::date, CURRENT_DATE))
       RETURNING *, distance_km::float AS distance_km`,
      [
        tenantId,
        dto.vehicle_id,
        dto.driver_name || null,
        dto.category || 'business',
        dto.client_name || null,
        Number(dto.distance_km || 0),
        dto.notes || null,
        dto.trip_date || null,
      ],
    );
  }

  async deleteTripLogbookEntry(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.trip_logbook WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── GPSWOX Sub-Users, Roles & Vehicle Link (Contabo PostgreSQL) ─────────
  private async ensureUserVehicleTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.user_vehicle_access (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        user_id UUID NOT NULL,
        vehicle_id UUID NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (user_id, vehicle_id)
      )
    `);
  }

  async listSubUsers(tenantId: string) {
    await this.ensureUserVehicleTable();
    const { rows } = await this.db.query(
      `SELECT u.id, u.email, u.created_at, p.first_name, p.last_name, p.role::text AS role,
              uva.vehicle_id, v.name AS vehicle_name
       FROM public.profiles p
       JOIN public.users u ON u.id = p.id
       LEFT JOIN public.user_vehicle_access uva ON uva.user_id = u.id
       LEFT JOIN public.vehicles v ON v.id = uva.vehicle_id
       WHERE p.tenant_id = $1 AND p.deleted_at IS NULL
       ORDER BY u.created_at ASC`,
      [tenantId],
    );
    return rows;
  }

  async createSubUser(tenantId: string, dto: any) {
    if (!dto.email || !dto.password) {
      throw new BadRequestException('Email et mot de passe requis.');
    }
    await this.ensureUserVehicleTable();
    const email = String(dto.email).trim().toLowerCase();
    const existing = await this.db.queryOne(`SELECT id FROM public.users WHERE email = $1`, [email]);
    if (existing) throw new BadRequestException('Cet email est déjà utilisé.');

    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(String(dto.password), salt, 64).toString('hex');
    const passwordHash = `${salt}:${hash}`;
    const mappedRole = dto.role === 'admin' ? 'tenant_admin' : dto.role;
    const allowed = ['tenant_admin', 'manager', 'dispatcher', 'supervisor', 'driver', 'viewer'];
    const role = allowed.includes(mappedRole) ? mappedRole : 'driver';

    const user = await this.db.queryOne<{ id: string; email: string; created_at: string }>(
      `INSERT INTO public.users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id, email, created_at`,
      [email, passwordHash],
    );

    if (user) {
      await this.db.query(
        `INSERT INTO public.profiles (id, tenant_id, first_name, last_name, role)
         VALUES ($1, $2, $3, $4, $5::public.user_role)
         ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name, role = EXCLUDED.role`,
        [user.id, tenantId, dto.first_name || 'Chauffeur', dto.last_name || 'SFTM', role],
      );
      if (dto.vehicle_id) {
        await this.db.query(
          `INSERT INTO public.user_vehicle_access (tenant_id, user_id, vehicle_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id, vehicle_id) DO NOTHING`,
          [tenantId, user.id, dto.vehicle_id],
        );
      }
    }
    return { ...user, role, vehicle_id: dto.vehicle_id || null };
  }

  async deleteSubUser(tenantId: string, currentUserId: string, id: string) {
    if (id === currentUserId) {
      throw new BadRequestException('Impossible de supprimer votre propre compte.');
    }
    const owned = await this.db.queryOne(
      `SELECT id FROM public.profiles WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!owned) throw new NotFoundException('Utilisateur introuvable.');
    await this.db.query(`DELETE FROM public.users WHERE id = $1`, [id]);
    return { deleted: true, id };
  }

  async getMyVehicleAccess(tenantId: string, userId: string) {
    await this.ensureUserVehicleTable();
    const row = await this.db.queryOne<any>(
      `SELECT u.email, p.first_name, p.last_name, p.role::text AS role,
              uva.vehicle_id, v.name AS vehicle_name, v.license_plate
       FROM public.profiles p
       LEFT JOIN public.users u ON u.id = p.id
       LEFT JOIN public.user_vehicle_access uva ON uva.user_id = p.id
       LEFT JOIN public.vehicles v ON v.id = uva.vehicle_id
       WHERE p.id = $1 AND p.tenant_id = $2`,
      [userId, tenantId],
    );
    return row || { role: 'viewer', vehicle_id: null };
  }

  // ─── GPSWOX Send Command (Logs & GPRS/SMS Templates) ──────────────────────
  async listCommandLogs(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT c.*, v.name AS vehicle_name
       FROM public.command_logs c
       LEFT JOIN public.vehicles v ON v.id = c.vehicle_id
       WHERE c.tenant_id = $1
       ORDER BY c.created_at DESC
       LIMIT 60`,
      [tenantId],
    );
    return rows;
  }

  async sendCommandTemplate(tenantId: string, dto: any) {
    if (!dto.vehicle_id || !dto.command_payload) {
      throw new BadRequestException('Véhicule et commande requis.');
    }
    const ownedVehicle = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [dto.vehicle_id, tenantId],
    );
    if (!ownedVehicle) {
      throw new BadRequestException('Véhicule introuvable ou non autorisé pour ce compte.');
    }
    const sched = dto.scheduled_at ? new Date(dto.scheduled_at) : null;
    const isFuture = sched && sched.getTime() > Date.now() + 15_000;
    const created = await this.db.queryOne<any>(
      `INSERT INTO public.command_logs (tenant_id, vehicle_id, command_type, command_payload, status, scheduled_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.command_type || 'custom_gprs',
        dto.command_payload,
        isFuture ? 'scheduled' : 'queued',
        sched ? sched.toISOString() : null,
      ],
    );
    if (created && !isFuture) {
      await this.dispatchCommandToTcp(created.id, dto.vehicle_id, dto.command_payload, tenantId);
    }
    return created;
  }

  async dispatchCommandToTcp(logId: string, vehicleId: string, commandPayload: string, tenantId?: string) {
    if (!this.gprsQueue) return;
    const dev = tenantId
      ? await this.db.queryOne<{ imei: string }>(
          `SELECT imei FROM public.gps_devices WHERE vehicle_id = $1 AND tenant_id = $2 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`,
          [vehicleId, tenantId],
        )
      : await this.db.queryOne<{ imei: string }>(
          `SELECT imei FROM public.gps_devices WHERE vehicle_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`,
          [vehicleId],
        );
    if (!dev?.imei) {
      await this.db.query(`UPDATE public.command_logs SET status = 'no_device' WHERE id = $1`, [logId]);
      return;
    }
    await this.gprsQueue.add(
      'dispatch',
      { logId, imei: dev.imei, commandPayload },
      { removeOnComplete: true, removeOnFail: 50 },
    );
  }

  async updateCommandStatusInternal(logId: string, status: string, secret: string) {
    const expected = process.env.JWT_SECRET || 'sftm-internal';
    if (secret !== expected) {
      throw new UnauthorizedException('Invalid internal secret');
    }
    await this.db.query(`UPDATE public.command_logs SET status = $1 WHERE id = $2`, [status, logId]);
    return { updated: true, logId, status };
  }

  // ─── SaaS Super Admin / Billing / Device Quota / SMS Gateway / Locale ─────
  private readonly defaultWhatsappEvents: Record<string, boolean> = {
    radar: true,
    sos: true,
    tow: true,
    immobilizer: true,
    documents: true,
    epod: true,
    dvir: true,
    geofence: true,
    fuel_theft: true,
    maintenance: true,
    cold_chain: true,
    adas_dms: true,
  };

  async getSaasAdmin(tenantId: string, includeSecrets = false) {
    const tenant = await this.db.queryOne<any>(
      `SELECT id, name, subdomain, settings FROM public.tenants WHERE id = $1`,
      [tenantId],
    );
    const s = (tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {}) as any;
    const devCount = await this.db.queryOne<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM public.gps_devices WHERE tenant_id = $1`,
      [tenantId],
    );
    const vehCount = await this.db.queryOne<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );
    return {
      id: tenant?.id,
      name: tenant?.name || 'Entreprise',
      subdomain: tenant?.subdomain,
      plan_name: s.plan_name || 'Enterprise',
      max_devices: Number(s.max_devices || 50),
      billing_status: s.billing_status || 'active',
      sms_gateway_url: s.sms_gateway_url || '',
      sms_enabled: !!s.sms_enabled,
      whatsapp_enabled: !!s.whatsapp_enabled,
      whatsapp_phone: s.whatsapp_phone || '',
      whatsapp_api_url: s.whatsapp_api_url || '',
      whatsapp_events: { ...this.defaultWhatsappEvents, ...(s.whatsapp_events || {}) },
      gmail_enabled: !!s.gmail_enabled,
      gmail_alerts_enabled: s.gmail_alerts_enabled !== false,
      gmail_user: s.gmail_user || '',
      gmail_app_pass: includeSecrets ? s.gmail_app_pass || '' : '',
      has_gmail_app_pass: Boolean(s.gmail_app_pass),
      gmail_to: s.gmail_to || '',
      preferred_language: s.preferred_language || 'fr',
      usedDevices: Number(devCount?.cnt || 0),
      usedVehicles: Number(vehCount?.cnt || 0),
      smtpConfigured: !!(process.env.SMTP_HOST || (s.gmail_enabled && s.gmail_user && s.gmail_app_pass)),
    };
  }

  async updateSaasAdmin(tenantId: string, dto: any) {
    const planLimits: Record<string, number> = {
      Starter: 15,
      Pro: 50,
      Fleet: 250,
      Enterprise: 9999,
    };
    const tenant = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const cur = (tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {}) as any;
    const nextPlan = dto.plan_name || cur.plan_name || 'Enterprise';
    const nextMax =
      dto.max_devices !== undefined
        ? Number(dto.max_devices)
        : dto.plan_name && planLimits[dto.plan_name]
          ? planLimits[dto.plan_name]
          : Number(cur.max_devices || 50);

    const merged = {
      ...cur,
      plan_name: nextPlan,
      max_devices: nextMax,
      billing_status: dto.billing_status || cur.billing_status || 'active',
      sms_gateway_url: dto.sms_gateway_url !== undefined ? dto.sms_gateway_url : cur.sms_gateway_url || '',
      sms_enabled: dto.sms_enabled !== undefined ? !!dto.sms_enabled : !!cur.sms_enabled,
      whatsapp_enabled: dto.whatsapp_enabled !== undefined ? !!dto.whatsapp_enabled : !!cur.whatsapp_enabled,
      whatsapp_phone: dto.whatsapp_phone !== undefined ? dto.whatsapp_phone : cur.whatsapp_phone || '',
      whatsapp_api_url: dto.whatsapp_api_url !== undefined ? dto.whatsapp_api_url : cur.whatsapp_api_url || '',
      whatsapp_events:
        dto.whatsapp_events !== undefined
          ? { ...this.defaultWhatsappEvents, ...dto.whatsapp_events }
          : { ...this.defaultWhatsappEvents, ...(cur.whatsapp_events || {}) },
      gmail_enabled: dto.gmail_enabled !== undefined ? !!dto.gmail_enabled : !!cur.gmail_enabled,
      gmail_alerts_enabled:
        dto.gmail_alerts_enabled !== undefined ? !!dto.gmail_alerts_enabled : cur.gmail_alerts_enabled !== false,
      gmail_user: dto.gmail_user !== undefined ? String(dto.gmail_user).trim() : cur.gmail_user || '',
      gmail_app_pass:
        dto.gmail_app_pass !== undefined && String(dto.gmail_app_pass).trim() !== ''
          ? String(dto.gmail_app_pass).replace(/\s+/g, '')
          : cur.gmail_app_pass || '',
      gmail_to: dto.gmail_to !== undefined ? String(dto.gmail_to).trim() : cur.gmail_to || '',
      preferred_language: dto.preferred_language || cur.preferred_language || 'fr',
    };
    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [JSON.stringify(merged), tenantId]);
    return this.getSaasAdmin(tenantId);
  }

  async sendTestSms(tenantId: string, dto: any) {
    const admin = await this.getSaasAdmin(tenantId);
    if (!admin?.sms_gateway_url) {
      throw new BadRequestException('Configurez d’abord l’URL de la passerelle SMS.');
    }
    const phone = String(dto.phone || '+212600000000').replace(/\s+/g, '');
    const text = String(dto.message || '✅ Test SMS SFTMGPS 2027 opérationnel !');
    const rawCfg = String(admin.sms_gateway_url).trim();

    try {
      // 1. Traccar SMS Gateway Cloud Service (URL with ?token=... or raw Cloud Token)
      const isTraccarUrl = rawCfg.includes('traccar.org/sms');
      const isRawCloudToken = !rawCfg.startsWith('http') && rawCfg.includes(':APA91');
      if (isTraccarUrl || isRawCloudToken) {
        let token = rawCfg;
        let endpoint = 'https://www.traccar.org/sms/';
        if (isTraccarUrl) {
          const parsed = new URL(rawCfg);
          token = parsed.searchParams.get('token') || parsed.searchParams.get('key') || '';
          parsed.searchParams.delete('token');
          parsed.searchParams.delete('key');
          endpoint = parsed.toString();
        }
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: token,
          },
          body: JSON.stringify({ to: phone, message: text }),
        });
        const detail = resp.ok ? undefined : await resp.text().catch(() => '');
        return { sent: resp.ok, status: resp.status, phone, detail: detail?.slice(0, 180) };
      }

      // 2. Standard GET URL with {phone} & {message}
      const url = rawCfg
        .replace('{phone}', encodeURIComponent(phone))
        .replace('{message}', encodeURIComponent(text));
      const resp = await fetch(url, { method: 'GET' });
      return { sent: resp.ok, status: resp.status, phone };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'Erreur passerelle SMS', phone };
    }
  }

  // ─── Smart Radar System (SCDB Morocco + Custom Radars + Live Alerts) ───────
  async listRadars(tenantId: string) {
    await this.seedScdbRadarsIfEmpty();
    const { rows } = await this.db.query(
      `SELECT id, tenant_id, name, radar_type, speed_limit, latitude, longitude, radius_m, is_active, created_at
       FROM public.radars
       WHERE (tenant_id IS NULL OR tenant_id = $1) AND is_active = TRUE
       ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createRadar(tenantId: string, dto: any) {
    if (!dto.name || dto.latitude === undefined || dto.longitude === undefined) {
      throw new BadRequestException('Nom, latitude et longitude requis.');
    }
    return this.db.queryOne(
      `INSERT INTO public.radars (tenant_id, name, radar_type, speed_limit, latitude, longitude, radius_m)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        tenantId,
        dto.name,
        dto.radar_type || 'speed',
        Number(dto.speed_limit || 60),
        Number(dto.latitude),
        Number(dto.longitude),
        Number(dto.radius_m || 180),
      ],
    );
  }

  async deleteRadar(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.radars WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async listRadarAlerts(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT *, speed_kmh::float AS speed_kmh, excess_kmh::float AS excess_kmh
       FROM public.radar_alerts
       WHERE tenant_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [tenantId],
    );
    return rows;
  }

  async recordRadarViolation(tenantId: string, dto: any) {
    if (!dto.vehicle_id || dto.speed_kmh === undefined || dto.speed_limit === undefined) {
      throw new BadRequestException('Données infraction radar incomplètes.');
    }
    const existing = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM public.radar_alerts
       WHERE tenant_id = $1 AND vehicle_id = $2 AND radar_id = $3
         AND created_at >= now() - interval '5 minutes'
       LIMIT 1`,
      [tenantId, dto.vehicle_id, dto.radar_id || null],
    );
    if (existing) return existing;

    const excess = Math.max(1, Math.round((Number(dto.speed_kmh) - Number(dto.speed_limit)) * 10) / 10);
    const created = await this.db.queryOne(
      `INSERT INTO public.radar_alerts
         (tenant_id, vehicle_id, radar_id, vehicle_name, radar_name, speed_kmh, speed_limit, excess_kmh, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *, speed_kmh::float AS speed_kmh, excess_kmh::float AS excess_kmh`,
      [
        tenantId,
        dto.vehicle_id,
        dto.radar_id || null,
        dto.vehicle_name || 'Véhicule',
        dto.radar_name || 'Radar',
        Number(dto.speed_kmh),
        Number(dto.speed_limit),
        excess,
        Number(dto.latitude),
        Number(dto.longitude),
      ],
    );
    this.sendWhatsAppAlert(
      tenantId,
      `🚨 SFTMGPS RADAR: ${dto.vehicle_name || 'Véhicule'} à ${Math.round(dto.speed_kmh)} km/h (Limite ${dto.speed_limit} km/h • +${excess} km/h) - ${dto.radar_name || 'Radar'}`,
      undefined,
      'radar',
    ).catch(() => {});
    return created;
  }

  async acknowledgeRadarAlert(tenantId: string, id: string) {
    return this.db.queryOne(
      `UPDATE public.radar_alerts SET is_acknowledged = TRUE WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId],
    );
  }

  // ─── Full System, Vehicle, Tracker Box & Sensors Diagnostic ────────────────
  private checkTcpPort(port: number, host = '127.0.0.1'): Promise<boolean> {
    return new Promise((resolve) => {
      const sock = net.createConnection({ port, host });
      sock.setTimeout(600);
      sock.on('connect', () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('timeout', () => {
        sock.destroy();
        resolve(false);
      });
      sock.on('error', () => {
        sock.destroy();
        resolve(false);
      });
    });
  }

  async runVehicleDiagnostic(tenantId: string, vehicleId: string) {
    const dbStart = Date.now();
    await this.db.query('SELECT 1');
    const dbLatencyMs = Date.now() - dbStart;

    const vehicle = await this.db.queryOne<any>(
      `SELECT id, name, license_plate, status, odometer_offset::float AS odometer_offset, created_at
       FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [vehicleId, tenantId],
    );
    if (!vehicle) throw new NotFoundException('Véhicule introuvable.');

    const device = await this.db.queryOne<any>(
      `SELECT id, imei, model, status, sim_number, created_at
       FROM public.gps_devices WHERE vehicle_id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [vehicleId, tenantId],
    );

    const latest = await this.db.queryOne<any>(
      `SELECT latitude::float AS latitude, longitude::float AS longitude, speed::float AS speed,
              course::float AS course, satellites, ignition, fuel_level::float AS fuel_level,
              odometer::float AS odometer, attributes, timestamp
       FROM public.gps_telemetry
       WHERE vehicle_id = $1
       ORDER BY timestamp DESC LIMIT 1`,
      [vehicleId],
    );

    const pkt24h = await this.db.queryOne<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt FROM public.gps_telemetry
       WHERE vehicle_id = $1 AND timestamp >= now() - interval '24 hours'`,
      [vehicleId],
    );

    const sensors = await this.db
      .query(
        `SELECT id, name, sensor_type, param_name, unit, min_val::float AS min_val, max_val::float AS max_val
         FROM public.device_sensors WHERE vehicle_id = $1 ORDER BY created_at DESC`,
        [vehicleId],
      )
      .catch(() => ({ rows: [] }));

    const alerts24h = await this.db
      .queryOne<{ cnt: string }>(
        `SELECT COUNT(*) AS cnt FROM public.alerts
         WHERE tenant_id = $1 AND vehicle_id = $2 AND created_at >= now() - interval '24 hours'`,
        [tenantId, vehicleId],
      )
      .catch(() => ({ cnt: '0' }));

    const radar24h = await this.db
      .queryOne<{ cnt: string }>(
        `SELECT COUNT(*) AS cnt FROM public.radar_alerts
         WHERE tenant_id = $1 AND vehicle_id = $2 AND created_at >= now() - interval '24 hours'`,
        [tenantId, vehicleId],
      )
      .catch(() => ({ cnt: '0' }));

    const [p5001, p5002, p5027] = await Promise.all([
      this.checkTcpPort(5001),
      this.checkTcpPort(5002),
      this.checkTcpPort(5027),
    ]);

    const lastTs = latest?.timestamp ? new Date(latest.timestamp).getTime() : null;
    const ageSeconds = lastTs ? Math.max(0, Math.round((Date.now() - lastTs) / 1000)) : null;
    const connectionOnline = ageSeconds !== null && ageSeconds <= 600;
    const gpsFixValid =
      latest &&
      Number.isFinite(latest.latitude) &&
      Number.isFinite(latest.longitude) &&
      (Math.abs(latest.latitude) > 0.01 || Math.abs(latest.longitude) > 0.01);

    const raw = (latest?.attributes && typeof latest.attributes === 'object' ? latest.attributes : {}) as Record<string, any>;
    const batVal = raw.batteryLevel ?? raw.battery ?? null;
    const detectedSensors = [
      { name: 'Contact (ACC)', value: latest ? (latest.ignition ? 'ON' : 'OFF') : '--', ok: !!latest },
      {
        name: 'Batterie Boîtier',
        value: batVal !== null && batVal !== undefined ? `${Math.round(Number(batVal))}%` : 'OK',
        ok: batVal === null || batVal === undefined || Number(batVal) > 20,
      },
      {
        name: 'Satellites GPS',
        value: latest?.satellites !== null && latest?.satellites !== undefined ? `${latest.satellites} sats` : 'Fix OK',
        ok: !!gpsFixValid,
      },
      {
        name: 'Carburant',
        value: latest?.fuel_level !== null && latest?.fuel_level !== undefined ? `${latest.fuel_level} L` : '--',
        ok: !!latest,
      },
      ...sensors.rows.map((s: any) => ({
        name: `${s.name} (${s.param_name})`,
        value: raw[s.param_name] !== undefined ? `${raw[s.param_name]} ${s.unit || ''}` : 'En attente',
        ok: raw[s.param_name] !== undefined,
      })),
    ];

    const recommendations: string[] = [];
    if (!device) recommendations.push('Aucun boîtier GPS lié à ce véhicule. Associez un IMEI dans Boîtiers.');
    if (!connectionOnline) {
      recommendations.push(
        ageSeconds === null
          ? 'Aucune trame GPS reçue : vérifiez l’APN, la carte SIM et l’IP 212.56.41.133 sur le boîtier.'
          : `Dernier signal il y a ${Math.round(ageSeconds / 60)} min : vérifiez l’alimentation et le réseau GSM.`,
      );
    }
    if (latest && !gpsFixValid) recommendations.push('Position GPS (0,0) invalide : véhicule probablement en sous-sol.');
    if (!p5001 && !p5002 && !p5027) {
      recommendations.push('Ports TCP GPS (5001/5002/5027) non joignables localement : vérifiez fleet-gps-server dans PM2.');
    }
    if (recommendations.length === 0) {
      recommendations.push('Tous les systèmes (Serveur Contabo, Boîtier GPS, Fix Satellite & Capteurs) sont 100% opérationnels.');
    }

    let score = 40;
    if (dbLatencyMs < 150) score += 15;
    if (p5001 || p5002 || p5027) score += 15;
    if (device) score += 10;
    if (connectionOnline) score += 10;
    if (gpsFixValid) score += 10;

    // ── OBD-II / CANBUS DTC Codes & Live Engine Telemetry ──
    const DTC_DESCRIPTIONS: Record<string, string> = {
      P0300: 'Ratés d’allumage aléatoires / cylindres multiples',
      P0171: 'Mélange air/carburant trop pauvre (Ligne 1)',
      P0172: 'Mélange air/carburant trop riche (Ligne 1)',
      P0420: 'Efficacité catalyseur inférieure au seuil',
      P0115: 'Défaut sonde température liquide de refroidissement',
      P0500: 'Défaut capteur vitesse véhicule (VSS)',
      P0401: 'Débit recirculation gaz échappement (EGR) insuffisant',
      P0299: 'Sous-alimentation pression Turbo / Suralimentation',
      P0190: 'Défaut capteur pression rampe carburant (Common Rail)',
      P0087: 'Pression rampe carburant trop basse',
      U0100: 'Perte communication calculateur moteur (ECM/PCM)',
    };

    const rawDtc = raw.dtc_codes ?? raw.dtc ?? raw.obd_dtc ?? [];
    const dtcList: string[] = Array.isArray(rawDtc)
      ? rawDtc.map((c: any) => String(c).trim().toUpperCase()).filter(Boolean)
      : typeof rawDtc === 'string' && rawDtc.trim()
        ? rawDtc.split(/[,;\s]+/).map((c) => c.trim().toUpperCase()).filter(Boolean)
        : [];
    const dtcCount = Number(raw.dtc_count ?? dtcList.length) || 0;
    const dtcDetails = dtcList.map((code) => ({
      code,
      description: DTC_DESCRIPTIONS[code] || 'Code défaut OBD-II détecté par le calculateur',
    }));

    const obd = {
      supported:
        raw.coolant_temp !== undefined ||
        raw.engine_rpm !== undefined ||
        raw.obd_fuel_l100 !== undefined ||
        dtcCount > 0 ||
        dtcList.length > 0,
      dtcCount,
      dtcCodes: dtcDetails,
      coolantTempC: raw.coolant_temp !== undefined ? Number(raw.coolant_temp) : null,
      engineRpm: raw.engine_rpm !== undefined ? Number(raw.engine_rpm) : null,
      obdFuelL100: raw.obd_fuel_l100 !== undefined ? Number(raw.obd_fuel_l100) : null,
      engineLoadPct: raw.engine_load !== undefined ? Number(raw.engine_load) : null,
      extVoltage: raw.ext_voltage !== undefined ? Number(raw.ext_voltage) : null,
      gsmSignal: raw.gsm_signal !== undefined ? Number(raw.gsm_signal) : null,
      vin: raw.vin ? String(raw.vin) : null,
    };

    if (dtcCount > 0 || dtcList.length > 0) {
      recommendations.unshift(
        `⚠️ ${Math.max(dtcCount, dtcList.length)} code(s) défaut moteur OBD-II détecté(s) (${dtcList.join(', ') || 'DTC actif'}) — envoyez le rapport au mécanicien.`,
      );
    }

    return {
      checkedAt: new Date().toISOString(),
      overallScore: Math.min(100, score),
      vehicleName: vehicle.name,
      plateNumber: vehicle.license_plate || null,
      server: {
        apiOnline: true,
        postgresOnline: true,
        dbLatencyMs,
        gpsTcpPorts: { p5001, p5002, p5027 },
        gpsServerOnline: p5001 || p5002 || p5027,
      },
      connection: {
        online: connectionOnline,
        ageSeconds,
        lastTimestamp: latest?.timestamp || null,
        packets24h: Number(pkt24h?.cnt || 0),
        alerts24h: Number(alerts24h?.cnt || 0),
        radarViolations24h: Number(radar24h?.cnt || 0),
      },
      tracker: {
        linked: !!device,
        imei: device?.imei || null,
        protocol: device?.model || null,
        simNumber: device?.sim_number || null,
        status: device?.status || 'unlinked',
        gpsFixValid: !!gpsFixValid,
        latitude: latest?.latitude ?? null,
        longitude: latest?.longitude ?? null,
        speed: latest?.speed ?? 0,
        course: latest?.course ?? 0,
      },
      sensors: {
        configuredCount: sensors.rows.length,
        items: detectedSensors,
        rawIo: raw,
      },
      obd,
      recommendations,
    };
  }

  async sendDiagnosticToMechanic(tenantId: string, vehicleId: string, dto: any) {
    const diag = await this.runVehicleDiagnostic(tenantId, vehicleId);
    const dtcTxt = diag.obd.dtcCodes.length
      ? diag.obd.dtcCodes.map((d: any) => `${d.code} (${d.description})`).join(' | ')
      : `${diag.obd.dtcCount} code(s) actif(s)`;
    const msg =
      `🔧 DIAGNOSTIC OBD-II (${diag.vehicleName}${diag.plateNumber ? ` • ${diag.plateNumber}` : ''}) : ` +
      `DTC: ${dtcTxt} • ` +
      `Temp Moteur: ${diag.obd.coolantTempC !== null ? `${diag.obd.coolantTempC}°C` : '--'} • ` +
      `RPM: ${diag.obd.engineRpm ?? '--'} • ` +
      `Conso OBD: ${diag.obd.obdFuelL100 !== null ? `${diag.obd.obdFuelL100} L/100km` : '--'}` +
      (dto?.notes ? ` • Note: ${dto.notes}` : '');

    const wa = await this.sendWhatsAppAlert(tenantId, msg, dto?.mechanic_phone || undefined, 'maintenance');
    return { sent: true, message: msg, detail: wa };
  }

  // ─── Free Gmail SMTP (Reports + Automatic Alerts) ────────────────────────
  async getTenantSmtpConfig(tenantId: string) {
    const admin = await this.getSaasAdmin(tenantId, true);
    if (admin.gmail_enabled && admin.gmail_user && admin.gmail_app_pass) {
      return {
        host: 'smtp.gmail.com',
        port: 465,
        user: admin.gmail_user,
        pass: admin.gmail_app_pass,
        from: admin.gmail_user,
      };
    }
    if (process.env.SMTP_HOST) {
      return {
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
        from: process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@sftmgps.local',
      };
    }
    return null;
  }

  async sendEmailAlert(tenantId: string, subject: string, message: string, eventKey?: string) {
    const admin = await this.getSaasAdmin(tenantId);
    if (!admin.gmail_enabled || !admin.gmail_alerts_enabled) return { sent: false };
    if (eventKey && admin.whatsapp_events?.[eventKey] === false) return { sent: false };
    const to = admin.gmail_to || admin.gmail_user;
    if (!to) return { sent: false, reason: 'Email destinataire manquant' };
    const cfg = await this.getTenantSmtpConfig(tenantId);
    if (!cfg) return { sent: false, reason: 'Gmail SMTP non configuré' };
    try {
      await sendSmtpMail(cfg, to, subject, `${message}\n\n— SFTMGPS Enterprise Cloud`);
      return { sent: true, to };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'Erreur Gmail SMTP' };
    }
  }

  async testEmail(tenantId: string, dto: any) {
    const admin = await this.getSaasAdmin(tenantId);
    const to = String(dto?.to || admin.gmail_to || admin.gmail_user || '').trim();
    if (!to) throw new BadRequestException('Adresse email destinataire requise.');
    const cfg = await this.getTenantSmtpConfig(tenantId);
    if (!cfg) {
      return { sent: false, error: 'Activez Gmail et saisissez votre email + mot de passe d’application (16 caractères).' };
    }
    try {
      await sendSmtpMail(
        cfg,
        to,
        '✅ Test SFTMGPS 2027 — Gmail SMTP opérationnel',
        'Félicitations ! Votre passerelle Gmail gratuite SFTMGPS est connectée et prête à envoyer les rapports et alertes automatiques.',
      );
      return { sent: true, to };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'Erreur connexion Gmail SMTP' };
    }
  }

  async sendReportNowByEmail(tenantId: string, dto: any) {
    const admin = await this.getSaasAdmin(tenantId);
    const to = String(dto?.to || admin.gmail_to || admin.gmail_user || '').trim();
    if (!to) throw new BadRequestException('Configurez d’abord l’email destinataire Gmail.');
    const cfg = await this.getTenantSmtpConfig(tenantId);
    if (!cfg) throw new BadRequestException('Configurez d’abord Gmail dans la section WhatsApp & Email.');
    let vehicleId = dto?.vehicle_id;
    if (!vehicleId) {
      const v = await this.db.queryOne<{ id: string }>(
        `SELECT id FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL LIMIT 1`,
        [tenantId],
      );
      vehicleId = v?.id;
    }
    if (!vehicleId) throw new BadRequestException('Aucun véhicule disponible pour le rapport.');
    const reportType = dto?.report_type || 'general';
    const days = Number(dto?.days || 7);
    const rep = await this.getReport(tenantId, vehicleId, reportType, days, Number(dto?.speed_limit || 90), 5);
    const rows = rep?.rows || [];
    const csv = rows.length
      ? [
          Object.keys(rows[0]).join(','),
          ...rows.map((x: any) => Object.values(x).map((val) => `"${String(val ?? '')}"`).join(',')),
        ].join('\n')
      : 'Aucune donnée';
    await sendSmtpMail(
      cfg,
      to,
      `[SFTMGPS] Rapport ${reportType.toUpperCase()} (${days}j)`,
      `Veuillez trouver ci-joint votre rapport SFTMGPS (${reportType}, ${days} derniers jours).\nNombre de lignes : ${rows.length}`,
      `sftmgps-${reportType}-${days}j.csv`,
      csv,
    );
    return { sent: true, to, rowsCount: rows.length };
  }

  // ─── WhatsApp Instant Alerts (CallMeBot / Evolution / Meta / Webhook) ────
  async sendWhatsAppAlert(tenantId: string, message: string, overridePhone?: string, eventKey?: string) {
    if (eventKey && !overridePhone) {
      this.sendEmailAlert(tenantId, `[SFTMGPS Alerte] ${eventKey.toUpperCase()}`, message, eventKey).catch(() => {});
    }
    const admin = await this.getSaasAdmin(tenantId);
    const phone = (overridePhone || admin.whatsapp_phone || '').replace(/\s+/g, '');
    if (!admin.whatsapp_enabled && !overridePhone) {
      return { sent: false, reason: 'WhatsApp désactivé' };
    }
    if (eventKey && !overridePhone && admin.whatsapp_events?.[eventKey] === false) {
      return { sent: false, reason: `Événement WhatsApp "${eventKey}" désactivé` };
    }
    const apiUrl = admin.whatsapp_api_url;
    if (!apiUrl || !phone) {
      return { sent: false, reason: 'URL API WhatsApp ou numéro manquant' };
    }
    try {
      if (apiUrl.includes('{phone}') || apiUrl.includes('{message}')) {
        const finalUrl = apiUrl
          .replace('{phone}', encodeURIComponent(phone))
          .replace('{message}', encodeURIComponent(message));
        const r = await fetch(finalUrl, { method: 'GET' });
        return { sent: r.ok, status: r.status, phone };
      }

      // Support Evolution API (extract ?apikey= into header & normalize phone digits)
      const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      let targetUrl = apiUrl;
      let cleanDigits = phone.replace(/[^\d]/g, '');
      if (cleanDigits.startsWith('00')) cleanDigits = cleanDigits.slice(2);
      try {
        const parsed = new URL(apiUrl);
        const keyParam = parsed.searchParams.get('apikey') || parsed.searchParams.get('token');
        if (keyParam) {
          reqHeaders['apikey'] = keyParam;
          reqHeaders['Authorization'] = `Bearer ${keyParam}`;
          parsed.searchParams.delete('apikey');
          targetUrl = parsed.toString();
        }
      } catch {}

      const r = await fetch(targetUrl, {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          phone,
          number: cleanDigits || phone,
          text: message,
          message,
        }),
      });
      const respText = await r.text().catch(() => '');
      return { sent: r.ok, status: r.status, phone, detail: r.ok ? undefined : respText.slice(0, 180) };
    } catch (err: any) {
      return { sent: false, error: err?.message || 'Erreur WhatsApp', phone };
    }
  }

  async testWhatsApp(tenantId: string, dto: any) {
    return this.sendWhatsAppAlert(
      tenantId,
      dto.message || '✅ Test SFTMGPS 2027 : Alertes WhatsApp opérationnelles !',
      dto.phone,
    );
  }

  // ─── Legal Documents Vault (Assurance / Visite Technique / Vignette) ──────
  private async ensureDocumentsTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.vehicle_documents (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        vehicle_id UUID,
        driver_name VARCHAR(120),
        doc_type VARCHAR(50) NOT NULL,
        doc_number VARCHAR(100),
        expiry_date DATE NOT NULL,
        alert_days INT NOT NULL DEFAULT 30,
        notes TEXT,
        last_alert_level INT,
        cost NUMERIC(10,2) DEFAULT 0,
        issuer VARCHAR(120),
        file_data TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await this.db.query(`ALTER TABLE public.vehicle_documents ADD COLUMN IF NOT EXISTS cost NUMERIC(10,2) DEFAULT 0`).catch(() => {});
    await this.db.query(`ALTER TABLE public.vehicle_documents ADD COLUMN IF NOT EXISTS issuer VARCHAR(120)`).catch(() => {});
    await this.db.query(`ALTER TABLE public.vehicle_documents ADD COLUMN IF NOT EXISTS file_data TEXT`).catch(() => {});
  }

  async listDocuments(tenantId: string) {
    await this.ensureDocumentsTable();
    const { rows } = await this.db.query(
      `SELECT d.*, COALESCE(d.cost, 0)::float AS cost, v.name AS vehicle_name
       FROM public.vehicle_documents d
       LEFT JOIN public.vehicles v ON v.id = d.vehicle_id
       WHERE d.tenant_id = $1
       ORDER BY d.expiry_date ASC`,
      [tenantId],
    );
    return rows.map((d: any) => {
      const daysRemaining = Math.ceil((new Date(d.expiry_date).getTime() - Date.now()) / 86400000);
      const status =
        daysRemaining <= 0
          ? 'expired'
          : daysRemaining <= 7
            ? 'critical_7d'
            : daysRemaining <= 15
              ? 'warning_15d'
              : daysRemaining <= (d.alert_days || 30)
                ? 'soon_30d'
                : 'valid';
      return { ...d, daysRemaining, status };
    });
  }

  async createDocument(tenantId: string, dto: any) {
    if (!dto.doc_type || !dto.expiry_date) {
      throw new BadRequestException('Type de document et date d’expiration requis.');
    }
    await this.ensureDocumentsTable();
    return this.db.queryOne(
      `INSERT INTO public.vehicle_documents
         (tenant_id, vehicle_id, driver_name, doc_type, doc_number, expiry_date, alert_days, notes, cost, issuer, file_data)
       VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10, $11)
       RETURNING *, COALESCE(cost, 0)::float AS cost`,
      [
        tenantId,
        dto.vehicle_id || null,
        dto.driver_name || null,
        dto.doc_type,
        dto.doc_number || null,
        dto.expiry_date,
        Number(dto.alert_days || 30),
        dto.notes || null,
        dto.cost ? Number(dto.cost) : 0,
        dto.issuer || null,
        dto.file_data || null,
      ],
    );
  }

  async renewDocument(tenantId: string, id: string, dto: any) {
    await this.ensureDocumentsTable();
    const cur = await this.db.queryOne<any>(
      `SELECT * FROM public.vehicle_documents WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!cur) throw new NotFoundException('Document introuvable.');
    let nextDate = dto?.expiry_date;
    if (!nextDate) {
      const base = new Date(cur.expiry_date) > new Date() ? new Date(cur.expiry_date) : new Date();
      base.setFullYear(base.getFullYear() + 1);
      nextDate = base.toISOString().slice(0, 10);
    }
    return this.db.queryOne(
      `UPDATE public.vehicle_documents
       SET expiry_date = $1::date,
           doc_number = COALESCE($2, doc_number),
           cost = COALESCE($3, cost),
           last_alert_level = NULL
       WHERE id = $4 AND tenant_id = $5
       RETURNING *, COALESCE(cost, 0)::float AS cost`,
      [
        nextDate,
        dto?.doc_number || null,
        dto?.cost !== undefined && dto?.cost !== '' ? Number(dto.cost) : null,
        id,
        tenantId,
      ],
    );
  }

  async remindDocumentNow(tenantId: string, id: string) {
    const docs = await this.listDocuments(tenantId);
    const d = docs.find((x: any) => x.id === id);
    if (!d) throw new NotFoundException('Document introuvable.');
    const msg = `📄 RAPPEL DOCUMENT ${String(d.doc_type).toUpperCase()} (${d.vehicle_name || d.driver_name || 'Flotte'}) : ${
      d.daysRemaining <= 0 ? 'EXPIRÉ !' : `expire dans ${d.daysRemaining} jour(s)`
    } (${String(d.expiry_date).slice(0, 10)})${d.doc_number ? ` • N° ${d.doc_number}` : ''}.`;
    const wa = await this.sendWhatsAppAlert(tenantId, msg, undefined, 'documents');
    return { sent: wa.sent, message: msg, detail: wa };
  }

  async deleteDocument(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.vehicle_documents WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── Advanced Anti-Theft (Tow Detection, Jamming & Power-Cut Tamper + Auto-Immobilizer) ─
  async getAntiTheftConfig(tenantId: string) {
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const s = (t?.settings && typeof t.settings === 'object' ? t.settings : {}) as any;
    return {
      towAlertEnabled: s.antiTheft?.towAlertEnabled !== false,
      towDistanceM: Number(s.antiTheft?.towDistanceM || 50),
      nightImmobilizerEnabled: !!s.antiTheft?.nightImmobilizerEnabled,
      nightStartHour: Number(s.antiTheft?.nightStartHour ?? 22),
      nightEndHour: Number(s.antiTheft?.nightEndHour ?? 6),
      jammingTamperAlertEnabled: s.antiTheft?.jammingTamperAlertEnabled !== false,
      tamperAutoImmobilizer: !!s.antiTheft?.tamperAutoImmobilizer,
    };
  }

  async updateAntiTheftConfig(tenantId: string, dto: any) {
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const cur = (t?.settings && typeof t.settings === 'object' ? t.settings : {}) as any;
    const nextCfg = {
      towAlertEnabled: dto.towAlertEnabled !== undefined ? !!dto.towAlertEnabled : cur.antiTheft?.towAlertEnabled !== false,
      towDistanceM: Number(dto.towDistanceM || cur.antiTheft?.towDistanceM || 50),
      nightImmobilizerEnabled:
        dto.nightImmobilizerEnabled !== undefined ? !!dto.nightImmobilizerEnabled : !!cur.antiTheft?.nightImmobilizerEnabled,
      nightStartHour: Number(dto.nightStartHour ?? cur.antiTheft?.nightStartHour ?? 22),
      nightEndHour: Number(dto.nightEndHour ?? cur.antiTheft?.nightEndHour ?? 6),
      jammingTamperAlertEnabled:
        dto.jammingTamperAlertEnabled !== undefined
          ? !!dto.jammingTamperAlertEnabled
          : cur.antiTheft?.jammingTamperAlertEnabled !== false,
      tamperAutoImmobilizer:
        dto.tamperAutoImmobilizer !== undefined ? !!dto.tamperAutoImmobilizer : !!cur.antiTheft?.tamperAutoImmobilizer,
    };
    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [
      JSON.stringify({ ...cur, antiTheft: nextCfg }),
      tenantId,
    ]);
    return nextCfg;
  }

  async runAntiTheftCheck(tenantId: string) {
    const cfg = await this.getAntiTheftConfig(tenantId);
    const { rows: vehicles } = await this.db.query(
      `SELECT id, name FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );

    const events: any[] = [];
    const hour = new Date().getHours();
    const inNightWindow =
      cfg.nightStartHour > cfg.nightEndHour
        ? hour >= cfg.nightStartHour || hour < cfg.nightEndHour
        : hour >= cfg.nightStartHour && hour < cfg.nightEndHour;

    for (const v of vehicles) {
      const { rows: pts } = await this.db.query(
        `SELECT latitude::float AS lat, longitude::float AS lng, speed::float AS speed, ignition, attributes, timestamp
         FROM public.gps_telemetry
         WHERE vehicle_id = $1 AND timestamp >= now() - interval '20 minutes'
         ORDER BY timestamp DESC LIMIT 10`,
        [v.id],
      );
      if (pts.length < 1) continue;
      const latest = pts[0];
      const latestAttrs = (latest.attributes && typeof latest.attributes === 'object' ? latest.attributes : {}) as any;
      const prev = pts[pts.length - 1];
      const prevAttrs = (prev.attributes && typeof prev.attributes === 'object' ? prev.attributes : {}) as any;
      const distM =
        pts.length >= 2
          ? haversineKm(
              { ts: 0, lat: prev.lat, lng: prev.lng, speed: 0, ignition: false, fuel: null },
              { ts: 0, lat: latest.lat, lng: latest.lng, speed: 0, ignition: false, fuel: null },
            ) * 1000
          : 0;

      // 0. GPS Jamming & Power-Cut Tamper Detection
      if (cfg.jammingTamperAlertEnabled) {
        const powerCutDetected =
          latestAttrs.power_cut === true ||
          latestAttrs.tamper === true ||
          (latestAttrs.ext_voltage !== undefined && Number(latestAttrs.ext_voltage) < 5);
        const gsmDrop =
          prevAttrs.gsm_signal !== undefined &&
          latestAttrs.gsm_signal !== undefined &&
          Number(prevAttrs.gsm_signal) >= 2 &&
          Number(latestAttrs.gsm_signal) === 0;
        const jammingDetected = latestAttrs.jamming === true || latestAttrs.gsm_jamming === true || gsmDrop;

        if (powerCutDetected || jammingDetected) {
          const alertType = jammingDetected ? 'jamming_alert' : 'power_cut';
          const recentTamper = await this.db.queryOne(
            `SELECT id FROM public.alerts WHERE tenant_id = $1 AND vehicle_id = $2 AND type = $3 AND created_at >= now() - interval '15 minutes'`,
            [tenantId, v.id, alertType],
          );
          if (!recentTamper) {
            const msg = jammingDetected
              ? `📡 BROUILLAGE / CHUTE GSM DÉTECTÉE : ${v.name} subit une perte/brouillage signal suspect !`
              : `⚡ SABOTAGE ALIMENTATION (POWER CUT) : ${v.name} — câble boîtier GPS débranché ou batterie coupée !`;
            await this.db.query(
              `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
               VALUES ($1, $2, $3, 'critical', $4, now())`,
              [tenantId, v.id, alertType, msg],
            );
            this.sendWhatsAppAlert(tenantId, msg, undefined, 'tow').catch(() => {});
            this.dispatchWebhook(tenantId, alertType, { vehicle_id: v.id, vehicle_name: v.name, message: msg }).catch(() => {});
            events.push({ vehicle: v.name, type: alertType });

            if (cfg.tamperAutoImmobilizer) {
              await this.sendCommandTemplate(tenantId, {
                vehicle_id: v.id,
                command_type: 'auto_immobilize',
                command_payload: 'RELAY,1#',
              }).catch(() => {});
            }
          }
        }
      }

      if (pts.length < 2) continue;

      // 1. Tow Detection: ACC OFF + moved > towDistanceM (default 50m)
      if (cfg.towAlertEnabled && !latest.ignition && distM >= cfg.towDistanceM) {
        const recent = await this.db.queryOne(
          `SELECT id FROM public.alerts WHERE tenant_id = $1 AND vehicle_id = $2 AND type = 'tow_alert' AND created_at >= now() - interval '15 minutes'`,
          [tenantId, v.id],
        );
        if (!recent) {
          const msg = `🚨 REMORQUAGE DÉTECTÉ : ${v.name} s'est déplacé de ${Math.round(distM)}m avec contact ÉTEINT (ACC OFF) !`;
          await this.db.query(
            `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
             VALUES ($1, $2, 'tow_alert', 'critical', $3, now())`,
            [tenantId, v.id, msg],
          );
          this.sendWhatsAppAlert(tenantId, msg, undefined, 'tow').catch(() => {});
          events.push({ vehicle: v.name, type: 'tow_alert', distanceM: Math.round(distM) });
        }
      }

      // 2. Night Auto-Immobilizer: night window + moved + currently speed <= 1 km/h (safe cutoff!)
      if (cfg.nightImmobilizerEnabled && inNightWindow && distM >= 30 && latest.speed <= 1) {
        const recentCut = await this.db.queryOne(
          `SELECT id FROM public.command_logs WHERE tenant_id = $1 AND vehicle_id = $2 AND command_type = 'auto_immobilize' AND created_at >= now() - interval '30 minutes'`,
          [tenantId, v.id],
        );
        if (!recentCut) {
          await this.sendCommandTemplate(tenantId, {
            vehicle_id: v.id,
            command_type: 'auto_immobilize',
            command_payload: 'RELAY,1#',
          });
          const msg = `🔒 COUPURE AUTO NOCTURNE : ${v.name} immobilisé à l'arrêt (0 km/h) hors horaires autorisés.`;
          await this.db.query(
            `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
             VALUES ($1, $2, 'auto_immobilize', 'critical', $3, now())`,
            [tenantId, v.id, msg],
          );
          this.sendWhatsAppAlert(tenantId, msg, undefined, 'immobilizer').catch(() => {});
          events.push({ vehicle: v.name, type: 'auto_immobilize' });
        }
      }
    }
    return { checked: vehicles.length, events, inNightWindow };
  }

  private async checkAllTenantsDocumentsAndSecurity() {
    const { rows: tenants } = await this.db.query(`SELECT id FROM public.tenants`);
    for (const t of tenants) {
      // Document expiry checks (30, 15, 7 days)
      const docs = await this.listDocuments(t.id).catch(() => []);
      for (const d of docs) {
        const threshold = d.daysRemaining <= 7 ? 7 : d.daysRemaining <= 15 ? 15 : d.daysRemaining <= 30 ? 30 : null;
        if (threshold && d.last_alert_level !== threshold) {
          const msg = `📄 DOCUMENT ${d.doc_type.toUpperCase()} (${d.vehicle_name || d.driver_name || 'Flotte'}) : expire dans ${d.daysRemaining} jour(s) (${String(d.expiry_date).slice(0, 10)}).`;
          await this.db.query(
            `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
             VALUES ($1, $2, 'document_expiry', $3, $4, now())`,
            [t.id, d.vehicle_id || null, threshold <= 7 ? 'critical' : 'warning', msg],
          );
          await this.db.query(`UPDATE public.vehicle_documents SET last_alert_level = $1 WHERE id = $2`, [threshold, d.id]);
          this.sendWhatsAppAlert(t.id, msg, undefined, 'documents').catch(() => {});
        }
      }
      // Anti-theft Tow & Night Auto-Immobilizer check
      await this.runAntiTheftCheck(t.id).catch(() => {});

      // Cold-Chain temperature breach check (> alertDelayMin)
      await this.checkColdChainForTenant(t.id).catch(() => {});

      // ADAS / DMS camera fatigue & distraction check
      await this.checkAdasDmsFromTelemetry(t.id).catch(() => {});

      // GPSWOX+ Révision reminders & auto-renewals
      await this.checkRevisionsForTenant(t.id).catch(() => {});

      // Custom Alert Rules evaluation
      await this.evaluateAlertRulesForTenant(t.id).catch(() => {});

      // Maintenance overdue check (once per day per interval)
      const intervals = await this.listServiceIntervals(t.id).catch(() => []);
      const todayKey = new Date().toISOString().slice(0, 10);
      for (const iv of intervals) {
        if (iv.status === 'overdue') {
          const mk = `${todayKey}:${iv.id}`;
          if (!this.notifiedMaintKeys.has(mk)) {
            this.notifiedMaintKeys.add(mk);
            const msg = `🛠️ ENTRETIEN ÉCHU (${iv.vehicle_name}) : ${iv.name} — maintenance requise immédiatement.`;
            this.sendWhatsAppAlert(t.id, msg, undefined, 'maintenance').catch(() => {});
          }
        }
      }

      // Forward recent Geofence / Fuel / Overspeed alerts to WhatsApp
      const { rows: recentAlerts } = await this.db
        .query<any>(
          `SELECT a.id, a.type, a.message, v.name AS vehicle_name
           FROM public.alerts a
           LEFT JOIN public.vehicles v ON v.id = a.vehicle_id
           WHERE a.tenant_id = $1
             AND a.created_at >= now() - interval '90 seconds'
             AND a.type IN ('geofence_enter', 'geofence_exit', 'fuel_theft', 'fuel_drop', 'overspeed', 'offline')`,
          [t.id],
        )
        .catch(() => ({ rows: [] }));
      for (const a of recentAlerts) {
        if (this.notifiedWaAlertIds.has(a.id)) continue;
        this.notifiedWaAlertIds.add(a.id);
        if (this.notifiedWaAlertIds.size > 2000) this.notifiedWaAlertIds.clear();
        const eventKey =
          a.type === 'geofence_enter' || a.type === 'geofence_exit'
            ? 'geofence'
            : a.type === 'fuel_theft' || a.type === 'fuel_drop'
              ? 'fuel_theft'
              : 'radar';
        const prefix = eventKey === 'geofence' ? '📍 ZONE' : eventKey === 'fuel_theft' ? '⛽ CARBURANT' : '⚡ ALERTE';
        this.sendWhatsAppAlert(
          t.id,
          `${prefix} (${a.vehicle_name || 'Flotte'}) : ${a.message}`,
          undefined,
          eventKey,
        ).catch(() => {});
      }
    }
  }

  // ─── Live ETA & Digital Proof of Delivery (e-POD) ─────────────────────────
  private async ensureDeliveryPodsTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.delivery_pods (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        vehicle_id UUID,
        task_id UUID,
        recipient_name VARCHAR(150) NOT NULL,
        signature_data TEXT,
        photo_data TEXT,
        latitude DOUBLE PRECISION,
        longitude DOUBLE PRECISION,
        notes TEXT,
        delivered_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async listDeliveryPods(tenantId: string) {
    await this.ensureDeliveryPodsTable();
    const { rows } = await this.db.query(
      `SELECT p.*, v.name AS vehicle_name
       FROM public.delivery_pods p
       LEFT JOIN public.vehicles v ON v.id = p.vehicle_id
       WHERE p.tenant_id = $1
       ORDER BY p.delivered_at DESC LIMIT 60`,
      [tenantId],
    );
    return rows;
  }

  async createDeliveryPod(tenantId: string, dto: any) {
    if (!dto.recipient_name) throw new BadRequestException('Nom du destinataire requis.');
    await this.ensureDeliveryPodsTable();
    const created = await this.db.queryOne<any>(
      `INSERT INTO public.delivery_pods
         (tenant_id, vehicle_id, task_id, recipient_name, signature_data, photo_data, latitude, longitude, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id || null,
        dto.task_id || null,
        dto.recipient_name,
        dto.signature_data || null,
        dto.photo_data || null,
        dto.latitude !== undefined && dto.latitude !== '' && dto.latitude !== null ? Number(dto.latitude) : null,
        dto.longitude !== undefined && dto.longitude !== '' && dto.longitude !== null ? Number(dto.longitude) : null,
        dto.notes || null,
      ],
    );

    let vehicleName: string | null = null;
    if (created?.vehicle_id) {
      const v = await this.db.queryOne<{ name: string }>(
        `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
        [created.vehicle_id],
      );
      vehicleName = v?.name || null;
    }

    // Auto-complete linked mission & broadcast real-time task update
    if (dto.task_id) {
      const updatedTask = await this.db
        .queryOne<any>(
          `UPDATE public.fleet_tasks
           SET status = 'completed'
           WHERE id = $1 AND tenant_id = $2
           RETURNING *, delivery_lat::float AS delivery_lat, delivery_lng::float AS delivery_lng`,
          [dto.task_id, tenantId],
        )
        .catch(() => null);
      if (updatedTask) {
        this.telemetryGateway?.broadcastTask(tenantId, { ...updatedTask, vehicle_name: vehicleName });
      }
    }

    const enriched = { ...created, vehicle_name: vehicleName };
    this.telemetryGateway?.broadcastEpod(tenantId, enriched);

    this.sendWhatsAppAlert(
      tenantId,
      `📦 LIVRAISON e-POD SIGNÉE : ${dto.recipient_name}${vehicleName ? ` (${vehicleName})` : ''}${
        dto.notes ? ` — ${String(dto.notes).slice(0, 100)}` : ''
      }`,
      undefined,
      'epod',
    ).catch(() => {});

    return enriched;
  }

  async deleteDeliveryPod(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.delivery_pods WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async computeLiveEta(tenantId: string, vehicleId: string, destLat: number, destLng: number) {
    const latest = await this.db.queryOne<{ lat: number; lng: number; speed: number; vehicle_name: string }>(
      `SELECT t.latitude::float AS lat, t.longitude::float AS lng, t.speed::float AS speed, v.name AS vehicle_name
       FROM public.gps_telemetry t
       JOIN public.vehicles v ON v.id = t.vehicle_id
       WHERE t.vehicle_id = $1 AND v.tenant_id = $2
       ORDER BY t.timestamp DESC LIMIT 1`,
      [vehicleId, tenantId],
    );
    if (!latest) return { available: false, distanceKm: 0, etaMinutes: 0 };
    const distKm =
      haversineKm(
        { ts: 0, lat: latest.lat, lng: latest.lng, speed: 0, ignition: false, fuel: null },
        { ts: 0, lat: destLat, lng: destLng, speed: 0, ignition: false, fuel: null },
      ) * 1.18; // road factor
    const effectiveSpeed = Math.max(35, latest.speed || 45);
    const etaMinutes = Math.max(1, Math.round((distKm / effectiveSpeed) * 60));
    const arrivalTimeIso = new Date(Date.now() + etaMinutes * 60_000).toISOString();
    return {
      available: true,
      vehicleName: latest.vehicle_name,
      vehicleLat: latest.lat,
      vehicleLng: latest.lng,
      distanceKm: Math.round(distKm * 10) / 10,
      etaMinutes,
      arrivalTimeIso,
      currentSpeed: Math.round(latest.speed || 0),
    };
  }

  // ─── Cloud Route Archive & PostgreSQL Pruning ─────────────────────────────
  async getArchiveStatus(tenantId: string) {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.telemetry_archive_runs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        older_than_days INT NOT NULL,
        deleted_points INT NOT NULL DEFAULT 0,
        archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    const cnt = await this.db.queryOne<{ cnt: string }>(
      `SELECT COUNT(*) AS cnt
       FROM public.gps_telemetry t
       JOIN public.vehicles v ON v.id = t.vehicle_id
       WHERE v.tenant_id = $1`,
      [tenantId],
    );
    const { rows: runs } = await this.db.query(
      `SELECT * FROM public.telemetry_archive_runs WHERE tenant_id = $1 ORDER BY archived_at DESC LIMIT 20`,
      [tenantId],
    );
    return { totalPoints: Number(cnt?.cnt || 0), runs };
  }

  async runCloudArchive(tenantId: string, olderThanDays: number) {
    const days = Math.max(7, Math.min(3650, Number(olderThanDays || 90)));
    const del = await this.db.query(
      `DELETE FROM public.gps_telemetry t
       USING public.vehicles v
       WHERE t.vehicle_id = v.id
         AND v.tenant_id = $1
         AND t.timestamp < now() - ($2 || ' days')::interval`,
      [tenantId, String(days)],
    );
    const deletedPoints = del.rowCount || 0;
    const run = await this.db.queryOne(
      `INSERT INTO public.telemetry_archive_runs (tenant_id, older_than_days, deleted_points)
       VALUES ($1, $2, $3) RETURNING *`,
      [tenantId, days, deletedPoints],
    );
    return { deletedPoints, run };
  }

  // ─── Driver PWA: SOS Panic Alert & Live Mobile Phone GPS Tracker ──────────
  async driverSos(tenantId: string, userId: string, dto: any) {
    const access = await this.getMyVehicleAccess(tenantId, userId);
    const vehicleId = access?.vehicle_id || dto?.vehicle_id || null;
    const driverName =
      [access?.first_name, access?.last_name].filter(Boolean).join(' ').trim() ||
      access?.email ||
      'Chauffeur';
    let vehicleLabel = access?.vehicle_name || '';
    if (!vehicleLabel && vehicleId) {
      const v = await this.db.queryOne<{ name: string }>(
        `SELECT name FROM public.vehicles WHERE id = $1 AND tenant_id = $2`,
        [vehicleId, tenantId],
      );
      vehicleLabel = v?.name || '';
    }

    const lat = dto?.latitude != null ? Number(dto.latitude) : null;
    const lng = dto?.longitude != null ? Number(dto.longitude) : null;
    const hasCoords = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);
    const coordsText = hasCoords ? ` [GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}]` : '';
    const note = dto?.message ? ` — ${String(dto.message).slice(0, 180)}` : '';
    const msg = `🆘 SOS URGENCE CHAUFFEUR : ${driverName}${vehicleLabel ? ` (${vehicleLabel})` : ''}${note}${coordsText}`;

    const alert = hasCoords
      ? await this.db.queryOne(
          `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp, geom)
           VALUES ($1, $2, 'sos_driver', 'critical', $3, now(), ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography)
           RETURNING *`,
          [tenantId, vehicleId, msg, lng, lat],
        )
      : await this.db.queryOne(
          `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
           VALUES ($1, $2, 'sos_driver', 'critical', $3, now())
           RETURNING *`,
          [tenantId, vehicleId, msg],
        );

    this.sendWhatsAppAlert(tenantId, msg, undefined, 'sos').catch(() => {});
    return { sent: true, alert };
  }

  async driverMobileGps(tenantId: string, userId: string, dto: any) {
    const access = await this.getMyVehicleAccess(tenantId, userId);
    const vehicleId = access?.vehicle_id || dto?.vehicle_id;
    if (!vehicleId) {
      throw new BadRequestException('Aucun véhicule assigné à ce compte chauffeur.');
    }

    const v = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM public.vehicles WHERE id = $1 AND tenant_id = $2`,
      [vehicleId, tenantId],
    );
    if (!v) {
      throw new NotFoundException('Véhicule introuvable.');
    }

    const lat = Number(dto?.latitude);
    const lng = Number(dto?.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      throw new BadRequestException('Coordonnées GPS invalides.');
    }
    const speedKmh = Math.max(0, Math.min(260, Number(dto?.speed || 0)));
    const course = dto?.course != null && !Number.isNaN(Number(dto.course)) ? Number(dto.course) : 0;
    const battery = dto?.battery_level != null ? Number(dto.battery_level) : null;

    const dev = await this.db.queryOne<{ imei: string }>(
      `SELECT imei FROM public.gps_devices WHERE vehicle_id = $1 LIMIT 1`,
      [vehicleId],
    );
    const imei = (dev?.imei || `MOB-${String(vehicleId).replace(/-/g, '').slice(0, 15)}`).slice(0, 20);

    await this.db.query(
      `INSERT INTO public.gps_telemetry
         (vehicle_id, imei, timestamp, latitude, longitude, speed, course, satellites, ignition, geom, attributes)
       VALUES
         ($1, $2, now(), $3, $4, $5, $6, 12, TRUE,
          ST_SetSRID(ST_MakePoint($4, $3), 4326)::geography,
          $7::jsonb)`,
      [
        vehicleId,
        imei,
        lat,
        lng,
        speedKmh,
        course,
        JSON.stringify({
          source: 'driver_pwa',
          accuracy: dto?.accuracy ?? null,
          batteryLevel: battery,
        }),
      ],
    );

    return { recorded: true, vehicle_id: vehicleId, speed: speedKmh, timestamp: new Date().toISOString() };
  }

  // ─── 1. Live Dashcam (JT1078 / RTSP / HLS / MJPEG) Config ────────────────
  private async ensureCamerasTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.vehicle_cameras (
        vehicle_id UUID PRIMARY KEY,
        tenant_id UUID NOT NULL,
        protocol VARCHAR(30) NOT NULL DEFAULT 'JT1078',
        camera_imei VARCHAR(40),
        stream_url_ch1 TEXT,
        stream_url_ch2 TEXT,
        stream_url_ch3 TEXT,
        stream_url_ch4 TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async getVehicleCamera(tenantId: string, vehicleId: string) {
    await this.ensureCamerasTable();
    const row = await this.db.queryOne(
      `SELECT * FROM public.vehicle_cameras WHERE vehicle_id = $1 AND tenant_id = $2`,
      [vehicleId, tenantId],
    );
    return (
      row || {
        vehicle_id: vehicleId,
        protocol: 'JT1078',
        camera_imei: '',
        stream_url_ch1: '',
        stream_url_ch2: '',
        stream_url_ch3: '',
        stream_url_ch4: '',
      }
    );
  }

  async upsertVehicleCamera(tenantId: string, dto: any) {
    if (!dto?.vehicle_id) throw new BadRequestException('Véhicule requis.');
    await this.ensureCamerasTable();
    return this.db.queryOne(
      `INSERT INTO public.vehicle_cameras
         (vehicle_id, tenant_id, protocol, camera_imei, stream_url_ch1, stream_url_ch2, stream_url_ch3, stream_url_ch4, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
       ON CONFLICT (vehicle_id) DO UPDATE SET
         protocol = EXCLUDED.protocol,
         camera_imei = EXCLUDED.camera_imei,
         stream_url_ch1 = EXCLUDED.stream_url_ch1,
         stream_url_ch2 = EXCLUDED.stream_url_ch2,
         stream_url_ch3 = EXCLUDED.stream_url_ch3,
         stream_url_ch4 = EXCLUDED.stream_url_ch4,
         updated_at = now()
       RETURNING *`,
      [
        dto.vehicle_id,
        tenantId,
        dto.protocol || 'JT1078',
        dto.camera_imei || null,
        dto.stream_url_ch1 || null,
        dto.stream_url_ch2 || null,
        dto.stream_url_ch3 || null,
        dto.stream_url_ch4 || null,
      ],
    );
  }

  // ─── 2. Optional Driver QR Code Check-in Inside Truck ────────────────────
  private async ensureVehicleQrTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.vehicle_qr_tokens (
        vehicle_id UUID PRIMARY KEY,
        tenant_id UUID NOT NULL,
        qr_token VARCHAR(64) UNIQUE NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async getOrCreateVehicleQr(tenantId: string, vehicleId: string) {
    await this.ensureVehicleQrTable();
    const veh = await this.db.queryOne<any>(
      `SELECT id, name, license_plate FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [vehicleId, tenantId],
    );
    if (!veh) throw new NotFoundException('Véhicule introuvable.');
    let row = await this.db.queryOne<{ qr_token: string }>(
      `SELECT qr_token FROM public.vehicle_qr_tokens WHERE vehicle_id = $1 AND tenant_id = $2`,
      [vehicleId, tenantId],
    );
    if (!row) {
      const token = `SFTM-${randomBytes(8).toString('hex').toUpperCase()}`;
      row = await this.db.queryOne<{ qr_token: string }>(
        `INSERT INTO public.vehicle_qr_tokens (vehicle_id, tenant_id, qr_token) VALUES ($1, $2, $3) RETURNING qr_token`,
        [vehicleId, tenantId, token],
      );
    }
    return {
      vehicle_id: veh.id,
      vehicle_name: veh.name,
      license_plate: veh.license_plate,
      qr_token: row?.qr_token,
    };
  }

  async driverQrCheckin(tenantId: string, userId: string, qrToken: string) {
    if (!qrToken) throw new BadRequestException('Code QR requis.');
    await this.ensureVehicleQrTable();
    await this.ensureUserVehicleTable();
    const cleanToken = String(qrToken).trim();
    const match = await this.db.queryOne<{ vehicle_id: string }>(
      `SELECT vehicle_id FROM public.vehicle_qr_tokens WHERE qr_token = $1 AND tenant_id = $2`,
      [cleanToken, tenantId],
    );
    if (!match) throw new NotFoundException('QR Code véhicule invalide ou expiré.');

    const veh = await this.db.queryOne<any>(
      `SELECT id, name, license_plate FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [match.vehicle_id, tenantId],
    );
    if (!veh) throw new NotFoundException('Véhicule introuvable.');

    // Update driver's active vehicle link
    await this.db.query(`DELETE FROM public.user_vehicle_access WHERE user_id = $1 AND tenant_id = $2`, [
      userId,
      tenantId,
    ]);
    await this.db.query(
      `INSERT INTO public.user_vehicle_access (tenant_id, user_id, vehicle_id) VALUES ($1, $2, $3)`,
      [tenantId, userId, veh.id],
    );

    const prof = await this.db.queryOne<{ first_name: string; last_name: string }>(
      `SELECT first_name, last_name FROM public.profiles WHERE id = $1`,
      [userId],
    );
    const driverName = [prof?.first_name, prof?.last_name].filter(Boolean).join(' ').trim() || 'Chauffeur';
    await this.db.query(
      `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
       VALUES ($1, $2, 'qr_checkin', 'info', $3, now())`,
      [tenantId, veh.id, `🪪 Prise en main QR : ${driverName} a scanné ${veh.name} (${veh.license_plate || ''})`],
    );

    return {
      checked_in: true,
      vehicle_id: veh.id,
      vehicle_name: veh.name,
      license_plate: veh.license_plate,
    };
  }

  // ─── 3. AI Fuel Theft & Idle Waste Audit ─────────────────────────────────
  async getAiFuelAudit(tenantId: string, days = 14) {
    const { rows: vehicles } = await this.db.query<any>(
      `SELECT id, name, type, license_plate FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
      [tenantId],
    );
    const FUEL_PRICE_MAD = 13.5;
    const items: any[] = [];
    let totalWastedLiters = 0;
    let totalWastedMad = 0;
    let totalIdleMinutes = 0;
    let totalTheftEvents = 0;

    for (const v of vehicles) {
      const pts = await this.loadPoints(tenantId, v.id, days);
      const isHeavy = v.type === 'truck' || v.type === 'heavy_machinery';
      const idleRateLh = isHeavy ? 3.2 : 1.6;

      let idleMs = 0;
      let totalKm = 0;
      let dropsCount = 0;
      let suspectedStolenLiters = 0;

      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const dt = Math.min(b.ts - a.ts, 10 * 60_000);
        if (dt <= 0) continue;
        totalKm += haversineKm(a, b);
        if (b.ignition && b.speed <= 2) {
          idleMs += dt;
        }
        if (a.fuel !== null && b.fuel !== null && b.speed <= 3) {
          const drop = a.fuel - b.fuel;
          if (drop >= 8) {
            dropsCount++;
            suspectedStolenLiters += drop;
          }
        }
      }

      const idleMinutes = Math.round(idleMs / 60_000);
      const idleWastedLiters = Math.round(((idleMinutes / 60) * idleRateLh) * 10) / 10;
      const totalVehicleWasteL = Math.round((idleWastedLiters + suspectedStolenLiters) * 10) / 10;
      const wastedMad = Math.round(totalVehicleWasteL * FUEL_PRICE_MAD);

      totalIdleMinutes += idleMinutes;
      totalWastedLiters += totalVehicleWasteL;
      totalWastedMad += wastedMad;
      totalTheftEvents += dropsCount;

      let risk: 'low' | 'medium' | 'high' = 'low';
      let recommendation = 'Consommation et temps de ralenti maîtrisés.';
      if (dropsCount > 0) {
        risk = 'high';
        recommendation = `🚨 ${dropsCount} chute(s) suspecte(s) (~${Math.round(suspectedStolenLiters)} L) à l'arrêt : vérifiez le réservoir !`;
      } else if (idleMinutes > 180) {
        risk = 'medium';
        recommendation = `⚠️ Ralenti excessif (${Math.round(idleMinutes / 60)}h moteur ON à 0 km/h) : sensibilisez le chauffeur à couper le contact.`;
      }

      items.push({
        vehicle_id: v.id,
        vehicle_name: v.name,
        license_plate: v.license_plate,
        distanceKm: Math.round(totalKm * 10) / 10,
        idleMinutes,
        idleWastedLiters,
        dropsCount,
        suspectedStolenLiters: Math.round(suspectedStolenLiters * 10) / 10,
        totalWastedLiters: totalVehicleWasteL,
        wastedMad,
        risk,
        recommendation,
      });
    }

    items.sort((a, b) => b.wastedMad - a.wastedMad);
    return {
      days,
      fuelPriceMad: FUEL_PRICE_MAD,
      totalIdleMinutes,
      totalWastedLiters: Math.round(totalWastedLiters * 10) / 10,
      totalWastedMad,
      totalTheftEvents,
      vehicles: items,
    };
  }

  // ─── 4. Trip Profitability & Autoroute Jawaz Calculator (Trip P&L) ────────
  private async ensureTripPnlTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.trip_financials (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tenant_id UUID NOT NULL,
        vehicle_id UUID,
        task_id UUID,
        title VARCHAR(180) NOT NULL,
        distance_km NUMERIC(10,2) NOT NULL DEFAULT 0,
        revenue_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        fuel_cost_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        jawaz_toll_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        driver_allowance_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        maintenance_cost_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        net_profit_mad NUMERIC(12,2) NOT NULL DEFAULT 0,
        margin_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
        include_jawaz BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async listTripPnl(tenantId: string) {
    await this.ensureTripPnlTable();
    const { rows } = await this.db.query(
      `SELECT f.*,
              f.distance_km::float AS distance_km,
              f.revenue_mad::float AS revenue_mad,
              f.fuel_cost_mad::float AS fuel_cost_mad,
              f.jawaz_toll_mad::float AS jawaz_toll_mad,
              f.driver_allowance_mad::float AS driver_allowance_mad,
              f.maintenance_cost_mad::float AS maintenance_cost_mad,
              f.net_profit_mad::float AS net_profit_mad,
              f.margin_pct::float AS margin_pct,
              v.name AS vehicle_name
       FROM public.trip_financials f
       LEFT JOIN public.vehicles v ON v.id = f.vehicle_id
       WHERE f.tenant_id = $1
       ORDER BY f.created_at DESC LIMIT 60`,
      [tenantId],
    );
    const totalRevenue = rows.reduce((s: number, r: any) => s + Number(r.revenue_mad || 0), 0);
    const totalNetProfit = rows.reduce((s: number, r: any) => s + Number(r.net_profit_mad || 0), 0);
    const totalJawaz = rows.reduce((s: number, r: any) => s + Number(r.jawaz_toll_mad || 0), 0);
    return {
      totalRevenue: Math.round(totalRevenue),
      totalNetProfit: Math.round(totalNetProfit),
      totalJawaz: Math.round(totalJawaz),
      avgMarginPct: totalRevenue > 0 ? Math.round((totalNetProfit / totalRevenue) * 1000) / 10 : 0,
      trips: rows,
    };
  }

  async createTripPnl(tenantId: string, dto: any) {
    if (!dto?.title) throw new BadRequestException('Titre du trajet requis.');
    await this.ensureTripPnlTable();
    const dist = Math.max(0, Number(dto.distance_km || 0));
    const revenue = Math.max(0, Number(dto.revenue_mad || 0));
    const avgL100 = Number(dto.consumption_l100 || 18);
    const fuelPrice = Number(dto.fuel_price_mad || 13.5);
    const fuelCost =
      dto.fuel_cost_mad !== undefined && dto.fuel_cost_mad !== ''
        ? Number(dto.fuel_cost_mad)
        : Math.round((dist * (avgL100 / 100) * fuelPrice) * 100) / 100;
    const includeJawaz = dto.include_jawaz !== false;
    const jawazToll =
      dto.jawaz_toll_mad !== undefined && dto.jawaz_toll_mad !== ''
        ? Number(dto.jawaz_toll_mad)
        : includeJawaz
          ? Math.round(dist * 0.45 * 100) / 100
          : 0;
    const driverAllow = Number(dto.driver_allowance_mad || 0);
    const maintCost =
      dto.maintenance_cost_mad !== undefined && dto.maintenance_cost_mad !== ''
        ? Number(dto.maintenance_cost_mad)
        : Math.round(dist * 0.35 * 100) / 100;

    const totalCost = fuelCost + jawazToll + driverAllow + maintCost;
    const netProfit = Math.round((revenue - totalCost) * 100) / 100;
    const marginPct = revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;

    return this.db.queryOne(
      `INSERT INTO public.trip_financials
         (tenant_id, vehicle_id, task_id, title, distance_km, revenue_mad, fuel_cost_mad, jawaz_toll_mad, driver_allowance_mad, maintenance_cost_mad, net_profit_mad, margin_pct, include_jawaz)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id || null,
        dto.task_id || null,
        dto.title,
        dist,
        revenue,
        fuelCost,
        jawazToll,
        driverAllow,
        maintCost,
        netProfit,
        marginPct,
        includeJawaz,
      ],
    );
  }

  async deleteTripPnl(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.trip_financials WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 16. COLD-CHAIN MONITORING & ALERTS (Temperature Curve + >5 min Breach)
  // ═══════════════════════════════════════════════════════════════════════════

  private extractTempFromAttributes(attrs: any): number | null {
    if (!attrs || typeof attrs !== 'object') return null;
    const raw = attrs.temp ?? attrs.temperature ?? attrs.temp1 ?? attrs.ble_temp;
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Number(n.toFixed(1)) : null;
  }

  async getColdChainConfig(tenantId: string) {
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const cc = (t?.settings && typeof t.settings === 'object' ? t.settings.coldChain : null) || {};
    return {
      enabled: cc.enabled !== false,
      minTempC: Number.isFinite(Number(cc.minTempC)) ? Number(cc.minTempC) : -20,
      maxTempC: Number.isFinite(Number(cc.maxTempC)) ? Number(cc.maxTempC) : 8,
      alertDelayMin: Number.isFinite(Number(cc.alertDelayMin)) ? Math.max(1, Number(cc.alertDelayMin)) : 5,
    };
  }

  async updateColdChainConfig(tenantId: string, dto: any) {
    const cur = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const settings = (cur?.settings && typeof cur.settings === 'object' ? { ...cur.settings } : {}) as any;
    settings.coldChain = {
      enabled: dto?.enabled !== false,
      minTempC: Number.isFinite(Number(dto?.minTempC)) ? Number(dto.minTempC) : -20,
      maxTempC: Number.isFinite(Number(dto?.maxTempC)) ? Number(dto.maxTempC) : 8,
      alertDelayMin: Number.isFinite(Number(dto?.alertDelayMin)) ? Math.max(1, Number(dto.alertDelayMin)) : 5,
    };
    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [
      JSON.stringify(settings),
      tenantId,
    ]);
    return settings.coldChain;
  }

  async getColdChainData(tenantId: string, vehicleId?: string, hours = 24) {
    const cfg = await this.getColdChainConfig(tenantId);
    const hrs = Math.min(168, Math.max(1, Number(hours) || 24));
    const { rows: vehicles } = await this.db.query<any>(
      `SELECT id, name, license_plate AS plate_number, license_plate, status AS current_status
       FROM public.vehicles
       WHERE tenant_id = $1 AND deleted_at IS NULL
       ORDER BY name ASC`,
      [tenantId],
    );

    const tenantVehIds = vehicles.map((v: any) => v.id);
    let selectedVehicleId = vehicleId && tenantVehIds.includes(vehicleId) ? vehicleId : '';
    if (!selectedVehicleId && tenantVehIds.length) {
      const withTemp = await this.db
        .queryOne<{ vehicle_id: string }>(
          `SELECT vehicle_id
           FROM public.gps_telemetry
           WHERE vehicle_id = ANY($1::uuid[])
             AND (attributes ? 'temp' OR attributes ? 'temperature' OR attributes ? 'temp1' OR attributes ? 'ble_temp')
           ORDER BY timestamp DESC
           LIMIT 1`,
          [tenantVehIds],
        )
        .catch(() => null);
      selectedVehicleId = withTemp?.vehicle_id || tenantVehIds[0];
    }

    let points: Array<{ time: string; tempC: number; breach: boolean }> = [];
    if (selectedVehicleId) {
      const { rows } = await this.db.query<any>(
        `SELECT timestamp, attributes
         FROM public.gps_telemetry
         WHERE vehicle_id = $1
           AND timestamp >= now() - ($2::int * interval '1 hour')
           AND (attributes ? 'temp' OR attributes ? 'temperature' OR attributes ? 'temp1' OR attributes ? 'ble_temp')
         ORDER BY timestamp ASC
         LIMIT 600`,
        [selectedVehicleId, hrs],
      );
      points = rows
        .map((r: any) => {
          const tempC = this.extractTempFromAttributes(r.attributes);
          if (tempC === null) return null;
          return {
            time: new Date(r.timestamp).toISOString(),
            tempC,
            breach: tempC > cfg.maxTempC || tempC < cfg.minTempC,
          };
        })
        .filter(Boolean) as Array<{ time: string; tempC: number; breach: boolean }>;
    }

    const temps = points.map((p) => p.tempC);
    const currentTempC = temps.length ? temps[temps.length - 1] : null;
    const minObserved = temps.length ? Math.min(...temps) : null;
    const maxObserved = temps.length ? Math.max(...temps) : null;
    const avgObserved = temps.length
      ? Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1))
      : null;
    const breachCount = points.filter((p) => p.breach).length;

    const { rows: recentAlerts } = await this.db
      .query<any>(
        `SELECT a.id, a.vehicle_id, v.name AS vehicle_name, a.message, a.created_at
         FROM public.alerts a
         LEFT JOIN public.vehicles v ON v.id = a.vehicle_id
         WHERE a.tenant_id = $1 AND a.type = 'cold_chain_breach'
         ORDER BY a.created_at DESC
         LIMIT 10`,
        [tenantId],
      )
      .catch(() => ({ rows: [] }));

    return {
      config: cfg,
      vehicles,
      selectedVehicleId,
      hours: hrs,
      points,
      stats: {
        currentTempC,
        minObserved,
        maxObserved,
        avgObserved,
        breachCount,
        inBreachNow:
          currentTempC !== null && (currentTempC > cfg.maxTempC || currentTempC < cfg.minTempC),
      },
      recentAlerts,
    };
  }

  async checkColdChainForTenant(tenantId: string) {
    const cfg = await this.getColdChainConfig(tenantId);
    if (!cfg.enabled) return;

    const lookbackMin = Math.max(cfg.alertDelayMin + 10, 20);
    const { rows: vehicles } = await this.db.query<any>(
      `SELECT DISTINCT v.id, v.name
       FROM public.vehicles v
       JOIN public.gps_telemetry t ON t.vehicle_id = v.id
       WHERE v.tenant_id = $1 AND v.deleted_at IS NULL
         AND t.timestamp >= now() - ($2::int * interval '1 minute')
         AND (t.attributes ? 'temp' OR t.attributes ? 'temperature' OR t.attributes ? 'temp1' OR t.attributes ? 'ble_temp')`,
      [tenantId, lookbackMin],
    );

    for (const v of vehicles) {
      const { rows } = await this.db.query<any>(
        `SELECT timestamp, attributes
         FROM public.gps_telemetry
         WHERE tenant_id = $1 AND vehicle_id = $2
           AND timestamp >= now() - ($3::int * interval '1 minute')
           AND (attributes ? 'temp' OR attributes ? 'temperature' OR attributes ? 'temp1' OR attributes ? 'ble_temp')
         ORDER BY timestamp DESC
         LIMIT 60`,
        [tenantId, v.id, lookbackMin],
      );
      if (!rows.length) continue;

      const readings = rows
        .map((r: any) => ({
          ts: new Date(r.timestamp).getTime(),
          tempC: this.extractTempFromAttributes(r.attributes),
        }))
        .filter((r) => r.tempC !== null) as Array<{ ts: number; tempC: number }>;

      if (!readings.length) continue;
      const latest = readings[0];
      const isOut = (t: number) => t > cfg.maxTempC || t < cfg.minTempC;
      if (!isOut(latest.tempC)) continue;

      // Find continuous breach duration from latest reading backwards
      let earliestBreachTs = latest.ts;
      for (const r of readings) {
        if (isOut(r.tempC)) {
          earliestBreachTs = r.ts;
        } else {
          break;
        }
      }
      const breachDurationMin = (latest.ts - earliestBreachTs) / 60000;
      if (breachDurationMin < cfg.alertDelayMin) continue;

      const existing = await this.db.queryOne<any>(
        `SELECT id FROM public.alerts
         WHERE tenant_id = $1 AND vehicle_id = $2 AND type = 'cold_chain_breach'
           AND created_at >= now() - interval '30 minutes'
         LIMIT 1`,
        [tenantId, v.id],
      );
      if (existing) continue;

      const direction = latest.tempC > cfg.maxTempC ? 'HAUSSE ANORMALE' : 'BAISSE ANORMALE';
      const msg = `❄️ ALERTE CHAÎNE DU FROID (${v.name}) : ${direction} à ${latest.tempC}°C (seuil ${cfg.minTempC}°C .. ${cfg.maxTempC}°C) pendant ${Math.round(breachDurationMin)} min !`;
      await this.db.query(
        `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
         VALUES ($1, $2, 'cold_chain_breach', 'critical', $3, now())`,
        [tenantId, v.id, msg],
      );
      await this.sendWhatsAppAlert(tenantId, msg, undefined, 'cold_chain').catch(() => {});
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 17. CLIENT LOGISTICS PORTAL (/portal/[token]) + WEBHOOK API (HMAC-SHA256)
  // ═══════════════════════════════════════════════════════════════════════════

  private async ensureClientPortalsTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.client_portals (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        client_name TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        vehicle_ids JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);
  }

  async getWebhookConfig(tenantId: string) {
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const w = (t?.settings && typeof t.settings === 'object' ? t.settings.webhook : null) || {};
    return {
      enabled: !!w.enabled,
      url: String(w.url || ''),
      secret: String(w.secret || ''),
      events: Array.isArray(w.events) ? w.events : ['epod_signed', 'mission_updated', 'power_cut', 'jamming_alert'],
    };
  }

  async updateWebhookConfig(tenantId: string, dto: any) {
    const cur = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const settings = (cur?.settings && typeof cur.settings === 'object' ? { ...cur.settings } : {}) as any;
    settings.webhook = {
      enabled: !!dto?.enabled,
      url: String(dto?.url || '').trim(),
      secret: String(dto?.secret || '').trim(),
      events: Array.isArray(dto?.events)
        ? dto.events
        : ['epod_signed', 'mission_updated', 'power_cut', 'jamming_alert'],
    };
    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [
      JSON.stringify(settings),
      tenantId,
    ]);
    return settings.webhook;
  }

  private isBlockedWebhookUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return true;
      const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (
        host === 'localhost' ||
        host === '0.0.0.0' ||
        host === '::1' ||
        host === 'metadata.google.internal' ||
        host.endsWith('.local') ||
        host.endsWith('.internal')
      ) {
        return true;
      }
      const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (ipv4) {
        const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
        if (
          a === 10 ||
          a === 127 ||
          a === 0 ||
          (a === 169 && b === 254) ||
          (a === 172 && b >= 16 && b <= 31) ||
          (a === 192 && b === 168)
        ) {
          return true;
        }
      }
      if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
        return true;
      }
      return false;
    } catch {
      return true;
    }
  }

  async dispatchWebhook(tenantId: string, event: string, data: any) {
    const cfg = await this.getWebhookConfig(tenantId);
    if (!cfg.enabled || !cfg.url) return { sent: false, reason: 'disabled' };
    if (this.isBlockedWebhookUrl(cfg.url)) {
      return { sent: false, reason: 'blocked_ssrf_url' };
    }
    if (cfg.events.length && !cfg.events.includes(event) && event !== 'webhook_test') {
      return { sent: false, reason: 'event_filtered' };
    }
    const payload = JSON.stringify({ event, timestamp: new Date().toISOString(), tenant_id: tenantId, data });
    const signature = cfg.secret ? createHmac('sha256', cfg.secret).update(payload).digest('hex') : '';
    try {
      const resp = await fetch(cfg.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(signature ? { 'X-SFTM-Signature': `sha256=${signature}` } : {}),
        },
        body: payload,
        signal: AbortSignal.timeout(8000),
      });
      return { sent: resp.ok, status: resp.status };
    } catch (e: any) {
      return { sent: false, error: e?.message || 'network_error' };
    }
  }

  async listPortals(tenantId: string) {
    await this.ensureClientPortalsTable();
    const { rows } = await this.db.query<any>(
      `SELECT id, client_name, token, vehicle_ids, created_at
       FROM public.client_portals WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [tenantId],
    );
    const webhook = await this.getWebhookConfig(tenantId);
    return { portals: rows, webhook };
  }

  async createPortal(tenantId: string, dto: any) {
    if (!dto?.client_name?.trim()) throw new BadRequestException('Nom du client requis.');
    await this.ensureClientPortalsTable();
    const token = randomBytes(16).toString('hex');
    const vehIds = Array.isArray(dto.vehicle_ids) ? dto.vehicle_ids : [];
    return this.db.queryOne(
      `INSERT INTO public.client_portals (tenant_id, client_name, token, vehicle_ids)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING *`,
      [tenantId, dto.client_name.trim(), token, JSON.stringify(vehIds)],
    );
  }

  async deletePortal(tenantId: string, id: string) {
    await this.ensureClientPortalsTable();
    await this.db.query(`DELETE FROM public.client_portals WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async getPublicPortalByToken(token: string) {
    await this.ensureClientPortalsTable();
    const portal = await this.db.queryOne<any>(
      `SELECT p.*, t.name AS tenant_name
       FROM public.client_portals p
       JOIN public.tenants t ON t.id = p.tenant_id
       WHERE p.token = $1`,
      [token],
    );
    if (!portal) throw new NotFoundException('Portail client introuvable ou expiré.');

    const clientKw = `%${String(portal.client_name).toLowerCase()}%`;
    const vehFilter: string[] = Array.isArray(portal.vehicle_ids) ? portal.vehicle_ids : [];

    const { rows: tasks } = await this.db
      .query<any>(
        `SELECT t.*, v.name AS vehicle_name, v.license_plate,
                g.latitude::float AS live_lat, g.longitude::float AS live_lng, g.speed::float AS live_speed, g.timestamp AS live_ts
         FROM public.vehicle_tasks t
         LEFT JOIN public.vehicles v ON v.id = t.vehicle_id
         LEFT JOIN LATERAL (
           SELECT latitude, longitude, speed, timestamp
           FROM public.gps_telemetry
           WHERE vehicle_id = t.vehicle_id
           ORDER BY timestamp DESC LIMIT 1
         ) g ON true
         WHERE t.tenant_id = $1
           AND (
             LOWER(COALESCE(t.title, '')) LIKE $2
             OR LOWER(COALESCE(t.notes, '')) LIKE $2
             OR LOWER(COALESCE(t.delivery_address, '')) LIKE $2
             ${vehFilter.length ? 'OR t.vehicle_id::text = ANY($3::text[])' : ''}
           )
         ORDER BY t.created_at DESC
         LIMIT 40`,
        vehFilter.length ? [portal.tenant_id, clientKw, vehFilter] : [portal.tenant_id, clientKw],
      )
      .catch(() => ({ rows: [] }));

    const { rows: pods } = await this.db
      .query<any>(
        `SELECT p.*, v.name AS vehicle_name
         FROM public.delivery_pods p
         LEFT JOIN public.vehicles v ON v.id = p.vehicle_id
         WHERE p.tenant_id = $1
           AND (
             LOWER(COALESCE(p.recipient_name, '')) LIKE $2
             OR LOWER(COALESCE(p.notes, '')) LIKE $2
             ${vehFilter.length ? 'OR p.vehicle_id::text = ANY($3::text[])' : ''}
           )
         ORDER BY p.delivered_at DESC
         LIMIT 40`,
        vehFilter.length ? [portal.tenant_id, clientKw, vehFilter] : [portal.tenant_id, clientKw],
      )
      .catch(() => ({ rows: [] }));

    const enrichedTasks = tasks.map((t: any) => {
      let etaKm: number | null = null;
      let etaMin: number | null = null;
      const dLat = t.delivery_lat ?? t.latitude;
      const dLng = t.delivery_lng ?? t.longitude;
      if (t.live_lat && t.live_lng && dLat && dLng && t.status !== 'completed') {
        const km = haversineKm(
          { ts: 0, lat: t.live_lat, lng: t.live_lng, speed: 0, ignition: false, fuel: null },
          { ts: 0, lat: Number(dLat), lng: Number(dLng), speed: 0, ignition: false, fuel: null },
        );
        etaKm = Math.round(km * 1.18 * 10) / 10;
        etaMin = Math.max(1, Math.round((etaKm / Math.max(35, Number(t.live_speed || 45))) * 60));
      }
      return { ...t, etaKm, etaMin };
    });

    return {
      client_name: portal.client_name,
      tenant_name: portal.tenant_name,
      tasks: enrichedTasks,
      pods,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 18. ADAS / DMS CAMERA FATIGUE & DISTRACTION ALERTS
  // ═══════════════════════════════════════════════════════════════════════════

  private async ensureAdasDmsTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.adas_dms_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE CASCADE,
        driver_name TEXT,
        category TEXT NOT NULL DEFAULT 'DMS',
        event_type TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'critical',
        snapshot_url TEXT,
        speed DOUBLE PRECISION DEFAULT 0,
        latitude DOUBLE PRECISION,
        longitude DOUBLE PRECISION,
        acknowledged BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);
  }

  private adasDmsLabel(eventType: string): string {
    const map: Record<string, string> = {
      fatigue: 'Somnolence / Fatigue Chauffeur',
      yawning: 'Bâillement Répété (Fatigue)',
      phone_call: 'Téléphone au Volant',
      smoking: 'Cigarette en Cabine',
      distraction: 'Distraction / Regard Détourné',
      driver_absent: 'Chauffeur Absent du Siège',
      fcw: 'Risque Collision Frontale (FCW)',
      ldw: 'Franchissement de Ligne (LDW)',
      headway: 'Distance Sécurité Insuffisante',
    };
    return map[eventType] || `Alerte Caméra IA (${eventType})`;
  }

  async listAdasDmsEvents(tenantId: string, vehicleId?: string) {
    await this.ensureAdasDmsTable();
    const params: any[] = [tenantId];
    const whereVeh = vehicleId ? `AND e.vehicle_id = $2` : '';
    if (vehicleId) params.push(vehicleId);
    const { rows } = await this.db.query<any>(
      `SELECT e.*, v.name AS vehicle_name, v.license_plate
       FROM public.adas_dms_events e
       LEFT JOIN public.vehicles v ON v.id = e.vehicle_id
       WHERE e.tenant_id = $1 ${whereVeh}
       ORDER BY e.created_at DESC
       LIMIT 40`,
      params,
    );
    return rows;
  }

  async ingestAdasDmsEvent(tenantId: string, dto: any) {
    await this.ensureAdasDmsTable();
    const eventType = String(dto?.event_type || 'fatigue').trim();
    const category =
      dto?.category || (['fcw', 'ldw', 'headway'].includes(eventType) ? 'ADAS' : 'DMS');
    const severity = ['fatigue', 'phone_call', 'fcw'].includes(eventType) ? 'critical' : 'warning';

    let vehicleName = 'Véhicule';
    if (dto?.vehicle_id) {
      const v = await this.db.queryOne<any>(`SELECT name FROM public.vehicles WHERE id = $1 AND tenant_id = $2`, [
        dto.vehicle_id,
        tenantId,
      ]);
      if (v?.name) vehicleName = v.name;
    }

    const row = await this.db.queryOne<any>(
      `INSERT INTO public.adas_dms_events
         (tenant_id, vehicle_id, driver_name, category, event_type, severity, snapshot_url, speed, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        tenantId,
        dto?.vehicle_id || null,
        dto?.driver_name || null,
        category,
        eventType,
        severity,
        dto?.snapshot_url || null,
        Number(dto?.speed || 0),
        dto?.latitude !== undefined && dto?.latitude !== null ? Number(dto.latitude) : null,
        dto?.longitude !== undefined && dto?.longitude !== null ? Number(dto.longitude) : null,
      ],
    );

    const label = this.adasDmsLabel(eventType);
    const msg = `👁️ ALERTE ${category} IA (${vehicleName}) : ${label}${dto?.speed ? ` à ${Math.round(Number(dto.speed))} km/h` : ''}${dto?.snapshot_url ? ` • Photo: ${dto.snapshot_url}` : ''}`;

    await this.db.query(
      `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
       VALUES ($1, $2, $3, $4, $5, now())`,
      [tenantId, dto?.vehicle_id || null, `adas_dms_${eventType}`, severity, msg],
    );
    this.sendWhatsAppAlert(tenantId, msg, undefined, 'adas_dms').catch(() => {});
    this.dispatchWebhook(tenantId, 'adas_dms_alert', { ...row, label, vehicle_name: vehicleName }).catch(() => {});
    return { ...row, label, vehicle_name: vehicleName };
  }

  async acknowledgeAdasDmsEvent(tenantId: string, id: string) {
    await this.ensureAdasDmsTable();
    return this.db.queryOne(
      `UPDATE public.adas_dms_events SET acknowledged = true WHERE id = $1 AND tenant_id = $2 RETURNING *`,
      [id, tenantId],
    );
  }

  async checkAdasDmsFromTelemetry(tenantId: string) {
    const { rows } = await this.db
      .query<any>(
        `SELECT t.vehicle_id, t.speed::float AS speed, t.latitude::float AS latitude, t.longitude::float AS longitude, t.attributes, v.name AS vehicle_name
         FROM public.gps_telemetry t
         JOIN public.vehicles v ON v.id = t.vehicle_id
         WHERE t.tenant_id = $1
           AND t.timestamp >= now() - interval '90 seconds'
           AND (t.attributes ? 'dms_event' OR t.attributes ? 'adas_event')
         ORDER BY t.timestamp DESC
         LIMIT 20`,
        [tenantId],
      )
      .catch(() => ({ rows: [] }));

    for (const r of rows) {
      const attrs = r.attributes || {};
      const evType = attrs.dms_event || attrs.adas_event;
      if (!evType) continue;
      await this.ensureAdasDmsTable();
      const recent = await this.db.queryOne(
        `SELECT id FROM public.adas_dms_events
         WHERE tenant_id = $1 AND vehicle_id = $2 AND event_type = $3
           AND created_at >= now() - interval '2 minutes'
         LIMIT 1`,
        [tenantId, r.vehicle_id, String(evType)],
      );
      if (recent) continue;
      await this.ingestAdasDmsEvent(tenantId, {
        vehicle_id: r.vehicle_id,
        category: attrs.adas_event ? 'ADAS' : 'DMS',
        event_type: String(evType),
        snapshot_url: attrs.snapshot_url || null,
        speed: r.speed,
        latitude: r.latitude,
        longitude: r.longitude,
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 19. GPSWOX+ RÉVISION SYSTEM (Odomètre / Heures moteur / Journées + Auto-Renew)
  // ═══════════════════════════════════════════════════════════════════════════

  private async ensureRevisionsTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.vehicle_revisions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        expiration_by TEXT NOT NULL DEFAULT 'odometer',
        interval_value DOUBLE PRECISION NOT NULL DEFAULT 10000,
        reminder_left DOUBLE PRECISION NOT NULL DEFAULT 500,
        auto_renew BOOLEAN DEFAULT false,
        base_odometer DOUBLE PRECISION DEFAULT 0,
        base_engine_hours DOUBLE PRECISION DEFAULT 0,
        base_date TIMESTAMPTZ DEFAULT now(),
        description TEXT,
        notify_email TEXT,
        notify_whatsapp BOOLEAN DEFAULT true,
        cost_mad DOUBLE PRECISION DEFAULT 0,
        last_alert_state TEXT,
        renew_count INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);
  }

  async getVehicleLiveCounters(tenantId: string, vehicleId: string) {
    const v = await this.db.queryOne(`SELECT id FROM public.vehicles WHERE id = $1 AND tenant_id = $2`, [
      vehicleId,
      tenantId,
    ]);
    if (!v) throw new NotFoundException('Véhicule introuvable.');
    const [odo, hrs] = await Promise.all([
      this.currentOdometer(vehicleId),
      this.currentEngineHours(vehicleId),
    ]);
    return { odometer: Math.round(odo), engineHours: Math.round(hrs * 10) / 10 };
  }

  async listRevisions(tenantId: string, vehicleId?: string) {
    await this.ensureRevisionsTable();
    const params: any[] = [tenantId];
    const whereVeh = vehicleId ? `AND r.vehicle_id = $2` : '';
    if (vehicleId) params.push(vehicleId);

    const { rows } = await this.db.query<any>(
      `SELECT r.*, v.name AS vehicle_name, v.license_plate
       FROM public.vehicle_revisions r
       JOIN public.vehicles v ON v.id = r.vehicle_id
       WHERE r.tenant_id = $1 AND v.deleted_at IS NULL ${whereVeh}
       ORDER BY r.created_at DESC`,
      params,
    );

    const out: any[] = [];
    for (const r of rows) {
      const liveOdo = Math.round(await this.currentOdometer(r.vehicle_id));
      const liveHrs = Math.round((await this.currentEngineHours(r.vehicle_id)) * 10) / 10;

      const interval = Math.max(1, Number(r.interval_value || 1));
      const reminderLeft = Math.max(0, Number(r.reminder_left || 0));

      let currentVal = liveOdo;
      let baseVal = Number(r.base_odometer || 0);
      let unit = 'km';

      if (r.expiration_by === 'engine_hours') {
        currentVal = liveHrs;
        baseVal = Number(r.base_engine_hours || 0);
        unit = 'h';
      } else if (r.expiration_by === 'days') {
        const baseTs = new Date(r.base_date || r.created_at).getTime();
        currentVal = Math.floor((Date.now() - baseTs) / 86400000);
        baseVal = 0;
        unit = 'j';
      }

      let elapsed = Math.max(0, currentVal - baseVal);
      let remaining = Math.round((interval - elapsed) * 10) / 10;

      // Auto-renew if expired & auto_renew enabled
      if (r.auto_renew && remaining <= 0) {
        const cycles = Math.max(1, Math.floor(elapsed / interval));
        if (r.expiration_by === 'odometer') {
          baseVal += cycles * interval;
          await this.db.query(
            `UPDATE public.vehicle_revisions SET base_odometer = $1, renew_count = renew_count + $2, last_alert_state = NULL WHERE id = $3`,
            [baseVal, cycles, r.id],
          );
        } else if (r.expiration_by === 'engine_hours') {
          baseVal += cycles * interval;
          await this.db.query(
            `UPDATE public.vehicle_revisions SET base_engine_hours = $1, renew_count = renew_count + $2, last_alert_state = NULL WHERE id = $3`,
            [baseVal, cycles, r.id],
          );
        } else {
          const nextBaseDate = new Date(new Date(r.base_date || r.created_at).getTime() + cycles * interval * 86400000);
          await this.db.query(
            `UPDATE public.vehicle_revisions SET base_date = $1, renew_count = renew_count + $2, last_alert_state = NULL WHERE id = $3`,
            [nextBaseDate.toISOString(), cycles, r.id],
          );
          elapsed = Math.max(0, Math.floor((Date.now() - nextBaseDate.getTime()) / 86400000));
        }
        if (r.expiration_by !== 'days') {
          elapsed = Math.max(0, currentVal - baseVal);
        }
        remaining = Math.round((interval - elapsed) * 10) / 10;
      }

      const progressPct = Math.min(100, Math.max(0, Math.round((elapsed / interval) * 100)));
      const status = remaining <= 0 ? 'expired' : remaining <= reminderLeft ? 'reminder' : 'ok';

      out.push({
        ...r,
        unit,
        liveOdometer: liveOdo,
        liveEngineHours: liveHrs,
        elapsed: Math.round(elapsed * 10) / 10,
        remaining,
        targetValue: r.expiration_by === 'days' ? interval : Math.round((baseVal + interval) * 10) / 10,
        progressPct,
        status,
      });
    }
    return out;
  }

  async createRevision(tenantId: string, dto: any) {
    if (!dto?.vehicle_id || !dto?.name?.trim()) {
      throw new BadRequestException('Véhicule et nom de révision requis.');
    }
    await this.ensureRevisionsTable();
    const expBy = ['odometer', 'engine_hours', 'days'].includes(dto.expiration_by) ? dto.expiration_by : 'odometer';
    const interval = Math.max(1, Number(dto.interval_value || (expBy === 'odometer' ? 10000 : expBy === 'engine_hours' ? 250 : 90)));
    const reminder = Math.max(0, Number(dto.reminder_left ?? (expBy === 'odometer' ? 500 : expBy === 'engine_hours' ? 20 : 15)));

    const [liveOdo, liveHrs] = await Promise.all([
      this.currentOdometer(dto.vehicle_id),
      this.currentEngineHours(dto.vehicle_id),
    ]);
    const baseOdo =
      dto.current_odometer !== undefined && dto.current_odometer !== ''
        ? Number(dto.current_odometer)
        : Math.round(liveOdo);
    const baseHrs =
      dto.current_engine_hours !== undefined && dto.current_engine_hours !== ''
        ? Number(dto.current_engine_hours)
        : Math.round(liveHrs * 10) / 10;

    return this.db.queryOne(
      `INSERT INTO public.vehicle_revisions
         (tenant_id, vehicle_id, name, expiration_by, interval_value, reminder_left, auto_renew,
          base_odometer, base_engine_hours, base_date, description, notify_email, notify_whatsapp, cost_mad)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), $10, $11, $12, $13)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.name.trim(),
        expBy,
        interval,
        reminder,
        !!dto.auto_renew,
        baseOdo,
        baseHrs,
        dto.description?.trim() || null,
        dto.notify_email?.trim() || null,
        dto.notify_whatsapp !== false,
        Number(dto.cost_mad || 0),
      ],
    );
  }

  async renewRevision(tenantId: string, id: string) {
    await this.ensureRevisionsTable();
    const cur = await this.db.queryOne<any>(
      `SELECT * FROM public.vehicle_revisions WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!cur) throw new NotFoundException('Révision introuvable.');
    const [liveOdo, liveHrs] = await Promise.all([
      this.currentOdometer(cur.vehicle_id),
      this.currentEngineHours(cur.vehicle_id),
    ]);
    return this.db.queryOne(
      `UPDATE public.vehicle_revisions
       SET base_odometer = $1,
           base_engine_hours = $2,
           base_date = now(),
           renew_count = renew_count + 1,
           last_alert_state = NULL
       WHERE id = $3 AND tenant_id = $4
       RETURNING *`,
      [Math.round(liveOdo), Math.round(liveHrs * 10) / 10, id, tenantId],
    );
  }

  async deleteRevision(tenantId: string, id: string) {
    await this.ensureRevisionsTable();
    await this.db.query(`DELETE FROM public.vehicle_revisions WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async checkRevisionsForTenant(tenantId: string) {
    const list = await this.listRevisions(tenantId).catch(() => []);
    for (const r of list) {
      if ((r.status === 'reminder' || r.status === 'expired') && r.last_alert_state !== r.status) {
        await this.db.query(`UPDATE public.vehicle_revisions SET last_alert_state = $1 WHERE id = $2`, [
          r.status,
          r.id,
        ]);
        const msg =
          r.status === 'expired'
            ? `🚨 RÉVISION EXPIRÉE (${r.vehicle_name}) : ${r.name} — dépassée (${r.remaining} ${r.unit}).`
            : `🔧 RAPPEL RÉVISION (${r.vehicle_name}) : ${r.name} — il reste ${r.remaining} ${r.unit} !`;

        await this.db.query(
          `INSERT INTO public.alerts (tenant_id, vehicle_id, type, severity, message, timestamp)
           VALUES ($1, $2, 'revision_due', $3, $4, now())`,
          [tenantId, r.vehicle_id, r.status === 'expired' ? 'critical' : 'warning', msg],
        );

        if (r.notify_whatsapp !== false) {
          this.sendWhatsAppAlert(tenantId, msg, undefined, 'maintenance').catch(() => {});
        }
        if (r.notify_email) {
          const smtp = await this.getTenantSmtpConfig(tenantId).catch(() => null);
          if (smtp) {
            sendSmtpMail(
              smtp,
              r.notify_email,
              `SFTMGPS Révision — ${r.vehicle_name} (${r.name})`,
              `${msg}${r.description ? `\n\nDescription : ${r.description}` : ''}`,
            ).catch(() => {});
          }
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 20. SMART FUEL ESTIMATION & COST ENGINE (L/100km, km/L, L/h + MAD/L)
  // ═══════════════════════════════════════════════════════════════════════════

  async saveVehicleFuelProfile(tenantId: string, dto: any) {
    if (!dto?.vehicle_id) throw new BadRequestException('Véhicule requis.');
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const settings = (t?.settings && typeof t.settings === 'object' ? { ...t.settings } : {}) as any;
    const profiles = (settings.fuelProfiles && typeof settings.fuelProfiles === 'object' ? { ...settings.fuelProfiles } : {}) as any;

    const measureUnit = ['L/100km', 'km/L', 'L/h'].includes(dto.measure_unit) ? dto.measure_unit : 'L/100km';
    const litersPer100 = Math.max(0.1, Number(dto.liters_per_100 ?? 14));
    const costPerLiter = Math.max(0, Number(dto.cost_per_liter ?? 15));
    const tankCapacity = Number(dto.tank_capacity || 0);

    profiles[dto.vehicle_id] = {
      measure_unit: measureUnit,
      liters_per_100: Number(litersPer100.toFixed(2)),
      cost_per_liter: Number(costPerLiter.toFixed(2)),
      tank_capacity: tankCapacity > 0 ? tankCapacity : null,
      updated_at: new Date().toISOString(),
    };
    settings.fuelProfiles = profiles;

    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [
      JSON.stringify(settings),
      tenantId,
    ]);
    if (tankCapacity > 0) {
      await this.db.query(`UPDATE public.vehicles SET fuel_capacity = $1 WHERE id = $2 AND tenant_id = $3`, [
        tankCapacity,
        dto.vehicle_id,
        tenantId,
      ]);
    }
    return profiles[dto.vehicle_id];
  }

  async getFuelEstimation(tenantId: string, vehicleId?: string, days = 7) {
    const d = Math.min(90, Math.max(1, Number(days) || 7));
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const profiles = (t?.settings?.fuelProfiles && typeof t.settings.fuelProfiles === 'object' ? t.settings.fuelProfiles : {}) as Record<string, any>;

    const { rows: vehicles } = await this.db.query<any>(
      `SELECT id, name, license_plate, type, fuel_capacity::float AS fuel_capacity
       FROM public.vehicles
       WHERE tenant_id = $1 AND deleted_at IS NULL
       ORDER BY name ASC`,
      [tenantId],
    );

    const fleetRows: any[] = [];
    for (const v of vehicles) {
      const prof = profiles[v.id] || {
        measure_unit: 'L/100km',
        liters_per_100: 14.0,
        cost_per_liter: 15.0,
        tank_capacity: v.fuel_capacity || 60,
      };
      const { rows: pts } = await this.db.query<any>(
        `SELECT latitude::float AS lat, longitude::float AS lng, speed::float AS speed,
                ignition, fuel_level::float AS fuel, odometer::float AS odometer, timestamp
         FROM public.gps_telemetry
         WHERE vehicle_id = $1 AND timestamp >= now() - ($2::int * interval '1 day')
         ORDER BY timestamp ASC
         LIMIT 5000`,
        [v.id, d],
      );

      let distKm = 0;
      let drivingMin = 0;
      let idleMin = 0;
      let lastFuel: number | null = null;
      let minOdo: number | null = null;
      let maxOdo: number | null = null;

      for (let i = 0; i < pts.length; i++) {
        if (pts[i].fuel !== null && pts[i].fuel !== undefined) lastFuel = Number(pts[i].fuel);
        if (pts[i].odometer !== null && pts[i].odometer !== undefined && Number(pts[i].odometer) > 0) {
          const o = Number(pts[i].odometer);
          minOdo = minOdo === null ? o : Math.min(minOdo, o);
          maxOdo = maxOdo === null ? o : Math.max(maxOdo, o);
        }
        if (i === 0) continue;
        const prev = pts[i - 1];
        const cur = pts[i];
        const dtMin = Math.max(0, Math.min(60, (new Date(cur.timestamp).getTime() - new Date(prev.timestamp).getTime()) / 60000));
        const segKm = haversineKm(
          { ts: 0, lat: prev.lat, lng: prev.lng, speed: 0, ignition: false, fuel: null },
          { ts: 0, lat: cur.lat, lng: cur.lng, speed: 0, ignition: false, fuel: null },
        );
        if (segKm < 150) distKm += segKm;
        if (cur.speed > 2) drivingMin += dtMin;
        else if (cur.ignition) idleMin += dtMin;
      }

      if (distKm < 0.2 && minOdo !== null && maxOdo !== null && maxOdo > minOdo) {
        distKm = maxOdo - minOdo;
      }

      distKm = Math.round(distKm * 10) / 10;
      const rate = Number(prof.liters_per_100 ?? 14);
      const unitCost = Number(prof.cost_per_liter ?? 15);
      const unit = prof.measure_unit || 'L/100km';

      let drivingLiters = 0;
      if (unit === 'km/L') {
        drivingLiters = rate > 0 ? distKm / rate : 0;
      } else if (unit === 'L/h') {
        drivingLiters = (drivingMin / 60) * rate;
      } else {
        drivingLiters = (distKm * rate) / 100;
      }

      const idleWasteLiters = unit === 'L/h' ? (idleMin / 60) * rate : (idleMin / 60) * 1.4;
      const totalLiters = Math.round((drivingLiters + idleWasteLiters) * 100) / 100;
      const totalCostMad = Math.round(totalLiters * unitCost * 100) / 100;
      const costPerKm = distKm > 0 ? Math.round((totalCostMad / distKm) * 100) / 100 : 0;

      fleetRows.push({
        vehicle_id: v.id,
        vehicle_name: v.name,
        license_plate: v.license_plate,
        measure_unit: unit,
        liters_per_100: rate,
        cost_per_liter: unitCost,
        tank_capacity: prof.tank_capacity || v.fuel_capacity || 60,
        distance_km: distKm,
        driving_min: Math.round(drivingMin),
        idle_min: Math.round(idleMin),
        driving_liters: Math.round(drivingLiters * 100) / 100,
        idle_waste_liters: Math.round(idleWasteLiters * 100) / 100,
        estimated_liters: totalLiters,
        estimated_cost_mad: totalCostMad,
        cost_per_km_mad: costPerKm,
        current_sensor_fuel: lastFuel,
      });
    }

    const selected = (vehicleId && fleetRows.find((r) => r.vehicle_id === vehicleId)) || fleetRows[0] || null;
    const totals = {
      distanceKm: Math.round(fleetRows.reduce((s, r) => s + r.distance_km, 0) * 10) / 10,
      estimatedLiters: Math.round(fleetRows.reduce((s, r) => s + r.estimated_liters, 0) * 10) / 10,
      estimatedCostMad: Math.round(fleetRows.reduce((s, r) => s + r.estimated_cost_mad, 0) * 100) / 100,
      idleWasteLiters: Math.round(fleetRows.reduce((s, r) => s + r.idle_waste_liters, 0) * 10) / 10,
    };

    return { days: d, selected, fleet: fleetRows, totals };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 21. TRACEUR 3D ICON STUDIO & LIVE MAP SMOOTHNESS PROFILES
  // ═══════════════════════════════════════════════════════════════════════════

  async getTraceurProfiles(tenantId: string) {
    let profiles: Record<string, any> = {};
    try {
      const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
      if (t?.settings?.traceurProfiles && typeof t.settings.traceurProfiles === 'object') {
        profiles = t.settings.traceurProfiles;
      }
    } catch {
      profiles = {};
    }
    const { rows: vehicles } = await this.db.query<any>(
      `SELECT id, name, license_plate, type, status AS current_status
       FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
      [tenantId],
    );
    return { vehicles, profiles };
  }

  async saveTraceurProfile(tenantId: string, dto: any) {
    const t = await this.db.queryOne<any>(`SELECT settings FROM public.tenants WHERE id = $1`, [tenantId]);
    const settings = (t?.settings && typeof t.settings === 'object' ? { ...t.settings } : {}) as any;
    const profiles = (settings.traceurProfiles && typeof settings.traceurProfiles === 'object'
      ? { ...settings.traceurProfiles }
      : {}) as Record<string, any>;

    const profile = {
      iconType: String(dto?.iconType || 'sedan'),
      color: String(dto?.color || '#f8fafc'),
      size: Math.min(36, Math.max(20, Number(dto?.size || 28))),
      colorByStatus: !!dto?.colorByStatus,
      showPulse: dto?.showPulse !== false,
      rotateHeading: dto?.rotateHeading !== false,
      smoothMove: dto?.smoothMove !== false,
      deadbandMeters: Math.min(25, Math.max(4, Number(dto?.deadbandMeters || 8))),
      curvePrecision: ['direct', 'balanced', 'ultra'].includes(dto?.curvePrecision)
        ? dto.curvePrecision
        : 'balanced',
      updatedAt: new Date().toISOString(),
    };

    if (dto?.applyToAll) {
      const { rows: vehicles } = await this.db.query<any>(
        `SELECT id FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
        [tenantId],
      );
      for (const v of vehicles) {
        profiles[v.id] = { ...profile };
      }
    } else if (dto?.vehicle_id) {
      profiles[dto.vehicle_id] = profile;
    } else {
      throw new BadRequestException('Véhicule requis.');
    }

    settings.traceurProfiles = profiles;
    await this.db.query(`UPDATE public.tenants SET settings = $1::jsonb WHERE id = $2`, [
      JSON.stringify(settings),
      tenantId,
    ]);
    return { saved: true, profiles };
  }
}
