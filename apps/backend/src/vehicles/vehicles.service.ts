import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateVehicle } from '@fleet/shared';

@Injectable()
export class VehiclesService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM public.vehicles WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async findOne(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `SELECT * FROM public.vehicles WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Véhicule introuvable.');
    }
    return data;
  }

  async create(tenantId: string, dto: CreateVehicle) {
    const data = await this.db.queryOne(
      `INSERT INTO public.vehicles
         (tenant_id, name, license_plate, vin, make, model, year, type, status, fuel_capacity, odometer_offset)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        tenantId,
        dto.name,
        dto.license_plate,
        dto.vin || null,
        dto.make || null,
        dto.model || null,
        dto.year || null,
        dto.type,
        dto.status,
        dto.fuel_capacity || null,
        dto.odometer_offset ?? 0,
      ],
    );
    return data;
  }

  async update(tenantId: string, id: string, dto: Partial<CreateVehicle>) {
    const allowedFields = [
      'name',
      'license_plate',
      'vin',
      'make',
      'model',
      'year',
      'type',
      'status',
      'fuel_capacity',
      'odometer_offset',
    ] as const;

    const setClauses: string[] = [];
    const values: any[] = [];

    for (const field of allowedFields) {
      if (dto[field] !== undefined) {
        values.push(dto[field] === '' ? null : dto[field]);
        setClauses.push(`${field} = $${values.length}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findOne(tenantId, id);
    }

    values.push(id, tenantId);
    const data = await this.db.queryOne(
      `UPDATE public.vehicles
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1} AND tenant_id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values,
    );

    if (!data) {
      throw new NotFoundException('Véhicule introuvable.');
    }
    return data;
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `UPDATE public.vehicles
       SET deleted_at = now()
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Véhicule introuvable.');
    }
    return { message: 'Véhicule supprimé logiquement avec succès.', id };
  }
}
