import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser Meitrack - Protocole ASCII
 * Appareils: MVT100, MVT380, MVT600, T333, TC68S, P99G, etc.
 * Répandu dans les petites et moyennes entreprises de transport.
 *
 * Format général:
 *   $$[DataFlag][Length],[IMEI],[Event],[Lat],[Lon],[Date],[Valid],[Speed],
 *      [Course],[HDOP],[Alt],[Mileage],[RTO],[CSQRSSI],[Inputs],[Outputs],
 *      [CustomData]*[Checksum]\r\n
 *
 * DataFlag:
 *   A = Commande
 *   B = Report (position)
 *
 * Événements communs:
 *   0x00 = Periodic Report
 *   0x01 = SOS
 *   0x10 = Low Battery
 *   0x11 = Ignition ON
 *   0x12 = Ignition OFF
 *   0x13 = Speeding
 *   0x91 = Heartbeat
 */
export class MeitrackParser implements IGpsParser {
  readonly protocolName = 'Meitrack';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const raw = packet.toString('ascii').trim();
    return raw.startsWith('$$') || raw.startsWith('@@');
  }

  buildAck(_data: Buffer): Buffer | null {
    // Meitrack ne requiert pas d'ACK TCP
    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const results: TelemetryPayload[] = [];

    const lines = raw.split('\r\n').filter(Boolean);
    for (const line of lines) {
      const parsed = this.parseLine(line);
      if (parsed) results.push(parsed);
    }
    return results;
  }

  private parseLine(line: string): TelemetryPayload | null {
    if (!line.startsWith('$$')) return null;

    // Retirer le suffixe checksum: *XX\r\n
    const starIdx = line.lastIndexOf('*');
    const content = starIdx > 0 ? line.slice(0, starIdx) : line;

    // Format: $$[flag][length],[imei],[event],...
    const firstComma = content.indexOf(',');
    if (firstComma < 0) return null;

    const fields = content.split(',');
    if (fields.length < 12) return null;

    try {
      const imei       = fields[1]?.trim();
      if (!imei || imei.length < 10) return null;

      const eventCode  = parseInt(fields[2] || '0', 16);
      const latStr     = fields[3]?.trim();
      const lonStr     = fields[4]?.trim();
      const dateStr    = fields[5]?.trim(); // YYMMDDHHmmss
      const validity   = fields[6]?.trim(); // A=Valid, V=Invalid

      if (validity !== 'A') return null;

      let latitude  = parseFloat(latStr);
      let longitude = parseFloat(lonStr);
      if (isNaN(latitude) || isNaN(longitude)) return null;

      const speed  = parseFloat(fields[7] || '0');
      const course = parseFloat(fields[8] || '0');
      const altitude = parseFloat(fields[11] || '0');

      let timestamp = new Date();
      if (dateStr && dateStr.length === 12) {
        const y  = 2000 + parseInt(dateStr.slice(0, 2), 10);
        const mo = parseInt(dateStr.slice(2, 4), 10) - 1;
        const d  = parseInt(dateStr.slice(4, 6), 10);
        const h  = parseInt(dateStr.slice(6, 8), 10);
        const mi = parseInt(dateStr.slice(8, 10), 10);
        const s  = parseInt(dateStr.slice(10, 12), 10);
        timestamp = new Date(Date.UTC(y, mo, d, h, mi, s));
      }

      // Ignition ON = event 0x11, Ignition OFF = 0x12
      const ignition = eventCode === 0x11 || eventCode === 0x00;

      return {
        imei,
        timestamp,
        latitude,
        longitude,
        altitude: isNaN(altitude) ? undefined : altitude,
        speed: isNaN(speed) ? 0 : speed,
        course: isNaN(course) ? 0 : course,
        ignition,
        attributes: { protocol: 'Meitrack', eventCode: '0x' + eventCode.toString(16), rawMessage: line },
      };
    } catch {
      return null;
    }
  }
}
