import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Watch / TKSTAR / Wonlex 3G/4G Protocol Parser
 * Format: [3G*IMEI*LEN*CMD,DATA] or [SG*IMEI*LEN*CMD,DATA]
 */
export class WatchParser implements IGpsParser {
  readonly protocolName = 'Watch / TKSTAR';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return /^\[(3G|SG|CS)\*\d+\*[0-9A-Fa-f]{4}\*/.test(s);
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const match = raw.match(/^\[(3G|SG|CS)\*(\d+)\*[0-9A-Fa-f]{4}\*([^\]]+)\]$/);
    if (!match) return [];

    const imei = match[2];
    const body = match[3];
    const parts = body.split(',');
    const cmd = parts[0];

    if (cmd !== 'UD' && cmd !== 'UD2' && cmd !== 'AL') return [];
    if (parts.length < 13) return [];

    const dateStr = parts[1]; // DDMMYY
    const timeStr = parts[2]; // HHMMSS
    const valid = parts[3] === 'A';
    if (!valid) return [];

    let lat = parseFloat(parts[4]);
    if (parts[5] === 'S') lat = -lat;
    let lng = parseFloat(parts[6]);
    if (parts[7] === 'W') lng = -lng;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    const speed = parseFloat(parts[8]) || 0;
    const course = parseFloat(parts[9]) || 0;
    const battery = parseFloat(parts[12]);

    const day = parseInt(dateStr.slice(0, 2), 10);
    const month = parseInt(dateStr.slice(2, 4), 10) - 1;
    const year = 2000 + parseInt(dateStr.slice(4, 6), 10);
    const hour = parseInt(timeStr.slice(0, 2), 10);
    const min = parseInt(timeStr.slice(2, 4), 10);
    const sec = parseInt(timeStr.slice(4, 6), 10);
    const timestamp = new Date(Date.UTC(year, month, day, hour, min, sec));

    return [
      {
        imei,
        timestamp,
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: speed > 2,
        attributes: {
          rawMessage: raw,
          alarm: cmd === 'AL',
          batteryLevel: Number.isFinite(battery) ? battery : undefined,
        },
      },
    ];
  }

  buildAck(data: Buffer): Buffer | null {
    const raw = data.toString('ascii').trim();
    const match = raw.match(/^\[(3G|SG|CS)\*(\d+)\*[0-9A-Fa-f]{4}\*([^,\]]+)/);
    if (!match) return null;
    const [, prefix, imei, cmd] = match;
    if (cmd === 'LK') {
      return Buffer.from(`[${prefix}*${imei}*0002*LK]`, 'ascii');
    }
    if (cmd === 'AL') {
      return Buffer.from(`[${prefix}*${imei}*0002*AL]`, 'ascii');
    }
    return null;
  }
}
