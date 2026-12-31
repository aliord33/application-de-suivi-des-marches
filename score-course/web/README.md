# Score Course, appli web

https://score-course.expo.app — sur iPhone : Safari › Partager › « Sur l'écran d'accueil ».

Pages : affluence estimée, agenda des grandes salles, trafic par ligne, carburant, calcul d'une course, arrivées des trains, « Ma journée » (bénéfice réel, saisi à la main, gardé sur le téléphone). Le téléphone interroge directement les sources publiques ; réglages et jeton restent dans le navigateur, sauf si les alertes sont activées (serveur personnel, `../alertes`).

| Donnée | Source | Limite |
|---|---|---|
| Concerts, spectacles, salons, basket | OpenAgenda via public.opendatasoft.com | Villepinte et Paris La Défense Arena n'y figuraient pas le 24/12/2026 |
| Ligue 1 à domicile (PSG, Paris FC) | openfootball | heure souvent absente loin du match ; ni coupes ni rugby |
| Carburant | data.economie.gouv.fr | prix déclarés, écartés après 7 jours |
| RER, trains, métros, trams | PRIM, Île-de-France Mobilités | jeton gratuit personnel |
| Arrivées TGV, Ouigo, Intercités | SNCF, GTFS-RT via proxy.transport.data.gouv.fr | 750 ko par lecture sans le serveur des alertes ; Eurostar souvent absents |

**Estimations** : le niveau habituel par heure, les capacités des salles et les heures de sortie (`public/donnees.js`) sont des hypothèses, pas des mesures.

**Ouverture** : `public/sw.js` garde l'appli sur le téléphone (ouverture sans réseau) et cherche une nouvelle version 3 s après chaque ouverture ; aucun numéro à changer. Nouveau fichier `.js` ou `.css` : l'ajouter à `FICHIERS` (un test le vérifie). Les dernières données reçues sont gardées et affichées avec leur âge ; si leur forme change, augmenter `MEMOIRE` dans `app.js`.

Test : `npm test`. Mise en ligne : `npm run deploy` (compte Expo `aliord`). Le calcul est celui de `../raccourci/ScoreCourse.js`, copié au déploiement.
