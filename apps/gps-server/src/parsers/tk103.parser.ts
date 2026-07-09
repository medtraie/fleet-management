import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser TK103 - Protocole ASCII entre parenthèses
 * Appareils compatibles: Coban TK103, Cobalt, EasyTrack, etc.
 * Format: (IMEI[CMD][data...])
 * ACK:    (IMEIAP05) pour les paquets BP05
 */
export class Tk103Parser implements IGpsParser {
  readonly protocolName = 'TK103';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const raw = packet.toString('ascii').trim();
    return raw.startsWith('(') && raw.endsWith(')');
  }

  buildAck(data: Buffer): Buffer | null {
    const raw = data.toString('ascii').trim();
    if (raw.includes('BP05') || raw.includes('BP00')) {
      const startIdx = raw.indexOf('(') + 1;
      const imei = raw.substring(startIdx, startIdx + 15);
      return Buffer.from(`(${imei}AP05)`);
    }
    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();

    if (!raw.startsWith('(') || !raw.endsWith(')')) {
      throw new Error('Format TK103 invalide : Doit être encadré par des parenthèses.');
    }

    const payloadStr = raw.slice(1, -1);
    const imei = payloadStr.slice(0, 15);
    const cmd = payloadStr.slice(15, 19);

    // Handshake / Login packets - no position data
    if (cmd === 'BP00' || cmd === 'BP05') {
      return [];
    }

    try {
      const dateStr = payloadStr.slice(19, 25); // YYMMDD
      const status = payloadStr.slice(25, 26);  // A=Valid, V=Invalid

      if (status !== 'A') return [];

      const latRaw = payloadStr.slice(26, 35);
      const latHem = payloadStr.slice(35, 36);
      const lonRaw = payloadStr.slice(36, 46);
      const lonHem = payloadStr.slice(46, 47);
      const speedRaw = payloadStr.slice(47, 52);
      const timeStr = payloadStr.slice(52, 58);
      const courseRaw = payloadStr.slice(58, 61);
      const stateRaw = payloadStr.slice(61);

      const convertToDecimal = (valStr: string, hem: string): number => {
        const dotIdx = valStr.indexOf('.');
        const degrees = parseFloat(valStr.slice(0, dotIdx - 2));
        const minutes = parseFloat(valStr.slice(dotIdx - 2));
        let decimal = degrees + minutes / 60;
        if (hem === 'S' || hem === 'W') decimal = -decimal;
        return decimal;
      };

      const latitude = convertToDecimal(latRaw, latHem);
      const longitude = convertToDecimal(lonRaw, lonHem);
      const speed = parseFloat(speedRaw);
      const course = parseFloat(courseRaw);

      const year = 2000 + parseInt(dateStr.slice(0, 2), 10);
      const month = parseInt(dateStr.slice(2, 4), 10) - 1;
      const day = parseInt(dateStr.slice(4, 6), 10);
      const hour = parseInt(timeStr.slice(0, 2), 10);
      const min = parseInt(timeStr.slice(2, 4), 10);
      const sec = parseInt(timeStr.slice(4, 6), 10);
      const timestamp = new Date(Date.UTC(year, month, day, hour, min, sec));

      const ignition = !stateRaw.includes('L00000000');

      return [{ imei, timestamp, latitude, longitude, speed, course, ignition, attributes: { rawMessage: raw, statusFlags: stateRaw } }];
    } catch (err) {
      throw new Error(`Erreur TK103 parsing: ${err.message}`);
    }
  }
}
