import { Controller, Post, Get, Body, Headers, Param, Query, NotFoundException, BadRequestException } from '@nestjs/common';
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

  // ─── IMPORTANT: @Get('latest') doit être AVANT @Get(':vehicleId/history') ───
  // car NestJS match les routes dans l'ordre de déclaration.
  // Si ':vehicleId' est en premier, 'latest' serait traité comme un vehicleId!
  @Get('latest')
  async getLatestPositions(@Headers('authorization') authHeader: string) {
    const token = authHeader?.split(' ')[1];
    if (!token) throw new BadRequestException('Jeton d\'authentification manquant.');

    const client = this.supabaseService.getClientForUser(token);

    // 1. Récupérer tous les véhicules actifs du tenant (RLS s'applique)
    const { data: vehicles, error: vError } = await client
      .from('vehicles')
      .select('id, name')
      .is('deleted_at', null);

    if (vError) {
      throw new BadRequestException(vError.message);
    }

    if (!vehicles || vehicles.length === 0) return [];

    const vehicleIds = vehicles.map(v => v.id);

    // 2. Récupérer la DERNIÈRE position de chaque véhicule directement
    const { data: telemetry, error: tError } = await client
      .from('gps_telemetry')
      .select('*')
      .in('vehicle_id', vehicleIds)
      .order('timestamp', { ascending: false })
      .limit(vehicleIds.length * 5); // Limiter pour performances

    if (tError) {
      throw new BadRequestException(tError.message);
    }

    // 3. Ne conserver que la dernière trame reçue pour chaque véhicule
    const latestMap: { [key: string]: any } = {};
    if (telemetry) {
      for (const row of telemetry) {
        if (!latestMap[row.vehicle_id]) {
          const vehicle = vehicles.find(v => v.id === row.vehicle_id);
          latestMap[row.vehicle_id] = {
            vehicleId: row.vehicle_id,
            name: vehicle?.name || 'Véhicule',
            latitude: row.latitude,
            longitude: row.longitude,
            speed: row.speed,
            course: row.course,
            ignition: row.ignition,
            timestamp: row.timestamp,
          };
        }
      }
    }

    return Object.values(latestMap);
  }

  @Get(':vehicleId/history')
  async getHistory(
    @Headers('authorization') authHeader: string,
    @Param('vehicleId') vehicleId: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
  ) {
    const token = authHeader?.split(' ')[1];
    if (!token) throw new BadRequestException('Jeton d\'authentification manquant.');

    const client = this.supabaseService.getClientForUser(token);

    let query = client
      .from('gps_telemetry')
      .select('*')
      .eq('vehicle_id', vehicleId)
      .order('timestamp', { ascending: true });

    if (start) {
      query = query.gte('timestamp', new Date(start).toISOString());
    }
    if (end) {
      query = query.lte('timestamp', new Date(end).toISOString());
    }

    const { data, error } = await query;
    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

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
