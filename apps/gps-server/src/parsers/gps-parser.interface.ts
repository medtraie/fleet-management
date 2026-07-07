import { TelemetryPayload } from '@fleet/shared';

export interface IGpsParser {
  /**
   * Reçoit un buffer de données binaires brutes et le décode en un tableau de charges utiles standardisées.
   */
  parse(data: Buffer): TelemetryPayload[];
}
