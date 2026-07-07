# Document D : Enterprise Security Architecture
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Sécurité des Sessions et Authentification

### 1.1. Modèle d'Authentification Hybride (JWT & OAuth)
* **API & Web** : Authentification via jetons d'accès **JWT** asymétriques signés en **RS256**.
* **Connexion tierce (OAuth)** : Possibilité d'intégrer des protocoles d'authentification unique (SSO) d'entreprise tels que SAML v2 ou OpenID Connect (OIDC) pour permettre aux grands comptes d'utiliser leurs propres annuaires (ex: Azure AD, Okta).
* **Authentification à deux facteurs (MFA)** : Pour les comptes administratifs (Super Admin, Tenant Admin), la MFA est obligatoire via des applications d'authentification (TOTP, Google Authenticator) ou des codes envoyés de manière sécurisée.

### 1.2. Rotation et Protection des Refresh Tokens
Le cycle de vie du Refresh Token applique le principe de **Token Rotation** :
1. L'utilisateur envoie son `refresh_token` pour obtenir un nouvel `access_token`.
2. Le serveur d'authentification vérifie la clé, invalide immédiatement le `refresh_token` consommé, crée un nouveau `refresh_token` et le renvoie dans la réponse.
3. Si un attaquant intercepte et tente d'utiliser un `refresh_token` précédemment révoqué, le système détecte une anomalie de réutilisation (Replay Detection), invalide instantanément toute la chaîne de jetons liée, force la déconnexion de toutes les sessions actives de l'utilisateur et lève une alerte de sécurité.

---

## 2. Contrôle d'Accès (RBAC & ABAC)

### 2.1. Matrice des Rôles et Permissions (RBAC)
Le contrôle d'accès basé sur les rôles (RBAC) s'appuie sur la matrice de droits suivante :

| Ressource \ Rôle | Super Admin | Tenant Admin | Manager | Dispatcher | Driver | Viewer |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Abonnements & Billing** | Lecture | Écriture | Aucun | Aucun | Aucun | Aucun |
| **Gestion Véhicules** | Lecture | Écriture | Écriture | Lecture | Aucun | Lecture |
| **Gestion Chauffeurs** | Lecture | Écriture | Écriture | Lecture | Aucun | Lecture |
| **Visualisation Carte** | Lecture | Écriture | Écriture | Écriture | Lecture | Lecture |
| **Configurations Système** | Écriture | Écriture | Lecture | Aucun | Aucun | Aucun |
| **Logs d'Audit** | Lecture | Lecture | Aucun | Aucun | Aucun | Aucun |

### 2.2. Contrôle d'Accès basé sur les Attributs (ABAC)
Pour les politiques d'accès dynamiques et contextuelles (ex : un dispatcher ne peut voir et modifier que les véhicules affectés à son groupe régional de dépôt) :
* Le système applique des règles ABAC en interrogeant la localisation ou le rattachement fonctionnel de l'utilisateur stocké dans les claims JWT.

---

## 3. Cryptographie et Chiffrement

### 3.1. Chiffrement en Transit (Transport Security)
* **HTTPS/TLS** : Toutes les communications externes utilisent TLS v1.3 (avec repli sur TLS v1.2 avec suites de chiffrement fortes uniquement - ex: ECDHE-RSA-AES128-GCM-SHA256).
* **HSTS (HTTP Strict Transport Security)** : Activé pour forcer les navigateurs à utiliser des requêtes HTTPS sécurisées à vie.
* **Sécurisation des Sockets** : Les trames TCP d'ingestion GPS supportent le chiffrement optionnel TLS (connexion TCP sécurisée) pour les boîtiers GPS modernes compatibles.

### 3.2. Chiffrement au repos (AES-256-GCM)
Les variables d'environnement, clés de base de données, et informations personnelles identifiables (PII) sont chiffrées en utilisant l'algorithme **AES-256-GCM**.
* Chaque valeur chiffrée possède un vecteur d'initialisation (IV) unique généré aléatoirement et un tag d'authentification pour empêcher toute altération des données chiffrées.
* **Gestion et Rotation des Clés** : Les clés de chiffrement maîtresses font l'objet d'une rotation tous les 12 mois.

---

## 4. Prévention des Failles de Sécurité (Mitigation OWASP Top 10)

* **Injection SQL** : Utilisation exclusive de requêtes paramétrées via l'ORM ou les Query Builders. Les entrées textuelles sont systématiquement typées et échappées.
* **Failles XSS (Cross-Site Scripting)** :
  * Désinfection systématique des entrées utilisateurs (sanitization).
  * En-tête HTTP `Content-Security-Policy (CSP)` strict pour interdire l'exécution de scripts tiers non autorisés.
  * Cookies de session configurés avec l'attribut `HttpOnly` pour bloquer les tentatives de vol de jetons par script.
* **Failles CSRF (Cross-Site Request Forgery)** : Protection automatique des requêtes de modification d'état (POST, PUT, DELETE) via l'utilisation de jetons anti-CSRF ou de cookies avec l'attribut `SameSite=Strict`.
* **Failles SSRF (Server-Side Request Forgery)** : Pour les fonctionnalités de webhooks ou d'appels HTTP externes sortants initiés par le serveur, le système utilise un proxy HTTP sortant qui filtre et bloque toutes les requêtes vers des adresses IP privées ou locales (ex: 127.0.0.1, 10.0.0.0/8, 192.168.0.0/16, métadonnées AWS/Cloud).
* **Attaques par Force Brute** : Rate limiting dynamique sur les endpoints d'authentification (`/auth/login`) basé sur l'adresse IP et l'adresse email de connexion. Si 5 échecs consécutifs surviennent, le compte est temporairement verrouillé pour 15 minutes.
