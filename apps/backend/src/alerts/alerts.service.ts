import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ResolveAlert } from '@fleet/shared';

@Injectable()
export class AlertsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT a.*,
              CASE WHEN v.id IS NOT NULL
                THEN json_build_object('name', v.name, 'license_plate', v.license_plate)
                ELSE NULL
              END AS vehicles,
              CASE WHEN g.id IS NOT NULL
                THEN json_build_object('name', g.name)
                ELSE NULL
              END AS geofences
       FROM public.alerts a
       LEFT JOIN public.vehicles v ON v.id = a.vehicle_id
       LEFT JOIN public.geofences g ON g.id = a.geofence_id
       WHERE a.tenant_id = $1
       ORDER BY a.timestamp DESC`,
      [tenantId],
    );
    return rows;
  }

  async resolve(
    tenantId: string,
    userId: string,
    id: string,
    dto: ResolveAlert,
  ) {
    const data = await this.db.queryOne(
      `UPDATE public.alerts
       SET resolved = true,
           resolved_at = now(),
           resolved_by = $1,
           notes = COALESCE($2, notes)
       WHERE id = $3 AND tenant_id = $4
       RETURNING *`,
      [userId, dto?.notes ?? null, id, tenantId],
    );

    if (!data) {
      throw new NotFoundException('Alerte introuvable ou déjà supprimée.');
    }
    return data;
  }

  async resolveAll(tenantId: string, userId: string) {
    const res = await this.db.query(
      `UPDATE public.alerts
       SET resolved = true, resolved_at = now(), resolved_by = $1
       WHERE tenant_id = $2 AND resolved = false`,
      [userId, tenantId],
    );
    return { resolvedCount: res.rowCount || 0 };
  }

  async remove(tenantId: string, id: string) {
    const res = await this.db.query(
      `DELETE FROM public.alerts WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!res.rowCount) {
      throw new NotFoundException('Alerte introuvable.');
    }
    return { deleted: true, id };
  }

  async removeAll(tenantId: string, resolvedOnly = false) {
    const sql = resolvedOnly
      ? `DELETE FROM public.alerts WHERE tenant_id = $1 AND resolved = true`
      : `DELETE FROM public.alerts WHERE tenant_id = $1`;
    const res = await this.db.query(sql, [tenantId]);
    return { deletedCount: res.rowCount || 0 };
  }
}
