import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateFuelLog } from '@fleet/shared';

@Injectable()
export class FuelService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('fuel_logs')
      .select('*, vehicles(name, license_plate)')
      .order('timestamp', { ascending: false });

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateFuelLog) {
    const client = this.supabaseService.getClientForUser(token);

    const { data, error } = await client
      .from('fuel_logs')
      .insert({
        tenant_id: tenantId,
        vehicle_id: dto.vehicle_id,
        amount_liters: dto.amount_liters,
        cost: dto.cost || null,
        odometer: dto.odometer || null,
        timestamp: dto.timestamp.toISOString(),
      })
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
      .from('fuel_logs')
      .delete()
      .eq('id', id);

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Rapport de carburant supprimé avec succès.', id };
  }
}
