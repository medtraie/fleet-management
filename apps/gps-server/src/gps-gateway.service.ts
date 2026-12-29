import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Worker } from 'bullmq';
import * as net from 'net';
import { ProtocolRegistry, DEDICATED_PROTOCOL_PORTS } from './protocol-registry.service';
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
  private readonly tcpServers: net.Server[] = [];
  private commandWorker: Worker | null = null;
  private readonly imeiSockets = new Map<string, { socket: net.Socket; protocol: string }>();

  constructor(
    private readonly configService: ConfigService,
    private readonly protocolRegistry: ProtocolRegistry,
    @InjectQueue('telemetry') private readonly telemetryQueue: Queue,
  ) {}

  onModuleInit() {
    // 1. Universal Auto-Detect Port (default 5001)
    const universalPort = parseInt(this.configService.get<string>('GPS_TCP_PORT') || '5001', 10);
    this.startTcpServer(universalPort, undefined);

    // 2. Dedicated Custom Per-Protocol Ports (6001 - 6022, configurable via GPS_DEDICATED_PORTS)
    const dedicatedEnabled = this.configService.get<string>('GPS_DEDICATED_PORTS') !== 'false';
    if (dedicatedEnabled) {
      for (const [portStr, protoName] of Object.entries(DEDICATED_PROTOCOL_PORTS)) {
        const p = parseInt(portStr, 10);
        if (p !== universalPort) {
          this.startTcpServer(p, protoName);
        }
      }
      this.logger.log(
        `✅ ${Object.keys(DEDICATED_PROTOCOL_PORTS).length} ports TCP dédiés actifs (6001-6022) + Port Universel ${universalPort}`,
      );
    }

    this.startCommandWorker();
  }

  async onModuleDestroy() {
    if (this.commandWorker) {
      await this.commandWorker.close();
    }
    for (const srv of this.tcpServers) {
      srv.close();
    }
    this.logger.log(`Serveurs TCP GPS (${this.tcpServers.length}) arrêtés.`);
  }

  private encodeGprsCommand(protocol: string, commandPayload: string): Buffer {
    const cmd = commandPayload.trim();
    if (protocol === 'Teltonika') {
      // Teltonika Codec 12 command packet
      const cmdBuf = Buffer.from(cmd, 'ascii');
      const dataLen = 1 + 1 + 1 + 4 + cmdBuf.length + 1;
      const body = Buffer.alloc(dataLen);
      let off = 0;
      body.writeUInt8(0x0c, off++); // Codec ID 12
      body.writeUInt8(0x01, off++); // Quantity 1
      body.writeUInt8(0x05, off++); // Type: command
      body.writeUInt32BE(cmdBuf.length, off);
      off += 4;
      cmdBuf.copy(body, off);
      off += cmdBuf.length;
      body.writeUInt8(0x01, off); // Quantity 2
      // CRC-16/IBM
      let crc = 0;
      for (let i = 0; i < body.length; i++) {
        crc ^= body[i];
        for (let b = 0; b < 8; b++) {
          crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
        }
      }
      const pkt = Buffer.alloc(4 + 4 + body.length + 4);
      pkt.writeUInt32BE(0, 0);
      pkt.writeUInt32BE(body.length, 4);
      body.copy(pkt, 8);
      pkt.writeUInt32BE(crc, 8 + body.length);
      return pkt;
    }

    if (protocol === 'GT06') {
      // GT06 Server Command (0x80)
      const cmdBuf = Buffer.from(cmd, 'ascii');
      const contentLen = 1 + 1 + 4 + cmdBuf.length + 2 + 2; // proto + len + serverFlag(4) + cmd + serial(2) + crc(2)
      const pkt = Buffer.alloc(2 + 1 + contentLen + 2);
      let off = 0;
      pkt.writeUInt8(0x78, off++);
      pkt.writeUInt8(0x78, off++);
      pkt.writeUInt8(contentLen, off++);
      pkt.writeUInt8(0x80, off++);
      pkt.writeUInt8(4 + cmdBuf.length, off++);
      pkt.writeUInt32BE(0x00000001, off);
      off += 4;
      cmdBuf.copy(pkt, off);
      off += cmdBuf.length;
      pkt.writeUInt16BE(0x0001, off);
      off += 2;
      let crc = 0xffff;
      for (let i = 2; i < off; i++) {
        crc ^= pkt[i];
        for (let b = 0; b < 8; b++) crc = crc & 1 ? (crc >>> 1) ^ 0x8408 : crc >>> 1;
      }
      pkt.writeUInt16BE((~crc) & 0xffff, off);
      off += 2;
      pkt.writeUInt8(0x0d, off++);
      pkt.writeUInt8(0x0a, off++);
      return pkt;
    }

    return Buffer.from(`${cmd}\r\n`, 'ascii');
  }

  private startCommandWorker() {
    const redisHost = this.configService.get<string>('REDIS_HOST') || '127.0.0.1';
    const redisPort = parseInt(this.configService.get<string>('REDIS_PORT') || '6379', 10);
    const backendUrl = this.configService.get<string>('BACKEND_INTERNAL_URL') || 'http://127.0.0.1:3001';
    const internalSecret = this.configService.get<string>('JWT_SECRET') || 'sftm-internal';

    this.commandWorker = new Worker(
      'gprs_commands',
      async (job) => {
        const { logId, imei, commandPayload } = job.data || {};
        const entry = imei ? this.imeiSockets.get(String(imei)) : undefined;
        let status = 'offline_queued';

        if (entry && !entry.socket.destroyed) {
          const packet = this.encodeGprsCommand(entry.protocol, String(commandPayload || ''));
          await new Promise<void>((resolve, reject) => {
            entry.socket.write(packet, (err) => (err ? reject(err) : resolve()));
          });
          status = 'executed';
          this.logger.log(`⚡ Commande GPRS envoyée via TCP [${entry.protocol}] IMEI ${imei}: ${commandPayload}`);
        } else {
          this.logger.warn(`⏳ Boîtier IMEI ${imei} hors ligne TCP — commande ${commandPayload} en attente.`);
        }

        if (logId) {
          await fetch(`${backendUrl}/api/v1/fleet-intel/internal/command-status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-internal-secret': internalSecret },
            body: JSON.stringify({ logId, status }),
          }).catch(() => {});
        }
      },
      { connection: { host: redisHost, port: redisPort } },
    );
  }

  private startTcpServer(port: number, fixedProtocol?: string) {
    const server = net.createServer((socket) => {
      const socketId = `${socket.remoteAddress}:${socket.remotePort}@${port}`;
      const session  = this.protocolRegistry.getOrCreateSession(socketId);
      if (fixedProtocol) {
        const fixedParser = this.protocolRegistry.getParser(fixedProtocol);
        if (fixedParser) {
          session.parser = fixedParser;
          session.protocol = fixedParser.protocolName;
        }
      }
      this.logger.log(
        `🔌 Nouvelle connexion depuis ${socketId}${fixedProtocol ? ` [Port dédié ${fixedProtocol}]` : ' [Auto-Detect]'}`,
      );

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
            this.imeiSockets.set(String(payload.imei), { socket, protocol: parser.protocolName });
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
        if (session.imei) {
          const cur = this.imeiSockets.get(session.imei);
          if (cur && cur.socket === socket) this.imeiSockets.delete(session.imei);
        }
        this.protocolRegistry.removeSession(socketId);
        this.logger.log(`🔴 Connexion fermée: ${socketId}`);
        const stats = this.protocolRegistry.getStats();
        this.logger.log(`📊 Sessions actives: ${stats.total} | ${JSON.stringify(stats.byProtocol)}`);
      });
    });

    server.on('error', (err: any) => {
      this.logger.warn(`⚠️ Impossible d'écouter sur le port ${port} (${fixedProtocol || 'Universal'}): ${err.message}`);
    });

    server.listen(port, '0.0.0.0', () => {
      if (!fixedProtocol) {
        this.logger.log(`🛣️  Serveur GPS TCP Universel (22 protocoles Auto-Detect) sur le port ${port}`);
      }
    });
    this.tcpServers.push(server);
  }
}
