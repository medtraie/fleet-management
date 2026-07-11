import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { ResolveAlert } from '@fleet/shared';

@Injectable()
export class AlertsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll(token: string) {
    // ── Extraire tenant_id depuis le payload JWT (sans vérif signature — Supabase le fait en amont)
    let tenantId: string;
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      tenantId = payload?.user_metadata?.tenant_id || payload?.app_metadata?.tenant_id;
      if (!tenantId) throw new Error();
    } catch {
      throw new BadRequestException('Token JWT invalide ou tenant_id manquant.');
    }

    const systemClient = this.supabaseService.getSystemClient();
    const { data, error } = await systemClient
      .from('alerts')
      .select('*, vehicles(name, license_plate), geofences(name)')
      .eq('tenant_id', tenantId)
      .order('timestamp', { ascending: false });

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async resolve(token: string, userId: string, id: string, dto: ResolveAlert) {
    // ── Extraire tenant_id depuis le payload JWT
    let tenantId: string;
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      tenantId = payload?.user_metadata?.tenant_id || payload?.app_metadata?.tenant_id;
      if (!tenantId) throw new Error();
    } catch {
      throw new BadRequestException('Token JWT invalide ou tenant_id manquant.');
    }

    const systemClient = this.supabaseService.getSystemClient();

    const { data, error } = await systemClient
      .from('alerts')
      .update({
        resolved: true,
        resolved_at: new Date().toISOString(),
        resolved_by: userId,
        notes: dto.notes,
      })
      .eq('id', id)
      .eq('tenant_id', tenantId)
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
