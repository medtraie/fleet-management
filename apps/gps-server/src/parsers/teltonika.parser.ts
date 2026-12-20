import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser Teltonika - Protocole BINAIRE avec CRC32
 * Appareils: FMB920, FMB140, FMB125, FMB630, FMC003, FMM130, etc.
 * Utilisé par les grandes entreprises de transport professionnel.
 *
 * Flux de connexion:
 *   1. L'appareil envoie l'IMEI (15 octets ASCII)
 *   2. Le serveur répond avec 0x01 (accepté) ou 0x00 (refusé)
 *   3. L'appareil envoie des paquets AVL binaires (Codec8 ou Codec8E)
 *   4. Le serveur répond avec le nombre d'enregistrements reçus (4 octets)
 *
 * Structure paquet AVL Codec8:
 *   [Preamble:4B=0x00] [DataLen:4B] [CodecID:1B=0x08] [NbRec:1B]
 *   [Records...] [NbRec:1B] [CRC32:4B]
 */
export class TeltonikaParser implements IGpsParser {
  readonly protocolName = 'Teltonika';
  readonly encoding = 'mixed' as const; // IMEI en ASCII, données en binaire

  detect(packet: Buffer): boolean {
    // Si les 4 premiers octets sont zéro → paquet AVL
    if (packet.length >= 8 && packet.readUInt32BE(0) === 0x00000000) return true;
    // Si c'est un IMEI (exactement 15 chiffres ASCII précédés de 2 octets de longueur)
    if (packet.length >= 17) {
      const lenByte = packet.readUInt16BE(0);
      if (lenByte === 15) {
        const candidate = packet.slice(2, 17).toString('ascii');
        return /^\d{15}$/.test(candidate);
      }
    }
    return false;
  }

  /**
   * Retourne l'ACK IMEI (0x01 = accepté)
   * Ou l'ACK de données = nombre d'enregistrements sur 4 octets
   */
  buildAck(data: Buffer): Buffer | null {
    // ACK pour le paquet IMEI initial
    if (data.length >= 17 && data.readUInt16BE(0) === 15) {
      return Buffer.from([0x01]); // Accepter la connexion
    }
    // ACK pour paquet AVL: renvoyer le nombre d'enregistrements reçus
    if (data.length >= 8 && data.readUInt32BE(0) === 0x00000000) {
      const records = this.parseAvlPacket(data);
      const ack = Buffer.alloc(4);
      ack.writeUInt32BE(records.length, 0);
      return ack;
    }
    return null;
  }

  /**
   * Extrait l'IMEI depuis le paquet de connexion initial
   */
  extractImei(data: Buffer): string | null {
    if (data.length >= 17 && data.readUInt16BE(0) === 15) {
      return data.slice(2, 17).toString('ascii');
    }
    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    // Paquet IMEI initial - pas de position
    if (data.length >= 17 && data.readUInt16BE(0) === 15) return [];
    // Paquet AVL binaire
    if (data.length >= 8 && data.readUInt32BE(0) === 0x00000000) {
      return this.parseAvlPacket(data);
    }
    return [];
  }

  private parseAvlPacket(data: Buffer, imei: string = ''): TelemetryPayload[] {
    if (data.length < 12) return [];

    const dataLength = data.readUInt32BE(4);
    const codecId    = data[8];
    const numRecords = data[9];

    if (codecId !== 0x08 && codecId !== 0x8E) {
      // Codec non supporté (Codec12, Codec13, etc.)
      return [];
    }

    const results: TelemetryPayload[] = [];
    let offset = 10;

    for (let i = 0; i < numRecords; i++) {
      if (offset + 24 > data.length) break;

      // Timestamp en millisecondes (8 octets)
      const tsHigh = data.readUInt32BE(offset);
      const tsLow  = data.readUInt32BE(offset + 4);
      const tsMs   = tsHigh * 0x100000000 + tsLow;
      const timestamp = new Date(tsMs);
      offset += 8;

      // Priority (1 octet)
      offset += 1;

      // GPS data (15 octets)
      const longitude  = data.readInt32BE(offset) / 10000000.0; offset += 4;
      const latitude   = data.readInt32BE(offset) / 10000000.0; offset += 4;
      const altitude   = data.readInt16BE(offset);              offset += 2;
      const course     = data.readUInt16BE(offset);             offset += 2;
      const satellites = data[offset];                          offset += 1;
      const speed      = data.readUInt16BE(offset);             offset += 2;

      // IO Events (Codec8 simplifié)
      const eventIoId = data[offset];  offset += 1; // Codec8 = 1B, Codec8E = 2B
      const numIo     = data[offset];  offset += 1;

      // IO values: 1-byte IOs
      const ioAttrs: Record<string, any> = { protocol: 'Teltonika', codecId, eventIoId };
      const num1B = data[offset]; offset += 1;
      let ignition = false;
      for (let j = 0; j < num1B; j++) {
        const ioId  = data[offset]; offset += 1;
        const ioVal = data[offset]; offset += 1;
        if (ioId === 239) ignition = ioVal === 1;
        if (ioId === 21) ioAttrs.gsm_signal = ioVal;
        if (ioId === 249) ioAttrs.jamming = ioVal === 1;
        if (ioId === 252) ioAttrs.power_cut = ioVal === 1;
        if (ioId === 32) ioAttrs.coolant_temp = ioVal;
        if (ioId === 31) ioAttrs.engine_load = ioVal;
        if (ioId === 30) ioAttrs.dtc_count = ioVal;
      }
      // IO values: 2-byte IOs
      const num2B = data[offset]; offset += 1;
      for (let j = 0; j < num2B; j++) {
        const ioId = data[offset];
        const ioVal = data.readUInt16BE(offset + 1);
        offset += 3;
        if (ioId === 66) {
          ioAttrs.ext_voltage = Number((ioVal / 1000).toFixed(2));
          if (ioAttrs.ext_voltage < 5) ioAttrs.power_cut = true;
        }
        if (ioId === 67) ioAttrs.battery_voltage = Number((ioVal / 1000).toFixed(2));
        if (ioId === 36) ioAttrs.engine_rpm = ioVal;
      }
      // IO values: 4-byte IOs
      const num4B = data[offset]; offset += 1;
      for (let j = 0; j < num4B; j++) {
        const ioId = data[offset];
        const ioVal = data.readUInt32BE(offset + 1);
        offset += 5;
        if (ioId === 60) ioAttrs.obd_fuel_l100 = Number((ioVal / 10).toFixed(1));
      }
      // IO values: 8-byte IOs
      const num8B = data[offset]; offset += 1;
      for (let j = 0; j < num8B; j++) { offset += 9; }

      if (latitude !== 0 && longitude !== 0) {
        results.push({
          imei,
          timestamp,
          latitude,
          longitude,
          altitude,
          speed,
          course,
          satellites,
          ignition,
          attributes: ioAttrs,
        });
      }
    }

    return results;
  }
}
