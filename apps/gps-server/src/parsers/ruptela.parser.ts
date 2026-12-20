import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser Ruptela (FM-Eco4, FM-Pro4, FM-Tco4)
 * Très utilisé au Maroc pour les poids lourds, CANBUS et Tachygraphe.
 */
export class RuptelaParser implements IGpsParser {
  readonly protocolName = 'Ruptela';
  readonly encoding = 'binary' as const;

  detect(packet: Buffer): boolean {
    if (packet.length < 13) return false;
    const declaredLen = packet.readUInt16BE(0);
    // Ruptela frame: [2B Len][8B IMEI][1B Command 0x01|0x44]...[2B CRC16]
    if (declaredLen + 4 === packet.length && packet.length >= 13) {
      const cmd = packet[10];
      return cmd === 0x01 || cmd === 0x44;
    }
    return false;
  }

  buildAck(data: Buffer): Buffer | null {
    if (!this.detect(data)) return null;
    // Ruptela ACK for command 0x01/0x44: [0x00, 0x02, 0x64, 0x01, CRC16]
    return Buffer.from([0x00, 0x02, 0x64, 0x01, 0x13, 0xbc]);
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (!this.detect(data)) return [];
    const imeiBuf = data.slice(2, 10);
    const imei = BigInt('0x' + imeiBuf.toString('hex')).toString(10);
    const cmd = data[10];
    if (cmd !== 0x01 && cmd !== 0x44) return [];

    // Minimum record header after cmd: [1B recordsLeft][1B numRecords]
    if (data.length < 36) return [];
    const numRecords = data[12];
    const results: TelemetryPayload[] = [];
    let offset = 13;

    for (let i = 0; i < numRecords; i++) {
      if (offset + 23 > data.length - 2) break;
      const tsSec = data.readUInt32BE(offset);
      offset += 6; // timestamp(4) + tsExt(1) + priority(1)
      const rawLng = data.readInt32BE(offset);
      const rawLat = data.readInt32BE(offset + 4);
      const altitude = data.readInt16BE(offset + 8) / 10;
      const course = data.readUInt16BE(offset + 10) / 100;
      const satellites = data[offset + 12];
      const speed = data.readUInt16BE(offset + 13);
      offset += 17; // + hdop(1) + eventId(1) -> total 23 bytes from record start

      // Skip IO blocks safely
      if (offset + 4 <= data.length - 2) {
        const c1 = data[offset++];
        offset += c1 * 2;
        if (offset < data.length - 2) {
          const c2 = data[offset++];
          offset += c2 * 3;
        }
        if (offset < data.length - 2) {
          const c4 = data[offset++];
          offset += c4 * 5;
        }
        if (offset < data.length - 2) {
          const c8 = data[offset++];
          offset += c8 * 9;
        }
      }

      const latitude = rawLat / 10_000_000;
      const longitude = rawLng / 10_000_000;
      if (latitude === 0 && longitude === 0) continue;

      results.push({
        imei,
        timestamp: new Date(tsSec * 1000),
        latitude,
        longitude,
        altitude,
        speed,
        course,
        satellites,
        ignition: speed > 0,
        attributes: { protocol: 'Ruptela' },
      });
    }

    return results;
  }
}
