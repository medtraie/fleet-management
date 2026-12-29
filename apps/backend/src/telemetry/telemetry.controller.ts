import * as fs from 'node:fs';
import * as path from 'node:path';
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

    // Optimized LATERAL index-seek query: O(vehicles) instead of scanning full gps_telemetry hypertable
    const { rows } = await this.db.query(
      `SELECT
         v.id AS "vehicleId",
         v.name,
         v.license_plate,
         t.latitude::float AS latitude,
         t.longitude::float AS longitude,
         t.speed::float AS speed,
         t.course::float AS course,
         t.altitude::float AS altitude,
         t.satellites,
         t.fuel_level::float AS fuel_level,
         t.odometer::float AS odometer,
         t.ignition,
         t.timestamp
       FROM public.vehicles v
       JOIN LATERAL (
         SELECT
           gt.latitude,
           gt.longitude,
           gt.speed,
           gt.course,
           gt.altitude,
           gt.satellites,
           gt.fuel_level,
           gt.odometer,
           gt.ignition,
           gt.timestamp
         FROM public.gps_telemetry gt
         WHERE gt.vehicle_id = v.id
         ORDER BY gt.timestamp DESC
         LIMIT 1
       ) t ON TRUE
       WHERE v.tenant_id = $1 AND v.deleted_at IS NULL`,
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

  @Post('simulate-vehicle')
  async simulateVehicle(
    @Headers('authorization') authHeader: string,
    @Body()
    dto: {
      vehicleId: string;
      latitude: number;
      longitude: number;
      speed?: number;
      course?: number;
      ignition?: boolean;
      fuel_level?: number;
      odometer?: number;
    },
  ) {
    const tenantId = await this.extractTenantId(authHeader);

    const vehicle = await this.db.queryOne<{
      id: string;
      name: string;
      license_plate: string;
    }>(
      `SELECT id, name, license_plate FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [dto.vehicleId, tenantId],
    );
    if (!vehicle) {
      throw new NotFoundException('Véhicule introuvable.');
    }

    const device = await this.db.queryOne<{ imei: string }>(
      `SELECT imei FROM public.gps_devices WHERE vehicle_id = $1 LIMIT 1`,
      [vehicle.id],
    );
    const imei = device?.imei || `SIM-${vehicle.id.slice(0, 8)}`;
    const speed = dto.speed ?? 0;
    const course = dto.course ?? 0;
    const ignition = dto.ignition !== undefined ? dto.ignition : true;
    const fuelLevel = dto.fuel_level ?? 48.5;
    const odometer = dto.odometer ?? 12540;
    const timestamp = new Date().toISOString();
    const wkt = `SRID=4326;POINT(${dto.longitude} ${dto.latitude})`;

    await this.db.query(
      `INSERT INTO public.gps_telemetry
         (vehicle_id, imei, timestamp, latitude, longitude, speed, course, ignition, fuel_level, odometer, satellites, altitude, geom)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 11, 45, ST_GeogFromText($11))`,
      [
        vehicle.id,
        imei,
        timestamp,
        dto.latitude,
        dto.longitude,
        speed,
        course,
        ignition,
        fuelLevel,
        odometer,
        wkt,
      ],
    );

    // Evaluate active overspeed alert_rules for this tenant
    const { rows: rules } = await this.db.query<{
      id: string;
      name: string;
      type: string;
      threshold: number | null;
      severity: string;
    }>(
      `SELECT id, name, type, threshold::float AS threshold, severity
       FROM public.alert_rules
       WHERE tenant_id = $1 AND is_active = true`,
      [tenantId],
    );

    for (const rule of rules) {
      if (rule.type === 'overspeed' && speed > (rule.threshold || 100)) {
        const createdAlert = await this.db.queryOne(
          `INSERT INTO public.alerts
             (tenant_id, vehicle_id, type, severity, message, timestamp, geom, resolved)
           VALUES ($1, $2, 'overspeed', $3, $4, $5, ST_GeogFromText($6), false)
           RETURNING *`,
          [
            tenantId,
            vehicle.id,
            rule.severity || 'critical',
            `${rule.name} : ${vehicle.name} roule à ${speed.toFixed(0)} km/h (limite ${rule.threshold || 100} km/h)`,
            timestamp,
            wkt,
          ],
        );
        if (createdAlert) {
          this.telemetryGateway.broadcastAlert(tenantId, {
            ...createdAlert,
            vehicles: { name: vehicle.name, license_plate: vehicle.license_plate },
          });
        }
      }
    }

    const updatePayload = {
      vehicleId: vehicle.id,
      name: vehicle.name,
      license_plate: vehicle.license_plate,
      latitude: dto.latitude,
      longitude: dto.longitude,
      speed,
      course,
      ignition,
      fuel_level: fuelLevel,
      odometer,
      timestamp,
    };

    this.telemetryGateway.broadcastTelemetry(tenantId, updatePayload);
    return { success: true, data: updatePayload };
  }

  /**
   * Headless Multi-Protocol Bridge (200+ Traccar Protocols on Custom Ports 7001-7350).
   * Receives decoded GPS + multi-sensor payloads (CANBUS, OBD-II, Fuel LLS, Cold-Chain Temp, RFID, Alarms)
   * from the local headless sftm-protocol-engine container and injects them directly into SFTMGPS.
   */
  @Post('traccar-bridge')
  async ingestFromProtocolEngine(
    @Headers('x-bridge-secret') bridgeSecret: string,
    @Body() body: any,
  ) {
    const expected =
      this.configService.get<string>('TRACCAR_BRIDGE_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'motwakilin-contabo-super-secret-jwt-key-change-in-prod';
    if (!bridgeSecret || bridgeSecret !== expected) {
      throw new UnauthorizedException('Invalid protocol bridge secret.');
    }

    const pos = body?.position || body || {};
    const dev = body?.device || {};
    const imei = String(dev.uniqueId || pos.uniqueId || pos.imei || '').trim();
    const lat = Number(pos.latitude);
    const lng = Number(pos.longitude);
    if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      return { accepted: false, reason: 'invalid_coordinates_or_imei' };
    }

    const device = await this.db.queryOne<{
      id: string;
      tenant_id: string;
      vehicle_id: string | null;
    }>(
      `SELECT id, tenant_id, vehicle_id FROM public.gps_devices WHERE imei = $1 AND deleted_at IS NULL LIMIT 1`,
      [imei],
    );
    if (!device || !device.vehicle_id) {
      return { accepted: false, reason: 'unregistered_imei', imei };
    }

    const vehicle = await this.db.queryOne<{ name: string; license_plate: string }>(
      `SELECT name, license_plate FROM public.vehicles WHERE id = $1 LIMIT 1`,
      [device.vehicle_id],
    );

    const attrs = (pos.attributes && typeof pos.attributes === 'object' ? pos.attributes : {}) as Record<string, any>;
    // Traccar reports speed in knots; convert to km/h
    const speedKmh = Number(((Number(pos.speed || 0)) * 1.852).toFixed(1));
    const course = Number(pos.course || 0);
    const altitude = Number(pos.altitude || 0);
    const satellites = Number(attrs.sat ?? attrs.satellites ?? 0) || null;
    const fuelRaw = attrs.fuel ?? attrs.fuelLevel ?? attrs.io89 ?? attrs.lls1;
    const fuelLevel = fuelRaw !== undefined && Number.isFinite(Number(fuelRaw)) ? Number(fuelRaw) : null;
    const odoMeters = attrs.totalDistance ?? attrs.odometer;
    const odometer =
      odoMeters !== undefined && Number.isFinite(Number(odoMeters))
        ? Number((Number(odoMeters) / 1000).toFixed(2))
        : null;
    const ignition = attrs.ignition !== undefined ? Boolean(attrs.ignition) : speedKmh > 2;
    const timestamp = pos.fixTime || pos.deviceTime || new Date().toISOString();
    const wkt = `SRID=4326;POINT(${lng} ${lat})`;

    await this.db.query(
      `INSERT INTO public.gps_telemetry
         (vehicle_id, imei, timestamp, latitude, longitude, speed, course, altitude, satellites, fuel_level, odometer, ignition, geom)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, ST_GeogFromText($13))`,
      [
        device.vehicle_id,
        imei,
        timestamp,
        lat,
        lng,
        speedKmh,
        course,
        altitude,
        satellites,
        fuelLevel,
        odometer,
        ignition,
        wkt,
      ],
    );

    const updatePayload = {
      vehicleId: device.vehicle_id,
      name: vehicle?.name || dev.name || imei,
      license_plate: vehicle?.license_plate,
      latitude: lat,
      longitude: lng,
      speed: speedKmh,
      course,
      altitude,
      satellites: satellites ?? undefined,
      fuel_level: fuelLevel ?? undefined,
      odometer: odometer ?? undefined,
      ignition,
      protocol: pos.protocol || 'universal',
      timestamp,
    };

    this.telemetryGateway.broadcastTelemetry(device.tenant_id, updatePayload);
    return { accepted: true, protocol: pos.protocol || 'universal', vehicleId: device.vehicle_id };
  }

  /**
   * Returns the complete live catalog of all 200+ custom protocol ports (7001-7350 + native 6001-6022 + 5001).
   */
  @Get('protocol-ports')
  async getProtocolPortsCatalog() {
    const candidates = [
      path.resolve(process.cwd(), 'deploy', 'protocol-ports.json'),
      path.resolve(process.cwd(), '..', '..', 'deploy', 'protocol-ports.json'),
      '/root/fleet-management/deploy/protocol-ports.json',
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          return JSON.parse(fs.readFileSync(p, 'utf8'));
        } catch {}
      }
    }
    return { total: 0, portOffset: 2000, serverIp: '212.56.41.133', protocols: [] };
  }
}
