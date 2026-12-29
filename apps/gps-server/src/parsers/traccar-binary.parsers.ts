import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';
import { normalizeSensors } from './sensor-normalizer';

function crc16Modbus(buf: Buffer, start = 0, end = buf.length): number {
  let crc = 0xffff;
  for (let i = start; i < end; i++) {
    crc ^= buf[i];
    for (let b = 0; b < 8; b++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
  }
  return crc & 0xffff;
}

/**
 * 1. GalileoSky Protocol Parser (Binary 0x01 TLV — Heavy Trucks, CANBUS J1939, Fuel LLS, Temp, iButton)
 * Dedicated Custom Port: 6014
 */
export class GalileoSkyParser implements IGpsParser {
  readonly protocolName = 'GalileoSky';
  readonly encoding = 'binary';
  private lastImei = '';

  detect(firstPacket: Buffer): boolean {
    if (firstPacket.length < 5) return false;
    if (firstPacket[0] !== 0x01) return false;
    const len = firstPacket.readUInt16LE(1) & 0x7fff;
    return len > 0 && len + 5 <= firstPacket.length + 2;
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (data.length < 6 || data[0] !== 0x01) return [];
    const payloadLen = data.readUInt16LE(1) & 0x7fff;
    const end = Math.min(data.length - 2, 3 + payloadLen);
    let off = 3;

    let imei = this.lastImei;
    let lat: number | null = null;
    let lng: number | null = null;
    let speed = 0;
    let course = 0;
    let ignition = false;
    let timestamp = new Date();
    const rawSensors: Record<string, any> = {};

    while (off < end) {
      const tag = data[off++];
      switch (tag) {
        case 0x01: // HW version (1 byte)
        case 0x02: // FW version (1 byte)
          off += 1;
          break;
        case 0x03: // IMEI (15 ASCII bytes)
          if (off + 15 <= end) {
            imei = data.subarray(off, off + 15).toString('ascii').replace(/\0/g, '').trim();
            this.lastImei = imei;
          }
          off += 15;
          break;
        case 0x04: // Device ID (2 bytes)
          off += 2;
          break;
        case 0x10: // Archive record index (2 bytes)
          off += 2;
          break;
        case 0x20: // Unix timestamp (4 bytes LE)
          if (off + 4 <= end) timestamp = new Date(data.readUInt32LE(off) * 1000);
          off += 4;
          break;
        case 0x30: // Coordinates (9 bytes: flags/sats + lat int32LE + lng int32LE)
          if (off + 9 <= end) {
            rawSensors.satellites = data[off] & 0x0f;
            lat = data.readInt32LE(off + 1) / 1_000_000;
            lng = data.readInt32LE(off + 5) / 1_000_000;
          }
          off += 9;
          break;
        case 0x33: // Speed (uint16LE / 10 km/h) + Course (uint16LE / 10 deg)
          if (off + 4 <= end) {
            speed = data.readUInt16LE(off) / 10;
            course = data.readUInt16LE(off + 2) / 10;
          }
          off += 4;
          break;
        case 0x40: // Device status (2 bytes LE)
          if (off + 2 <= end) {
            const st = data.readUInt16LE(off);
            ignition = Boolean(st & 0x0001);
            rawSensors.towing_alarm = Boolean(st & 0x0002);
            rawSensors.jamming_detected = Boolean(st & 0x0040);
          }
          off += 2;
          break;
        case 0x41: // External voltage (2 bytes LE mV)
          if (off + 2 <= end) rawSensors.ext_mv = data.readUInt16LE(off);
          off += 2;
          break;
        case 0x42: // Internal battery (2 bytes LE mV)
          if (off + 2 <= end) {
            const mv = data.readUInt16LE(off);
            rawSensors.bat_pct = Math.min(100, Math.max(0, Math.round(((mv - 3300) / 900) * 100)));
          }
          off += 2;
          break;
        case 0x43: // Temperature (1 byte signed C)
          if (off + 1 <= end) rawSensors.temp1 = data.readInt8(off);
          off += 1;
          break;
        case 0x60: // RS485 Fuel LLS 1 (2 bytes LE)
          if (off + 2 <= end) rawSensors.lls1 = data.readUInt16LE(off);
          off += 2;
          break;
        case 0x90: // iButton / RFID driver ID (4 bytes LE)
          if (off + 4 <= end) rawSensors.ibutton = data.readUInt32LE(off).toString(16).toUpperCase();
          off += 4;
          break;
        case 0xc0: // CANBUS Fuel level % (1 byte)
          if (off + 1 <= end) rawSensors.can_fuel_pct = Math.round(data[off] * 0.4);
          off += 1;
          break;
        case 0xc1: // CANBUS RPM (2 bytes LE)
          if (off + 2 <= end) rawSensors.can_rpm = Math.round(data.readUInt16LE(off) * 0.125);
          off += 2;
          break;
        default:
          // Stop safely on unknown tag length
          off = end;
          break;
      }
    }

    if (!imei || lat === null || lng === null) return [];
    return [
      {
        imei,
        timestamp,
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition,
        attributes: normalizeSensors('GalileoSky', rawSensors),
      },
    ];
  }

  buildAck(data: Buffer): Buffer | null {
    if (data.length < 4) return null;
    const crc = crc16Modbus(data, 0, data.length - 2);
    const ack = Buffer.alloc(3);
    ack[0] = 0x02;
    ack.writeUInt16LE(crc, 1);
    return ack;
  }
}

/**
 * 2. Eelink Protocol Parser (Binary 0x67 0x67 — Eelink TK119 / GPT12 / K9 Cold-Chain)
 * Dedicated Custom Port: 6015
 */
export class EelinkParser implements IGpsParser {
  readonly protocolName = 'Eelink';
  readonly encoding = 'binary';
  private lastImei = '';

  detect(firstPacket: Buffer): boolean {
    return firstPacket.length >= 7 && firstPacket[0] === 0x67 && firstPacket[1] === 0x67;
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (data.length < 7 || data[0] !== 0x67 || data[1] !== 0x67) return [];
    const pid = data[2];

    if (pid === 0x01 && data.length >= 15) {
      // Login packet: 8-byte BCD IMEI at offset 7
      this.lastImei = data.subarray(7, 15).toString('hex').replace(/^0/, '');
      return [];
    }

    // GPS packet (0x02 or 0x12) or Alarm (0x14)
    if ((pid === 0x02 || pid === 0x12 || pid === 0x14) && data.length >= 25 && this.lastImei) {
      const ts = data.readUInt32BE(7);
      const lat = data.readInt32BE(11) / 1_800_000;
      const lng = data.readInt32BE(15) / 1_800_000;
      const speed = data[19];
      const course = data.readUInt16BE(20);
      const status = data.length >= 25 ? data.readUInt16BE(23) : 0;
      const ignition = Boolean(status & 0x0002);
      const rawSensors: Record<string, any> = {
        pid: `0x${pid.toString(16)}`,
        sos_alarm: pid === 0x14,
        power_cut: Boolean(status & 0x0010),
      };
      if (data.length >= 29) {
        const tempRaw = data.readInt16BE(27);
        if (tempRaw > -500 && tempRaw < 1200) rawSensors.temp1 = tempRaw / 10;
      }
      return [
        {
          imei: this.lastImei,
          timestamp: new Date(ts * 1000),
          latitude: lat,
          longitude: lng,
          speed,
          course,
          ignition,
          attributes: normalizeSensors('Eelink', rawSensors),
        },
      ];
    }
    return [];
  }

  buildAck(data: Buffer): Buffer | null {
    if (data.length < 7 || data[0] !== 0x67 || data[1] !== 0x67) return null;
    const ack = Buffer.alloc(7);
    ack[0] = 0x67;
    ack[1] = 0x67;
    ack[2] = data[2];
    ack.writeUInt16BE(2, 3);
    ack.writeUInt16BE(data.readUInt16BE(5), 5);
    return ack;
  }
}

/**
 * 3. Topflytech / T800x Protocol Parser (Binary 0x25 0x25 / 0x27 0x27 — TLW1 / TLD1 / BLE Temp & Fuel)
 * Dedicated Custom Port: 6016
 */
export class TopflytechParser implements IGpsParser {
  readonly protocolName = 'Topflytech';
  readonly encoding = 'binary';
  private lastImei = '';

  detect(firstPacket: Buffer): boolean {
    if (firstPacket.length < 15) return false;
    return (
      (firstPacket[0] === 0x25 && firstPacket[1] === 0x25) ||
      (firstPacket[0] === 0x27 && firstPacket[1] === 0x27)
    );
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (data.length < 15) return [];
    const msgType = data[2];
    const imei = data.subarray(7, 15).toString('hex').replace(/^0/, '');
    if (imei) this.lastImei = imei;

    // Position / Alarm packets (0x02, 0x04, 0x13, 0x14)
    if ((msgType === 0x02 || msgType === 0x04 || msgType === 0x13 || msgType === 0x14) && data.length >= 43) {
      const lng = data.readFloatBE(25);
      const lat = data.readFloatBE(29);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return [];
      const speed = data.readUInt16BE(33) / 10;
      const course = data.readUInt16BE(35);
      const ignition = Boolean(data[15] & 0x01);
      const rawSensors: Record<string, any> = {
        msgType: `0x${msgType.toString(16)}`,
        bat_pct: data[16] <= 100 ? data[16] : undefined,
        sos_alarm: msgType === 0x04 || msgType === 0x14,
      };
      return [
        {
          imei: this.lastImei,
          timestamp: new Date(),
          latitude: lat,
          longitude: lng,
          speed,
          course,
          ignition,
          attributes: normalizeSensors('Topflytech', rawSensors),
        },
      ];
    }
    return [];
  }

  buildAck(data: Buffer): Buffer | null {
    if (data.length < 15) return null;
    // Standard 15-byte echo ACK for login/heartbeat
    if (data[2] === 0x01 || data[2] === 0x03) {
      return Buffer.from(data.subarray(0, 15));
    }
    return null;
  }
}

/**
 * 4. CalAmp LMDirect Protocol Parser (Binary 0x83 — LMU-2600 / 3030 / 4200 Enterprise & OBD-II)
 * Dedicated Custom Port: 6017
 */
export class CalAmpParser implements IGpsParser {
  readonly protocolName = 'CalAmp';
  readonly encoding = 'binary';

  detect(firstPacket: Buffer): boolean {
    return firstPacket.length >= 30 && firstPacket[0] === 0x83 && firstPacket[1] === 0x05;
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (data.length < 36 || data[0] !== 0x83) return [];
    const idLen = data[1];
    let off = 2;
    const imei = data.subarray(off, off + idLen).toString('hex');
    off += idLen;
    // Skip idType(1) + serviceType(1) + messageType(1) + seq(2)
    off += 5;
    if (off + 24 > data.length) return [];

    const updateTime = data.readUInt32BE(off);
    off += 4;
    // timeOfFix
    off += 4;
    const lat = data.readInt32BE(off) / 10_000_000;
    off += 4;
    const lng = data.readInt32BE(off) / 10_000_000;
    off += 4;
    // altitude (4 bytes cm)
    off += 4;
    const speedCmS = data.readUInt32BE(off);
    off += 4;
    const speed = Number(((speedCmS / 100) * 3.6).toFixed(1));
    const course = off + 2 <= data.length ? data.readUInt16BE(off) : 0;
    off += 2;
    const satellites = off < data.length ? data[off++] : undefined;
    off += 1; // fixStatus
    off += 2; // carrier
    off += 2; // rssi
    off += 1; // commState
    off += 1; // hdop
    const inputs = off < data.length ? data[off] : 0;
    const ignition = Boolean(inputs & 0x01);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [
      {
        imei,
        timestamp: new Date(updateTime * 1000),
        latitude: lat,
        longitude: lng,
        speed,
        course,
        ignition,
        attributes: normalizeSensors('CalAmp', {
          satellites,
          inputs,
          door_open: Boolean(inputs & 0x02),
          pto_active: Boolean(inputs & 0x04),
        }),
      },
    ];
  }
}
