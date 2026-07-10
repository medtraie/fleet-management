import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser H02 - Protocole ASCII utilisé par les traceurs Coban, Xexun et similaires.
 *
 * C'est le protocole réel que les appareils Coban envoient sur le serveur
 * après la commande SMS "adminip".
 *
 * Formats supportés:
 *   1. Login/Heartbeat: ##,imei:IMEI,A;
 *   2. Position (V1):   *HQ,IMEI,V1,HHMMSS,A,DDMM.MMMM,N,DDDMM.MMMM,E,SPEED,COURSE,DDMMYY,...#
 *   3. Position (XT):   *XT,IMEI,HHMMSS,A,...#
 *   4. Position Alt:    *HQ,IMEI,NBR,HHMMSS,A,...#
 *
 * Appareils compatibles:
 *   - Coban TK103A, TK103B, TK103-2
 *   - Xexun TK102, TK103
 *   - GT02A, GT02D
 *   - Tous les clones utilisant la commande "adminip"
 */
export class H02Parser implements IGpsParser {
  readonly protocolName = 'H02';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const raw = packet.toString('ascii').trim();
    // Détection des différents formats H02
    return raw.startsWith('##,imei:')   // Login heartbeat
        || raw.startsWith('*HQ,')       // Position HQ
        || raw.startsWith('*XT,')       // Position XT variant
        || raw.startsWith('*MG,')       // Position MG variant
        || (raw.startsWith('##') && raw.includes('imei')); // Variations
  }

  buildAck(data: Buffer): Buffer | null {
    const raw = data.toString('ascii').trim();

    // ACK pour le paquet Login/Heartbeat: répondre ON
    if (raw.startsWith('##,imei:')) {
      return Buffer.from('ON');
    }

    return null;
  }

  /**
   * Extrait l'IMEI depuis le paquet de login H02
   * Format: ##,imei:869220041100052,A;
   */
  extractImei(data: Buffer): string | null {
    const raw = data.toString('ascii').trim();
    if (raw.startsWith('##,imei:')) {
      const match = raw.match(/##,imei:(\d{10,20})/);
      return match ? match[1] : null;
    }
    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();

    // Paquet Login - pas de position, juste un heartbeat
    if (raw.startsWith('##,imei:')) {
      return [];
    }

    // Paquet de position *HQ ou *XT
    if (raw.startsWith('*HQ,') || raw.startsWith('*XT,') || raw.startsWith('*MG,')) {
      return this.parsePositionPacket(raw);
    }

    return [];
  }

  private parsePositionPacket(raw: string): TelemetryPayload[] {
    try {
      // Retirer les délimiteurs * et #
      const content = raw.replace(/^\*/, '').replace(/#$/, '');
      const fields = content.split(',');

      if (fields.length < 10) return [];

      // Format: HQ,IMEI,V1,HHMMSS,A,LAT,N,LON,E,SPEED,COURSE,DDMMYY,...
      // Ou:     HQ,IMEI,NBR,HHMMSS,A,LAT,N,LON,E,...
      const prefix = fields[0]; // HQ, XT, MG
      const imei   = fields[1]?.trim();

      if (!imei || imei.length < 10) return [];

      // Détecter l'offset selon la variante
      let offset = 2;
      if (fields[2] === 'V1' || fields[2] === 'V2' || fields[2] === 'V3') {
        offset = 2;
      }

      const timeStr   = fields[offset + 1]?.trim(); // HHMMSS
      const validity  = fields[offset + 2]?.trim(); // A=Valid, V=Invalid

      if (validity !== 'A') return []; // Pas de fix GPS

      const latRaw = fields[offset + 3]?.trim(); // DDMM.MMMM
      const latHem = fields[offset + 4]?.trim(); // N ou S
      const lonRaw = fields[offset + 5]?.trim(); // DDDMM.MMMM
      const lonHem = fields[offset + 6]?.trim(); // E ou W
      const speed  = parseFloat(fields[offset + 7] || '0');
      const course = parseFloat(fields[offset + 8] || '0');
      const dateStr = fields[offset + 9]?.trim(); // DDMMYY

      if (!latRaw || !lonRaw) return [];

      // Conversion DDMM.MMMM → Degrés décimaux
      const latitude  = this.convertToDegrees(latRaw, latHem);
      const longitude = this.convertToDegrees(lonRaw, lonHem);

      if (isNaN(latitude) || isNaN(longitude)) return [];

      // Reconstituer l'horodatage UTC
      let timestamp = new Date();
      if (timeStr && timeStr.length >= 6 && dateStr && dateStr.length >= 6) {
        const h  = parseInt(timeStr.slice(0, 2), 10);
        const mi = parseInt(timeStr.slice(2, 4), 10);
        const s  = parseInt(timeStr.slice(4, 6), 10);
        const d  = parseInt(dateStr.slice(0, 2), 10);
        const mo = parseInt(dateStr.slice(2, 4), 10) - 1;
        const y  = 2000 + parseInt(dateStr.slice(4, 6), 10);
        timestamp = new Date(Date.UTC(y, mo, d, h, mi, s));
      }

      // Détecter l'état d'allumage dans les octets de statut (field > offset+10)
      let ignition = false;
      const statusField = fields[offset + 12] || fields[offset + 11] || '';
      if (statusField) {
        // Le bit d'allumage est généralement encodé en hexadécimal
        const statusHex = parseInt(statusField, 16);
        if (!isNaN(statusHex)) {
          ignition = Boolean(statusHex & 0x01); // Bit 0 = Contact/Ignition
        }
      }

      // Vitesse en noeuds → km/h
      const speedKmh = speed * 1.852;

      return [{
        imei,
        timestamp,
        latitude,
        longitude,
        speed: speedKmh,
        course,
        ignition,
        attributes: {
          protocol: 'H02',
          variant: prefix,
          rawMessage: raw,
        },
      }];

    } catch (err) {
      return [];
    }
  }

  /** Convertit DDMM.MMMM + hémisphère en degrés décimaux */
  private convertToDegrees(coordStr: string, hemisphere: string): number {
    if (!coordStr || !hemisphere) return NaN;
    const dotIdx = coordStr.indexOf('.');
    if (dotIdx < 2) return NaN;

    const degrees = parseFloat(coordStr.slice(0, dotIdx - 2));
    const minutes = parseFloat(coordStr.slice(dotIdx - 2));
    let decimal = degrees + minutes / 60.0;

    if (hemisphere === 'S' || hemisphere === 'W') decimal = -decimal;
    return decimal;
  }
}
