import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/',
  pingInterval: 25000,
  pingTimeout: 60000,
  transports: ['websocket', 'polling'],
})
@Injectable()
export class TelemetryGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TelemetryGateway.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token || client.handshake.query?.token;
      if (!token || typeof token !== 'string') {
        this.logger.warn(
          `Connexion WebSocket rejetée : Jeton manquant. Socket ID: ${client.id}`,
        );
        client.disconnect(true);
        return;
      }

      let payload: any;
      try {
        payload = await this.jwtService.verifyAsync(token, {
          secret:
            this.configService.get<string>('JWT_SECRET') ||
            'motwakilin-contabo-super-secret-jwt-key-change-in-prod',
        });
      } catch {
        this.logger.warn(
          `Connexion WebSocket rejetée : Jeton invalide/expiré. Socket ID: ${client.id}`,
        );
        client.disconnect(true);
        return;
      }

      if (payload?.type === 'refresh') {
        this.logger.warn(`Connexion WebSocket rejetée : Refresh token interdit. Socket ID: ${client.id}`);
        client.disconnect(true);
        return;
      }

      const userId = payload?.sub;
      if (!userId) {
        client.disconnect(true);
        return;
      }

      const profile = await this.db.queryOne<{ tenant_id: string }>(
        `SELECT tenant_id FROM public.profiles WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [userId],
      );

      if (!profile) {
        this.logger.warn(
          `Connexion WebSocket rejetée : Profil inexistant pour l'utilisateur ${userId}`,
        );
        client.disconnect(true);
        return;
      }

      const tenantRoom = `tenant_${profile.tenant_id}`;
      await client.join(tenantRoom);

      client.data = { userId, tenantId: profile.tenant_id };

      this.logger.log(
        `Client connecté : User ${userId} -> Salon ${tenantRoom} (Socket: ${client.id})`,
      );
    } catch (err: any) {
      this.logger.error(
        `Erreur fatale lors de l'initialisation de la connexion WebSocket: ${err.message}`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client déconnecté (Socket: ${client.id})`);
  }

  broadcastTelemetry(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('telemetry:update', payload);
  }

  broadcastAlert(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('alert:new', payload);
  }

  broadcastChat(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('chat:new', payload);
  }

  broadcastTask(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('task:update', payload);
  }

  broadcastEpod(tenantId: string, payload: any) {
    const tenantRoom = `tenant_${tenantId}`;
    this.server.to(tenantRoom).emit('epod:new', payload);
  }
}
