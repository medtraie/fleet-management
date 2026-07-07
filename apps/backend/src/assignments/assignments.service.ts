import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateAssignment } from '@fleet/shared';

@Injectable()
export class AssignmentsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('vehicle_assignments')
      .select('*, vehicles(name, license_plate), drivers(license_number, phone)')
      .is('released_at', null);

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateAssignment) {
    const client = this.supabaseService.getClientForUser(token);
    const now = new Date().toISOString();

    // 1. Libérer l'ancienne affectation de ce véhicule s'il y en a une active
    await client
      .from('vehicle_assignments')
      .update({ released_at: now })
      .eq('vehicle_id', dto.vehicle_id)
      .is('released_at', null);

    // 2. Libérer l'ancienne affectation de ce chauffeur s'il y en a une active
    await client
      .from('vehicle_assignments')
      .update({ released_at: now })
      .eq('driver_id', dto.driver_id)
      .is('released_at', null);

    // 3. Créer la nouvelle affectation active
    const { data, error } = await client
      .from('vehicle_assignments')
      .insert({
        tenant_id: tenantId,
        vehicle_id: dto.vehicle_id,
        driver_id: dto.driver_id,
        assigned_at: now,
      })
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async release(token: string, id: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('vehicle_assignments')
      .update({ released_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Affectation clôturée avec succès.', id };
  }
}
