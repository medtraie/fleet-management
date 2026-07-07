# Document E : Enterprise Infrastructure & Operations
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Topologie de l'Infrastructure et Virtualisation

L'hébergement repose sur des instances privées de **Contabo VPS/VDS** configurées sous **Ubuntu 24.04 LTS**.

### 1.1. Spécifications Matérielles Recommandées (Production)
* **Serveur Ingestion & Base de données (VDS)** : 8 vCPU dédiés, 32 Go de RAM, Stockage NVMe 400 Go en RAID-1.
* **Serveur Web & API** : 4 vCPU, 16 Go de RAM, Stockage NVMe 200 Go.
* **Réseau** : Bande passante de 200 Mbps minimum, adresse IP publique statique et protection anti-DDoS incluse par l'hébergeur.

---

## 2. Conteneurisation et Reverse Proxy (Nginx)

Le déploiement utilise **Docker** et **Docker Compose** pour assurer la portabilité et la reproductibilité des environnements.

### 2.1. Sécurité et Isolation Réseau Docker
* Les conteneurs critiques (`postgres`, `redis`, `workers`) sont isolés au sein de réseaux Docker internes de type `bridge` n'exposant aucun port sur l'hôte.
* Seul le conteneur **Nginx** écoute sur les ports 80/443 et redirige les requêtes.
* Le conteneur **gps-server** écoute sur les ports TCP d'ingestion exposés.

### 2.2. Configuration du Reverse Proxy Nginx
Nginx sert de terminaison SSL et applique les règles de sécurité suivantes :
* Redirection automatique HTTP vers HTTPS.
* Activation de la compression Gzip pour les réponses textuelles (JSON, JS, CSS).
* Gestion des flux WebSocket (Socket.io) avec des directives d'en-têtes HTTP `Upgrade` et désactivation du buffering.

---

## 3. Supervision et Observabilité (Monitoring Stack)

La plateforme intègre une pile d'observabilité complète basée sur l'écosystème Grafana :

```
             ┌────────────────────────────────────────────────────────┐
             │                Supervision & Observabilité             │
             └──────────────────────────┬─────────────────────────────┘
          ┌─────────────────────────────┼─────────────────────────────┐
          ▼                             ▼                             ▼
   [Metrics Collector]           [Logs Aggregator]           [Distributed Tracing]
   Prometheus + Grafana            Grafana Loki              OpenTelemetry + Tempo
```

### 3.1. Métriques (Prometheus & Grafana)
* **Prometheus** interroge périodiquement les endpoints `/metrics` (exposés par NestJS via `@willo/nestjs-prometheus`) pour collecter des métriques applicatives (nombre de connexions WebSocket actives, temps moyen de calcul spatial, débit d'ingestion GPS).
* **Grafana** centralise ces métriques sous forme de graphiques de supervision avec alertes intégrées.

### 3.2. Centralisation des Logs (Loki)
Les conteneurs Docker envoient leurs flux de logs au format JSON structuré vers **Grafana Loki**. Les logs d'erreurs déclenchent des alertes envoyées à **AlertManager** qui notifie les administrateurs système (Slack ou email).

### 3.3. Traçage distribué (OpenTelemetry & Tempo)
Pour tracer une requête de bout en bout et isoler les goulots d'étranglement :
* L'API NestJS génère des traces d'exécution transmises à **Tempo** via le collecteur **OpenTelemetry**.
* Permet d'isoler en direct les requêtes SQL ou les appels d'API tiers lents.

---

## 4. Stratégie de Reprise d'Activité et Sauvegardes

### 4.1. Objectifs de Disponibilité (RPO & RTO)
* **RPO (Recovery Point Objective)** : Moins de 1 heure pour les métadonnées critiques de flotte (véhicules, comptes), et moins de 24 heures pour l'historique GPS.
* **RTO (Recovery Time Objective)** : Remise en ligne complète de l'infrastructure en moins de 4 heures en cas de sinistre total du serveur d'hébergement.

### 4.2. Plan de Sauvegardes (Backups)
* **Sauvegardes de Base de données** : Dump quotidien automatique PostgreSQL via cron, chiffré à l'aide d'une clé publique GnuPG, et téléversé vers un espace de stockage objet froid (S3) géographiquement distant.
* **Snapshots de l'Hôte** : Un snapshot complet hebdomadaire de la machine virtuelle (VPS/VDS) est planifié dans la console d'administration Contabo.

---

## 5. Gestion des Environnements de Déploiement

Nous exploitons 4 environnements logiquement et physiquement étanches :

1. **Development (Local)** : Exécuté sur les postes des développeurs via Docker Compose locale (`dev.docker-compose.yml`).
2. **Testing (CI/CD)** : Environnement éphémère exécuté dans les runners de test GitHub Actions pour exécuter les tests unitaires et E2E.
3. **Staging (Pré-production)** : Instance hébergée identique à la production pour valider les builds réels et effectuer des tests de charge d'ingestion GPS avant déploiement.
4. **Production** : Environnement client final durci, hautement disponible et sous surveillance continue.
