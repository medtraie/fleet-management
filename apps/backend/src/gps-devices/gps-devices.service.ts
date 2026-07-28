import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateGpsDevice } from '@fleet/shared';

@Injectable()
export class GpsDevicesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  getServerInfo() {
    return {
      server_ip: process.env.GPS_SERVER_IP || '212.56.41.133',
      domain: 'gps.motwakilin.ma',
      protocols: [
        { id: 'tk103', name: 'TK103 / Coban', port: 5001, transport: 'TCP' },
        { id: 'gt06', name: 'GT06 / Concox / Sinotrack', port: 5002, transport: 'TCP' },
        { id: 'teltonika', name: 'Teltonika (FMB920/FMC130)', port: 5027, transport: 'TCP' },
        { id: 'queclink', name: 'Queclink (GV300)', port: 5004, transport: 'TCP' },
        { id: 'h02', name: 'H02 / Tianqin', port: 5013, transport: 'TCP' },
        { id: 'generic_http', name: 'HTTP Webhook / Mobile App', port: 3000, transport: 'HTTP' }
      ]
    };
  }

  async findAll(token: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('gps_devices')
      .select('*');

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async findOne(token: string, id: string) {
    const client = this.supabaseService.getClientForUser(token);
    const { data, error } = await client
      .from('gps_devices')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new BadRequestException(error.message);
    }
    if (!data) {
      throw new NotFoundException('Boîtier GPS introuvable.');
    }
    return data;
  }

  async create(token: string, tenantId: string, dto: CreateGpsDevice) {
    const client = this.supabaseService.getClientForUser(token);
    
    // Si vehicle_id est une chaîne vide, le définir sur null pour PostgreSQL
    const vehicleId = dto.vehicle_id === '' ? null : dto.vehicle_id;

      const { data, error } = await client
        .from('gps_devices')
        .insert({
          tenant_id: tenantId,
          vehicle_id: dto.vehicle_id || null,
          imei: dto.imei,
          model: dto.model,
          sim_number: dto.sim_number,
          status: dto.status || 'offline'
        })
        .select('*')
        .single();

    if (error) {
      throw new BadRequestException(error.message);
    }
    return data;
  }

  async update(token: string, id: string, dto: Partial<CreateGpsDevice>) {
    const client = this.supabaseService.getClientForUser(token);
    
    const updateData: any = { ...dto };
    if (updateData.vehicle_id === '') {
      updateData.vehicle_id = null;
    }

    const { data, error } = await client
      .from('gps_devices')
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
      .from('gps_devices')
      .delete()
      .eq('id', id);

    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Boîtier GPS supprimé avec succès.', id };
  }
}
