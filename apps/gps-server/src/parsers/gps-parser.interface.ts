import { TelemetryPayload } from '@fleet/shared';

/**
 * Interface unifiée que tout parser de protocole GPS doit implémenter.
 * Suivre ce contrat garantit la compatibilité avec le ProtocolRegistry.
 */
export interface IGpsParser {
  /** Nom lisible du protocole (ex: 'TK103', 'GT06', 'Teltonika') */
  readonly protocolName: string;

  /** Type d'encodage utilisé par ce protocole */
  readonly encoding: 'ascii' | 'binary' | 'mixed';

  /**
   * Détection automatique du protocole à partir du premier paquet reçu.
   * Chaque parser doit identifier son propre format de données.
   */
  detect(firstPacket: Buffer): boolean;

  /**
   * Décode un buffer de données brutes en tableau de payloads standardisés.
   * Retourne un tableau vide si le paquet n'est pas un paquet de position.
   */
  parse(data: Buffer): TelemetryPayload[];

  /**
   * Génère une réponse ACK à envoyer au dispositif GPS (optionnel).
   * Retourne null si ce protocole ne requiert pas d'acquittement.
   */
  buildAck?(data: Buffer): Buffer | null;
}

/** Représente l'état d'une session TCP avec un dispositif GPS */
export interface DeviceSession {
  socketId: string;
  imei: string | null;
  protocol: string | null;
  connectedAt: Date;
  lastSeen: Date;
  packetsReceived: number;
  parser: IGpsParser | null;
}
