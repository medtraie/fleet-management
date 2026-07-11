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

    // ── Extraire tenant_id depuis le payload JWT (sans vérif signature — Supabase le fait en amont)
    let tenantId: string;
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      tenantId = payload?.user_metadata?.tenant_id || payload?.app_metadata?.tenant_id;
      if (!tenantId) throw new Error('tenant_id absent du token');
    } catch {
      throw new BadRequestException('Token JWT invalide ou tenant_id manquant.');
    }

    // ── Utiliser le client système (service_role) qui ne peut pas expirer
    const systemClient = this.supabaseService.getSystemClient();

    // 1. Récupérer les véhicules actifs du tenant
    const { data: vehicles, error: vError } = await systemClient
      .from('vehicles')
      .select('id, name')
      .eq('tenant_id', tenantId)
      .is('deleted_at', null);

    if (vError) throw new BadRequestException(vError.message);
    if (!vehicles || vehicles.length === 0) return [];

    const vehicleIds = vehicles.map(v => v.id);

    // 2. Récupérer la dernière position connue de chaque véhicule
    const { data: telemetry, error: tError } = await systemClient
      .from('gps_telemetry')
      .select('*')
      .in('vehicle_id', vehicleIds)
      .order('timestamp', { ascending: false })
      .limit(vehicleIds.length * 10);

    if (tError) throw new BadRequestException(tError.message);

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

    // ── Extraire tenant_id depuis le payload JWT
    let tenantId: string;
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      tenantId = payload?.user_metadata?.tenant_id || payload?.app_metadata?.tenant_id;
      if (!tenantId) throw new Error();
    } catch {
      throw new BadRequestException('Token JWT invalide ou tenant_id manquant.');
    }

    const systemClient = this.supabaseService.getSystemClient();

    // Vérifier que le véhicule appartient bien au tenant (sécurité)
    const { data: vehicleCheck } = await systemClient
      .from('vehicles')
      .select('id')
      .eq('id', vehicleId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (!vehicleCheck) throw new BadRequestException('Véhicule introuvable pour ce compte.');

    let query = systemClient
      .from('gps_telemetry')
      .select('*')
      .eq('vehicle_id', vehicleId)
      .order('timestamp', { ascending: true });

    if (start) query = query.gte('timestamp', new Date(start).toISOString());
    if (end)   query = query.lte('timestamp', new Date(end).toISOString());

    const { data, error } = await query;
    if (error) throw new BadRequestException(error.message);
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
