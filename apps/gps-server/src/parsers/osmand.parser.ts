import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser OsmAnd / Traccar Client HTTP (GET /?id=IMEI&lat=...&lon=...)
 * Permet à n'importe quel smartphone Android/iOS (Traccar Client / OsmAnd)
 * d'envoyer sa position directement au port TCP GPS.
 */
export class OsmandParser implements IGpsParser {
  readonly protocolName = 'OsmAnd';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const str = packet.toString('ascii');
    return (str.startsWith('GET /?') || str.startsWith('POST /?')) && str.includes('lat=') && str.includes('lon=');
  }

  buildAck(): Buffer {
    return Buffer.from('HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nOK', 'ascii');
  }

  parse(data: Buffer): TelemetryPayload[] {
    const str = data.toString('ascii');
    const match = str.match(/^(?:GET|POST)\s+\/\?([^\s]+)/);
    if (!match) return [];
    const params = new URLSearchParams(match[1]);
    const imei = params.get('id') || params.get('deviceid');
    const lat = Number(params.get('lat'));
    const lon = Number(params.get('lon'));
    if (!imei || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];

    const speedMs = Number(params.get('speed') || 0);
    const speed = Number.isFinite(speedMs) ? Math.round(speedMs * 3.6) : 0;
    const course = Number(params.get('bearing') || params.get('heading') || 0);
    const battery = params.get('batt') ? Number(params.get('batt')) : undefined;
    const tsRaw = params.get('timestamp');
    const timestamp = tsRaw ? new Date(Number(tsRaw) > 1e12 ? Number(tsRaw) : Number(tsRaw) * 1000) : new Date();

    return [
      {
        imei,
        timestamp: Number.isNaN(timestamp.getTime()) ? new Date() : timestamp,
        latitude: lat,
        longitude: lon,
        speed,
        course: Number.isFinite(course) ? course : 0,
        ignition: speed > 0,
        attributes: {
          protocol: 'OsmAnd',
          ...(battery !== undefined && Number.isFinite(battery) ? { batteryLevel: battery } : {}),
        },
      },
    ];
  }
}
