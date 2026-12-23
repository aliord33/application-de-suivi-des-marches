# Score Course (iPhone)

Lit les offres de course affichées par Uber Driver, calcule leur rentabilité et montre le résultat en haut de l'écran : « 🟢 32 €/h ».

> **Attention.** L'usage d'outils automatisés peut être contraire aux conditions d'utilisation d'Uber et entraîner la suspension du compte chauffeur. À vous de vérifier votre contrat. L'appli ne touche pas à Uber : elle n'accepte et ne refuse aucune course.

## Fonctionnement

iOS n'autorise pas une appli à lire les notifications d'une autre ni à dessiner par-dessus elle. Score Course utilise donc la **diffusion d'écran** d'iOS :

1. vous touchez « Démarrer la lecture », puis vous confirmez dans la fenêtre d'iOS ;
2. environ une fois par seconde, l'extension lit le texte à l'écran avec la reconnaissance d'Apple ;
3. quand une offre apparaît (prix, minutes, km), le score s'affiche dans une notification, retirée après lecture.

La lecture est à relancer si vous l'arrêtez, si l'iPhone redémarre ou si iOS l'interrompt. Le voyant d'enregistrement d'iOS reste visible pendant toute la lecture.

**Confidentialité.** Tout l'écran est lu pendant la diffusion, pas seulement Uber. Les images sont analysées en mémoire, sur l'appareil, jamais enregistrées. Le code ne contient aucun accès réseau. Seuls les réglages et les 20 dernières courses sont conservés.

## Autorisations

- **Notifications** : bouton « Autoriser » au premier lancement.
- **Diffusion de l'écran** : à confirmer à chaque démarrage.
- Si aucune bannière n'apparaît pendant la lecture, vérifiez le mode Concentration, puis dans Réglages › Notifications l'option qui masque les notifications pendant le partage d'écran.

## Calcul

- km = approche + trajet ; minutes = approche + trajet + marge fixe
- net = prix × (1 − commission) − km × coût par km ; taux horaire = net ÷ heures
- **durée du trajet** : Uber affiche « Course de 11.2 km » sans durée. Elle est alors estimée (5 premiers km à 20 km/h, le reste à 50 km/h, réglable) et signalée par « ≈ ». Le taux horaire est donc un ordre de grandeur : il ignore les bouchons.
- **commission** : ignorée quand Uber affiche « Montant net de frais »
- objectif = le plus élevé entre 30 €/h sur le temps total et 1 € par minute de trajet client
- vert : net ≥ objectif ; orange : au moins 75 % ; rouge : en dessous, ou net ≤ 0

Par défaut : commission 25 %, 0,15 €/km, marge 3 min.

## Compilation

Sur un Mac avec Xcode :

```sh
brew install xcodegen
swift test --package-path ScoreCore   # tests
xcodegen generate && open ScoreCourse.xcodeproj
```

Choisissez votre équipe de signature pour les deux cibles, puis lancez sur l'iPhone. Les identifiants `fr.scorecourse` et `group.fr.scorecourse` doivent être disponibles sur votre compte ; sinon changez-les dans `project.yml` et `SharedStore.swift`.

Sans Mac, GitHub Actions (`.github/workflows/score-course.yml`) lance les tests, compile l'appli et fournit les captures ainsi qu'un `.ipa` **non signé**. Il ne s'installe pas tel quel : un outil comme Sideloadly ou AltStore doit le signer avec un Apple ID. Avec un compte gratuit, l'installation expire au bout de 7 jours et il faut la refaire.

## Organisation

| Dossier | Rôle |
|---|---|
| `ScoreCore/` | analyse, calcul, lecture de l'écran, bannière, stockage, et leurs tests |
| `Broadcast/` | extension qui reçoit l'image de l'écran |
| `App/` | interface SwiftUI |
