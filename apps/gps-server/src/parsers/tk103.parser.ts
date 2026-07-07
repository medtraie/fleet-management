import { IGpsParser } from './gps-parser.interface';
import { TelemetryPayload } from '@fleet/shared';

export class Tk103Parser implements IGpsParser {
  parse(data: Buffer): TelemetryPayload[] {
    const raw = data.toString('ascii').trim();

    // Le protocole TK103 enveloppe les messages dans des parenthèses : (imeiBP05...)
    if (!raw.startsWith('(') || !raw.endsWith(')')) {
      throw new Error('Format TK103 invalide : Doit être encadré par des parenthèses.');
    }

    const payloadStr = raw.slice(1, -1);
    const imei = payloadStr.slice(0, 15);
    const cmd = payloadStr.slice(15, 19);

    // Enregistrement / Handshake inicial
    if (cmd === 'BP00' || cmd === 'BP05') {
      return [];
    }

    try {
      // Décodage de la trame de position classique
      // Exemple : 160707A4851.3968N00221.1328E050.013253012.5000000000L00000000
      const dateStr = payloadStr.slice(19, 25); // YYMMDD
      const status = payloadStr.slice(25, 26);  // A = Valide, V = Invalide (Pas de fix GPS)
      
      if (status !== 'A') {
        // Fix GPS invalide, on ne stocke pas la coordonnée erronée
        return [];
      }

      const latRaw = payloadStr.slice(26, 35); // DDMM.MMMM
      const latHem = payloadStr.slice(35, 36); // N ou S
      
      const lonRaw = payloadStr.slice(36, 46); // DDDMM.MMMM
      const lonHem = payloadStr.slice(46, 47); // E ou W
      
      const speedRaw = payloadStr.slice(47, 52); // Vitesse
      const timeStr = payloadStr.slice(52, 58);  // HHMMSS
      
      const courseRaw = payloadStr.slice(58, 61); // Cap (Angle)
      const stateRaw = payloadStr.slice(61);      // Statut d'allumage et capteurs

      // Degrés-Minutes (DDMM.MMMM) -> Degrés Décimaux
      const convertToDecimal = (valStr: string, hem: string): number => {
        const dotIdx = valStr.indexOf('.');
        const degrees = parseFloat(valStr.slice(0, dotIdx - 2));
        const minutes = parseFloat(valStr.slice(dotIdx - 2));
        let decimal = degrees + minutes / 60;
        if (hem === 'S' || hem === 'W') {
          decimal = -decimal;
        }
        return decimal;
      };

      const latitude = convertToDecimal(latRaw, latHem);
      const longitude = convertToDecimal(lonRaw, lonHem);
      const speed = parseFloat(speedRaw);
      const course = parseFloat(courseRaw);

      // Horodatage UTC
      const year = 2000 + parseInt(dateStr.slice(0, 2), 10);
      const month = parseInt(dateStr.slice(2, 4), 10) - 1;
      const day = parseInt(dateStr.slice(4, 6), 10);
      const hour = parseInt(timeStr.slice(0, 2), 10);
      const min = parseInt(timeStr.slice(2, 4), 10);
      const sec = parseInt(timeStr.slice(4, 6), 10);
      const timestamp = new Date(Date.UTC(year, month, day, hour, min, sec));

      // Détecter l'état du contact (Ignition) dans l'état matériel
      const ignition = !stateRaw.includes('L00000000'); 

      return [{
        imei,
        timestamp,
        latitude,
        longitude,
        speed,
        course,
        ignition,
        attributes: {
          rawMessage: raw,
          statusFlags: stateRaw
        }
      }];
    } catch (err) {
      throw new Error(`Erreur lors du parsing des données de position TK103 : ${err.message}`);
    }
  }
}
