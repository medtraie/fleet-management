# Document G : Enterprise AI & Analytics
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Algorithmes de Calcul du Comportement Conducteur (Driving Score)

Le **Driving Score** mesure la sécurité et l'écocitoyenneté d'un chauffeur sur une échelle de 0 à 100. Il est calculé chaque jour en combinant les événements télémétriques.

### 1.1. Modèle Mathématique de Notation
Le score global d'un trajet \(S_{trajet}\) est calculé par la formule suivante :

\[S_{trajet} = 100 - (w_a \cdot N_a + w_f \cdot N_f + w_v \cdot N_v + w_s \cdot T_s)\]

Où :
* \(N_a\) : Nombre d'accélérations brusques détectées (seuil > 3.0 m/s²).
* \(N_f\) : Nombre de freinages violents détectés (seuil < -3.5 m/s²).
* \(N_v\) : Nombre de virages serrés à haute vitesse (calculé via force centrifuge latérale).
* \(T_s\) : Temps passé en excès de vitesse (secondes).
* \(w_a, w_f, w_v, w_s\) : Coefficients de pondération ajustables selon la sensibilité du gestionnaire de flotte.

---

## 2. Analyse de Consommation et Vol de Carburant (Fuel Analytics)

La surveillance de la consommation de carburant combine les capteurs de niveau de réservoir analogiques ou les données issues du bus CAN-bus (via protocole FMS du véhicule).

### Algorithme de Détection d'Anomalie (Fuel Theft Detection)
Le système exécute en arrière-plan un algorithme de détection de chute de niveau :
1. **État du Moteur** : Si le moteur est arrêté (Ignition = false).
2. **Mesure** : Si le niveau de carburant mesuré diminue de plus de \(3\%\) du volume total du réservoir sur un intervalle de moins de 10 minutes.
3. **Action** : Le système écarte les explications physiques (ex: dilatation thermique, pente de stationnement) en comparant l'inclinaison géographique du véhicule. Si l'anomalie est confirmée, une alerte critique de type **"Vol de Carburant Détecté"** est immédiatement générée et transmise par SMS/Push.

---

## 3. Maintenance Prédictive (Predictive Maintenance)

Au-delà des simples alertes kilométriques fixes (ex: faire la vidange tous les 20 000 km) :
* **Modélisation de l'usure** : Le système analyse le temps de fonctionnement du moteur, la température moyenne d'utilisation, et les anomalies de diagnostic OBD (codes de défauts DTC transmis en télémétrie).
* **Prédiction** : Un modèle statistique de régression linéaire estime la date et le kilométrage probable d'usure des pièces (ex: plaquettes de freins, filtres) et suggère une plage d'entretien préventif avant la panne.

---

## 4. Architecture du Data Lake et Pipelines ML

Pour traiter d'importants volumes de données et entraîner des modèles IA sans impacter la base de données transactionnelle :

```
[PostgreSQL (gps_telemetry)] ──► Export horaire (Parquet) ──► [Stockage S3 / MinIO]
                                                                     │
                                                                     ▼
[Grafana / BI Reports] ◄─────── [Requêtes SQL directes] ◄────── [DuckDB / Athena]
```

1. **Pipeline de Données** : Les partitions de télémétrie PostgreSQL de plus de 30 jours sont exportées au format compressé et optimisé en colonnes **Apache Parquet** vers un espace de stockage objet S3 (Data Lake).
2. **Analytics à faible coût** : Les requêtes analytiques lourdes pour les rapports annuels clients s'exécutent sur ce Data Lake en utilisant des moteurs de requêtes distribuées (ex: DuckDB ou AWS Athena), évitant de surcharger PostgreSQL.
3. **Entraînement ML** : Les modèles de calcul d'Heure Estimée d'Arrivée (ETA) améliorés par l'IA et de classification de style de conduite sont entraînés sur ce Data Lake à l'aide de notebooks Python (Scikit-Learn, XGBoost).
