import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateMaintenance } from '@fleet/shared';

@Injectable()
export class MaintenanceService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT m.*,
              COALESCE(m.scheduled_at, m.service_date::timestamptz) AS scheduled_at,
              CASE WHEN v.id IS NOT NULL
                THEN json_build_object('name', v.name, 'license_plate', v.license_plate)
                ELSE NULL
              END AS vehicles
       FROM public.maintenance_logs m
       LEFT JOIN public.vehicles v ON v.id = m.vehicle_id
       WHERE m.tenant_id = $1 AND m.deleted_at IS NULL
       ORDER BY COALESCE(m.scheduled_at, m.service_date::timestamptz) DESC`,
      [tenantId],
    );
    return rows;
  }

  async create(tenantId: string, dto: CreateMaintenance) {
    const scheduledIso = dto.scheduled_at.toISOString();
    const serviceDate = scheduledIso.split('T')[0];

    try {
      return await this.db.queryOne(
        `INSERT INTO public.maintenance_logs
           (tenant_id, vehicle_id, description, service_date, scheduled_at, completed_at, cost, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          tenantId,
          dto.vehicle_id,
          dto.description,
          serviceDate,
          scheduledIso,
          dto.completed_at ? dto.completed_at.toISOString() : null,
          dto.cost ?? 0,
          dto.status || 'scheduled',
        ],
      );
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  async update(
    tenantId: string,
    id: string,
    dto: Partial<CreateMaintenance>,
  ) {
    const setClauses: string[] = [];
    const values: any[] = [];

    if (dto.vehicle_id !== undefined) {
      values.push(dto.vehicle_id);
      setClauses.push(`vehicle_id = $${values.length}`);
    }
    if (dto.description !== undefined) {
      values.push(dto.description);
      setClauses.push(`description = $${values.length}`);
    }
    if (dto.scheduled_at !== undefined) {
      const iso = dto.scheduled_at.toISOString();
      values.push(iso);
      setClauses.push(`scheduled_at = $${values.length}`);
      values.push(iso.split('T')[0]);
      setClauses.push(`service_date = $${values.length}`);
    }
    if (dto.completed_at !== undefined) {
      values.push(dto.completed_at ? dto.completed_at.toISOString() : null);
      setClauses.push(`completed_at = $${values.length}`);
    }
    if (dto.cost !== undefined) {
      values.push(dto.cost);
      setClauses.push(`cost = $${values.length}`);
    }
    if (dto.status !== undefined) {
      values.push(dto.status);
      setClauses.push(`status = $${values.length}`);
    }

    if (setClauses.length === 0) {
      throw new BadRequestException('Aucune donnée à mettre à jour.');
    }

    values.push(id, tenantId);
    const data = await this.db.queryOne(
      `UPDATE public.maintenance_logs
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1} AND tenant_id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values,
    );

    if (!data) {
      throw new NotFoundException('Fiche de maintenance introuvable.');
    }
    return data;
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `DELETE FROM public.maintenance_logs WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Fiche de maintenance introuvable.');
    }
    return { message: 'Fiche de maintenance supprimée avec succès.', id };
  }
}
