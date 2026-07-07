import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateMaintenance } from '@fleet/shared';

@Injectable()
export class MaintenanceService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('maintenance_logs')
      .select('*, vehicles(name, license_plate)')
      .order('scheduled_at', { ascending: false });

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateMaintenance) {
    const client = this.supabaseService.getClientForUser(token);

    const { data, error } = await client
      .from('maintenance_logs')
      .insert({
        tenant_id: tenantId,
        vehicle_id: dto.vehicle_id,
        description: dto.description,
        scheduled_at: dto.scheduled_at.toISOString(),
        completed_at: dto.completed_at ? dto.completed_at.toISOString() : null,
        cost: dto.cost || null,
        status: dto.status,
      })
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async update(token: string, id: string, dto: Partial<CreateMaintenance>) {
    const client = this.supabaseService.getClientForUser(token);

    const updateData: any = { ...dto };
    if (dto.scheduled_at) updateData.scheduled_at = dto.scheduled_at.toISOString();
    if (dto.completed_at) updateData.completed_at = dto.completed_at.toISOString();

    const { data, error } = await client
      .from('maintenance_logs')
      .update(updateData)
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
    const { error } = await client
      .from('maintenance_logs')
      .delete()
      .eq('id', id);

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Fiche de maintenance supprimée avec succès.', id };
  }
}
