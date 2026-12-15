import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateDriver } from '@fleet/shared';

@Injectable()
export class DriversService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM public.drivers WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async findOne(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `SELECT * FROM public.drivers WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Chauffeur introuvable.');
    }
    return data;
  }

  async create(tenantId: string, dto: CreateDriver) {
    return this.db.queryOne(
      `INSERT INTO public.drivers
         (tenant_id, profile_id, license_number, license_expiry, status, phone)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        tenantId,
        dto.profile_id || null,
        dto.license_number,
        dto.license_expiry ? new Date(dto.license_expiry).toISOString().split('T')[0] : null,
        dto.status || 'available',
        dto.phone || null,
      ],
    );
  }

  async update(tenantId: string, id: string, dto: Partial<CreateDriver>) {
    const allowedFields = [
      'profile_id',
      'license_number',
      'license_expiry',
      'status',
      'phone',
    ] as const;

    const setClauses: string[] = [];
    const values: any[] = [];

    for (const field of allowedFields) {
      if (dto[field] !== undefined) {
        let val: any = dto[field];
        if (field === 'license_expiry' && val) {
          val = new Date(val).toISOString().split('T')[0];
        }
        values.push(val === '' ? null : val);
        setClauses.push(`${field} = $${values.length}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findOne(tenantId, id);
    }

    values.push(id, tenantId);
    const data = await this.db.queryOne(
      `UPDATE public.drivers
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1} AND tenant_id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values,
    );

    if (!data) {
      throw new NotFoundException('Chauffeur introuvable.');
    }
    return data;
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `UPDATE public.drivers
       SET deleted_at = now()
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Chauffeur introuvable.');
    }
    return { message: 'Chauffeur supprimé logiquement avec succès.', id };
  }
}
