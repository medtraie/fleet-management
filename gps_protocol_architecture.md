# Document H : Enterprise GPS Protocol Architecture
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Architecture Modulaire par Plugins (Strategy Pattern)

Pour permettre la connexion de n'importe quel modèle de boîtier de géolocalisation du marché, le serveur d'ingestion `gps-server` dissocie la couche réseau TCP/UDP du décodage applicatif.

```
       ┌────────────────────────────────────────────────────────┐
       │             Network Layer (TCP/UDP Socket)             │
       └──────────────────────────┬─────────────────────────────┘
                                  │ (Raw Buffer)
                                  ▼
       ┌────────────────────────────────────────────────────────┐
       │             Protocol Loader & Registry                 │
       │     Associe le Port Réseau -> Parseur (Plugin)         │
       └──────────────────────────┬─────────────────────────────┘
                                  ├─────────────────────────────┐
                                  ▼                             ▼
       ┌─────────────────────────────────────┐       ┌──────────────────────┐
       │        Plugin: TK103Parser          │       │ Plugin: Teltonika... │
       │     (ASCII Text-based protocol)     │       │ (Binary Byte-stream) │
       └─────────────────────────────────────┘       └──────────────────────┘
```

---

## 2. Définition des Interfaces de Base

Le noyau de traitement du serveur interagit avec les parseurs via des interfaces strictes.

### 2.1. L'Interface `IGpsParser`
Chaque plug-in de protocole doit implémenter cette interface :
```typescript
export interface IGpsParser {
  /**
   * Identifiant du protocole (ex: 'teltonika', 'tk103', 'gt06')
   */
  readonly protocolId: string;

  /**
   * Reçoit le flux d'octets brut et extrait les enregistrements
   */
  parse(data: Buffer, sessionContext?: any): TelemetryPayload[];

  /**
   * Gère les messages de keep-alive / acquittement (ACK)
   * Retourne le buffer de réponse à envoyer au boîtier (ou null si aucun retour requis)
   */
  getAckResponse(data: Buffer): Buffer | null;
}
```

---

## 3. Typologie des Protocoles (ASCII vs Binaire)

Le système de décodage prend en charge deux grandes familles de protocoles :

### 3.1. Protocoles Textuels (ASCII)
* **Caractéristiques** : Données séparées par des caractères délimiteurs (virgules, point-virgule, parenthèses). Les coordonnées sont lisibles en clair sous forme de chaînes de caractères.
* **Exemples** : **TK103**, **Concox** (certains modèles), **Meitrack** (format texte).
* **Validation** : Expressions régulières ou parsing de sous-chaînes (substring tokenization), validation par checksum de type XOR.

### 3.2. Protocoles Binaires
* **Caractéristiques** : Optimisés pour la bande passante cellulaire. Les données sont encodées sous forme d'octets de taille fixe.
* **Exemples** : **Teltonika Codec 8**, **GT06** (format binaire), **Queclink**, **Ruptela**.
* **Validation** : Lecture par pointeur de bits/octets, validation via des calculs de **CRC-16** ou **CRC-32** (Cyclic Redundancy Check) inclus dans le paquet pour rejeter les données corrompues.

---

## 4. Gestion des Sessions et Connexions (Session Manager)

Puisque les trackers GPS maintiennent des connexions TCP persistantes (Keep-Alive) :
1. **Enregistrement de Session** : Le `SessionManager` du serveur trace chaque socket active associée à un IMEI.
2. **Heartbeat (Battement de cœur)** : Les trackers envoient un ping d'inactivité périodique. Le serveur répond instantanément par l'acquittement requis (ACK) généré par le parser du protocole pour empêcher le boîtier de fermer la socket.
3. **Reconnexions** : Si un boîtier change de relais cellulaire (perte temporaire de socket), le `SessionManager` nettoie proprement l'ancienne socket orpheline dès détection du nouveau branchement de l'IMEI sur une autre socket.

---

## 5. Matrice de Compatibilité des Protocoles Cibles

Le chargeur de protocoles associe dynamiquement les modèles matériels suivants :

* **Teltonika (Codec 8, 8 Extended, 12, 16)** : Support complet des flux binaires complexes, lecture des valeurs I/O étendues (niveau de carburant CAN-bus, température).
* **GT06 / JT808** : Décodage binaire standardisé chinois largement utilisé par les trackers d'entrée de gamme.
* **TK103 (Coban)** : Décodage textuel basé sur les motifs de parenthèses `(IMEIBP05...)`.
* **Queclink (Protocole @Track)** : Support du format de phrases ASCII complexes transmises en TCP et UDP.
* **Concox / Jimi IoT (TR06, GT06N)** : Parsing binaire des messages d'allumage, d'alertes SOS et de coordonnées GPS.
* **Ruptela / Suntech / Atrack** : Décodages binaires propriétaires avec CRC-16 de validation.
