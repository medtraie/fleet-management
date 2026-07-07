# Document F : Enterprise Billing & White Label
**Projet : Plateforme SaaS de Gestion de Flotte GPS**  
**Version : 1.0**  
**Classification : Référence Officielle de Conception**

---

## 1. Moteur de Facturation et Abonnements (Stripe Integration)

La plateforme propose un modèle de facturation de type **SaaS B2B basé sur l'usage (Usage-Based Billing)** ou à prix fixe par véhicule.

### 1.1. Plans de Tarification (Plans & Pricing)
* **Plan Starter** : Jusqu'à 10 véhicules. Accès à la carte en temps réel et historique de 30 jours.
* **Plan Pro** : Véhicules illimités (facturation au prorata par véhicule actif). Historique de 90 jours, géofences illimitées, rapports automatisés par email.
* **Plan Enterprise** : Véhicules illimités. Rétention de 1 an, serveurs dédiés facultatifs, webhooks d'intégration API, support technique 24/7 et options de marque blanche.

### 1.2. Processus de Synchronisation et Abonnements
* **Intégration Stripe** : L'abonnement est géré via **Stripe Billing**. Les utilisateurs s'inscrivent et saisissent leurs informations de facturation sur un portail hébergé Stripe (Stripe Customer Portal), garantissant la conformité PCI-DSS (aucune coordonnée bancaire ne transite sur nos serveurs).
* **Mise à jour de la flotte** : Lorsqu'un client ajoute ou supprime un véhicule dans son espace d'administration, le serveur NestJS envoie une mise à jour d'usage (Metered Billing Usage) à Stripe. La facture mensuelle du client est automatiquement ajustée au prorata temporis.
* **Résiliation & Échecs de paiement** :
  * Si un paiement échoue (Past Due), Stripe tente 3 nouveaux prélèvements sur 7 jours. En cas d'échec définitif, Stripe envoie un webhook `customer.subscription.updated` qui modifie le statut du tenant à `past_due` ou `canceled` dans notre base de données.
  * Les accès aux dashboards sont automatiquement verrouillés, à l'exception de l'accès au portail de facturation pour mettre à jour la carte bancaire.

---

## 2. Personnalisation Visuelle (White Label)

La personnalisation visuelle permet aux distributeurs de revendre la plateforme sous leur propre marque.

### 2.1. Stockage de la Configuration Visuelle
Toutes les variables visuelles de marque blanche sont configurées dans la table `white_label_configs` liée à la table `tenants` :
```json
{
  "company_name": "Logistique Express",
  "logo_url": "https://storage.fleetgps.com/logos/logistique-express.png",
  "favicon_url": "https://storage.fleetgps.com/favicons/logistique-express.ico",
  "theme": {
    "colors": {
      "primary": "#1E3A8A",
      "secondary": "#10B981",
      "background": "#020617",
      "surface": "#0F172A"
    },
    "font_family": "Outfit"
  }
}
```

### 2.2. Routage par Domaines Personnalisés (Custom Domains)
Les clients peuvent pointer leur propre nom de domaine vers nos serveurs :
1. Le client ajoute un enregistrement `CNAME` pointant vers notre domaine principal (ex: `fleet.logistique-express.fr CNAME domains.fleetgps.com`).
2. Notre proxy **Nginx** (couplé à un service d'acquisition SSL dynamique comme OpenResty ou Nginx + Go-based SSL Manager) détecte le domaine entrant, génère automatiquement un certificat SSL Let's Encrypt à la volée, et transmet la requête au backend NestJS.
3. Le backend identifie le tenant correspondant au domaine interrogé et charge la configuration de marque blanche associée.

---

## 3. SMTP & SMS Dédiés (Custom Gateways)

Pour l'envoi d'alertes et de notifications d'entretien sous l'identité du client :
* **SMTP Personnalisé** : Les administrateurs peuvent configurer leurs propres identifiants d'envoi d'emails (serveur SMTP, port, utilisateur, mot de passe chiffré) dans leur console. Par défaut, les emails transitent par notre serveur central (ex: SendGrid/Postmark).
* **SMS Personnalisé** : Intégration de clés API Twilio personnalisées pour permettre aux clients d'envoyer des notifications SMS de dépassement de vitesse ou de vol directement sous leur nom d'expéditeur.
