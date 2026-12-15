import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';
import { TelemetryPayload } from '@fleet/shared';

@Processor('telemetry')
@Injectable()
export class TelemetryProcessor extends WorkerHost {
  private readonly logger = new Logger(TelemetryProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly telemetryGateway: TelemetryGateway,
  ) {
    super();
  }

  async process(job: Job<TelemetryPayload, any, string>): Promise<any> {
    const payload = job.data;

    try {
      // 1. Trouver le véhicule associé à l'IMEI du boîtier GPS
      const device = await this.db.queryOne<{
        id: string;
        vehicle_id: string | null;
        tenant_id: string;
        status: string;
      }>(
        `SELECT id, vehicle_id, tenant_id, status
         FROM public.gps_devices
         WHERE imei = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [payload.imei],
      );

      if (!device || !device.vehicle_id) {
        this.logger.warn(
          `Paquet GPS ignoré : Aucun véhicule actif associé à l'IMEI ${payload.imei}`,
        );
        return;
      }

      const vehicleId = device.vehicle_id;
      const tenantId = device.tenant_id;

      // Mettre à jour le statut du boîtier en 'online'
      if (device.status !== 'online') {
        await this.db.query(
          `UPDATE public.gps_devices SET status = 'online' WHERE id = $1`,
          [device.id],
        );
        this.logger.log(
          `📱 Boîtier GPS IMEI ${payload.imei} est maintenant ONLINE`,
        );
      }

      const vehicle = await this.db.queryOne<{ name: string }>(
        `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
        [vehicleId],
      );
      const vehicleName = vehicle?.name || 'Véhicule';

      // 2. Insérer les coordonnées de télémétrie dans PostgreSQL (Contabo)
      const wktPoint = `SRID=4326;POINT(${payload.longitude} ${payload.latitude})`;
      const isoTimestamp = new Date(payload.timestamp).toISOString();

      await this.db.query(
        `INSERT INTO public.gps_telemetry
           (vehicle_id, imei, timestamp, latitude, longitude, speed, course, altitude, satellites, ignition, fuel_level, odometer, geom, attributes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, ST_GeogFromText($13), $14)`,
        [
          vehicleId,
          payload.imei,
          isoTimestamp,
          payload.latitude,
          payload.longitude,
          payload.speed,
          payload.course || 0,
          payload.altitude || 0,
          payload.satellites || 0,
          payload.ignition,
          payload.fuel_level || 0,
          payload.odometer || 0,
          wktPoint,
          JSON.stringify(payload.attributes || {}),
        ],
      );

      // 3. Traiter les géofences (Geofence entry/exit check)
      const { rows: geofences } = await this.db.query<{
        id: string;
        name: string;
      }>(
        `SELECT id, name FROM public.geofences WHERE tenant_id = $1 AND deleted_at IS NULL`,
        [tenantId],
      );

      if (geofences.length > 0) {
        for (const geofence of geofences) {
          const checkRes = await this.db.queryOne<{ is_inside: boolean }>(
            `SELECT public.check_point_in_geofence($1::uuid, $2::numeric, $3::numeric) AS is_inside`,
            [geofence.id, payload.latitude, payload.longitude],
          );

          const isInside = checkRes?.is_inside;

          if (isInside === false) {
            const activeAlert = await this.db.queryOne<{ id: string }>(
              `SELECT id FROM public.alerts
               WHERE vehicle_id = $1 AND geofence_id = $2 AND type = 'geofence_exit' AND resolved = false
               LIMIT 1`,
              [vehicleId, geofence.id],
            );

            if (!activeAlert) {
              await this.db.query(
                `INSERT INTO public.alerts
                   (tenant_id, vehicle_id, geofence_id, type, severity, message, timestamp, geom, resolved)
                 VALUES ($1, $2, $3, 'geofence_exit', 'warning', $4, $5, ST_GeogFromText($6), false)`,
                [
                  tenantId,
                  vehicleId,
                  geofence.id,
                  `Le véhicule a franchi la limite et quitté la zone : ${geofence.name}`,
                  isoTimestamp,
                  wktPoint,
                ],
              );

              this.logger.warn(
                `[Alerte] Véhicule ${vehicleId} sorti de la géofence ${geofence.name}`,
              );
              this.telemetryGateway.broadcastAlert(tenantId, {
                vehicle_id: vehicleId,
                geofence_name: geofence.name,
                type: 'geofence_exit',
                message: `Le véhicule a quitté la zone : ${geofence.name}`,
                timestamp: payload.timestamp,
              });
            }
          } else if (isInside === true) {
            const resolvedRes = await this.db.query(
              `UPDATE public.alerts
               SET resolved = true, resolved_at = now()
               WHERE vehicle_id = $1 AND geofence_id = $2 AND type = 'geofence_exit' AND resolved = false
               RETURNING id`,
              [vehicleId, geofence.id],
            );

            if (resolvedRes.rows.length > 0) {
              this.logger.log(
                `[Alerte Résolue] Véhicule ${vehicleId} est retourné dans la géofence ${geofence.name}`,
              );
            }
          }
        }
      }

      // 3b. Évaluer les règles d'alertes personnalisées (survitesse, etc.)
      const { rows: rules } = await this.db.query<{
        name: string;
        type: string;
        threshold: number | null;
        severity: string;
      }>(
        `SELECT name, type, threshold::float AS threshold, severity
         FROM public.alert_rules
         WHERE tenant_id = $1 AND is_active = true`,
        [tenantId],
      );

      for (const rule of rules) {
        if (rule.type === 'overspeed' && payload.speed > (rule.threshold || 100)) {
          const created = await this.db.queryOne(
            `INSERT INTO public.alerts
               (tenant_id, vehicle_id, type, severity, message, timestamp, geom, resolved)
             VALUES ($1, $2, 'overspeed', $3, $4, $5, ST_GeogFromText($6), false)
             RETURNING *`,
            [
              tenantId,
              vehicleId,
              rule.severity || 'critical',
              `${rule.name} : ${vehicleName} roule à ${payload.speed} km/h (limite ${rule.threshold || 100} km/h)`,
              isoTimestamp,
              wktPoint,
            ],
          );
          if (created) {
            this.telemetryGateway.broadcastAlert(tenantId, {
              ...created,
              vehicles: { name: vehicleName },
            });
          }
        }
      }

      // 4. Diffuser la nouvelle position en temps réel via WebSocket aux clients connectés du Tenant
      this.telemetryGateway.broadcastTelemetry(tenantId, {
        vehicleId,
        vehicle_id: vehicleId,
        name: vehicleName,
        timestamp: payload.timestamp,
        latitude: payload.latitude,
        longitude: payload.longitude,
        speed: payload.speed,
        course: payload.course,
        ignition: payload.ignition,
        fuel_level: payload.fuel_level,
      });
    } catch (err: any) {
      this.logger.error(
        `Échec du traitement de la tâche de télémétrie ${job.id}: ${err.message}`,
      );
    }
  }
}
