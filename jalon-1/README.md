# Atelier marchés

Application iPhone personnelle de suivi des marchés (Expo SDK 58, TypeScript). Voir `PLAN.md`.

## Lancer

```bash
npm install
npm test            # formules de calcul, fuseaux horaires, stockage, rappels (38 tests)
npm run typecheck
npx expo start      # puis scanner le QR code avec l'appareil photo de l'iPhone
```

L'application utilise `expo-notifications` et `expo-symbols`, qui fonctionnent dans Expo Go pour les
notifications **locales**. Les notifications push distantes (jalon 3) demanderont un build de développement :
`npx eas-cli@latest build --profile development --platform ios`. Il faut un compte Apple Developer, payant.

Aperçu dans un navigateur : `npx expo start --web` (sans notifications, icônes remplacées par des caractères).

## Organisation

- `src/core/` : logique pure, sans React, entièrement testée
  - `calculs.ts` : résultat, taille de position, gain/risque, échelle, marge, paliers, plafond de risque
  - `temps.ts` : fuseaux Paris, Londres, New York, Tokyo et heure d'été, sans dépendre d'Intl
  - `agenda.ts`, `taches.ts`, `saisie.ts`, `nombres.ts`
- `src/data/depart.ts` : données de départ (section 12) et liste des instruments
- `src/store/` : état, sauvegarde locale (AsyncStorage), rappels programmés
- `src/app/` : écrans (Expo Router) ; `src/ui/` : composants et thème
- `tests/` : tests Vitest
