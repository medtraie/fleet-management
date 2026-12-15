import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateFuelLog } from '@fleet/shared';

@Injectable()
export class FuelService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT f.*,
              COALESCE(f.liters, 0)::float AS amount_liters,
              CASE WHEN v.id IS NOT NULL
                THEN json_build_object('name', v.name, 'license_plate', v.license_plate)
                ELSE NULL
              END AS vehicles
       FROM public.fuel_logs f
       LEFT JOIN public.vehicles v ON v.id = f.vehicle_id
       WHERE f.tenant_id = $1
       ORDER BY f.timestamp DESC`,
      [tenantId],
    );
    return rows;
  }

  async create(tenantId: string, dto: CreateFuelLog) {
    try {
      return await this.db.queryOne(
        `INSERT INTO public.fuel_logs
           (tenant_id, vehicle_id, liters, cost, odometer, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *, liters::float AS amount_liters`,
        [
          tenantId,
          dto.vehicle_id,
          dto.amount_liters,
          dto.cost ?? 0,
          dto.odometer ?? 0,
          dto.timestamp.toISOString(),
        ],
      );
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `DELETE FROM public.fuel_logs WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Rapport de carburant introuvable.');
    }
    return { message: 'Rapport de carburant supprimé avec succès.', id };
  }
}
