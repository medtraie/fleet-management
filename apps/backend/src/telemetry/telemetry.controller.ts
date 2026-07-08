import { Controller, Post, Body, NotFoundException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { TelemetryGateway } from './telemetry.gateway';

class SimulateTelemetryDto {
  imei: string;
  latitude: number;
  longitude: number;
  speed?: number;
  course?: number;
  ignition?: boolean;
}

@Controller('telemetry')
export class TelemetryController {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly telemetryGateway: TelemetryGateway,
  ) {}

  @Post('simulate')
  async simulate(@Body() dto: SimulateTelemetryDto) {
    const systemClient = this.supabaseService.getSystemClient();

    // 1. Trouver le boîtier GPS par son IMEI
    const { data: device, error: deviceError } = await systemClient
      .from('gps_devices')
      .select('id, vehicle_id, tenant_id')
      .eq('imei', dto.imei)
      .maybeSingle();

    if (deviceError || !device) {
      throw new NotFoundException(`Boîtier GPS avec IMEI ${dto.imei} introuvable.`);
    }

    if (!device.vehicle_id) {
      throw new BadRequestException(`Le boîtier GPS avec IMEI ${dto.imei} n'est associé à aucun véhicule.`);
    }

    // 2. Récupérer le nom du véhicule pour l'affichage sur la carte
    const { data: vehicle } = await systemClient
      .from('vehicles')
      .select('name')
      .eq('id', device.vehicle_id)
      .maybeSingle();

    const vehicleName = vehicle?.name || 'Véhicule';

    // 3. Écrire les coordonnées simulées dans la base de données
    const geomPoint = `POINT(${dto.longitude} ${dto.latitude})`;
    const timestamp = new Date().toISOString();

    const { error: insertError } = await systemClient
      .from('gps_telemetry')
      .insert({
        vehicle_id: device.vehicle_id,
        imei: dto.imei,
        timestamp,
        latitude: dto.latitude,
        longitude: dto.longitude,
        speed: dto.speed || 0,
        course: dto.course || 0,
        ignition: dto.ignition !== undefined ? dto.ignition : true,
        geom: geomPoint,
      });

    if (insertError) {
      throw new BadRequestException(`Échec d'enregistrement de la télémétrie : ${insertError.message}`);
    }

    // 4. Diffuser la télémétrie en temps réel via WebSockets (Socket.IO)
    this.telemetryGateway.broadcastTelemetry(device.tenant_id, {
      vehicleId: device.vehicle_id,
      name: vehicleName,
      latitude: dto.latitude,
      longitude: dto.longitude,
      speed: dto.speed || 0,
      course: dto.course || 0,
      ignition: dto.ignition !== undefined ? dto.ignition : true,
      timestamp,
    });

    return {
      success: true,
      message: 'Coordonnées GPS simulées et diffusées avec succès.',
      data: {
        vehicleId: device.vehicle_id,
        vehicleName,
        latitude: dto.latitude,
        longitude: dto.longitude,
      }
    };
  }
}
