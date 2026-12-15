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

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT id, tenant_id, name, type,
              ST_AsGeoJSON(geom)::json AS geom,
              radius_meters::float AS radius_meters,
              created_at, updated_at
       FROM public.geofences
       WHERE tenant_id = $1 AND deleted_at IS NULL
       ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async findOne(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `SELECT id, tenant_id, name, type,
              ST_AsGeoJSON(geom)::json AS geom,
              radius_meters::float AS radius_meters,
              created_at, updated_at
       FROM public.geofences
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Siaje géographique introuvable.');
    }
    return data;
  }

  async create(tenantId: string, dto: CreateGeofence) {
    const geojson =
      typeof dto.geom === 'string' ? dto.geom : JSON.stringify(dto.geom);

    try {
      return await this.db.queryOne(
        `INSERT INTO public.geofences (tenant_id, name, type, geom, radius_meters)
         VALUES ($1, $2, $3, ST_SetSRID(ST_GeomFromGeoJSON($4), 4326), $5)
         RETURNING id, tenant_id, name, type,
                   ST_AsGeoJSON(geom)::json AS geom,
                   radius_meters::float AS radius_meters,
                   created_at, updated_at`,
        [tenantId, dto.name, dto.type, geojson, dto.radius_meters || null],
      );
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
