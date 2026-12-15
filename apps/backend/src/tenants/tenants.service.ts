import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class TenantsService {
  constructor(private readonly db: DatabaseService) {}

  async getSettings(tenantId: string) {
    const data = await this.db.queryOne(
      `SELECT id, name, subdomain, settings, subscription_status
       FROM public.tenants
       WHERE id = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [tenantId],
    );
    if (!data) {
      throw new NotFoundException('Entreprise introuvable.');
    }
    return data;
  }

  async updateSettings(tenantId: string, settings: any) {
    const data = await this.db.queryOne(
      `UPDATE public.tenants
       SET settings = $1
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING id, name, subdomain, settings, subscription_status`,
      [JSON.stringify(settings), tenantId],
    );
    if (!data) {
      throw new NotFoundException('Entreprise introuvable.');
    }
    return data;
  }
}
