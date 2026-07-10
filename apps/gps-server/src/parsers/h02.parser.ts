import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

/**
 * Parser H02 / Coban Raw - Protocole ASCII utilisé par les traceurs Coban, Xexun et similaires.
 *
 * FORMATS DÉTECTÉS (basés sur les logs réels de l'appareil Coban IMEI 869220041100052):
 *
 *  1. Login H02:      ##,imei:IMEI,A;
 *  2. Position HQ:    *HQ,IMEI,V1,HHMMSS,A,DDMM.MMMM,N,DDDMM.MMMM,E,SPEED,COURSE,DDMMYY,...#
 *  3. Position XT:    *XT,IMEI,HHMMSS,A,...#
 *  4. Tracker Coban:  imei:IMEI,tracker,HHMMSS,DDMMYY,A/L,LAT,N,LON,E,SPEED,BEARING,...;
 *  5. Status Coban:   imei:IMEI,status,...;
 *  6. Platform Coban: imei:IMEI,platform,...;
 *  7. Login IMEI raw: IMEI (15 chiffres bruts)
 *
 * Appareils compatibles:
 *   - Coban TK103A, TK103B, TK103-2 (commande adminip)
 *   - Xexun TK102, TK103
 *   - GT02A, GT02D
 */
export class H02Parser implements IGpsParser {
  readonly protocolName = 'H02';
  readonly encoding = 'ascii' as const;

  detect(packet: Buffer): boolean {
    const raw = packet.toString('ascii').trim();

    return raw.startsWith('##,imei:')        // Login H02 standard
        || raw.startsWith('##')              // Variations H02
        || raw.startsWith('*HQ,')            // Position HQ
        || raw.startsWith('*XT,')            // Position XT
        || raw.startsWith('*MG,')            // Position MG
        || raw.startsWith('imei:')           // ← Format Coban raw (vu dans les logs!)
        || /^\d{10,20}$/.test(raw);          // IMEI brut (certains appareils)
  }

  buildAck(data: Buffer): Buffer | null {
    const raw = data.toString('ascii').trim();
    // ACK pour le paquet Login H02 (##,imei...), IMEI brut (15 chiffres), ou format login imei:IMEI
    if (raw.startsWith('##') || /^\d{10,20}$/.test(raw) || /^imei:\d{10,20}$/i.test(raw)) {
      return Buffer.from('ON');
    }
    return null;
  }

  /**
   * Extrait l'IMEI depuis n'importe quel format H02/Coban.
   */
  extractImei(data: Buffer): string | null {
    const raw = data.toString('ascii').trim();

    // ##,imei:IMEI,...
    let match = raw.match(/##[,.]imei:?(\d{10,20})/i);
    if (match) return match[1];

    // imei:IMEI,...
    match = raw.match(/^imei:(\d{10,20})/i);
    if (match) return match[1];

    // IMEI brut (15 chiffres)
    if (/^\d{15}$/.test(raw)) return raw;

    return null;
  }

  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();

    // --- Format login/heartbeat - pas de position ---
    if (raw.startsWith('##')) return [];

    // --- Format Coban Raw: imei:IMEI,tracker,... ---
    if (raw.startsWith('imei:') && raw.includes(',tracker,')) {
      return this.parseCobanRawTracker(raw);
    }

    // --- Format Coban status/platform - pas de position GPS ---
    if (raw.startsWith('imei:') && (raw.includes(',status,') || raw.includes(',platform,'))) {
      return [];
    }

    // --- IMEI brut - pas de position ---
    if (/^\d{10,20}$/.test(raw)) return [];

    // --- Format *HQ, *XT, *MG ---
    if (raw.startsWith('*HQ,') || raw.startsWith('*XT,') || raw.startsWith('*MG,')) {
      return this.parseHQPacket(raw);
    }

    return [];
  }

