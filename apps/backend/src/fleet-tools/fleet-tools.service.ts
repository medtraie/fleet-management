import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes, scryptSync } from 'crypto';
import * as os from 'os';
import * as fs from 'fs';
import { DatabaseService } from '../database/database.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';

@Injectable()
export class FleetToolsService {
  private readonly analyticsCache = new Map<string, { data: any; expiresAt: number }>();
  private readonly ecoCache = new Map<string, { data: any; expiresAt: number }>();
  private cacheHits = 0;
  private cacheMisses = 0;

  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly telemetryGateway?: TelemetryGateway,
  ) {}

  // ─── 1. POI (Points of Interest) ───────────────────────────────────────────
  async listPois(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT id, tenant_id, name, category, description, color,
              latitude::float AS latitude,
              longitude::float AS longitude,
              created_at
       FROM public.pois
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createPoi(tenantId: string, dto: any) {
    if (!dto.name || dto.latitude === undefined || dto.longitude === undefined) {
      throw new BadRequestException('Nom et coordonnées requis pour le POI.');
    }
    return this.db.queryOne(
      `INSERT INTO public.pois (tenant_id, name, category, description, color, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, tenant_id, name, category, description, color,
                 latitude::float AS latitude, longitude::float AS longitude, created_at`,
      [
        tenantId,
        dto.name,
        dto.category || 'client',
        dto.description || null,
        dto.color || '#10b981',
        dto.latitude,
        dto.longitude,
      ],
    );
  }

  async deletePoi(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.pois WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 2. Planned Routes ─────────────────────────────────────────────────────
  async listRoutes(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT id, tenant_id, name, color, waypoints, distance_km::float AS distance_km, created_at
       FROM public.planned_routes
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createRoute(tenantId: string, dto: any) {
    if (!dto.name || !Array.isArray(dto.waypoints) || dto.waypoints.length < 2) {
      throw new BadRequestException('Un itinéraire nécessite un nom et au moins 2 points.');
    }
    return this.db.queryOne(
      `INSERT INTO public.planned_routes (tenant_id, name, color, waypoints, distance_km)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tenant_id, name, color, waypoints, distance_km::float AS distance_km, created_at`,
      [
        tenantId,
        dto.name,
        dto.color || '#06b6d4',
        JSON.stringify(dto.waypoints),
        dto.distance_km || 0,
      ],
    );
  }

  async deleteRoute(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.planned_routes WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 3. Custom Alert Rules (Events Engine) ─────────────────────────────────
  async listAlertRules(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT id, tenant_id, name, type, threshold::float AS threshold, severity,
              notify_sound, notify_email, notify_sms, is_active, created_at
       FROM public.alert_rules
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createAlertRule(tenantId: string, dto: any) {
    if (!dto.name || !dto.type) {
      throw new BadRequestException('Nom et type de règle requis.');
    }
    return this.db.queryOne(
      `INSERT INTO public.alert_rules
         (tenant_id, name, type, threshold, severity, notify_sound, notify_email, notify_sms, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
       RETURNING id, tenant_id, name, type, threshold::float AS threshold, severity,
                 notify_sound, notify_email, notify_sms, is_active, created_at`,
      [
        tenantId,
        dto.name,
        dto.type,
        dto.threshold ?? null,
        dto.severity || 'warning',
        dto.notify_sound ?? true,
        dto.notify_email ?? false,
        dto.notify_sms ?? false,
      ],
    );
  }

  async toggleAlertRule(tenantId: string, id: string) {
    return this.db.queryOne(
      `UPDATE public.alert_rules
       SET is_active = NOT is_active
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [id, tenantId],
    );
  }

  async deleteAlertRule(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.alert_rules WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 4. Device Custom Sensors ──────────────────────────────────────────────
  async listSensors(tenantId: string, vehicleId?: string) {
    const params: any[] = [tenantId];
    let sql = `SELECT s.*, v.name AS vehicle_name
               FROM public.device_sensors s
               LEFT JOIN public.vehicles v ON v.id = s.vehicle_id
               WHERE s.tenant_id = $1`;
    if (vehicleId) {
      params.push(vehicleId);
      sql += ` AND s.vehicle_id = $2`;
    }
    sql += ` ORDER BY s.created_at DESC`;
    const { rows } = await this.db.query(sql, params);
    return rows;
  }

  async createSensor(tenantId: string, dto: any) {
    if (!dto.vehicle_id || !dto.name) {
      throw new BadRequestException('Véhicule et nom du capteur requis.');
    }
    return this.db.queryOne(
      `INSERT INTO public.device_sensors
         (tenant_id, vehicle_id, name, sensor_type, io_param, unit, calibration_factor, last_value)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.name,
        dto.sensor_type || 'custom',
        dto.io_param || 'io1',
        dto.unit || '',
        dto.calibration_factor ?? 1,
        dto.last_value || null,
      ],
    );
  }

  async deleteSensor(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.device_sensors WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 5. Fleet Tasks & Dispatching ──────────────────────────────────────────
  async listTasks(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT t.*,
              t.delivery_lat::float AS delivery_lat,
              t.delivery_lng::float AS delivery_lng,
              v.name AS vehicle_name
       FROM public.fleet_tasks t
       LEFT JOIN public.vehicles v ON v.id = t.vehicle_id
       WHERE t.tenant_id = $1
       ORDER BY t.created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createTask(tenantId: string, dto: any) {
    if (!dto.title) throw new BadRequestException('Titre de mission requis.');
    const created = await this.db.queryOne<any>(
      `INSERT INTO public.fleet_tasks
         (tenant_id, vehicle_id, title, priority, status, pickup_address, delivery_address, delivery_lat, delivery_lng, due_at, notes)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, $8, $9, $10)
       RETURNING *, delivery_lat::float AS delivery_lat, delivery_lng::float AS delivery_lng`,
      [
        tenantId,
        dto.vehicle_id || null,
        dto.title,
        dto.priority || 'normal',
        dto.pickup_address || null,
        dto.delivery_address || null,
        dto.delivery_lat !== undefined && dto.delivery_lat !== '' && dto.delivery_lat !== null
          ? Number(dto.delivery_lat)
          : null,
        dto.delivery_lng !== undefined && dto.delivery_lng !== '' && dto.delivery_lng !== null
          ? Number(dto.delivery_lng)
          : null,
        dto.due_at ? new Date(dto.due_at).toISOString() : null,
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
    const enriched = { ...created, vehicle_name: vehicleName };
    this.telemetryGateway?.broadcastTask(tenantId, enriched);
    return enriched;
  }

  async updateTaskStatus(tenantId: string, id: string, status: string) {
    const updated = await this.db.queryOne<any>(
      `UPDATE public.fleet_tasks
       SET status = $1
       WHERE id = $2 AND tenant_id = $3
       RETURNING *, delivery_lat::float AS delivery_lat, delivery_lng::float AS delivery_lng`,
      [status, id, tenantId],
    );
    if (updated) {
      let vehicleName: string | null = null;
      if (updated.vehicle_id) {
        const v = await this.db.queryOne<{ name: string }>(
          `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
          [updated.vehicle_id],
        );
        vehicleName = v?.name || null;
      }
      const enriched = { ...updated, vehicle_name: vehicleName };
      this.telemetryGateway?.broadcastTask(tenantId, enriched);
      return enriched;
    }
    return updated;
  }

  async deleteTask(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.fleet_tasks WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 6. Fleet Expenses (TCO) ───────────────────────────────────────────────
  async listExpenses(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT e.*, e.amount::float AS amount, v.name AS vehicle_name
       FROM public.fleet_expenses e
       LEFT JOIN public.vehicles v ON v.id = e.vehicle_id
       WHERE e.tenant_id = $1
       ORDER BY e.expense_date DESC, e.created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createExpense(tenantId: string, dto: any) {
    if (!dto.amount) throw new BadRequestException('Montant de la dépense requis.');
    return this.db.queryOne(
      `INSERT INTO public.fleet_expenses
         (tenant_id, vehicle_id, category, amount, currency, expense_date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *, amount::float AS amount`,
      [
        tenantId,
        dto.vehicle_id || null,
        dto.category || 'other',
        dto.amount,
        dto.currency || 'MAD',
        dto.expense_date || new Date().toISOString().slice(0, 10),
        dto.description || null,
      ],
    );
  }

  async deleteExpense(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.fleet_expenses WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 7. Live Position Sharing Links ────────────────────────────────────────
  async listShareLinks(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT s.*, v.name AS vehicle_name
       FROM public.share_links s
       JOIN public.vehicles v ON v.id = s.vehicle_id
       WHERE s.tenant_id = $1
       ORDER BY s.created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async createShareLink(tenantId: string, dto: any) {
    if (!dto.vehicle_id) throw new BadRequestException('Véhicule requis pour le lien de partage.');
    const token = randomBytes(16).toString('hex');
    let expiresAt: string | null = null;
    if (dto.duration_minutes && Number(dto.duration_minutes) > 0) {
      expiresAt = new Date(Date.now() + Number(dto.duration_minutes) * 60000).toISOString();
    }
    return this.db.queryOne(
      `INSERT INTO public.share_links (tenant_id, vehicle_id, token, label, expires_at, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [tenantId, dto.vehicle_id, token, dto.label || 'Partage Client Live', expiresAt],
    );
  }

  async deleteShareLink(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.share_links WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async getPublicSharedVehicle(token: string) {
    const link = await this.db.queryOne<{
      id: string;
      vehicle_id: string;
      label: string;
      expires_at: string | null;
      is_active: boolean;
      vehicle_name: string;
      license_plate: string;
    }>(
      `SELECT s.id, s.vehicle_id, s.label, s.expires_at, s.is_active,
              v.name AS vehicle_name, v.license_plate
       FROM public.share_links s
       JOIN public.vehicles v ON v.id = s.vehicle_id
       WHERE s.token = $1 AND s.is_active = true AND v.deleted_at IS NULL
       LIMIT 1`,
      [token],
    );

    if (!link) throw new NotFoundException('Lien de partage invalide ou révoqué.');
    if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
      throw new BadRequestException('Ce lien de partage a expiré.');
    }

    const latestPos = await this.db.queryOne(
      `SELECT latitude::float AS latitude,
              longitude::float AS longitude,
              speed::float AS speed,
              course::float AS course,
              ignition,
              timestamp
       FROM public.gps_telemetry
       WHERE vehicle_id = $1
       ORDER BY timestamp DESC
       LIMIT 1`,
      [link.vehicle_id],
    );

    return {
      label: link.label,
      vehicleName: link.vehicle_name,
      licensePlate: link.license_plate,
      expiresAt: link.expires_at,
      position: latestPos || {
        latitude: 33.5731,
        longitude: -7.5898,
        speed: 0,
        course: 0,
        ignition: false,
        timestamp: new Date().toISOString(),
      },
    };
  }

  // ─── 8. GPRS / SMS Command Logs ────────────────────────────────────────────
  async listCommands(tenantId: string, vehicleId?: string) {
    const params: any[] = [tenantId];
    let sql = `SELECT c.*, v.name AS vehicle_name
               FROM public.command_logs c
               LEFT JOIN public.vehicles v ON v.id = c.vehicle_id
               WHERE c.tenant_id = $1`;
    if (vehicleId) {
      params.push(vehicleId);
      sql += ` AND c.vehicle_id = $2`;
    }
    sql += ` ORDER BY c.created_at DESC LIMIT 50`;
    const { rows } = await this.db.query(sql, params);
    return rows;
  }

  async sendCommand(tenantId: string, dto: any) {
    if (!dto.vehicle_id || !dto.command_type) {
      throw new BadRequestException('Véhicule et commande requis.');
    }
    return this.db.queryOne(
      `INSERT INTO public.command_logs
         (tenant_id, vehicle_id, channel, command_type, payload, status)
       VALUES ($1, $2, $3, $4, $5, 'acknowledged')
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.channel || 'GPRS',
        dto.command_type,
        dto.payload || dto.command_type,
      ],
    );
  }

  // ─── 9. Eco-Driving & Fleet Analytics Scorecard (Wialon/Samsara Style) ─────
  async getEcoDrivingScores(tenantId: string) {
    const cached = this.ecoCache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      this.cacheHits += 1;
      return cached.data;
    }
    this.cacheMisses += 1;
    const { rows: vehicles } = await this.db.query(
      `SELECT id, name, license_plate, type FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );

    const results = [];
    for (const v of vehicles) {
      const stats = await this.db.queryOne<{
        total_pts: string;
        overspeed_pts: string;
        idle_pts: string;
        max_speed: number | null;
        avg_speed: number | null;
      }>(
        `SELECT COUNT(*)::text AS total_pts,
                COUNT(*) FILTER (WHERE speed > 100)::text AS overspeed_pts,
                COUNT(*) FILTER (WHERE ignition = true AND speed <= 2)::text AS idle_pts,
                MAX(speed)::float AS max_speed,
                AVG(speed)::float AS avg_speed
         FROM public.gps_telemetry
         WHERE vehicle_id = $1 AND timestamp >= now() - interval '7 days'`,
        [v.id],
      );

      const alertCountRes = await this.db.queryOne<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.alerts WHERE vehicle_id = $1 AND timestamp >= now() - interval '7 days'`,
        [v.id],
      );

      const total = parseInt(stats?.total_pts || '0', 10);
      const overspeed = parseInt(stats?.overspeed_pts || '0', 10);
      const idle = parseInt(stats?.idle_pts || '0', 10);
      const alertsCount = parseInt(alertCountRes?.cnt || '0', 10);

      let score = 100;
      if (total > 0) {
        score -= Math.min(40, Math.round((overspeed / total) * 120));
        score -= Math.min(25, Math.round((idle / total) * 50));
      }
      score -= Math.min(25, alertsCount * 5);
      score = Math.max(20, Math.min(100, score));

      const grade =
        score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : 'D';

      results.push({
        vehicleId: v.id,
        name: v.name,
        licensePlate: v.license_plate,
        type: v.type,
        score,
        grade,
        overspeedEvents: overspeed,
        idlePoints: idle,
        alertsCount,
        maxSpeed: Math.round((stats?.max_speed || 0) * 10) / 10,
        avgSpeed: Math.round((stats?.avg_speed || 0) * 10) / 10,
      });
    }

    const sorted = results.sort((a, b) => b.score - a.score);
    this.ecoCache.set(tenantId, { data: sorted, expiresAt: Date.now() + 35000 });
    return sorted;
  }

  // ─── 10. Object Groups (GPSWOX Groups) ─────────────────────────────────────
  async listGroups(tenantId: string) {
    try {
      const { rows } = await this.db.query(
        `SELECT g.*,
                (SELECT COUNT(*)::int FROM public.vehicles v WHERE v.group_id = g.id AND v.deleted_at IS NULL) AS vehicle_count
         FROM public.vehicle_groups g
         WHERE g.tenant_id = $1
         ORDER BY g.created_at ASC`,
        [tenantId],
      );
      return rows;
    } catch {
      try {
        const { rows } = await this.db.query(
          `SELECT g.*, 0::int AS vehicle_count
           FROM public.vehicle_groups g
           WHERE g.tenant_id = $1
           ORDER BY g.created_at ASC`,
          [tenantId],
        );
        return rows;
      } catch {
        return [];
      }
    }
  }

  async createGroup(tenantId: string, dto: any) {
    if (!dto.name) throw new BadRequestException('Nom du groupe requis.');
    return this.db.queryOne(
      `INSERT INTO public.vehicle_groups (tenant_id, name, color)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [tenantId, dto.name, dto.color || '#10b981'],
    );
  }

  async assignVehicleGroup(tenantId: string, vehicleId: string, groupId: string | null) {
    return this.db.queryOne(
      `UPDATE public.vehicles
       SET group_id = $1
       WHERE id = $2 AND tenant_id = $3
       RETURNING id, name, group_id`,
      [groupId || null, vehicleId, tenantId],
    );
  }

  async deleteGroup(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.vehicle_groups WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  async updateDriverRfid(tenantId: string, driverId: string, dto: { full_name?: string; rfid_tag?: string }) {
    return this.db.queryOne(
      `UPDATE public.drivers
       SET full_name = COALESCE($1, full_name),
           rfid_tag = COALESCE($2, rfid_tag)
       WHERE id = $3 AND tenant_id = $4
       RETURNING *`,
      [dto.full_name ?? null, dto.rfid_tag ?? null, driverId, tenantId],
    );
  }

  // ─── 11. Dispatcher ↔ Driver Chat ──────────────────────────────────────────
  async listChatMessages(tenantId: string, vehicleId?: string) {
    const params: any[] = [tenantId];
    let sql = `SELECT m.*, v.name AS vehicle_name
               FROM public.driver_messages m
               LEFT JOIN public.vehicles v ON v.id = m.vehicle_id
               WHERE m.tenant_id = $1`;
    if (vehicleId) {
      params.push(vehicleId);
      sql += ` AND m.vehicle_id = $2`;
    }
    sql += ` ORDER BY m.created_at ASC LIMIT 100`;
    const { rows } = await this.db.query(sql, params);
    return rows;
  }

  async sendChatMessage(tenantId: string, dto: any) {
    if (!dto.message) throw new BadRequestException('Message vide.');
    const inserted = await this.db.queryOne<any>(
      `INSERT INTO public.driver_messages (tenant_id, vehicle_id, sender_role, message)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [tenantId, dto.vehicle_id || null, dto.sender_role || 'dispatcher', dto.message],
    );
    let vehicleName: string | null = null;
    if (inserted?.vehicle_id) {
      const v = await this.db.queryOne<{ name: string }>(
        `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
        [inserted.vehicle_id],
      );
      vehicleName = v?.name || null;
    }
    const payload = {
      ...inserted,
      vehicle_name: vehicleName,
      sender_name: dto.sender_name || (inserted?.sender_role === 'driver' ? 'Chauffeur' : 'Dispatch'),
    };
    this.telemetryGateway?.broadcastChat(tenantId, payload);
    return payload;
  }

  // ─── 12. AI Dashcam & Video Telematics Snapshots ───────────────────────────
  async listMediaSnapshots(tenantId: string, vehicleId?: string) {
    const params: any[] = [tenantId];
    let sql = `SELECT m.*, m.speed::float AS speed,
                      m.latitude::float AS latitude, m.longitude::float AS longitude,
                      v.name AS vehicle_name
               FROM public.media_snapshots m
               JOIN public.vehicles v ON v.id = m.vehicle_id
               WHERE m.tenant_id = $1`;
    if (vehicleId) {
      params.push(vehicleId);
      sql += ` AND m.vehicle_id = $2`;
    }
    sql += ` ORDER BY m.created_at DESC LIMIT 50`;
    const { rows } = await this.db.query(sql, params);
    return rows;
  }

  async createMediaSnapshot(tenantId: string, dto: any) {
    if (!dto.vehicle_id) throw new BadRequestException('Véhicule requis.');
    return this.db.queryOne(
      `INSERT INTO public.media_snapshots
         (tenant_id, vehicle_id, camera_channel, event_type, speed, latitude, longitude, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        tenantId,
        dto.vehicle_id,
        dto.camera_channel || 'road_cam',
        dto.event_type || 'manual_capture',
        dto.speed ?? 0,
        dto.latitude ?? null,
        dto.longitude ?? null,
        dto.notes || 'Capture Dashcam HD SFTMGPS',
      ],
    );
  }

  async deleteMediaSnapshot(tenantId: string, id: string) {
    await this.db.query(`DELETE FROM public.media_snapshots WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
    return { deleted: true, id };
  }

  // ─── 13. 2026 Executive Bento Analytics Overview (TTL Cached for Instant Load) ─
  async getAnalyticsOverview(tenantId: string) {
    const cached = this.analyticsCache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      this.cacheHits += 1;
      return cached.data;
    }
    this.cacheMisses += 1;
    const [counts, fuelSum, maintSum, expSum, dailyTrend, taskBreakdown, vehicleDailyDist] = await Promise.all([
      this.db.queryOne(
        `SELECT
           (SELECT COUNT(*)::int FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL) AS vehicles,
           (SELECT COUNT(*)::int FROM public.drivers WHERE tenant_id = $1 AND deleted_at IS NULL) AS drivers,
           (SELECT COUNT(*)::int FROM public.gps_devices WHERE tenant_id = $1 AND deleted_at IS NULL) AS devices,
           (SELECT COUNT(*)::int FROM public.geofences WHERE tenant_id = $1 AND deleted_at IS NULL) AS geofences,
           (SELECT COUNT(*)::int FROM public.pois WHERE tenant_id = $1) AS pois,
           (SELECT COUNT(*)::int FROM public.fleet_tasks WHERE tenant_id = $1 AND status != 'completed') AS open_tasks,
           (SELECT COUNT(*)::int FROM public.alerts WHERE tenant_id = $1 AND resolved = false) AS open_alerts`,
        [tenantId],
      ),
      this.db.queryOne(
        `SELECT COALESCE(SUM(cost), 0)::float AS cost, COALESCE(SUM(liters), 0)::float AS liters
         FROM public.fuel_logs WHERE tenant_id = $1`,
        [tenantId],
      ),
      this.db.queryOne(
        `SELECT COALESCE(SUM(cost), 0)::float AS cost
         FROM public.maintenance_logs WHERE tenant_id = $1 AND deleted_at IS NULL`,
        [tenantId],
      ),
      this.db.queryOne(
        `SELECT COALESCE(SUM(amount), 0)::float AS cost
         FROM public.fleet_expenses WHERE tenant_id = $1`,
        [tenantId],
      ),
      this.db.query(
        `SELECT to_char(date_trunc('day', t.timestamp), 'DD/MM') AS day,
                COUNT(*)::int AS points,
                ROUND(AVG(t.speed)::numeric, 1)::float AS avg_speed,
                ROUND(MAX(t.speed)::numeric, 1)::float AS max_speed
         FROM public.gps_telemetry t
         JOIN public.vehicles v ON v.id = t.vehicle_id
         WHERE v.tenant_id = $1 AND t.timestamp >= now() - interval '7 days'
         GROUP BY date_trunc('day', t.timestamp)
         ORDER BY date_trunc('day', t.timestamp) ASC`,
        [tenantId],
      ),
      this.db
        .query(
          `SELECT status, COUNT(*)::int AS cnt
           FROM public.fleet_tasks
           WHERE tenant_id = $1
           GROUP BY status`,
          [tenantId],
        )
        .catch(() => ({ rows: [] as any[] })),
      this.db
        .query(
          `WITH pts AS (
             SELECT
               v.id AS vehicle_id,
               v.name AS vehicle_name,
               date_trunc('day', t.timestamp)::date AS day_date,
               t.latitude::float AS lat,
               t.longitude::float AS lng,
               LAG(t.latitude::float) OVER (PARTITION BY v.id, date_trunc('day', t.timestamp)::date ORDER BY t.timestamp) AS prev_lat,
               LAG(t.longitude::float) OVER (PARTITION BY v.id, date_trunc('day', t.timestamp)::date ORDER BY t.timestamp) AS prev_lng
             FROM public.gps_telemetry t
             JOIN public.vehicles v ON v.id = t.vehicle_id
             WHERE v.tenant_id = $1
               AND v.deleted_at IS NULL
               AND t.timestamp >= date_trunc('day', now()) - interval '4 days'
               AND (ABS(t.latitude) > 0.01 OR ABS(t.longitude) > 0.01)
           ),
           seg AS (
             SELECT
               vehicle_id,
               vehicle_name,
               day_date,
               CASE
                 WHEN prev_lat IS NULL THEN 0
                 ELSE 6371.0 * 2.0 * ASIN(SQRT(
                   POWER(SIN(RADIANS(lat - prev_lat) / 2.0), 2) +
                   COS(RADIANS(prev_lat)) * COS(RADIANS(lat)) *
                   POWER(SIN(RADIANS(lng - prev_lng) / 2.0), 2)
                 ))
               END AS km
             FROM pts
           )
           SELECT vehicle_id, vehicle_name, to_char(day_date, 'YYYY-MM-DD') AS day_iso,
                  ROUND(COALESCE(SUM(CASE WHEN km < 5.0 THEN km ELSE 0 END), 0)::numeric, 2)::float AS distance_km
           FROM seg
           GROUP BY vehicle_id, vehicle_name, day_date
           ORDER BY day_date DESC, vehicle_name ASC`,
          [tenantId],
        )
        .catch(() => ({ rows: [] as any[] })),
    ]);

    const fuelCost = fuelSum?.cost || 0;
    const maintCost = maintSum?.cost || 0;
    const otherCost = expSum?.cost || 0;

    // Build tasks summary
    const tasksSummary = { pending: 0, inProgress: 0, completed: 0, failed: 0 };
    for (const r of taskBreakdown.rows || []) {
      const s = String(r.status || '').toLowerCase();
      const cnt = Number(r.cnt || 0);
      if (s === 'completed' || s === 'done') tasksSummary.completed += cnt;
      else if (s === 'in_progress' || s === 'active' || s === 'en_cours') tasksSummary.inProgress += cnt;
      else if (s === 'failed' || s === 'cancelled' || s === 'canceled') tasksSummary.failed += cnt;
      else tasksSummary.pending += cnt;
    }

    // Build 5-day distance matrix (today back 4 days, matching GPSWOX layout)
    const daysIso: string[] = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      daysIso.push(d.toISOString().slice(0, 10));
    }
    const vehMap = new Map<string, { vehicleId: string; name: string; byDay: Record<string, number> }>();
    for (const row of vehicleDailyDist.rows || []) {
      if (!vehMap.has(row.vehicle_id)) {
        vehMap.set(row.vehicle_id, { vehicleId: row.vehicle_id, name: row.vehicle_name, byDay: {} });
      }
      vehMap.get(row.vehicle_id)!.byDay[row.day_iso] = Number(row.distance_km || 0);
    }
    const distanceByVehicle5d = {
      days: daysIso,
      vehicles: Array.from(vehMap.values()).map((v) => ({
        vehicleId: v.vehicleId,
        name: v.name,
        distances: daysIso.map((iso) => Number((v.byDay[iso] || 0).toFixed(2))),
      })),
    };

    const payload = {
      counts: counts || {},
      tasksSummary,
      distanceByVehicle5d,
      tco: {
        fuelCost,
        fuelLiters: fuelSum?.liters || 0,
        maintenanceCost: maintCost,
        expensesCost: otherCost,
        totalTco: parseFloat((fuelCost + maintCost + otherCost).toFixed(2)),
      },
      dailyTrend: dailyTrend.rows,
    };
    this.analyticsCache.set(tenantId, { data: payload, expiresAt: Date.now() + 35000 });
    return payload;
  }

  // ─── 14. Real-Time Server Monitoring (CPU, RAM, Storage, PostgreSQL) ───────
  async getSystemHealth() {
    const cpus = os.cpus() || [];
    const cpuCount = Math.max(1, cpus.length);
    const loadAvg = os.loadavg();
    // Estimate CPU % from CPU times or 1-min load average
    let cpuUsagePct = Math.min(100, Math.round((loadAvg[0] / cpuCount) * 100));
    if (cpuUsagePct === 0 && cpus.length > 0) {
      let idle = 0;
      let total = 0;
      for (const c of cpus) {
        idle += c.times.idle;
        total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
      }
      if (total > 0) cpuUsagePct = Math.min(100, Math.max(1, Math.round(((total - idle) / total) * 100)));
    }

    const totalMemBytes = os.totalmem();
    const freeMemBytes = os.freemem();
    const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes);
    const memPct = totalMemBytes > 0 ? Math.round((usedMemBytes / totalMemBytes) * 100) : 0;
    const procMem = process.memoryUsage();

    // Disk / Storage stats via Node 18+/20+ fs.statfsSync
    let disk = { totalGb: 0, usedGb: 0, freeGb: 0, usagePct: 0, mount: '/' };
    try {
      const targetPath = process.platform === 'win32' ? 'C:\\' : '/';
      const st = (fs as any).statfsSync?.(targetPath);
      if (st && st.blocks > 0) {
        const totalB = st.blocks * st.bsize;
        const freeB = st.bavail * st.bsize;
        const usedB = Math.max(0, totalB - freeB);
        disk = {
          totalGb: parseFloat((totalB / 1024 ** 3).toFixed(1)),
          usedGb: parseFloat((usedB / 1024 ** 3).toFixed(1)),
          freeGb: parseFloat((freeB / 1024 ** 3).toFixed(1)),
          usagePct: Math.round((usedB / totalB) * 100),
          mount: targetPath,
        };
      }
    } catch {}

    // PostgreSQL size & table counts
    let dbMetrics = { dbSizeMb: 0, telemetryRows: 0, alertsRows: 0, vehiclesRows: 0 };
    try {
      const row = await this.db.queryOne<any>(
        `SELECT
           ROUND((pg_database_size(current_database()) / 1048576.0)::numeric, 1)::float AS db_size_mb,
           (SELECT reltuples::bigint FROM pg_class WHERE relname = 'gps_telemetry' LIMIT 1) AS telemetry_est,
           (SELECT COUNT(*)::int FROM public.alerts) AS alerts_rows,
           (SELECT COUNT(*)::int FROM public.vehicles WHERE deleted_at IS NULL) AS vehicles_rows`,
      );
      if (row) {
        dbMetrics = {
          dbSizeMb: Number(row.db_size_mb || 0),
          telemetryRows: Math.max(0, Number(row.telemetry_est || 0)),
          alertsRows: Number(row.alerts_rows || 0),
          vehiclesRows: Number(row.vehicles_rows || 0),
        };
      }
    } catch {}

    return {
      timestamp: new Date().toISOString(),
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      nodeVersion: process.version,
      uptimeSeconds: Math.round(os.uptime()),
      processUptimeSeconds: Math.round(process.uptime()),
      cpu: {
        model: cpus[0]?.model || 'Server CPU',
        cores: cpuCount,
        usagePct: cpuUsagePct,
        load1m: parseFloat(loadAvg[0].toFixed(2)),
        load5m: parseFloat(loadAvg[1].toFixed(2)),
        load15m: parseFloat(loadAvg[2].toFixed(2)),
      },
      ram: {
        totalGb: parseFloat((totalMemBytes / 1024 ** 3).toFixed(2)),
        usedGb: parseFloat((usedMemBytes / 1024 ** 3).toFixed(2)),
        freeGb: parseFloat((freeMemBytes / 1024 ** 3).toFixed(2)),
        usagePct: memPct,
        nodeRssMb: Math.round(procMem.rss / 1048576),
        nodeHeapUsedMb: Math.round(procMem.heapUsed / 1048576),
        nodeHeapTotalMb: Math.round(procMem.heapTotal / 1048576),
      },
      disk,
      database: {
        ...dbMetrics,
        pool: this.db.getPoolStats(),
      },
      cache: {
        entries: this.analyticsCache.size + this.ecoCache.size,
        hits: this.cacheHits,
        misses: this.cacheMisses,
      },
    };
  }

  async optimizeSystem() {
    const t0 = Date.now();
    this.analyticsCache.clear();
    this.ecoCache.clear();
    const analyzed: string[] = [];
    for (const tbl of ['public.gps_telemetry', 'public.alerts', 'public.vehicles']) {
      try {
        await this.db.query(`ANALYZE ${tbl}`);
        analyzed.push(tbl);
      } catch {}
    }
    return {
      optimized: true,
      durationMs: Date.now() - t0,
      cachesCleared: true,
      tablesAnalyzed: analyzed,
    };
  }

  // ─── 15. Multi-Tier SaaS Reseller & Sub-Reseller Management (GPSWOX Style, Offline Billing) ─
  private hashResellerPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
  }

  async getResellerTree(tenantId: string) {
    // 1. Auto-suspend any expired accounts where auto_suspend is enabled
    try {
      await this.db.query(
        `UPDATE public.tenants
         SET billing_status = 'suspended'
         WHERE auto_suspend = true
           AND expires_at IS NOT NULL
           AND expires_at < now()
           AND billing_status != 'suspended'`,
      );
    } catch {}

    const myTenant = await this.db.queryOne<any>(
      `SELECT t.id, t.name, t.subdomain, t.plan_name, t.max_devices, t.max_sub_accounts,
              t.expires_at, t.billing_status, t.account_type, t.auto_suspend,
              (SELECT COUNT(*)::int FROM public.vehicles v WHERE v.tenant_id = t.id AND v.deleted_at IS NULL) AS used_devices,
              (SELECT COUNT(*)::int FROM public.tenants c WHERE c.parent_tenant_id = t.id AND c.deleted_at IS NULL) AS direct_children
       FROM public.tenants t WHERE t.id = $1 LIMIT 1`,
      [tenantId],
    );

    const { rows: accounts } = await this.db.query<any>(
      `WITH RECURSIVE tree AS (
         SELECT t.id, t.name, t.subdomain, t.parent_tenant_id, t.account_type, t.plan_name,
                t.max_devices, t.max_sub_accounts, t.expires_at, t.billing_status,
                t.auto_suspend, t.billing_notes, t.contact_phone, t.created_at,
                1 AS depth
         FROM public.tenants t
         WHERE t.parent_tenant_id = $1 AND t.deleted_at IS NULL
         UNION ALL
         SELECT c.id, c.name, c.subdomain, c.parent_tenant_id, c.account_type, c.plan_name,
                c.max_devices, c.max_sub_accounts, c.expires_at, c.billing_status,
                c.auto_suspend, c.billing_notes, c.contact_phone, c.created_at,
                tr.depth + 1
         FROM public.tenants c
         JOIN tree tr ON c.parent_tenant_id = tr.id
         WHERE c.deleted_at IS NULL AND tr.depth < 4
       )
       SELECT tr.*,
              pt.name AS parent_name,
              (SELECT u.email FROM public.profiles p JOIN public.users u ON u.id = p.id
               WHERE p.tenant_id = tr.id AND p.deleted_at IS NULL ORDER BY p.created_at ASC LIMIT 1) AS admin_email,
              (SELECT COUNT(*)::int FROM public.vehicles v WHERE v.tenant_id = tr.id AND v.deleted_at IS NULL) AS used_devices,
              (SELECT COUNT(*)::int FROM public.tenants sc WHERE sc.parent_tenant_id = tr.id AND sc.deleted_at IS NULL) AS sub_count
       FROM tree tr
       LEFT JOIN public.tenants pt ON pt.id = tr.parent_tenant_id
       ORDER BY tr.depth ASC, tr.created_at DESC`,
      [tenantId],
    );

    const nowMs = Date.now();
    const soonMs = nowMs + 7 * 86400 * 1000;
    const stats = {
      totalAccounts: accounts.length,
      resellers: accounts.filter((a) => a.account_type === 'reseller').length,
      subResellers: accounts.filter((a) => a.account_type === 'sub_reseller').length,
      clients: accounts.filter((a) => a.account_type === 'client').length,
      active: accounts.filter((a) => a.billing_status === 'active').length,
      suspended: accounts.filter((a) => a.billing_status === 'suspended').length,
      expiringSoon7d: accounts.filter(
        (a) =>
          a.billing_status === 'active' &&
          a.expires_at &&
          new Date(a.expires_at).getTime() >= nowMs &&
          new Date(a.expires_at).getTime() <= soonMs,
      ).length,
      totalDevicesAllocated: accounts.reduce((s, a) => s + Number(a.max_devices || 0), 0),
      totalDevicesUsed: accounts.reduce((s, a) => s + Number(a.used_devices || 0), 0),
    };

    return { myTenant, accounts, stats };
  }

  async createSubAccount(callerTenantId: string, dto: any) {
    const name = String(dto?.name || '').trim();
    const email = String(dto?.email || '').trim().toLowerCase();
    const password = String(dto?.password || '');
    if (!name || !email || password.length < 6) {
      throw new BadRequestException('Nom, email valide et mot de passe (min 6 caractères) requis.');
    }

    const accountType = ['reseller', 'sub_reseller', 'client'].includes(dto?.account_type)
      ? dto.account_type
      : 'client';
    const targetParentId = dto?.parent_tenant_id || callerTenantId;

    // Verify caller owns targetParentId (either caller itself or descendant)
    if (targetParentId !== callerTenantId) {
      const check = await this.db.queryOne(
        `WITH RECURSIVE tree AS (
           SELECT id FROM public.tenants WHERE id = $1
           UNION ALL
           SELECT t.id FROM public.tenants t JOIN tree tr ON t.parent_tenant_id = tr.id
         )
         SELECT id FROM tree WHERE id = $2 LIMIT 1`,
        [callerTenantId, targetParentId],
      );
      if (!check) throw new BadRequestException('Revendeur parent non autorisé.');
    }

    const parentRow = await this.db.queryOne<any>(
      `SELECT id, max_sub_accounts,
              (SELECT COUNT(*)::int FROM public.tenants c WHERE c.parent_tenant_id = $1 AND c.deleted_at IS NULL) AS sub_count
       FROM public.tenants WHERE id = $1`,
      [targetParentId],
    );
    if (parentRow && Number(parentRow.sub_count) >= Number(parentRow.max_sub_accounts || 50)) {
      throw new BadRequestException(
        `Quota atteint : maximum ${parentRow.max_sub_accounts} sous-comptes autorisés pour ce revendeur.`,
      );
    }

    const maxDevices = Math.max(1, Math.min(10000, Number(dto?.max_devices || 25)));
    const maxSubAccounts = accountType === 'client' ? 0 : Math.max(0, Math.min(500, Number(dto?.max_sub_accounts || 20)));
    const durationDays = Math.max(1, Number(dto?.duration_days || 30));
    const expiresAt = dto?.expires_at
      ? new Date(dto.expires_at).toISOString()
      : new Date(Date.now() + durationDays * 86400 * 1000).toISOString();
    const subdomainBase = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'sftm';
    const subdomain = `${subdomainBase}-${randomBytes(3).toString('hex')}`;
    const passwordHash = this.hashResellerPassword(password);

    return this.db.transaction(async (client) => {
      const existingEmail = await client.query(
        `SELECT id FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [email],
      );
      if (existingEmail.rows.length > 0) {
        throw new BadRequestException('Cette adresse email est déjà utilisée.');
      }

      const tenantRes = await client.query(
        `INSERT INTO public.tenants
           (name, subdomain, subscription_status, parent_tenant_id, account_type, plan_name,
            max_devices, max_sub_accounts, expires_at, billing_status, auto_suspend, billing_notes, contact_phone)
         VALUES ($1, $2, 'active', $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11)
         RETURNING *`,
        [
          name,
          subdomain,
          targetParentId,
          accountType,
          String(dto?.plan_name || (accountType === 'client' ? 'Standard' : 'Revendeur Pro')),
          maxDevices,
          maxSubAccounts,
          expiresAt,
          dto?.auto_suspend !== false,
          dto?.billing_notes ? String(dto.billing_notes) : null,
          dto?.contact_phone ? String(dto.contact_phone) : null,
        ],
      );
      const newTenant = tenantRes.rows[0];

      const userRes = await client.query(
        `INSERT INTO public.users (email, password_hash, is_active)
         VALUES ($1, $2, true)
         RETURNING id, email`,
        [email, passwordHash],
      );
      const newUser = userRes.rows[0];

      await client.query(
        `INSERT INTO public.profiles (id, tenant_id, first_name, last_name, role)
         VALUES ($1, $2, $3, $4, 'tenant_admin')`,
        [newUser.id, newTenant.id, name, accountType === 'client' ? 'Client' : 'Revendeur'],
      );

      return { ...newTenant, admin_email: email };
    });
  }

  private async assertDescendantTenant(callerTenantId: string, targetTenantId: string) {
    const row = await this.db.queryOne(
      `WITH RECURSIVE tree AS (
         SELECT id FROM public.tenants WHERE parent_tenant_id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT t.id FROM public.tenants t JOIN tree tr ON t.parent_tenant_id = tr.id WHERE t.deleted_at IS NULL
       )
       SELECT id FROM tree WHERE id = $2 LIMIT 1`,
      [callerTenantId, targetTenantId],
    );
    if (!row) throw new NotFoundException('Compte introuvable dans votre hiérarchie revendeur.');
  }

  async updateSubAccount(callerTenantId: string, targetTenantId: string, dto: any) {
    await this.assertDescendantTenant(callerTenantId, targetTenantId);
    return this.db.queryOne(
      `UPDATE public.tenants
       SET plan_name = COALESCE($1, plan_name),
           max_devices = COALESCE($2, max_devices),
           max_sub_accounts = COALESCE($3, max_sub_accounts),
           expires_at = COALESCE($4::timestamptz, expires_at),
           auto_suspend = COALESCE($5, auto_suspend),
           billing_notes = COALESCE($6, billing_notes),
           contact_phone = COALESCE($7, contact_phone)
       WHERE id = $8
       RETURNING *`,
      [
        dto?.plan_name ?? null,
        dto?.max_devices !== undefined ? Math.max(1, Number(dto.max_devices)) : null,
        dto?.max_sub_accounts !== undefined ? Math.max(0, Number(dto.max_sub_accounts)) : null,
        dto?.expires_at ? new Date(dto.expires_at).toISOString() : null,
        dto?.auto_suspend !== undefined ? Boolean(dto.auto_suspend) : null,
        dto?.billing_notes ?? null,
        dto?.contact_phone ?? null,
        targetTenantId,
      ],
    );
  }

  async renewSubAccount(callerTenantId: string, targetTenantId: string, days = 30, notes?: string) {
    await this.assertDescendantTenant(callerTenantId, targetTenantId);
    const safeDays = Math.max(1, Math.min(3650, Number(days || 30)));
    return this.db.queryOne(
      `UPDATE public.tenants
       SET expires_at = GREATEST(COALESCE(expires_at, now()), now()) + ($1 || ' days')::interval,
           billing_status = 'active',
           billing_notes = COALESCE($2, billing_notes)
       WHERE id = $3
       RETURNING *`,
      [String(safeDays), notes || null, targetTenantId],
    );
  }

  async toggleSuspendSubAccount(callerTenantId: string, targetTenantId: string) {
    await this.assertDescendantTenant(callerTenantId, targetTenantId);
    return this.db.queryOne(
      `UPDATE public.tenants
       SET billing_status = CASE WHEN billing_status = 'suspended' THEN 'active' ELSE 'suspended' END
       WHERE id = $1
       RETURNING *`,
      [targetTenantId],
    );
  }
}
