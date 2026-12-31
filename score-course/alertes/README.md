# Alertes Score Course

Petit serveur Cloudflare (offre gratuite) qui prévient le chauffeur, appli fermée, des incidents et des sorties de salles **près de sa dernière position**.

- **Position** : envoyée par l'appli ou par le double tap (`../raccourci/ScoreCourse.js` lancé une seconde fois, après la notification, avec le paramètre « position »), arrondie au kilomètre ; seule la dernière est gardée. Sans position depuis 3 h, plus aucun passage.
- **Passages** : toutes les 5 minutes, soit 288 demandes par jour au plus sur le jeton PRIM.
- **Règles** (`src/regles.js`) : une gare de la partie touchée de la ligne à moins de 5, 10 ou 20 km ; ni travaux ni service réduit ; métros et trams seulement si interrompus ; sorties de salles de 1 500 places et plus, 35 minutes avant. Distances à vol d'oiseau.
- **Accès** : un seul chauffeur. Son jeton PRIM sert de mot de passe et reste dans la mémoire du serveur, jamais dans ce dépôt. Un autre jeton n'est accepté que depuis le même téléphone, ou si l'ancien est révoqué : tout est alors effacé.

Test : `npm test`. Gares : `node gares.mjs`. Mise en ligne : `npm run deploy` avec `CLOUDFLARE_API_TOKEN`, puis reporter l'adresse dans `SERVEUR` (`../web/public/app.js`).

`GET /trafic` et `GET /trains` (réservés au chauffeur abonné) renvoient à l'appli un résumé de quelques ko, au lieu de la source entière. Gardé 90 s en mémoire vive.
