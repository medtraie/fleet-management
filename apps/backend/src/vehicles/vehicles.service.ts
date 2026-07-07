import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateVehicle } from '@fleet/shared';

@Injectable()
export class VehiclesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('vehicles')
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
      .from('vehicles')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      throw new BadRequestException(error.message);
    }
    if (!data) {
      throw new NotFoundException('Véhicule introuvable.');
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateVehicle) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('vehicles')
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

  async update(token: string, id: string, dto: Partial<CreateVehicle>) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('vehicles')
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
      .from('vehicles')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Véhicule supprimé logiquement avec succès.', id };
  }
}
