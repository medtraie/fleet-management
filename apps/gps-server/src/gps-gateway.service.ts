import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as net from 'net';
import { ProtocolRegistry } from './protocol-registry.service';
import { TelemetryPayloadSchema } from '@fleet/shared';
import { Gt06Parser } from './parsers/gt06.parser';
import { TeltonikaParser } from './parsers/teltonika.parser';
import { H02Parser } from './parsers/h02.parser';

/**
 * GpsGatewayService - Serveur TCP multi-protocoles pour dispositifs GPS.
 *
 * Fonctionnalités:
 *   - Accepte les connexions TCP des dispositifs GPS sur le port 5001
 *   - Détecte automatiquement le protocole de chaque dispositif (TK103, GT06, Teltonika, etc.)
 *   - Maintient une session par socket (IMEI, protocole, état)
 *   - Envoie les ACK requis par chaque protocole
 *   - Publie les payloads validés dans la file Redis (BullMQ)
 */
@Injectable()
export class GpsGatewayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GpsGatewayService.name);
  private tcpServer: net.Server;

  constructor(
    private readonly configService: ConfigService,
    private readonly protocolRegistry: ProtocolRegistry,
    @InjectQueue('telemetry') private readonly telemetryQueue: Queue,
  ) {}

  onModuleInit() {
    const port = parseInt(this.configService.get<string>('GPS_TCP_PORT') || '5001', 10);
    this.startTcpServer(port);
  }

  onModuleDestroy() {
    if (this.tcpServer) {
      this.tcpServer.close(() => this.logger.log('Serveur TCP GPS arrêté.'));
    }
  }

  private startTcpServer(port: number) {
    this.tcpServer = net.createServer((socket) => {
      const socketId = `${socket.remoteAddress}:${socket.remotePort}`;
      const session  = this.protocolRegistry.getOrCreateSession(socketId);
      this.logger.log(`🔌 Nouvelle connexion depuis ${socketId}`);

      // Timeout d'inactivité: 10 minutes
      socket.setTimeout(10 * 60 * 1000);

      socket.on('data', async (data: Buffer) => {
        try {
          session.packetsReceived++;
          session.lastSeen = new Date();

          // --- Détection automatique du protocole (seulement pour le 1er paquet) ---
          if (!session.parser) {
            const parser = this.protocolRegistry.detect(data);
            if (!parser) {
              // Garder la connexion ouverte: certains appareils envoient
              // des paquets de sécurité non-standard avant le vrai protocole
              this.logger.warn(`❓ Protocole inconnu depuis ${socketId}: ${data.toString('hex').slice(0, 60)}`);
              this.logger.warn(`   ASCII: ${data.toString('ascii').trim().slice(0, 60)}`);
              return; // Ne pas fermer la connexion - attendre le prochain paquet
            }
            session.parser   = parser;
            session.protocol = parser.protocolName;
            this.logger.log(`📡 Protocole détecté pour ${socketId}: ${parser.protocolName}`);
          }

          const { parser } = session;

          // --- Gestion spéciale du paquet IMEI initial (H02 - Coban adminip) ---
          if (parser.protocolName === 'H02' && !session.imei) {
            const h02Parser = parser as H02Parser;
            const imei = h02Parser.extractImei(data);
            if (imei) {
              session.imei = imei;
              this.logger.log(`🇮🇩 IMEI H02/Coban enregistré: ${imei} pour ${socketId}`);
            }
          }

          // --- Gestion spéciale du paquet IMEI initial (Teltonika) ---
          if (parser.protocolName === 'Teltonika' && !session.imei) {
            const teltonikaParser = parser as TeltonikaParser;
            const imei = teltonikaParser.extractImei(data);
            if (imei) {
              session.imei = imei;
              this.logger.log(`🔑 IMEI Teltonika enregistré: ${imei} pour ${socketId}`);
            }
          }

          // --- Gestion spéciale du paquet LOGIN GT06 ---
          if (parser.protocolName === 'GT06' && !session.imei && data[3] === 0x01) {
            const gt06Parser = parser as Gt06Parser;
            const imei = gt06Parser.extractImeiFromLogin(data);
            if (imei) {
              session.imei = imei;
              this.logger.log(`🔑 IMEI GT06 enregistré: ${imei} pour ${socketId}`);
            }
          }

          // --- Envoyer l'ACK requis par le protocole ---
          if (parser.buildAck) {
            const ack = parser.buildAck(data);
            if (ack && !socket.destroyed) {
              socket.write(ack);
              this.logger.debug(`📨 ACK envoyé à ${socketId} (${ack.toString('hex')})`);
            }
          }

          // --- Parser les données de position ---
          const payloads = parser.parse(data);

          for (const payload of payloads) {
            // Injecter l'IMEI de la session si le payload ne l'a pas
            if (!payload.imei && session.imei) {
              payload.imei = session.imei;
            }

            // Valider le payload avec le schéma Zod partagé
            const validated = TelemetryPayloadSchema.parse(payload);

            // Publier dans la file Redis BullMQ
            await this.telemetryQueue.add('process', validated, {
              removeOnComplete: true,
              removeOnFail: 100,
            });

            this.logger.log(`📍 Position reçue [${parser.protocolName}] IMEI: ${validated.imei} | ${validated.latitude.toFixed(5)}, ${validated.longitude.toFixed(5)} | ${validated.speed} km/h`);
          }

        } catch (err) {
          this.logger.error(`❌ Erreur traitement données ${socketId}: ${err.message}`);
        }
      });

      socket.on('timeout', () => {
        this.logger.warn(`⏱️ Timeout socket ${socketId}, fermeture.`);
        socket.destroy();
      });

      socket.on('error', (err) => {
        this.logger.error(`⚠️ Erreur socket ${socketId}: ${err.message}`);
      });

      socket.on('close', () => {
        this.protocolRegistry.removeSession(socketId);
        this.logger.log(`🔴 Connexion fermée: ${socketId}`);
        const stats = this.protocolRegistry.getStats();
        this.logger.log(`📊 Sessions actives: ${stats.total} | ${JSON.stringify(stats.byProtocol)}`);
      });
    });

    this.tcpServer.listen(port, '0.0.0.0', () => {
      this.logger.log(`🛣️  Serveur GPS TCP multi-protocoles écoute sur le port ${port}`);
      this.logger.log(`   Protocoles supportés: H02/Coban ⭐, TK103, GT06/Concox, Teltonika, Queclink, Meitrack`);
    });
  }
}
