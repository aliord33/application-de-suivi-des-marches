# Calculs et sources

## La question posée
Pas « cette course atteint-elle mon idéal ? » mais « rapporte-t-elle plus que d'attendre la suivante ? ».

    net  = prix versé − cotisations − (approche + trajet + retour à vide) × coût par km
    €/h  = net ÷ (approche + trajet + marge + retour à vide)

🟢 au moins 10 % au-dessus du marché · 🟠 à 10 % près · 🔴 en dessous · ⭐️ objectif personnel atteint (30 €/h et 1 €/min).

## Référence du marché
Point de départ, moyennes Uber 2025 [1] : 17,3 € par course, 21,8 min, 7,5 min d'attente. Avec 6 min d'approche et 12 km (hypothèses), cela fait 26 €/h après les frais au km, attente comprise.

Ensuite, la référence se cale sur les offres reçues (200 dernières, un mois), dix fois plus sur celles du même moment (pointe, journée, nuit) : c'est le gain horaire `r` le plus élevé possible, solution de moyenne(max(0, net − r × durée)) = r × attente. La moyenne nationale pèse comme 20 offres ; plancher de 15 €/h.

Limites : le chiffre de l'ARPE est national, et sa durée inclut l'approche quand elle est payée, ce qui rend la référence plutôt prudente.

## Durée du trajet (Uber ne l'affiche pas)
| km/h | Paris | banlieue | route | origine |
|---|---|---|---|---|
| pointe (lun-ven 7-10 h, 16-20 h) | 10 | 17 | 40 | Paris : 9,6 en moyenne 2025 [2] |
| journée | 12 | 22 | 55 | **estimation** |
| nuit (21-6 h) | 20 | 28 | 70 | **estimation** |

5 km en ville (8 si la course reste dans Paris), le reste sur route, 95 km/h au-delà de 35 km. La vitesse d'approche affichée par Uber reflète le trafic réel : elle corrige la vitesse au départ. Contrôle : Paris–CDG donne environ 45 min de jour, pour 35 à 60 min annoncées [3].

« 1 arrêt » ajoute 3 min par arrêt (**estimation**). « Course longue (+45 min) » fixe un minimum de 45 min.

La notification affiche trois chiffres sous une barre de couleur (🟩, 🟧 ou 🟥) : prix versé par km (approche comprise, avant le coût de la voiture), minutes client à bord, puis €/h net sur tout le temps passé.

**Apprentissage** : le chauffeur peut saisir la durée réelle d'une course. La correction vaut (60 + total réel) ÷ (60 + total estimé), entre 0,5 et 2 : quelques courses suffisent, une seule aberrante pèse peu.

## Autres hypothèses
- **Coût au km** : 0,15 €. Énergie 0,08 à 0,13, entretien 0,04, assurance 0,02 à 0,03 ; électrique 0,09 à 0,12 au total [4]. Hors achat ou location du véhicule.
- **Cotisations** : 0 % par défaut ; environ 21,7 % en micro-entreprise [4].
- **Retour à vide** (**estimation**) : 5 km de Paris ou petite couronne vers la grande couronne, 70 % du trajet hors Île-de-France, rien vers un aéroport.
- **Virgule perdue** : « 1704 € » devient 17,04 € (Uber affiche toujours les centimes) ; une approche à plus de 70 km/h est divisée par 10.
- **Lecture douteuse** : moins de 0,30 €/km ou plus de 20 €/km.

Minimums du secteur, à titre de repère : 9 € par course, 30 €/h d'activité, 1 €/km en course [5]. Les offres réelles reçues montrent parfois moins de 1 €/km.

## Vérification
`raccourci/simulation.js` compare des stratégies dans un marché fictif calé sur [1]. €/h net, attente comprise :

| Marché | tout accepter | 30 €/h et 1 €/min strict | 🟠 et 🟢 |
|---|---|---|---|
| normal | 24,0 | 17,2 | 24,8 |
| prix bas | 17,9 | 7,0 | 18,5 |
| prix hauts | 33,3 | 31,9 | 34,3 |
| attente 20 min | 18,1 | 8,5 | 18,2 |
| attente 3 min | 27,1 | 26,3 | 29,9 |
| durées très fausses | 24,0 | 19,7 | 24,1 |

Ce sont des ordres de grandeur : la forme du marché est inventée, seules les moyennes sont réelles. `cas.json` garantit que le raccourci et l'appli donnent le même résultat.

## Sources
1. ARPE, rapport VTC 2026 : https://www.arpe.gouv.fr/wp-content/uploads/2026/04/Rapport-VTC-2026-2-vdef.pdf
2. Ville de Paris, déplacements en 2025 : https://www.paris.fr/pages/comment-se-sont-deplaces-les-parisiens-en-2025-35425
3. Guides de transfert vers les aéroports (résultats de recherche, non officiels)
4. https://formation-vtc.pro/guides/revenus/charges-cotisations-vtc-auto-entrepreneur-2026/ (site privé)
5. https://formation-vtc.pro/guides/revenus/remuneration-minimale-vtc-plateformes-2026/ (site privé)
6. Projets similaires consultés : bouya37/Uber-Eats, tommunique/analisa-corrida, androadel2014/rideoffer-copilot-android, harshasilva/uber (GitHub)
