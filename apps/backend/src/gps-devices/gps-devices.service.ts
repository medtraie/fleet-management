import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateGpsDevice } from '@fleet/shared';

@Injectable()
export class GpsDevicesService {
  constructor(private readonly db: DatabaseService) {}

  getServerInfo() {
    return {
      server_ip: process.env.GPS_SERVER_IP || '212.56.41.133',
      domain: 'gps.motwakilin.ma',
      protocols: [
        { id: 'tk103', name: 'TK103 / Coban', port: 5001, transport: 'TCP' },
        {
          id: 'gt06',
          name: 'GT06 / Concox / Sinotrack',
          port: 5002,
          transport: 'TCP',
        },
        {
          id: 'teltonika',
          name: 'Teltonika (FMB920/FMC130)',
          port: 5027,
          transport: 'TCP',
        },
        {
          id: 'queclink',
          name: 'Queclink (GV300)',
          port: 5004,
          transport: 'TCP',
        },
        { id: 'h02', name: 'H02 / Tianqin', port: 5013, transport: 'TCP' },
        {
          id: 'generic_http',
          name: 'HTTP Webhook / Mobile App',
          port: 3000,
          transport: 'HTTP',
        },
      ],
    };
  }

  async findAll(tenantId: string) {
    const { rows } = await this.db.query(
      `SELECT * FROM public.gps_devices WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [tenantId],
    );
    return rows;
  }

  async findOne(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `SELECT * FROM public.gps_devices WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Boîtier GPS introuvable.');
    }
    return data;
  }

  async create(tenantId: string, dto: CreateGpsDevice) {
    const vehicleId = dto.vehicle_id === '' ? null : dto.vehicle_id || null;
    try {
      return await this.db.queryOne(
        `INSERT INTO public.gps_devices
           (tenant_id, vehicle_id, imei, model, sim_number, status)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          tenantId,
          vehicleId,
          dto.imei,
          dto.model || null,
          dto.sim_number || null,
          dto.status || 'offline',
        ],
      );
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  async update(tenantId: string, id: string, dto: Partial<CreateGpsDevice>) {
    const allowedFields = [
      'vehicle_id',
      'imei',
      'model',
      'sim_number',
      'status',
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
    try {
      const data = await this.db.queryOne(
        `UPDATE public.gps_devices
         SET ${setClauses.join(', ')}
         WHERE id = $${values.length - 1} AND tenant_id = $${values.length} AND deleted_at IS NULL
         RETURNING *`,
        values,
      );
      if (!data) {
        throw new NotFoundException('Boîtier GPS introuvable.');
      }
      return data;
    } catch (err: any) {
      if (err instanceof NotFoundException) throw err;
      throw new BadRequestException(err.message);
    }
  }

  async remove(tenantId: string, id: string) {
    const data = await this.db.queryOne(
      `DELETE FROM public.gps_devices WHERE id = $1 AND tenant_id = $2 RETURNING id`,
      [id, tenantId],
    );
    if (!data) {
      throw new NotFoundException('Boîtier GPS introuvable.');
    }
    return { message: 'Boîtier GPS supprimé avec succès.', id };
  }
}
