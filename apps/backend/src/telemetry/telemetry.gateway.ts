import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/',
})
@Injectable()
export class TelemetryGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TelemetryGateway.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.query?.token;
      if (!token || typeof token !== 'string') {
        this.logger.warn(`Connexion WebSocket rejetée : Jeton manquant. Socket ID: ${client.id}`);
        client.disconnect(true);
        return;
      }

      // Valider le jeton avec Supabase
      const { data: { user }, error } = await this.supabaseService.getSystemClient().auth.getUser(token);
      if (error || !user) {
        this.logger.warn(`Connexion WebSocket rejetée : Jeton invalide/expiré. Socket ID: ${client.id}`);
        client.disconnect(true);
        return;
      }

      // Charger le profil pour obtenir le tenant_id
      const { data: profile, error: profileError } = await this.supabaseService.getSystemClient()
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        this.logger.warn(`Connexion WebSocket rejetée : Profil inexistant pour l utilisateur ${user.id}`);
        client.disconnect(true);
        return;
      }

      // Placer le client dans la room dédiée à son entreprise (Tenant)
      const tenantRoom = `tenant_${profile.tenant_id}`;
      await client.join(tenantRoom);
      
      // Stocker les métadonnées dans la socket
      client.data = { userId: user.id, tenantId: profile.tenant_id };

      this.logger.log(`Client connecté : User ${user.id} -> Salon ${tenantRoom} (Socket: ${client.id})`);
    } catch (err) {
      this.logger.error(`Erreur fatale lors de l initialisation de la connexion WebSocket: ${err.message}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client déconnecté (Socket: ${client.id})`);
  }

  /**
   * Diffuse une coordonnée GPS à l'ensemble de la flotte du tenant connecté.
   */
  broadcastTelemetry(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('telemetry:update', payload);
  }

  /**
   * Diffuse une alerte critique en direct.
   */
  broadcastAlert(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('alert:new', payload);
  }
}
