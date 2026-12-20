import { Injectable, Logger } from '@nestjs/common';
import { IGpsParser, DeviceSession } from './parsers/gps-parser.interface';
import { H02Parser } from './parsers/h02.parser';
import { Tk103Parser } from './parsers/tk103.parser';
import { Gt06Parser } from './parsers/gt06.parser';
import { TeltonikaParser } from './parsers/teltonika.parser';
import { QueclinkParser } from './parsers/queclink.parser';
import { MeitrackParser } from './parsers/meitrack.parser';
import { WatchParser } from './parsers/watch.parser';
import { SuntechParser } from './parsers/suntech.parser';
import { Jt808Parser } from './parsers/jt808.parser';
import { RuptelaParser } from './parsers/ruptela.parser';
import { OsmandParser } from './parsers/osmand.parser';
import { XexunParser } from './parsers/xexun.parser';

/**
 * ProtocolRegistry - Registre centralisé de tous les parsers de protocoles GPS.
 *
 * Rôle:
 *   - Enregistrer tous les parsers disponibles au démarrage
 *   - Détecter automatiquement le protocole d'un nouveau dispositif
 *   - Gérer les sessions TCP actives (IMEI ↔ socket ↔ protocol)
 *
 * Pour ajouter un nouveau protocole:
 *   1. Créer un nouveau parser dans src/parsers/
 *   2. Implémenter IGpsParser (detect, parse, buildAck)
 *   3. L'ajouter dans le constructeur ci-dessous
 */
@Injectable()
export class ProtocolRegistry {
  private readonly logger = new Logger(ProtocolRegistry.name);

  /** Liste ordonnée des parsers - l'ordre de détection est important */
  private readonly parsers: IGpsParser[] = [
    new H02Parser(),         // ASCII ##,imei: / *HQ, - Coban TK103A/B après commande adminip ⭐
    new Gt06Parser(),        // Binary 0x78 0x78 - Concox, Coban GT06 - Le plus répandu au Maroc
    new TeltonikaParser(),   // Binary avec CRC32 - FMB series - Professionnel
    new QueclinkParser(),    // ASCII +RESP:GT - GV/GL series - Gouvernement
    new MeitrackParser(),    // ASCII $$ - MVT/T series - PME
    new WatchParser(),       // ASCII [3G*/SG*] - TKSTAR TK905/915, Wonlex - Maroc
    new SuntechParser(),     // ASCII ST300/SA200/ST4300 - Flottes & Location
    new Jt808Parser(),       // Binary 0x7E - JT/T 808 & 4G Dashcam (Jimi JC400/Howen) - Maroc
    new RuptelaParser(),     // Binary - Ruptela FM-Pro4/Eco4 (CANBUS/Poids lourds) - Maroc
    new OsmandParser(),      // HTTP GET/POST - OsmAnd / Traccar Client Mobile
    new XexunParser(),       // ASCII NMEA $GPRMC - Xexun TK102-2 / XT009 - Maroc
    new Tk103Parser(),       // ASCII (IMEI...) - TK103, Cobalt - Économique
  ];

  /** Sessions actives: socketId → DeviceSession */
  private readonly sessions = new Map<string, DeviceSession>();

  constructor() {
    this.logger.log(`✅ Protocoles GPS enregistrés:`);
    for (const parser of this.parsers) {
      this.logger.log(`   📡 ${parser.protocolName} (${parser.encoding})`);
    }
    this.logger.log(`   ⭐ H02 en premier pour les appareils Coban (adminip)`);
  }

  /**
   * Tente de détecter le protocole à partir du premier paquet reçu.
   * Retourne le parser correspondant ou null si aucun protocole reconnu.
   */
  detect(firstPacket: Buffer): IGpsParser | null {
    for (const parser of this.parsers) {
      if (parser.detect(firstPacket)) {
        return parser;
      }
    }
    return null;
  }

  /** Récupère un parser spécifique par son nom */
  getParser(protocolName: string): IGpsParser | null {
    return this.parsers.find(p => p.protocolName === protocolName) ?? null;
  }

  /** Crée ou retourne une session existante pour un socket donné */
  getOrCreateSession(socketId: string): DeviceSession {
    if (!this.sessions.has(socketId)) {
      this.sessions.set(socketId, {
        socketId,
        imei: null,
        protocol: null,
        connectedAt: new Date(),
        lastSeen: new Date(),
        packetsReceived: 0,
        parser: null,
      });
    }
    return this.sessions.get(socketId)!;
  }

  /** Met à jour l'IMEI et le parser dans une session existante */
  updateSession(socketId: string, updates: Partial<DeviceSession>): void {
    const session = this.sessions.get(socketId);
    if (session) {
      Object.assign(session, updates, { lastSeen: new Date() });
    }
  }

  /** Supprime la session lors de la déconnexion */
  removeSession(socketId: string): void {
    this.sessions.delete(socketId);
  }

  /** Retourne des statistiques sur les sessions actives */
  getStats(): { total: number; byProtocol: Record<string, number> } {
    const byProtocol: Record<string, number> = {};
    for (const session of this.sessions.values()) {
      if (session.protocol) {
        byProtocol[session.protocol] = (byProtocol[session.protocol] ?? 0) + 1;
      }
    }
    return { total: this.sessions.size, byProtocol };
  }
}
