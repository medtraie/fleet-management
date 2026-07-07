import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';
import { TelemetryPayload } from '@fleet/shared';

@Processor('telemetry')
@Injectable()
export class TelemetryProcessor extends WorkerHost {
  private readonly logger = new Logger(TelemetryProcessor.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly telemetryGateway: TelemetryGateway,
  ) {
    super();
  }

  async process(job: Job<TelemetryPayload, any, string>): Promise<any> {
    const payload = job.data;

    try {
      const systemClient = this.supabaseService.getSystemClient();

      // 1. Trouver le véhicule associé à l'IMEI du boîtier GPS
      const { data: device, error: deviceError } = await systemClient
        .from('gps_devices')
        .select('vehicle_id, tenant_id')
        .eq('imei', payload.imei)
        .eq('status', 'active')
        .maybeSingle();

      if (deviceError || !device || !device.vehicle_id) {
        this.logger.warn(`Paquet GPS ignoré : Aucun véhicule actif associé à l IMEI ${payload.imei}`);
        return;
      }

      const vehicleId = device.vehicle_id;
      const tenantId = device.tenant_id;

      // 2. Insérer les coordonnées de télémétrie dans PostgreSQL
      // Format PostGIS Well-Known Text (WKT) pour le type geography/geometry
      const geomPoint = `POINT(${payload.longitude} ${payload.latitude})`;

      const { error: insertError } = await systemClient
        .from('gps_telemetry')
        .insert({
          vehicle_id: vehicleId,
          imei: payload.imei,
          timestamp: new Date(payload.timestamp).toISOString(),
          latitude: payload.latitude,
          longitude: payload.longitude,
          speed: payload.speed,
          course: payload.course || 0,
          altitude: payload.altitude || 0,
          satellites: payload.satellites || 0,
          ignition: payload.ignition,
          fuel_level: payload.fuel_level || 0,
          odometer: payload.odometer || 0,
          geom: geomPoint,
          attributes: payload.attributes || {},
        });

      if (insertError) {
        this.logger.error(`Erreur d écriture PostgreSQL pour l IMEI ${payload.imei}: ${insertError.message}`);
        return;
      }

      // 3. Diffuser la nouvelle position en temps réel via WebSocket aux clients connectés du Tenant
      this.telemetryGateway.broadcastTelemetry(tenantId, {
        vehicle_id: vehicleId,
        timestamp: payload.timestamp,
        latitude: payload.latitude,
        longitude: payload.longitude,
        speed: payload.speed,
        course: payload.course,
        ignition: payload.ignition,
        fuel_level: payload.fuel_level,
      });

    } catch (err) {
      this.logger.error(`Échec du traitement de la tâche de télémétrie ${job.id}: ${err.message}`);
    }
  }
}
