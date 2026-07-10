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
        .select('id, vehicle_id, tenant_id, status')
        .eq('imei', payload.imei)
        .maybeSingle();

      if (deviceError || !device || !device.vehicle_id) {
        this.logger.warn(`Paquet GPS ignoré : Aucun véhicule actif associé à l IMEI ${payload.imei}`);
        return;
      }

      const vehicleId = device.vehicle_id;
      const tenantId = device.tenant_id;

      // Mettre à jour le statut du boîtier en 'online'
      if (device.status !== 'online') {
        await systemClient
          .from('gps_devices')
          .update({ status: 'online' })
          .eq('id', device.id);
        this.logger.log(`📱 Boîtier GPS IMEI ${payload.imei} est maintenant ONLINE`);
      }

      // Récupérer le nom du véhicule pour le diffuser en temps réel
      const { data: vehicle } = await systemClient
        .from('vehicles')
        .select('name')
        .eq('id', vehicleId)
        .maybeSingle();

      const vehicleName = vehicle?.name || 'Véhicule';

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

      // 3. Traiter les السياجات الجغرافية (Geofence entry/exit check)
      const { data: geofences } = await systemClient
        .from('geofences')
        .select('id, name')
        .eq('tenant_id', tenantId)
        .is('deleted_at', null);

      if (geofences && geofences.length > 0) {
        for (const geofence of geofences) {
          // Appeler la fonction SQL PostGIS pour vérifier la présence du point dans le sillage
          const { data: isInside, error: rpcError } = await systemClient.rpc('check_point_in_geofence', {
            geofence_id: geofence.id,
            lat: payload.latitude,
            lon: payload.longitude,
          });

          if (rpcError) {
            this.logger.error(`Erreur RPC PostGIS pour la géofence ${geofence.name}: ${rpcError.message}`);
            continue;
          }

          if (isInside === false) {
            // Sortie de zone : Vérifier s'il y a déjà une alerte active non résolue
            const { data: activeAlert } = await systemClient
              .from('alerts')
              .select('id')
              .eq('vehicle_id', vehicleId)
              .eq('geofence_id', geofence.id)
              .eq('type', 'geofence_exit')
              .eq('resolved', false)
              .maybeSingle();

            if (!activeAlert) {
              // Créer une nouvelle alerte de sortie de zone
              const { error: alertError } = await systemClient
                .from('alerts')
                .insert({
                  tenant_id: tenantId,
                  vehicle_id: vehicleId,
                  geofence_id: geofence.id,
                  type: 'geofence_exit',
                  severity: 'warning',
                  message: `Le véhicule a franchi la limite et quitté la zone : ${geofence.name}`,
                  timestamp: new Date(payload.timestamp).toISOString(),
                  geom: geomPoint,
                  resolved: false,
                });

              if (!alertError) {
                this.logger.warn(`[Alerte] Véhicule ${vehicleId} sorti de la géofence ${geofence.name}`);
                // Diffuser l'alerte en temps réel via WebSockets
                this.telemetryGateway.broadcastAlert(tenantId, {
                  vehicle_id: vehicleId,
                  geofence_name: geofence.name,
                  type: 'geofence_exit',
                  message: `Le véhicule a quitté la zone : ${geofence.name}`,
                  timestamp: payload.timestamp,
                });
              }
            }
          } else if (isInside === true) {
            // Retour dans la zone : Résoudre automatiquement toute alerte de sortie active
            const { data: resolvedAlert, error: resolveError } = await systemClient
              .from('alerts')
              .update({
                resolved: true,
                resolved_at: new Date().toISOString(),
              })
              .eq('vehicle_id', vehicleId)
              .eq('geofence_id', geofence.id)
              .eq('type', 'geofence_exit')
              .eq('resolved', false)
              .select();

            if (!resolveError && resolvedAlert && resolvedAlert.length > 0) {
              this.logger.log(`[Alerte Résolue] Véhicule ${vehicleId} est retourné dans la géofence ${geofence.name}`);
            }
          }
        }
      }

      // 4. Diffuser la nouvelle position en temps réel via WebSocket aux clients connectés du Tenant
      this.telemetryGateway.broadcastTelemetry(tenantId, {
        vehicleId: vehicleId,      // Pour la compatibilité camelCase (utilisé par le frontend)
        vehicle_id: vehicleId,     // Pour la compatibilité snake_case
        name: vehicleName,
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
