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
           notes = $2
       WHERE id = $3 AND tenant_id = $4
       RETURNING *`,
      [userId, dto.notes, id, tenantId],
    );

    if (!data) {
      throw new NotFoundException('Alerte introuvable ou déjà supprimée.');
    }
    return data;
  }
}
