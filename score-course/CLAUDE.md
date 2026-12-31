# Score Course : mémo pour Claude Code

Appli iPhone (Swift, SwiftUI, iOS 16+) d'un chauffeur Uber en région parisienne. Lit les offres à l'écran, affiche leur rentabilité. Répondre en français, court.

## Décisions prises
- iOS seulement, pas d'Android. Lecture par diffusion d'écran (ReplayKit + Vision), score en notification.
- Aucun accès réseau dans l'appli iPhone. Le script, lui, peut demander la durée avec trafic à TomTom si le chauffeur l'active (`CALCULS.md`). Le dépôt est public : jamais de vraie capture ni d'adresse de client dedans.
- Vraie carte Uber : « 12,64 € », « Montant net de frais » (ne pas redéduire la commission), « 6 min • 1.2 km » ou « 9 min (2.1 km) », puis « Course de 11.2 km » SANS durée : elle est estimée (heure, départements, vitesse de l'approche).
- Couleur = comparaison au marché (ARPE puis offres reçues), à la demande de l'utilisateur, pas à son seul avis. Son objectif (30 €/h et 1 €/min, le plus exigeant) ne donne que ⭐️. Voir `CALCULS.md`. 12,64 € et 10,08 € des exemples : rouge.
- Ignorer les bannières d'autres applis (« Netcourse »).
- L'utilisateur n'a qu'un iPhone : ni ordinateur ni compte Apple Developer. L'appli attend donc un compte payant (TestFlight).
- En attendant, version gratuite dans `raccourci/` : double tap au dos, Raccourcis + Scriptable. Mêmes règles que `ScoreCore`, à garder identiques : `cas.json` est commun aux deux. Test : `node --test raccourci/ScoreCourse.test.js`.

- `web/` : appli web installable (affluence, agenda, trafic, carburant, calcul), voir `web/README.md`. Demander l'accord de l'utilisateur avant d'ajouter ou de changer une page.

## Travailler
- `ScoreCore/` logique et tests, `Broadcast/` extension, `App/` interface, `project.yml` pour XcodeGen.
- Pas de Swift dans le conteneur Linux : pousser lance `.github/workflows/score-course.yml` (15 à 20 min, Mac Intel). Regrouper les changements en un seul envoi.
- Jamais testé sur un vrai iPhone : mémoire de l'extension (limite d'environ 50 Mo), notification pendant la diffusion.
