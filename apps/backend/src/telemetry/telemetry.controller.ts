import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Param,
  Query,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';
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
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly telemetryGateway: TelemetryGateway,
  ) {}

  private async extractTenantId(authHeader: string): Promise<string> {
    const token = authHeader?.split(' ')[1];
    if (!token) {
      throw new UnauthorizedException("Jeton d'authentification manquant.");
    }
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret:
          this.configService.get<string>('JWT_SECRET') ||
          'motwakilin-contabo-super-secret-jwt-key-change-in-prod',
      });
      const tenantId =
        payload?.tenant_id ||
        payload?.user_metadata?.tenant_id ||
        payload?.app_metadata?.tenant_id;
      if (!tenantId) throw new Error('tenant_id absent');
      return tenantId;
    } catch {
      throw new UnauthorizedException(
        'Token JWT invalide, expiré ou tenant_id manquant.',
      );
    }
  }

  @Get('latest')
  async getLatestPositions(@Headers('authorization') authHeader: string) {
    const tenantId = await this.extractTenantId(authHeader);

    const { rows } = await this.db.query(
      `SELECT DISTINCT ON (v.id)
         v.id AS "vehicleId",
         v.name,
         t.latitude::float AS latitude,
         t.longitude::float AS longitude,
         t.speed::float AS speed,
         t.course::float AS course,
         t.ignition,
         t.timestamp
       FROM public.vehicles v
       JOIN public.gps_telemetry t ON t.vehicle_id = v.id
       WHERE v.tenant_id = $1 AND v.deleted_at IS NULL
       ORDER BY v.id, t.timestamp DESC`,
      [tenantId],
    );

    return rows;
  }

  @Get(':vehicleId/history')
  async getHistory(
    @Headers('authorization') authHeader: string,
    @Param('vehicleId') vehicleId: string,
    @Query('start') start?: string,
    @Query('end') end?: string,
  ) {
    const tenantId = await this.extractTenantId(authHeader);

    const vehicleCheck = await this.db.queryOne(
      `SELECT id FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [vehicleId, tenantId],
    );

    if (!vehicleCheck) {
      throw new BadRequestException('Véhicule introuvable pour ce compte.');
    }

    const params: any[] = [vehicleId];
    let sql = `SELECT id, vehicle_id, imei, timestamp,
                      latitude::float AS latitude,
                      longitude::float AS longitude,
                      speed::float AS speed,
                      course::float AS course,
                      altitude::float AS altitude,
                      satellites, ignition,
                      fuel_level::float AS fuel_level,
                      odometer::float AS odometer,
                      attributes, created_at
               FROM public.gps_telemetry
               WHERE vehicle_id = $1`;

    if (start) {
      params.push(new Date(start).toISOString());
      sql += ` AND timestamp >= $${params.length}`;
    }
    if (end) {
      params.push(new Date(end).toISOString());
      sql += ` AND timestamp <= $${params.length}`;
    }

    sql += ` ORDER BY timestamp ASC`;

    const { rows } = await this.db.query(sql, params);
    return rows;
  }

  @Post('simulate')
  async simulate(@Body() dto: SimulateTelemetryDto) {
    const device = await this.db.queryOne<{
      id: string;
      vehicle_id: string | null;
      tenant_id: string;
    }>(
      `SELECT id, vehicle_id, tenant_id FROM public.gps_devices WHERE imei = $1 AND deleted_at IS NULL LIMIT 1`,
      [dto.imei],
    );

    if (!device) {
      throw new NotFoundException(
        `Boîtier GPS avec IMEI ${dto.imei} introuvable.`,
      );
    }

    if (!device.vehicle_id) {
      throw new BadRequestException(
        `Le boîtier GPS avec IMEI ${dto.imei} n'est associé à aucun véhicule.`,
      );
    }

    const vehicle = await this.db.queryOne<{ name: string }>(
      `SELECT name FROM public.vehicles WHERE id = $1 LIMIT 1`,
      [device.vehicle_id],
    );
    const vehicleName = vehicle?.name || 'Véhicule';

    const geomPoint = `POINT(${dto.longitude} ${dto.latitude})`;
    const timestamp = new Date().toISOString();

    await this.db.query(
      `INSERT INTO public.gps_telemetry
         (vehicle_id, imei, timestamp, latitude, longitude, speed, course, ignition, geom)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, ST_GeogFromText($9))`,
      [
        device.vehicle_id,
        dto.imei,
        timestamp,
        dto.latitude,
        dto.longitude,
        dto.speed || 0,
        dto.course || 0,
        dto.ignition !== undefined ? dto.ignition : true,
        `SRID=4326;${geomPoint}`,
      ],
    );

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
      },
    };
  }
}
