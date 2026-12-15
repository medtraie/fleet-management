import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateAssignment } from '@fleet/shared';

@Injectable()
export class AssignmentsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT va.*,
              CASE WHEN v.id IS NOT NULL
                THEN json_build_object('name', v.name, 'license_plate', v.license_plate)
                ELSE NULL
              END AS vehicles,
              CASE WHEN d.id IS NOT NULL
                THEN json_build_object('license_number', d.license_number, 'phone', d.phone)
                ELSE NULL
              END AS drivers
       FROM public.vehicle_assignments va
       LEFT JOIN public.vehicles v ON v.id = va.vehicle_id
       LEFT JOIN public.drivers d ON d.id = va.driver_id
       WHERE va.tenant_id = $1 AND va.released_at IS NULL
       ORDER BY va.assigned_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async create(tenantId: string, dto: CreateAssignment) {
    return this.db.transaction(async (client) => {
      const now = new Date().toISOString();

      await client.query(
        `UPDATE public.vehicle_assignments
         SET released_at = $1
         WHERE tenant_id = $2 AND vehicle_id = $3 AND released_at IS NULL`,
        [now, tenantId, dto.vehicle_id],
      );

      await client.query(
        `UPDATE public.vehicle_assignments
         SET released_at = $1
         WHERE tenant_id = $2 AND driver_id = $3 AND released_at IS NULL`,
        [now, tenantId, dto.driver_id],
      );

      const res = await client.query(
        `INSERT INTO public.vehicle_assignments (tenant_id, vehicle_id, driver_id, assigned_at)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [tenantId, dto.vehicle_id, dto.driver_id, now],
      );

      return res.rows[0];
    });
  }

  async release(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `UPDATE public.vehicle_assignments
       SET released_at = now()
       WHERE id = $1 AND tenant_id = $2 AND released_at IS NULL
       RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Affectation introuvable ou déjà clôturée.');
    }
    return { message: 'Affectation clôturée avec succès.', id };
  }
}
