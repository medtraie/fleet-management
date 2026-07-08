import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private readonly supabaseUrl: string;
  private readonly supabaseAnonKey: string;
  private readonly supabaseServiceRoleKey: string;
  private readonly systemClient: SupabaseClient;

  constructor(private readonly configService: ConfigService) {
    this.supabaseUrl = (this.configService.get<string>('SUPABASE_URL') || 'http://localhost:54321').trim();
    this.supabaseAnonKey = (this.configService.get<string>('SUPABASE_ANON_KEY') || 'mock-anon-key').trim();
    this.supabaseServiceRoleKey = (this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') || 'mock-service-role-key').trim();

    // Client système exécutant les requêtes en tant qu'admin (outrepasse RLS)
    this.systemClient = createClient(this.supabaseUrl, this.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  /**
   * Retourne le client Supabase système avec les droits de service_role.
   */
  getSystemClient(): SupabaseClient {
    return this.systemClient;
  }

  /**
   * Crée et retourne un client Supabase lié au jeton JWT d'un utilisateur spécifique.
   * Toutes les requêtes exécutées par ce client respecteront automatiquement les règles RLS.
   */
  getClientForUser(accessToken: string): SupabaseClient {
    return createClient(this.supabaseUrl, this.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });
  }
}
