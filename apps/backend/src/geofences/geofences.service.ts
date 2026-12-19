import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateGeofence } from '@fleet/shared';

@Injectable()
export class GeofencesService {
  constructor(private readonly db: DatabaseService) {}

  private async ensureStylesTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.geofence_styles (
        geofence_id UUID PRIMARY KEY,
        color VARCHAR(20) NOT NULL DEFAULT '#06b6d4',
        shape VARCHAR(20) NOT NULL DEFAULT 'circle'
      )
    `);
  }

  async findAll(tenantId: string) {
    await this.ensureStylesTable();
    const { rows } = await this.db.query(
      `SELECT g.id, g.tenant_id, g.name, g.type,
              ST_AsGeoJSON(g.geom)::json AS geom,
              g.radius_meters::float AS radius_meters,
              COALESCE(s.color, '#06b6d4') AS color,
              COALESCE(s.shape, g.type::text) AS shape,
              g.created_at, g.updated_at
       FROM public.geofences g
       LEFT JOIN public.geofence_styles s ON s.geofence_id = g.id
       WHERE g.tenant_id = $1 AND g.deleted_at IS NULL
       ORDER BY g.created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async findOne(tenantId: string, id: string) {
    await this.ensureStylesTable();
    const data = await this.db.queryOne(
      `SELECT g.id, g.tenant_id, g.name, g.type,
              ST_AsGeoJSON(g.geom)::json AS geom,
              g.radius_meters::float AS radius_meters,
              COALESCE(s.color, '#06b6d4') AS color,
              COALESCE(s.shape, g.type::text) AS shape,
              g.created_at, g.updated_at
       FROM public.geofences g
       LEFT JOIN public.geofence_styles s ON s.geofence_id = g.id
       WHERE g.id = $1 AND g.tenant_id = $2 AND g.deleted_at IS NULL
       LIMIT 1`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Siaje géographique introuvable.');
    }
    return data;
  }

  async create(tenantId: string, dto: CreateGeofence & { color?: string; shape?: string }) {
    await this.ensureStylesTable();
    const geojson =
      typeof dto.geom === 'string' ? dto.geom : JSON.stringify(dto.geom);
    const color = dto.color || '#06b6d4';
    const shape = dto.shape || dto.type || 'circle';

    try {
      const created = await this.db.queryOne<any>(
        `INSERT INTO public.geofences (tenant_id, name, type, geom, radius_meters)
         VALUES ($1, $2, $3, ST_SetSRID(ST_GeomFromGeoJSON($4), 4326), $5)
         RETURNING id, tenant_id, name, type,
                   ST_AsGeoJSON(geom)::json AS geom,
                   radius_meters::float AS radius_meters,
                   created_at, updated_at`,
        [tenantId, dto.name, dto.type, geojson, dto.radius_meters || null],
      );
      if (created?.id) {
        await this.db.query(
          `INSERT INTO public.geofence_styles (geofence_id, color, shape)
           VALUES ($1, $2, $3)
           ON CONFLICT (geofence_id) DO UPDATE SET color = EXCLUDED.color, shape = EXCLUDED.shape`,
          [created.id, color, shape],
        );
      }
      return { ...created, color, shape };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `UPDATE public.geofences
       SET deleted_at = now()
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Siaje géographique introuvable.');
    }
    return { message: 'Siaje géographique supprimé avec succès.', id };
  }
}
