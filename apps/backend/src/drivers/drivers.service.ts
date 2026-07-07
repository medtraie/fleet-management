import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateDriver } from '@fleet/shared';

@Injectable()
export class DriversService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('drivers')
      .select('*')
      .is('deleted_at', null);

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async findOne(token: string, id: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('drivers')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      throw new BadRequestException(error.message);
    }
    if (!data) {
      throw new NotFoundException('Chauffeur introuvable.');
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateDriver) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('drivers')
      .insert({
        tenant_id: tenantId,
        ...dto,
      })
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async update(token: string, id: string, dto: Partial<CreateDriver>) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('drivers')
      .update(dto)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async remove(token: string, id: string) {
    const client = this.supabaseService.getClientForUser(token);
    
    // Suppression logique (Soft Delete)
    const { data, error } = await client
      .from('drivers')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Chauffeur supprimé logiquement avec succès.', id };
  }
}
