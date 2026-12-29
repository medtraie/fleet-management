import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';
import { normalizeSensors } from './sensor-normalizer';

function parseDmmCoord(val: string, hemi: string): number {
  const num = parseFloat(val);
  if (!Number.isFinite(num)) return NaN;
  const deg = Math.floor(num / 100);
  const min = num - deg * 100;
  let dec = deg + min / 60;
  if (hemi === 'S' || hemi === 'W') dec = -dec;
  return Number(dec.toFixed(6));
}

/**
 * 5. Wialon IPS v2.0 Protocol Parser (ASCII #L# / #D# / #SD# / #P# — 500+ Universal Trackers & Multi-Sensors)
 * Dedicated Custom Port: 6013
 */
export class WialonIpsParser implements IGpsParser {
  readonly protocolName = 'WialonIPS';
  readonly encoding = 'ascii';
  private lastImei = '';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return /^#(L|D|SD|P|M|B)#/.test(s);
  }

  parse(data: Buffer): TelemetryPayload[] {
    const lines = data
      .toString('ascii')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const results: TelemetryPayload[] = [];

    for (const line of lines) {
      if (line.startsWith('#L#')) {
        const body = line.slice(3).split(';');
        // v2.0: #L#2.0;IMEI;PASS;CRC  |  v1.1: #L#IMEI;PASS
        this.lastImei = body[0] === '2.0' ? body[1] || '' : body[0] || '';
        continue;
      }

      if ((line.startsWith('#D#') || line.startsWith('#SD#')) && this.lastImei) {
        const body = line.replace(/^#S?D#/, '').split(';');
        if (body.length < 10) continue;
        const [d, t, lat1, lat2, lon1, lon2, spd, crs, alt, sats] = body;
        const lat = parseDmmCoord(lat1, lat2);
        const lng = parseDmmCoord(lon1, lon2);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        let timestamp = new Date();
        if (d.length === 6 && t.length === 6 && d !== 'NA') {
          const day = parseInt(d.slice(0, 2), 10);
          const mon = parseInt(d.slice(2, 4), 10) - 1;
          const yr = 2000 + parseInt(d.slice(4, 6), 10);
          const hr = parseInt(t.slice(0, 2), 10);
          const mn = parseInt(t.slice(2, 4), 10);
          const sc = parseInt(t.slice(4, 6), 10);
          timestamp = new Date(Date.UTC(yr, mon, day, hr, mn, sc));
        }

        const rawSensors: Record<string, any> = {
          altitude: parseFloat(alt) || 0,
          satellites: parseInt(sats, 10) || undefined,
        };
        let ignition = (parseFloat(spd) || 0) > 2;

        // Parse extended Wialon IPS #D# inputs/adc/ibutton/params
        if (line.startsWith('#D#')) {
          const inputs = parseInt(body[11] || '0', 10);
          if (Number.isFinite(inputs)) {
            ignition = Boolean(inputs & 1) || ignition;
            rawSensors.door_open = Boolean(inputs & 2);
            rawSensors.pto_active = Boolean(inputs & 4);
          }
          if (body[14] && body[14] !== 'NA') rawSensors.ibutton = body[14];
          const paramsStr = body[15] || '';
          if (paramsStr) {
            for (const kv of paramsStr.split(',')) {
              const [k, _type, v] = kv.split(':');
              if (k && v !== undefined) {
                rawSensors[k] = _type === '3' ? v : Number(v);
              }
            }
          }
        }

        results.push({
          imei: this.lastImei,
          timestamp,
          latitude: lat,
          longitude: lng,
          speed: parseFloat(spd) || 0,
          course: parseFloat(crs) || 0,
          ignition,
          attributes: normalizeSensors('WialonIPS', rawSensors),
        });
      }
    }
    return results;
  }

  buildAck(data: Buffer): Buffer | null {
    const s = data.toString('ascii').trim();
    if (s.startsWith('#L#')) return Buffer.from('#AL#1\r\n', 'ascii');
    if (s.startsWith('#D#')) return Buffer.from('#AD#1\r\n', 'ascii');
    if (s.startsWith('#SD#')) return Buffer.from('#ASD#1\r\n', 'ascii');
    if (s.startsWith('#P#')) return Buffer.from('#AP#\r\n', 'ascii');
    return null;
  }
}

/**
 * 6. Atrack Protocol Parser (ASCII @P — AK7V / AX11 / AL11 OBD-II & CANBUS)
 * Dedicated Custom Port: 6018
 */
export class AtrackParser implements IGpsParser {
  readonly protocolName = 'Atrack';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return s.startsWith('@P,') || s.startsWith('@P\x00');
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    if (!raw.startsWith('@P,')) return [];
    const p = raw.split(',');
    if (p.length < 13) return [];
    // @P,crc,len,seq,imei,gpsTime,rtcTime,sendTime,lng,lat,course,reportType,odometer,hdop,inputs,speed,...
    const imei = p[4];
    const gpsEpoch = parseInt(p[5], 10);
    const lng = parseInt(p[8], 10) / 1_000_000;
    const lat = parseInt(p[9], 10) / 1_000_000;
    if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const course = parseInt(p[10], 10) || 0;
    const odometerKm = (parseInt(p[12], 10) || 0) / 10;
    const inputs = parseInt(p[14] || '0', 10);
    const speed = parseInt(p[15] || '0', 10) || 0;

    return [
      {
        imei,
        timestamp: Number.isFinite(gpsEpoch) && gpsEpoch > 1_000_000_000 ? new Date(gpsEpoch * 1000) : new Date(),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: Boolean(inputs & 1) || speed > 2,
        attributes: normalizeSensors('Atrack', {
          odometer_km: odometerKm,
          inputs,
          ext_mv: p[17] ? parseInt(p[17], 10) : undefined,
        }),
      },
    ];
  }
}

