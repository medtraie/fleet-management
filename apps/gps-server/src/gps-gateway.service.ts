import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as net from 'net';
import { Tk103Parser } from './parsers/tk103.parser';
import { TelemetryPayloadSchema } from '@fleet/shared';

@Injectable()
export class GpsGatewayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GpsGatewayService.name);
  private tcpServer: net.Server;
  private readonly tk103Parser = new Tk103Parser();

  constructor(
    private readonly configService: ConfigService,
    @InjectQueue('telemetry') private readonly telemetryQueue: Queue,
  ) {}

  onModuleInit() {
    const port = parseInt(this.configService.get<string>('GPS_TCP_PORT') || '5001', 10);
    this.startTcpServer(port);
  }

  onModuleDestroy() {
    if (this.tcpServer) {
      this.tcpServer.close(() => {
        this.logger.log('Serveur TCP GPS arrêté.');
      });
    }
  }

  private startTcpServer(port: number) {
    this.tcpServer = net.createServer((socket) => {
      const clientAddress = `${socket.remoteAddress}:${socket.remotePort}`;
      this.logger.log(`Nouvelle connexion TCP établie depuis ${clientAddress}`);

      // Timeout d'inactivité à 10 minutes pour libérer les descripteurs de fichiers
      socket.setTimeout(10 * 60 * 1000);

      socket.on('data', async (data) => {
        try {
          const rawMessage = data.toString('ascii');
          this.logger.log(`Données brutes reçues : ${rawMessage.trim()}`);

          // Décoder la trame réseau
          const payloads = this.tk103Parser.parse(data);

          for (const payload of payloads) {
            // Validation stricte du schéma Zod partagé
            const validated = TelemetryPayloadSchema.parse(payload);

            // Publier le paquet validé dans Redis via BullMQ
            await this.telemetryQueue.add('process', validated, {
              removeOnComplete: true,
              removeOnFail: 100,
            });

            this.logger.log(`Position enfilée (BullMQ) pour l IMEI : ${validated.imei}`);
          }

          // Acquittement (ACK) spécifique au protocole TK103
          // Lorsque l'appareil envoie (imeiBP05...), le serveur doit répondre par (imeiAP05) pour valider la session.
          if (rawMessage.includes('BP05')) {
            const startIdx = rawMessage.indexOf('(') + 1;
            const imei = rawMessage.substring(startIdx, startIdx + 15);
            socket.write(`(${imei}AP05)`);
            this.logger.log(`Réponse de keep-alive (AP05) envoyée pour l IMEI : ${imei}`);
          }

        } catch (err) {
          this.logger.error(`Erreur de traitement des données de socket (${clientAddress}) : ${err.message}`);
        }
      });

      socket.on('timeout', () => {
        this.logger.warn(`Inactivité détectée (timeout), fermeture de la socket : ${clientAddress}`);
        socket.destroy();
      });

      socket.on('error', (err) => {
        this.logger.error(`Erreur sur la socket (${clientAddress}) : ${err.message}`);
      });

      socket.on('close', () => {
        this.logger.log(`Connexion fermée avec le client : ${clientAddress}`);
      });
    });

    this.tcpServer.listen(port, () => {
      this.logger.log(`Le serveur TCP GPS écoute activement sur le port ${port}`);
    });
  }
}
