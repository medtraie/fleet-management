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

      // Timeout d'inactivité: 30 minutes
      socket.setTimeout(30 * 60 * 1000);

      socket.on('data', async (data: Buffer) => {
        try {
          session.packetsReceived++;
          session.lastSeen = new Date();

          // === LOG DE DIAGNOSTIC: afficher TOUS les paquets reçus ===
          const rawHex   = data.toString('hex');
          const rawAscii = data.toString('ascii').replace(/[^\x20-\x7E]/g, '?').trim();
          this.logger.log(`📦 Paquet #${session.packetsReceived} depuis ${socketId} [${data.length} octets]`);
          this.logger.log(`   HEX:   ${rawHex.slice(0, 80)}`);
          this.logger.log(`   ASCII: ${rawAscii.slice(0, 80)}`);

          // --- Détection automatique du protocole ---
          if (!session.parser) {
            const parser = this.protocolRegistry.detect(data);
            if (!parser) {
              this.logger.warn(`❓ Protocole non reconnu depuis ${socketId} - connexion maintenue`);
              return;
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
              this.logger.log(`🆔 IMEI H02/Coban enregistré: ${imei} pour ${socketId}`);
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
              this.logger.log(`📨 ACK envoyé à ${socketId}: "${ack.toString('ascii')}" (${ack.toString('hex')})`);
            }
          }

          // --- Parser les données de position ---
          let payloads: any[] = [];
          try {
            payloads = parser.parse(data);
            this.logger.log(`   → Parse [${parser.protocolName}]: ${payloads.length} position(s) extraite(s)`);
          } catch (parseErr) {
            this.logger.warn(`   → Erreur parse [${parser.protocolName}]: ${parseErr.message}`);
          }

          for (const payload of payloads) {
            if (!payload.imei && session.imei) {
              payload.imei = session.imei;
            }
            if (!payload.imei) {
              this.logger.warn(`   → IMEI manquant dans le payload, ignoré.`);
              continue;
            }
            try {
              const validated = TelemetryPayloadSchema.parse(payload);
              await this.telemetryQueue.add('process', validated, {
                removeOnComplete: true,
                removeOnFail: 100,
              });
              this.logger.log(`📍 Position reçue [${parser.protocolName}] IMEI: ${validated.imei} | ${validated.latitude.toFixed(5)}, ${validated.longitude.toFixed(5)} | ${validated.speed.toFixed(1)} km/h`);
            } catch (validErr) {
              this.logger.error(`   → Erreur validation Zod: ${validErr.message}`);
              this.logger.error(`   → Payload brut: ${JSON.stringify(payload)}`);
            }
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
