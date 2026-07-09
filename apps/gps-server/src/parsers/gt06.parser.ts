import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser GT06 / Concox - Protocole BINAIRE
 * Appareils compatibles: Concox GT06, GT06N, GT06E, Coban GPS306, JM-LL301, WeTrack2, etc.
 * C'est le protocole le plus répandu en Afrique et au Maroc.
 *
 * Structure d'un paquet:
 *   [Start:2B] [Length:1B] [Protocol:1B] [Payload:NB] [Serial:2B] [CRC:2B] [End:2B]
 *   78 78       Length       Protocol       Data          S/N         CRC     0D 0A
 *
 * Numéros de protocole:
 *   0x01 = Login (contient IMEI)
 *   0x12 = GPS Location
 *   0x13 = Status (état de la batterie, signal GSM)
 *   0x16 = Alarm (alarme SOS, vibration, etc.)
 *   0x17 = GPS LBS Mixed (GPS + Cell Tower)
 *   0x19 = GPS LBS (Extended)
 *   0x26 = GPS LBS Multi-String
 */
export class Gt06Parser implements IGpsParser {
  readonly protocolName = 'GT06';
  readonly encoding = 'binary' as const;

  detect(packet: Buffer): boolean {
    if (packet.length < 4) return false;
    // GT06 commence toujours par 0x78 0x78 (paquet court) ou 0x79 0x79 (paquet long)
    return (packet[0] === 0x78 && packet[1] === 0x78) ||
           (packet[0] === 0x79 && packet[1] === 0x79);
  }

  buildAck(data: Buffer): Buffer | null {
    if (data.length < 6) return null;
    const protocolNumber = data[3];
    const serialHigh = data[data.length - 4];
    const serialLow  = data[data.length - 3];

    // Construire le paquet ACK: Start(2) + Len(1) + Proto(1) + Serial(2) + CRC(2) + End(2)
    const ackPayload = Buffer.from([protocolNumber, serialHigh, serialLow]);
    const crc = this.calculateCrc(ackPayload);

    return Buffer.from([
      0x78, 0x78,                              // Start
      0x05,                                    // Length
      protocolNumber,                          // Protocol number
      serialHigh, serialLow,                   // Serial number
      (crc >> 8) & 0xFF, crc & 0xFF,           // CRC
      0x0D, 0x0A,                              // End
    ]);
  }

  parse(data: Buffer): TelemetryPayload[] {
    if (!this.detect(data)) return [];

    const protocolNumber = data[3];

    switch (protocolNumber) {
      case 0x01: return this.parseLoginPacket(data);
      case 0x12: return this.parseGpsPacket(data);
      case 0x17: return this.parseGpsLbsPacket(data);
      case 0x19: return this.parseGpsLbsExtPacket(data);
      case 0x26: return this.parseGpsExtPacket(data);
      default:   return []; // Status, alarm, etc. - pas de position
    }
  }

  /**
   * Paquet Login: contient l'IMEI du dispositif
   * Format Payload: [IMEI:8B en BCD]
   */
  private parseLoginPacket(data: Buffer): TelemetryPayload[] {
    // Le login ne contient pas de position, juste l'IMEI
    // Le traitement de l'IMEI est fait dans le SessionManager
    return [];
  }

  /**
   * Extrait l'IMEI depuis un paquet de login GT06
   * L'IMEI est encodé en BCD sur 8 octets
   */
  extractImeiFromLogin(data: Buffer): string | null {
    if (data[3] !== 0x01 || data.length < 14) return null;
    const imeiBcd = data.slice(4, 12);
    let imei = '';
    for (const byte of imeiBcd) {
      imei += ((byte >> 4) & 0x0F).toString();
      imei += (byte & 0x0F).toString();
    }
    // L'IMEI BCD est 16 chiffres, mais l'IMEI réel est 15 - enlever le dernier 'F'
    return imei.length === 16 && imei.endsWith('F') ? imei.slice(0, 15) : imei.slice(0, 15);
  }

  /**
   * Paquet GPS Location (0x12)
   * Format: Date(4B) + Time(3B) + GPS_Info(1B) + Lat(4B) + Lon(4B) + Speed(1B) + Course_Flags(2B)
   */
  private parseGpsPacket(data: Buffer): TelemetryPayload[] {
    // Offset 4 = début du payload GPS
    const offset = 4;
    if (data.length < offset + 14) return [];

    return [this.decodeGpsPayload(data, offset, '')];
  }

  private parseGpsLbsPacket(data: Buffer): TelemetryPayload[] {
    return this.parseGpsPacket(data); // Même structure GPS + données LBS après
  }

  private parseGpsLbsExtPacket(data: Buffer): TelemetryPayload[] {
    return this.parseGpsPacket(data);
  }

  private parseGpsExtPacket(data: Buffer): TelemetryPayload[] {
    return this.parseGpsPacket(data);
  }

  private decodeGpsPayload(data: Buffer, offset: number, imei: string): TelemetryPayload {
    // Date: année(1B) mois(1B) jour(1B) heure(1B) minute(1B) seconde(1B)
    const year  = 2000 + data[offset];
    const month = data[offset + 1] - 1;
    const day   = data[offset + 2];
    const hour  = data[offset + 3];
    const min   = data[offset + 4];
    const sec   = data[offset + 5];
    const timestamp = new Date(Date.UTC(year, month, day, hour, min, sec));

    // GPS Info byte: bits [2:0] = satellites, bit[4] = GPS valid
    const gpsInfo   = data[offset + 6];
    const satellites = gpsInfo & 0x0F;

    // Latitude / Longitude: encodés en unités de 1/1800000 de degré
    const latRaw = data.readUInt32BE(offset + 7);
    const lonRaw = data.readUInt32BE(offset + 11);
    let latitude  = latRaw / 1800000.0;
    let longitude = lonRaw / 1800000.0;

    // Speed en km/h
    const speed = data[offset + 15];

    // Course + flags dans 2 octets
    const courseFlagsHigh = data[offset + 16];
    const courseFlagsLow  = data[offset + 17];

    const course = ((courseFlagsHigh & 0x03) << 8) | courseFlagsLow;

    // Flags dans courseFlagsHigh:
    // bit7=realtime, bit6=GPS_positioned, bit5=East, bit4=North, bit3=ignition
    const isEast     = (courseFlagsHigh >> 3) & 0x01;
    const isNorth    = (courseFlagsHigh >> 2) & 0x01;
    const ignition   = Boolean((courseFlagsHigh >> 1) & 0x01);

    if (!isNorth) latitude  = -latitude;
    if (!isEast)  longitude = -longitude;

    return {
      imei,
      timestamp,
      latitude,
      longitude,
      speed,
      course,
      satellites,
      ignition,
      attributes: { protocol: 'GT06', rawHex: data.toString('hex') },
    };
  }

  /** Calcul CRC pour les paquets GT06 (CRC-ITU-T / CRC-16) */
  private calculateCrc(data: Buffer): number {
    let crc = 0xFFFF;
    for (const byte of data) {
      crc ^= byte << 8;
      for (let i = 0; i < 8; i++) {
        if (crc & 0x8000) crc = (crc << 1) ^ 0x1021;
        else              crc = crc << 1;
      }
    }
    return crc & 0xFFFF;
  }
}
