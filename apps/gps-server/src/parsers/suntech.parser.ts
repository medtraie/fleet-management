import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Suntech Protocol Parser (SA200 / ST300 / ST4300)
 * Format: ST300STT;DEVICE_ID;SW_VER;YYYYMMDD;HH:MM:SS;CELL;LAT;LON;SPD;CRS;SATT;FIX;DIST;PWR_VOLT;IO;MODE;...
 */
export class SuntechParser implements IGpsParser {
  readonly protocolName = 'Suntech';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return /^(ST300|SA200|ST4300|ST340|ST600)(STT|EMG|EVT|ALT);/.test(s);
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const parts = raw.split(';');
    if (parts.length < 13) return [];

    const imei = parts[1];
    const dateStr = parts[3]; // YYYYMMDD
    const timeStr = parts[4]; // HH:MM:SS
    const lat = parseFloat(parts[6]);
    const lng = parseFloat(parts[7]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    const speed = parseFloat(parts[8]) || 0;
    const course = parseFloat(parts[9]) || 0;
    const io = parts[14] || '';
    const ignition = io.startsWith('1');

    const year = parseInt(dateStr.slice(0, 4), 10);
    const month = parseInt(dateStr.slice(4, 6), 10) - 1;
    const day = parseInt(dateStr.slice(6, 8), 10);
    const [hour, min, sec] = timeStr.split(':').map((n) => parseInt(n, 10) || 0);
    const timestamp = new Date(Date.UTC(year, month, day, hour, min, sec));

    return [
      {
        imei,
        timestamp,
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition,
        attributes: { rawMessage: raw, header: parts[0], io },
      },
    ];
  }
}