  /**
   * Parse le format Coban Raw réel:
   * imei:IMEI,tracker,HHMMSS,DDMMYY,A/L,LAT,N,LON,E,SPEED,BEARING,CHECKSUM;
   *
   * Observé dans les logs:
   * imei:869220041100052,tracker,200702,02344,L,,,28611,,,
   * imei:869220041100052,tracker,200702,100726,A,3354.0300,N,00735.3600,W,0.00,12.50,checksum
   */
  private parseCobanRawTracker(raw: string): TelemetryPayload[] {
    try {
      // Retirer le point-virgule final si présent
      const line = raw.replace(/;$/, '');
      const fields = line.split(',');

      if (fields.length < 4) return [];

      // field[0] = imei:IMEI
      const imeiMatch = fields[0].match(/imei:(\d{10,20})/i);
      const imei = imeiMatch ? imeiMatch[1] : null;
      if (!imei) return [];

      // Trouver l'index de validité de manière dynamique
      // On cherche 'A', 'V', ou 'L' qui est suivi par une latitude puis un hémisphère 'N'/'S'
      let validityIdx = -1;
      for (let i = 2; i < fields.length - 2; i++) {
        const val = fields[i].trim();
        const hem = fields[i + 2]?.trim();
        if ((val === 'A' || val === 'V' || val === 'L') && (hem === 'N' || hem === 'S')) {
          validityIdx = i;
          break;
        }
      }

      if (validityIdx === -1) return [];

      const validity = fields[validityIdx].trim();
      const latRaw   = fields[validityIdx + 1]?.trim() || '';
      const latHem   = fields[validityIdx + 2]?.trim() || '';
      const lonRaw   = fields[validityIdx + 3]?.trim() || '';
      const lonHem   = fields[validityIdx + 4]?.trim() || '';
      const speed    = parseFloat(fields[validityIdx + 5] || '0');
      const course   = parseFloat(fields[validityIdx + 6] || '0');

      // Pas de fix GPS → ignorer
      if (validity !== 'A') {
        return []; // L ou V = pas de signal GPS
      }

      if (!latRaw || !lonRaw) return [];

      // Extraire date et heure
      let timeStr = '';
      let dateStr = '';
      const twelveDigit = fields.find(f => /^\d{12}$/.test(f.trim()));
      
      if (twelveDigit) {
        // Format YYMMDDHHMMSS détecté
        dateStr = twelveDigit.substring(4, 6) + twelveDigit.substring(2, 4) + twelveDigit.substring(0, 2); // DDMMYY
        timeStr = twelveDigit.substring(6, 12); // HHMMSS
      } else {
        // Recherche de deux blocs de 6 chiffres
        const sixDigits = [];
        for (let i = 2; i < validityIdx; i++) {
          if (/^\d{6}$/.test(fields[i].trim())) {
            sixDigits.push(fields[i].trim());
          }
        }
        if (sixDigits.length >= 2) {
          timeStr = sixDigits[0];
          dateStr = sixDigits[1];
        } else if (sixDigits.length === 1) {
          timeStr = sixDigits[0];
        }
      }

      const latitude  = this.convertToDegrees(latRaw, latHem);
      const longitude = this.convertToDegrees(lonRaw, lonHem);

      if (isNaN(latitude) || isNaN(longitude)) return [];

      // Construire l'horodatage UTC
      let timestamp = new Date();
      if (timeStr.length >= 6) {
        try {
          const h  = parseInt(timeStr.slice(0, 2), 10);
          const mi = parseInt(timeStr.slice(2, 4), 10);
          const s  = parseInt(timeStr.slice(4, 6), 10);

          if (dateStr.length >= 6) {
            const d  = parseInt(dateStr.slice(0, 2), 10);
            const mo = parseInt(dateStr.slice(2, 4), 10) - 1;
            const y  = 2000 + parseInt(dateStr.slice(4, 6), 10);
            timestamp = new Date(Date.UTC(y, mo, d, h, mi, s));
          } else {
            const now = new Date();
            timestamp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h, mi, s));
          }
        } catch { /* utiliser now */ }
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
        ignition: true, // Coban envoie des données = contact actif
        attributes: {
          protocol: 'H02-Coban',
          rawMessage: raw,
        },
      }];

    } catch (err) {
      return [];
    }
  }

  /**
   * Parse le format *HQ standard:
   * *HQ,IMEI,V1,HHMMSS,A,LAT,N,LON,E,SPEED,COURSE,DDMMYY,...#
   */
  private parseHQPacket(raw: string): TelemetryPayload[] {
    try {
      const content = raw.replace(/^\*/, '').replace(/#$/, '');
      const fields  = content.split(',');
      if (fields.length < 10) return [];

      const prefix = fields[0];
      const imei   = fields[1]?.trim();
      if (!imei || imei.length < 10) return [];

      // Offset selon la variante (V1, V2...)
      const offset   = (fields[2] === 'V1' || fields[2] === 'V2' || fields[2] === 'V3') ? 2 : 2;
      const timeStr  = fields[offset + 1]?.trim();
      const validity = fields[offset + 2]?.trim();

      if (validity !== 'A') return [];

      const latRaw = fields[offset + 3]?.trim();
      const latHem = fields[offset + 4]?.trim();
      const lonRaw = fields[offset + 5]?.trim();
      const lonHem = fields[offset + 6]?.trim();
      const speed  = parseFloat(fields[offset + 7] || '0');
      const course = parseFloat(fields[offset + 8] || '0');
      const dateStr = fields[offset + 9]?.trim();

      if (!latRaw || !lonRaw) return [];

      const latitude  = this.convertToDegrees(latRaw, latHem);
      const longitude = this.convertToDegrees(lonRaw, lonHem);
      if (isNaN(latitude) || isNaN(longitude)) return [];

      let timestamp = new Date();
      if (timeStr?.length >= 6 && dateStr?.length >= 6) {
        const h  = parseInt(timeStr.slice(0, 2), 10);
        const mi = parseInt(timeStr.slice(2, 4), 10);
        const s  = parseInt(timeStr.slice(4, 6), 10);
        const d  = parseInt(dateStr.slice(0, 2), 10);
        const mo = parseInt(dateStr.slice(2, 4), 10) - 1;
        const y  = 2000 + parseInt(dateStr.slice(4, 6), 10);
        timestamp = new Date(Date.UTC(y, mo, d, h, mi, s));
      }

      const speedKmh = speed * 1.852;

      return [{
        imei,
        timestamp,
        latitude,
        longitude,
        speed: speedKmh,
        course,
        ignition: false,
        attributes: { protocol: 'H02', variant: prefix, rawMessage: raw },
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
