# Atelier marchés (Expo / React Native) — NON TESTÉ

Squelette de l'app native iOS. Écrit sans exécution: le premier travail de Claude Code est de le lancer et corriger.

## Lancer
npm install && npx expo start   (scanner le QR avec Expo Go sur iPhone)

## Contenu
- Thème sombre unique (voir section 18 du cahier des charges). 5 segments en dégradé (Accueil, Actions, Matières, Cryptos, Agenda), liste de valeurs, marge Revolut (paliers 80/60/50 %), agenda.
- Prix en direct: API REST Twelve Data, clé saisie dans l'app (stockée localement, jamais dans le code). 3 symboles / 30 s (limite 8 crédits/min).

## À faire (pour Claude Code)
1. Lancer, corriger les erreurs. 2. Argent, Schneider, BYD via Alpha Vantage (API REST + clé). 3. Mini-courbes, pastilles %, fiche détail, notes, alertes (expo-notifications). 4. Écran marge éditable. 5. Rappels agenda. 6. Persistance AsyncStorage de tout l'état.
Une version publiable sur l'App Store demande un compte Apple Developer et un build EAS (cloud).

## Installer sans Expo Go (préparé, rien de lancé)
- `app.json` : identifiant `com.aliord.ateliermarches`, compte Expo `aliord`, chiffrement standard déclaré (`ITSAppUsesNonExemptEncryption: false`).
- `eas.json`, deux profils :
  - `apercu` : installation directe sur un iPhone enregistré (`npx eas-cli device:create`, puis `npx eas-cli build -p ios --profile apercu`) ;
  - `testflight` : version privée via TestFlight (`npx eas-cli build -p ios --profile testflight --auto-submit`).
- Prérequis : compte Apple Developer (99 $/an). Pas de Mac : EAS gère les certificats.
- Avant le premier build : `npx eas-cli init` (lie le projet au compte Expo) — fait. Icône : `assets/icon.png` (1024×1024, sans transparence), source `assets/icon.svg`.
Ce n'est pas un conseil financier.

## Version web (écran d'accueil de l'iPhone)
- En ligne : https://atelier-marches.expo.app (Expo Hosting, offre gratuite). Safari › Partager › « Sur l'écran d'accueil ».
- Mise à jour : `npx expo export -p web` puis `npx eas-cli deploy --prod`.
- Limites : pas de notifications (rappels, alertes) ni d'import du Calendrier ; données séparées de celles d'Expo Go.

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| `/` | App Expo / React Native « Atelier marchés » (iOS et web) |
| `page-claude/` | Version artefact Claude de l'app (une seule page HTML, connecteurs Twelve Data et Alpha Vantage) et ses tests (`page-claude/tests/`) |
| `docs/` | Version autonome de la page (hors Claude), à ouvrir dans Safari puis « Sur l'écran d'accueil ». Construite par `python3 page-claude/autonome/construire.py` |
| `donnees/` | Actus, fiches, projections Banque de France et taux, publiés par les tâches programmées ; lus au démarrage par la version autonome |
| `jalon-1/` | Première version (jalon 1 : squelette, stockage, agenda, formules testées) |

Aucune clé API n'est dans le code : elles sont saisies dans l'app et stockées localement. Ce n'est pas un conseil financier.
