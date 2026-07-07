import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class TenantsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getSettings(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('tenants')
      .select('id, name, subdomain, settings, subscription_status')
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async updateSettings(token: string, tenantId: string, settings: any) {
    const client = this.supabaseService.getClientForUser(token);

    const { data, error } = await client
      .from('tenants')
      .update({ settings })
      .eq('id', tenantId)
      .select('id, name, subdomain, settings, subscription_status')
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }
}
