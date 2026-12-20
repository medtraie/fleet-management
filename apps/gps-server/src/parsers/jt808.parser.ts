import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser JT/T 808 (0x7E ... 0x7E)
 * Appareils très répandus au Maroc sur les camions/autocars/frigo :
 * Jimi JC400/JC450 (4G Dashcam), Howen, Streamax, BSJ, Tianqin.
 */
export class Jt808Parser implements IGpsParser {
  readonly protocolName = 'JT808';
  readonly encoding = 'binary' as const;

  detect(packet: Buffer): boolean {
    return packet.length >= 15 && packet[0] === 0x7e && packet[packet.length - 1] === 0x7e;
  }

  private unescape(buf: Buffer): Buffer {
    const out: number[] = [];
    for (let i = 1; i < buf.length - 1; i++) {
      if (buf[i] === 0x7d && i + 1 < buf.length - 1) {
        if (buf[i + 1] === 0x02) {
          out.push(0x7e);
          i++;
          continue;
        }
        if (buf[i + 1] === 0x01) {
          out.push(0x7d);
          i++;
          continue;
        }
      }
      out.push(buf[i]);
    }
    return Buffer.from(out);
  }

  private decodePhoneBcd(buf: Buffer): string {
    let s = '';
    for (let i = 0; i < buf.length; i++) {
      s += ((buf[i] >> 4) & 0x0f).toString(10);
      s += (buf[i] & 0x0f).toString(10);
    }
    return s.replace(/^0+/, '') || s;
  }

  buildAck(data: Buffer): Buffer | null {
    if (!this.detect(data)) return null;
    const body = this.unescape(data);
    if (body.length < 13) return null;

    const msgId = body.readUInt16BE(0);
    const phone = body.slice(4, 10);
    const seq = body.readUInt16BE(10);

    // 0x8001 General Response (5 bytes body: seq[2], msgId[2], result[1]=0)
    const respId = msgId === 0x0100 ? 0x8100 : 0x8001;
    const payload =
      respId === 0x8100
        ? Buffer.concat([Buffer.from([(seq >> 8) & 0xff, seq & 0xff, 0x00]), Buffer.from('SFTM808', 'ascii')])
        : Buffer.from([(seq >> 8) & 0xff, seq & 0xff, (msgId >> 8) & 0xff, msgId & 0xff, 0x00]);

    const header = Buffer.alloc(12);
    header.writeUInt16BE(respId, 0);
    header.writeUInt16BE(payload.length, 2);
    phone.copy(header, 4);
    header.writeUInt16BE(seq, 10);

    const frame = Buffer.concat([header, payload]);
    let cs = 0;
    for (let i = 0; i < frame.length; i++) cs ^= frame[i];
    return Buffer.concat([Buffer.from([0x7e]), frame, Buffer.from([cs, 0x7e])]);
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (!this.detect(data)) return [];
    const body = this.unescape(data);
    if (body.length < 13) return [];

    const msgId = body.readUInt16BE(0);
    if (msgId !== 0x0200) return []; // Position report

    const phone = this.decodePhoneBcd(body.slice(4, 10));
    const offset = 12;
    if (body.length < offset + 28) return [];

    const alarmFlag = body.readUInt32BE(offset);
    const statusFlag = body.readUInt32BE(offset + 4);
    const rawLat = body.readUInt32BE(offset + 8);
    const rawLng = body.readUInt32BE(offset + 12);
    const altitude = body.readUInt16BE(offset + 16);
    const speed = body.readUInt16BE(offset + 18) / 10;
    const course = body.readUInt16BE(offset + 20);

    const latSign = statusFlag & 0x04 ? -1 : 1;
    const lngSign = statusFlag & 0x08 ? -1 : 1;
    const latitude = latSign * (rawLat / 1_000_000);
    const longitude = lngSign * (rawLng / 1_000_000);
    if (latitude === 0 && longitude === 0) return [];

    const attrs: Record<string, any> = {
      protocol: 'JT808',
      power_cut: Boolean(alarmFlag & (1 << 8)),
      tamper: Boolean(alarmFlag & (1 << 7)),
      sos: Boolean(alarmFlag & 0x01),
    };

    // Parse JT808 / JT1078 Additional Info Tags (0x64 = ADAS, 0x65 = DMS)
    let extraOff = offset + 28;
    while (extraOff + 2 <= body.length - 1) {
      const tagId = body[extraOff];
      const tagLen = body[extraOff + 1];
      if (extraOff + 2 + tagLen > body.length - 1) break;
      const tagPayload = body.slice(extraOff + 2, extraOff + 2 + tagLen);
      if (tagId === 0x64 && tagLen >= 6) {
        const t = tagPayload[5];
        attrs.adas_event = t === 1 ? 'fcw' : t === 2 ? 'ldw' : t === 3 ? 'headway' : 'adas_alert';
      } else if (tagId === 0x65 && tagLen >= 6) {
        const t = tagPayload[5];
        attrs.dms_event =
          t === 1 ? 'fatigue' : t === 2 ? 'phone_call' : t === 3 ? 'smoking' : t === 4 ? 'distraction' : t === 5 ? 'driver_absent' : 'dms_alert';
      }
      extraOff += 2 + tagLen;
    }

    return [
      {
        imei: phone,
        timestamp: new Date(),
        latitude,
        longitude,
        altitude,
        speed,
        course,
        ignition: Boolean(statusFlag & 0x01),
        attributes: attrs,
      },
    ];
  }
}
