# Document I : Enterprise Coding Standards
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Principes de Développement Logiciel

Pour garantir la pérennité, la lisibilité et l'extensibilité du code sur le long terme, les principes suivants doivent être appliqués rigoureusement par tous les développeurs :

* **SOLID** : Respect systématique des 5 principes fondamentaux de conception orientée objet (Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion).
* **Clean Architecture** : Séparation étanche de la logique métier (Domaine), des cas d'utilisation (Application) et des frameworks ou adaptateurs externes (Infrastructure, Interface). Le Domaine ne doit dépendre d'aucune bibliothèque externe.
* **Domain-Driven Design (DDD)** : Structuration du code autour des concepts du domaine métier. Utilisation d'agrégats (Aggregates), d'entités (Entities) et d'objets de valeur (Value Objects).
* **Patron Repository (Repository Pattern)** : L'accès aux données passe exclusivement par des interfaces de dépôts (Repositories). La logique applicative ne sait pas si les données proviennent de PostgreSQL, d'un fichier local ou de Supabase.

---

## 2. Style de Code et Conventions de Nommage

### 2.1. Règles Générales (TypeScript & Dart)
* **Variables & Fonctions** : `camelCase` (ex: `getVehicleOdometer`).
* **Classes & Interfaces** : `PascalCase` (ex: `TelemetryProcessor`, `IVehicleRepository`).
* **Fichiers** : `kebab-case` ou séparés par des points (ex: `vehicles.controller.ts`, `auth.service.ts`).
* **Constantes & Enums** : `UPPER_SNAKE_CASE` (ex: `MAX_TELEMETRY_BATCH_SIZE`).

### 2.2. Structure des Dossiers d'un Module NestJS
Chaque domaine est structuré sous forme de fonctionnalité isolée (Feature-based) :
```
src/vehicles/
├── domain/                      # Logique métier pure (Entities, Value Objects)
├── application/                 # Cas d'utilisation, DTOs, interfaces de repositories
├── infrastructure/              # Implémentations techniques (Supabase client, SQL queries)
├── interface/                   # Points d'entrée (Controllers REST, DTOs de requêtes HTTP)
└── vehicles.module.ts           # Câblage NestJS
```

---

## 3. Stratégie de Validation et de Tests

* **Tests Unitaires (Jest / Flutter Test)** : Couverture minimale de **80%** requise sur la couche Domaine et Application (Use Cases, Services).
* **Tests d'Intégration** : Validation des interactions entre le code et les systèmes externes (ex : tester qu'une requête SQL PostgreSQL respecte bien la RLS).
* **Tests End-to-End (E2E)** : Scénarios complets simulant des requêtes HTTP sur l'API backend et vérifiant les retours de codes HTTP.

---

## 4. Workflow Git et Processus de Livraison

### 4.1. Gestion des Branches (Git Flow Simplifié)
* **`main`** : Branche stable de production. Tout merge sur `main` déclenche le déploiement continu.
* **`develop`** : Branche d'intégration des développements.
* **`feature/*`** : Branches de développement de nouvelles fonctionnalités créées à partir de `develop`.

### 4.2. Conventions de Messages de Commits (Conventional Commits)
Chaque message de validation doit suivre le format standard :
```
<type>(<scope>): <description>

[body optionnel]
```
* **Types autorisés** : `feat` (nouvelle fonctionnalité), `fix` (correctif de bug), `docs` (documentation), `refactor` (modification de code sans impact fonctionnel), `test` (ajout/correction de tests), `chore` (tâche de maintenance).
* **Exemple** : `feat(telemetry): add Teltonika Codec 8 parser integration`

### 4.3. Portes de Qualité (Quality Gates)
Avant qu'une Pull Request ne puisse être fusionnée dans la branche `develop` ou `main` :
1. **ESLint & Prettier** : Le code doit passer la validation de style sans avertissement.
2. **Compilation TypeScript** : Le typechecking (`tsc --noEmit`) ne doit renvoyer aucune erreur.
3. **Tests de non-régression** : Tous les tests existants et nouveaux doivent réussir.
4. **Revue de Code** : Au moins une approbation (Approval) d'un développeur Senior est exigée.
