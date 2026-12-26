# STEV Lille Galax RP — nouvelle base

Site fictif et non officiel. Il ne représente pas la Ville de Lille.

## Stack
- Next.js 15 / React 19
- Supabase Auth, Postgres, Storage et Row Level Security
- Déploiement possible sur Railway

## Installation locale
1. Installer Node.js LTS.
2. `npm install`
3. Copier `.env.example` vers `.env.local`.
4. Créer un projet Supabase gratuit et renseigner l'URL + la clé publique `anon` dans `.env.local`.
5. Exécuter `supabase/schema.sql` dans Supabase > SQL Editor.
6. Dans Supabase Auth, créer les comptes Agent et Direction (inscriptions publiques désactivées).
7. Dans SQL Editor, utiliser les commandes commentées à la fin de `schema.sql` pour attribuer les rôles à partir des e-mails des comptes créés.
8. `npm run dev`

## Déploiement Railway
1. Importer ce projet dans un dépôt GitHub.
2. Dans Railway, créer un projet depuis ce dépôt.
3. Ajouter les variables `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Lancer le déploiement. La commande de build est `npm run build`, la commande de démarrage `npm start`.

## Fonctionnalités présentes dans cette première base
- Accueil public et actualités publiées.
- Rubrique Directions consultable sans connexion.
- Publication d'une direction et d'une photo réservée au rôle `direction` (JPG/PNG/WEBP, 8 Mo).
- Connexion Supabase et espace professionnel protégé.
- Dépôt de signalements citoyens sans compte.
- Lecture des interventions par les membres du personnel.
- Tables et politiques RLS de départ.

## À terminer avant ouverture publique
- Compléter les écrans CRUD de planning, interventions, équipes, véhicules, matériel et stocks.
- Ajouter les pièces jointes aux signalements avec contrôle des formats et tailles.
- Ajouter la modification/suppression des directions et actualités dans l'interface.
- Ajouter les outils de mise à jour des interventions pour Agents.
- Tester toutes les politiques RLS avec des comptes séparés Agent / Direction / anonyme.
- Configurer la protection anti-spam du formulaire de signalement.
- Ajouter une politique de confidentialité adaptée au projet.

## Sécurité
Ne jamais mettre de mot de passe, clé `service_role`, ou fichier `.env.local` dans GitHub. La clé `anon` est publique par conception, mais la sécurité dépend des politiques RLS. Ne pas utiliser de vrais renseignements personnels dans ce projet RP.
