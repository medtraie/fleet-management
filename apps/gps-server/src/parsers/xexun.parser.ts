import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser Xexun / TK102-2 / XT009 (NMEA $GPRMC + imei:)
 * Très populaire au Maroc pour les trackers économiques et motos.
 */
export class XexunParser implements IGpsParser {
  readonly protocolName = 'Xexun';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const str = packet.toString('ascii');
    return str.includes('GPRMC') && str.includes('imei:');
  }

  private nmeaToDeg(raw: string, dir: string): number {
    const val = parseFloat(raw);
    if (!Number.isFinite(val)) return 0;
    const deg = Math.floor(val / 100);
    const min = val - deg * 100;
    const dec = deg + min / 60;
    return dir === 'S' || dir === 'W' ? -dec : dec;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const str = data.toString('ascii').trim();
    const imeiMatch = str.match(/imei:(\d{10,16})/i);
    const rmcMatch = str.match(/\$GPRMC,[^,]*,[AV],([\d.]+),([NS]),([\d.]+),([EW]),([\d.]*),([\d.]*),/);
    if (!imeiMatch || !rmcMatch) return [];

    const latitude = this.nmeaToDeg(rmcMatch[1], rmcMatch[2]);
    const longitude = this.nmeaToDeg(rmcMatch[3], rmcMatch[4]);
    const speedKnots = parseFloat(rmcMatch[5] || '0');
    const course = parseFloat(rmcMatch[6] || '0');
    if (latitude === 0 && longitude === 0) return [];

    return [
      {
        imei: imeiMatch[1],
        timestamp: new Date(),
        latitude,
        longitude,
        speed: Number.isFinite(speedKnots) ? Math.round(speedKnots * 1.852) : 0,
        course: Number.isFinite(course) ? course : 0,
        ignition: str.includes('ACC ON') || speedKnots > 1,
        attributes: {
          protocol: 'Xexun',
          power_cut: str.toLowerCase().includes('power alarm') || str.toLowerCase().includes('low battery'),
          sos: str.toLowerCase().includes('help me'),
        },
      },
    ];
  }
}
