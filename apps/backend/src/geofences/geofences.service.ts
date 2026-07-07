import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateGeofence } from '@fleet/shared';

@Injectable()
export class GeofencesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('geofences')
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
      .from('geofences')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) {
      throw new BadRequestException(error.message);
    }
    if (!data) {
      throw new NotFoundException('Siaje géographique introuvable.');
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateGeofence) {
    const client = this.supabaseService.getClientForUser(token);
    
    const { data, error } = await client
      .from('geofences')
      .insert({
        tenant_id: tenantId,
        name: dto.name,
        type: dto.type,
        geom: dto.geom, // Supabase insère directement des objets GeoJSON dans les colonnes PostGIS geometry
        radius_meters: dto.radius_meters || null,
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
    
    // Suppression logique (Soft Delete)
    const { data, error } = await client
      .from('geofences')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Siaje géographique supprimé avec succès.', id };
  }
}