/**
 * 7. Gosafe Protocol Parser (ASCII *GS — G1C / G6S / G797 OBD & Fuel)
 * Dedicated Custom Port: 6019
 */
export class GosafeParser implements IGpsParser {
  readonly protocolName = 'Gosafe';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    return firstPacket.toString('ascii').trim().startsWith('*GS');
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim().replace(/#$/, '');
    const parts = raw.split(',');
    if (parts.length < 5) return [];
    const imei = parts[1];
    // Extract GPS field formatted like GPS:HHMMSS;A;N33.5731;W7.5898;45;120;...
    const gpsField = parts.find((f) => f.includes('GPS:') || /^[AV];[NS]/.test(f));
    if (!imei || !gpsField) return [];
    const g = gpsField.replace(/^.*GPS:/, '').split(';');
    const latTok = g.find((x) => /^[NS]\d/.test(x));
    const lngTok = g.find((x) => /^[EW]\d/.test(x));
    if (!latTok || !lngTok) return [];

    const lat = (latTok.startsWith('S') ? -1 : 1) * parseFloat(latTok.slice(1));
    const lng = (lngTok.startsWith('W') ? -1 : 1) * parseFloat(lngTok.slice(1));
    const latIdx = g.indexOf(latTok);
    const speed = parseFloat(g[latIdx + 2] || '0') || 0;
    const course = parseFloat(g[latIdx + 3] || '0') || 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    return [
      {
        imei,
        timestamp: new Date(),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: speed > 2 || raw.includes('IGN:1'),
        attributes: normalizeSensors('Gosafe', { rawMessage: raw.slice(0, 140) }),
      },
    ];
  }
}

/**
 * 8. Startek Protocol Parser (ASCII && — VT200 / VT900 / VT100L Fuel, Temp, RFID)
 * Dedicated Custom Port: 6020
 */
export class StartekParser implements IGpsParser {
  readonly protocolName = 'Startek';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    return firstPacket.toString('ascii').trim().startsWith('&&');
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const parts = raw.split(',');
    if (parts.length < 13) return [];
    // &&<flag><len>,<imei>,<cmd>,<event>,<YYMMDDhhmmss>,<fix>,<lat>,<lng>,<sats>,<hdop>,<speed>,<course>,...
    const imei = parts[1];
    const lat = parseFloat(parts[6]);
    const lng = parseFloat(parts[7]);
    if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const speed = parseFloat(parts[10]) || 0;
    const course = parseFloat(parts[11]) || 0;
    const sats = parseInt(parts[8], 10) || undefined;
    const odometerKm = parts[13] ? (parseFloat(parts[13]) || 0) / 1000 : undefined;

    return [
      {
        imei,
        timestamp: new Date(),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: speed > 2,
        attributes: normalizeSensors('Startek', {
          satellites: sats,
          odometer_km: odometerKm,
          event: parts[3],
        }),
      },
    ];
  }
}

/**
 * 9. Fifotrack Protocol Parser (ASCII $$<len>,<imei>,<cmd>,<alarm>,<YYMMDDhhmmss>,<fix>,<lat>,<lng>,<speed>,<course>,...)
 * Popular in Morocco & North Africa (A300 / A500 / S20 with Fuel ADC/Ultrasonic, Temp, RFID)
 * Dedicated Custom Port: 6021
 */
export class FifotrackParser implements IGpsParser {
  readonly protocolName = 'Fifotrack';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return /^\$\$\d+,\d{15},A0[013],/.test(s);
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const parts = raw.split(',');
    if (parts.length < 11) return [];
    const imei = parts[1];
    const lat = parseFloat(parts[6]);
    const lng = parseFloat(parts[7]);
    if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const speed = parseFloat(parts[8]) || 0;
    const course = parseFloat(parts[9]) || 0;
    const odometerKm = parts[11] ? (parseFloat(parts[11]) || 0) / 1000 : undefined;

    return [
      {
        imei,
        timestamp: new Date(),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: speed > 2,
        attributes: normalizeSensors('Fifotrack', {
          alarmCode: parts[3],
          odometer_km: odometerKm,
        }),
      },
    ];
  }
}

/**
 * 10. Totem Protocol Parser (ASCII $$<len><imei>|AA|... — TotemTech AT07 / AT09)
 * Dedicated Custom Port: 6022
 */
export class TotemParser implements IGpsParser {
  readonly protocolName = 'Totem';
  readonly encoding = 'ascii';

  detect(firstPacket: Buffer): boolean {
    const s = firstPacket.toString('ascii').trim();
    return /^\$\$[0-9A-Fa-f]{4}\d{10,15}\|/.test(s);
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();
    const segs = raw.split('|');
    if (segs.length < 5) return [];
    const header = segs[0]; // $$00A0860000000000001
    const imei = header.slice(6);
    // Look for NMEA-like lat/lng inside segments (e.g. 3334.3800,N,00735.3880,W)
    const nmeaSeg = segs.find((s) => /\d{4}\.\d+,[NS],\d{5}\.\d+,[EW]/.test(s));
    if (!imei || !nmeaSeg) return [];
    const m = nmeaSeg.match(/(\d{4}\.\d+),([NS]),(\d{5}\.\d+),([EW]),([\d.]+),([\d.]+)/);
    if (!m) return [];

    const lat = parseDmmCoord(m[1], m[2]);
    const lng = parseDmmCoord(m[3], m[4]);
    const speed = Number(((parseFloat(m[5]) || 0) * 1.852).toFixed(1));
    const course = parseFloat(m[6]) || 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

    return [
      {
        imei,
        timestamp: new Date(),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition: speed > 2,
        attributes: normalizeSensors('Totem', { cmd: segs[1] }),
      },
    ];
  }
}
