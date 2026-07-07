import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { ResolveAlert } from '@fleet/shared';

@Injectable()
export class AlertsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('alerts')
      .select('*, vehicles(name, license_plate), geofences(name)')
      .order('timestamp', { ascending: false });

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async resolve(token: string, userId: string, id: string, dto: ResolveAlert) {
    const client = this.supabaseService.getClientForUser(token);

    const { data, error } = await client
      .from('alerts')
      .update({
        resolved: true,
        resolved_at: new Date().toISOString(),
        resolved_by: userId,
        notes: dto.notes,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    if (!data) {
      throw new NotFoundException('Alerte introuvable ou déjà supprimée.');
    }
    return data;
  }
}
