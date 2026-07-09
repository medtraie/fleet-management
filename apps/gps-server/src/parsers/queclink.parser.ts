import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser Queclink - Protocole ASCII avec prefix +RESP ou +BUFF
 * Appareils: GV300, GV300W, GV500, GLC300, GL300, GL500, GL505, etc.
 * Utilisé par entreprises gouvernementales et opérateurs de transport.
 *
 * Format général:
 *   +RESP:GTFRI,[ProtVer],[IMEI],[DevName],[Report],[Mileage],[Hours],
 *               [Lat],[Lon],[Speed],[Azimuth],[Alt],[AccOn],[UTC],[Count],[CRC]\r\n
 *
 * Types de rapports:
 *   GTFRI = Fixed Report (rapport de position périodique)
 *   GTERI = Event Report (ignition, alarme)
 *   GTIGN = Ignition ON
 *   GTIGF = Ignition OFF
 *   GTSOS = SOS Alarm
 *   GTHBM = Harsh Behaviour
 */
export class QueclinkParser implements IGpsParser {
  readonly protocolName = 'Queclink';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const raw = packet.toString('ascii').trim();
    return raw.startsWith('+RESP:GT') || raw.startsWith('+BUFF:GT') || raw.startsWith('+ACK:GT');
  }

  buildAck(_data: Buffer): Buffer | null {
    // Queclink ne requiert pas d'ACK TCP pour les rapports de position
    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const results: TelemetryPayload[] = [];

    // Gérer plusieurs messages dans un seul paquet
    const messages = raw.split('\r\n').filter(Boolean);
    for (const msg of messages) {
      const parsed = this.parseMessage(msg);
      if (parsed) results.push(parsed);
    }
    return results;
  }

  private parseMessage(msg: string): TelemetryPayload | null {
    if (!msg.startsWith('+RESP:GT') && !msg.startsWith('+BUFF:GT')) return null;

    const colonIdx = msg.indexOf(':');
    const commaIdx = msg.indexOf(',');
    if (colonIdx < 0 || commaIdx < 0) return null;

    const reportType = msg.slice(colonIdx + 1, commaIdx); // ex: GTFRI

    const fields = msg.split(',');
    if (fields.length < 12) return null;

    try {
      const imei      = fields[2]?.trim();
      if (!imei || imei.length < 10) return null;

      // Les positions LAT/LON/SPEED/AZIMUTH/ALT sont aux indices 7-11 pour GTFRI
      // et peuvent varier selon le type de rapport
      let latIdx, lonIdx, speedIdx, courseIdx, altIdx, utcIdx;

      if (reportType === 'GTFRI' || reportType === 'GTERI' || reportType === 'GTIGN' || reportType === 'GTIGF') {
        latIdx   = 7;
        lonIdx   = 8;
        speedIdx = 9;
        courseIdx = 10;
        altIdx   = 11;
        utcIdx   = 12;
      } else if (reportType === 'GTSOS' || reportType === 'GTSPD') {
        latIdx   = 5;
        lonIdx   = 6;
        speedIdx = 7;
        courseIdx = 8;
        altIdx   = 9;
        utcIdx   = 10;
      } else {
        return null; // Type non géré
      }

      if (fields.length <= (utcIdx ?? 12)) return null;

      const latitude  = parseFloat(fields[lonIdx]); // Queclink: longitude en premier!
      const longitude = parseFloat(fields[latIdx]);
      const speed     = parseFloat(fields[speedIdx] || '0');
      const course    = parseFloat(fields[courseIdx] || '0');
      const altitude  = parseFloat(fields[altIdx] || '0');

      if (isNaN(latitude) || isNaN(longitude)) return null;

      // UTC timestamp: format YYYYMMDDHHmmss
      const utcStr = fields[utcIdx]?.trim();
      let timestamp = new Date();
      if (utcStr && utcStr.length === 14) {
        const y = parseInt(utcStr.slice(0, 4), 10);
        const mo = parseInt(utcStr.slice(4, 6), 10) - 1;
        const d  = parseInt(utcStr.slice(6, 8), 10);
        const h  = parseInt(utcStr.slice(8, 10), 10);
        const mi = parseInt(utcStr.slice(10, 12), 10);
        const s  = parseInt(utcStr.slice(12, 14), 10);
        timestamp = new Date(Date.UTC(y, mo, d, h, mi, s));
      }

      const ignition = reportType === 'GTIGN' || reportType === 'GTERI';

      return {
        imei,
        timestamp,
        latitude,
        longitude,
        altitude: isNaN(altitude) ? undefined : altitude,
        speed: isNaN(speed) ? 0 : speed,
        course: isNaN(course) ? 0 : course,
        ignition,
        attributes: { protocol: 'Queclink', reportType, rawMessage: msg },
      };
    } catch {
      return null;
    }
  }
}
