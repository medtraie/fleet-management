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
import {
  GalileoSkyParser,
  EelinkParser,
  TopflytechParser,
  CalAmpParser,
} from './parsers/traccar-binary.parsers';
import {
  WialonIpsParser,
  AtrackParser,
  GosafeParser,
  StartekParser,
  FifotrackParser,
  TotemParser,
} from './parsers/traccar-ascii.parsers';

/**
 * Custom Dedicated TCP Port Map (6001 - 6022, different from default Traccar 5001-5199 ports).
 * Port 5001 remains active as the Universal Auto-Detect port for backwards compatibility.
 */
export const DEDICATED_PROTOCOL_PORTS: Record<number, string> = {
  6001: 'GT06',
  6002: 'Teltonika',
  6003: 'H02',
  6004: 'TK103',
  6005: 'Queclink',
  6006: 'Meitrack',
  6007: 'Suntech',
  6008: 'JT808',
  6009: 'Ruptela',
  6010: 'Watch',
  6011: 'Xexun',
  6012: 'OsmAnd',
  6013: 'WialonIPS',
  6014: 'GalileoSky',
  6015: 'Eelink',
  6016: 'Topflytech',
  6017: 'CalAmp',
  6018: 'Atrack',
  6019: 'Gosafe',
  6020: 'Startek',
  6021: 'Fifotrack',
  6022: 'Totem',
};

@Injectable()
export class ProtocolRegistry {
  private readonly logger = new Logger(ProtocolRegistry.name);

  /** Liste ordonnée des 22 parsers (ordre de détection optimisé) */
  private readonly parsers: IGpsParser[] = [
    new H02Parser(),         // Port 6003 | ASCII ##,imei: / *HQ, - Coban TK103A/B, Sinotrack
    new Gt06Parser(),        // Port 6001 | Binary 0x78 0x78 - Concox, Coban GT06, Wanway
    new TeltonikaParser(),   // Port 6002 | Binary Codec 8 / 8E - FMB/FMC/FMM series
    new QueclinkParser(),    // Port 6005 | ASCII +RESP:GT - GV/GL series
    new FifotrackParser(),   // Port 6021 | ASCII $$<len>,<imei>,A00 - Fifotrack A300/A500/S20
    new TotemParser(),       // Port 6022 | ASCII $$<hex><imei>| - TotemTech AT07/AT09
    new MeitrackParser(),    // Port 6006 | ASCII $$ - MVT/T series
    new WatchParser(),       // Port 6010 | ASCII [3G*/SG*] - TKSTAR TK905/915, Wonlex
    new SuntechParser(),     // Port 6007 | ASCII ST300/SA200/ST4300
    new Jt808Parser(),       // Port 6008 | Binary 0x7E - JT/T 808 & 4G Dashcam (JC400/Howen)
    new RuptelaParser(),     // Port 6009 | Binary - Ruptela FM-Pro4/Eco4/HCV5 CANBUS
    new WialonIpsParser(),   // Port 6013 | ASCII #L#/#D# - Wialon IPS v2.0 (500+ trackers)
    new GalileoSkyParser(),  // Port 6014 | Binary 0x01 TLV - GalileoSky CANBUS/Fuel LLS/iButton
    new EelinkParser(),      // Port 6015 | Binary 0x67 0x67 - Eelink TK119/GPT12/K9 Cold-Chain
    new TopflytechParser(),  // Port 6016 | Binary 0x25/0x27 - Topflytech TLW1/TLD1 BLE
    new CalAmpParser(),      // Port 6017 | Binary 0x83 - CalAmp LMU-2600/3030/4200
    new AtrackParser(),      // Port 6018 | ASCII @P - Atrack AK7V/AX11/AL11 OBD-II
    new GosafeParser(),      // Port 6019 | ASCII *GS - Gosafe G1C/G6S/G797
    new StartekParser(),     // Port 6020 | ASCII && - Startek VT200/VT900/VT100L
    new OsmandParser(),      // Port 6012 | HTTP GET/POST - OsmAnd / Traccar Client Mobile
    new XexunParser(),       // Port 6011 | ASCII NMEA $GPRMC - Xexun TK102-2 / XT009
    new Tk103Parser(),       // Port 6004 | ASCII (IMEI...) - TK103, Cobalt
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
