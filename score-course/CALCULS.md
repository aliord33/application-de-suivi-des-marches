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
| km/h | Paris | banlieue | route |
|---|---|---|---|
| pointe (lun-ven 7-10 h, 16-20 h) | 9,5 | 15,5 | 48 |
| journée, week-end | 11 | 18,5 | 59 |
| nuit (21-6 h) | 15 | 24 | 75 |

À chaque bout du trajet, 3 km en ville dans Paris ou 2,5 km en banlieue ; le reste sur route, 95 km/h au-delà de 35 km. La vitesse d'approche affichée par Uber reflète le trafic réel : elle compte pour moitié dans la vitesse au départ.

**Origine**
- **Niveau moyen (sourcé)** : calé sur 76 durées moyennes par trajet publiées par Uber [7], toutes heures confondues, lues dans des résultats de recherche. Écart médian du modèle avant arrondis : 7 à 8 % ; 8 à 10 % sur des trajets non utilisés pour le calage.
- **Pointe et nuit (calcul)** : TomTom 2025 à Paris [8], 10 km en 33 min le matin, 38 min le soir, 30 min en moyenne. Avec un partage supposé des courses (28 % pointe, 35 % journée, 37 % nuit ; la moitié ont lieu de 19 h à 7 h [9]), cela donne ÷ 1,24 en pointe, ÷ 1,02 en journée, ÷ 0,8 la nuit.
- **Paris** : ralenti un peu plus en journée, car la ville mesure 9,6 km/h de 7 h à 21 h en semaine [2] et les taxis 4,26 km en 25,7 min [10].
- **+10 % en journée et en pointe (NON sourcé)** : `AJUSTEMENT_CHAUFFEUR`, tiré de la seule remarque du chauffeur, de mémoire (33 à 36 min client à bord pour 26 affichées, le 30/12/2026). Il rend l'estimation plus longue que les moyennes d'Uber. À remettre à 1 quand assez de durées réelles sont saisies.

**Avant → après**, en minutes, sans l'effet de l'approche :

| Trajet | km | pointe | journée | nuit | moyenne Uber |
|---|---|---|---|---|---|
| Paris – Paris | 4,3 | 26 → 30 | 21 → 26 | 13 → 17 | taxi 25,7 |
| Paris – Paris | 7 | 42 → 43 | 35 → 37 | 21 → 25 | 31-34 |
| Montreuil – Paris | 9 | 29 → 36 | 23 → 31 | 16 → 21 | 27 |
| Vitry – Paris | 11 | 32 → 39 | 25 → 33 | 18 → 23 | 31 |
| Saint-Denis – Paris | 11 | 32 → 39 | 25 → 33 | 18 → 23 | 31 |
| Paris – Créteil | 16 | 42 → 46 | 32 → 39 | 23 → 27 | 28 |
| Paris – Orly | 19 | 46 → 50 | 36 → 42 | 25 → 29 | 31-35 |
| Massy – Paris | 22 | 48 → 54 | 37 → 45 | 27 → 31 | 40 |
| Vigneux – Paris | 25 | 53 → 58 | 40 → 49 | 30 → 34 | 50 |
| Cergy – Paris | 36 | 69 → 73 | 52 → 61 | 39 → 43 | 52 |
| Paris – CDG | 30 | 63 → 65 | 48 → 54 | 35 → 38 | 42 |
| CDG – Paris | 32 | 63 → 68 | 48 → 57 | 36 → 39 | 51 |
| Montgeron – Vigneux | 3 | 11 → 13 | 8 → 11 | 6 → 8 | 9 |
| Draveil – Grigny | 6 | 19 → 23 | 15 → 19 | 12 → 13 | 17 |
| Vigneux – Villeneuve-le-Roi | 8 | 22 → 25 | 17 → 21 | 13 → 15 | 18 |
| Brunoy – Draveil | 9 | 24 → 27 | 18 → 22 | 14 → 16 | 21 |
| Massy – Juvisy | 12 | 28 → 31 | 21 → 26 | 17 → 18 | 27 |
| Créteil – Orly | 14 | 31 → 34 | 23 → 28 | 18 → 20 | 22 |
| Vitry – Massy | 17 | 36 → 38 | 27 → 31 | 21 → 22 | 29 |
| Orly – Evry | 20 | 40 → 42 | 30 → 35 | 24 → 25 | 32 |
| Ris – Créteil | 25 | 48 → 49 | 35 → 40 | 28 → 29 | 38 |
| Vitry – CDG | 36 | 64 → 64 | 47 → 53 | 37 → 37 | 48 |
| Orly – CDG | 44 | 73 → 72 | 54 → 60 | 43 → 43 | 54 |

Taxi : moyenne de 7 h à 21 h en semaine.

Limites : week-end et vacances traités comme la journée (aucune vitesse trouvée pour le samedi ni pour Noël ; en août Paris roule 21 % plus vite [2]) ; soirée de 20 à 21 h comme la journée ; les adresses ne sont connues que par département.

« 1 arrêt » ajoute 3 min par arrêt (**estimation**). « Course longue (+45 min) » fixe un minimum de 45 min.

La notification affiche trois chiffres sous une barre de couleur (🟩, 🟧 ou 🟥) : prix versé par km (approche comprise, avant le coût de la voiture), minutes client à bord, puis €/h net sur tout le temps passé.

**Apprentissage** : la durée réelle (client à bord, sans l'approche) vient du chrono (texte « chrono » envoyé au script : un geste à la montée, un à la dépose) ou d'une saisie dans Scriptable. La correction, entre 0,5 et 2, est la moyenne des écarts logarithmiques réel ÷ estimé, en trois étages : toutes les courses (prudence de 1,5 course), puis l'écart du moment (4), puis celui du type de trajet (4 ; route au-delà de 15 km, sinon Paris ou banlieue selon le départ). Une course est ramenée à ±0,45 de la médiane ; au-delà de 3 fois plus ou moins, elle est ignorée. Une montée oubliée est déduite de l'approche et compte moitié moins.

Chaque offre garde la durée qu'un trajet type de même longueur avait ce jour-là (`temoin`) : si la formule d'estimation change, l'ancien apprentissage est converti et ne s'ajoute pas à la nouvelle formule. Les offres passées sont rejugées avec la durée corrigée, pour que la référence du marché suive.

Écart moyen en % avec la durée habituelle, ancienne → nouvelle méthode (`raccourci/simulationDurees.js`, dispersion de 18 % **supposée**) :

| Situation | 1 course | 3 | 5 | 10 | 20 |
|---|---|---|---|---|---|
| +35 % partout | 19 → 15 | 12 → 9 | 9 → 7 | 5 → 6 | 3 → 5 |
| pointe +55, jour +35, nuit +10 % | 18 → 16 | 16 → 14 | 14 → 12 | 13 → 9 | 13 → 7 |
| estimation déjà juste | 4 → 7 | 5 → 7 | 5 → 7 | 4 → 6 | 3 → 5 |

## Durée avec trafic (facultative, désactivée par défaut)
Waze n'a pas d'API publique de durée et interdit l'accès automatisé [11]. Avec une clé TomTom gratuite, le script demande la durée en voiture avec le trafic du moment ; « ≈ » disparaît alors de la notification. L'estimation reste affichée si la réponse dépasse 2,5 s, si une adresse n'a pas de code postal lisible ou si l'itinéraire s'écarte des km d'Uber de plus de 25 % (1,5 km au moins, seuil **choisi**). Chaque arrêt ajoute 3 min. La correction apprise ne s'applique pas à cette durée.

Envoyé à TomTom : rue (sans numéro), code postal et ville de départ et d'arrivée, puis leurs coordonnées. Ni prix, ni nom, ni position du chauffeur. Pour l'activer : créer un compte gratuit MyTomTom (docs.tomtom.com), copier la clé « My first API key » (rubrique « API & SDK Keys »), lancer ScoreCourse dans Scriptable, « Durée avec trafic », coller. La clé reste dans le trousseau de l'iPhone.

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
7. Uber, pages « itinéraires » (moyennes du trajet), par exemple https://www.uber.com/global/en/r/routes/vigneux-sur-seine-idf-fr-to-paris-idf-fr/
8. TomTom Traffic Index 2025, Paris : https://www.tomtom.com/traffic-index/city/paris/
9. SDES, travail de nuit des chauffeurs VTC en 2024 : https://www.statistiques.developpement-durable.gouv.fr/travail-de-nuit-des-chauffeurs-vtc-en-2024-quels-types-de-courses-et-quels-profils
10. Ville de Paris, bilan taxis 2024 : https://cdn.paris.fr/paris/2025/12/12/paris_ra2024-taxi-1-page-09-12-copie-DXMQ.pdf

[2] et [7] à [11] n'ont été lus que dans des extraits de recherche, pas à la source.
11. Conditions de Waze : https://support.google.com/waze/answer/12373727 ; TomTom : https://docs.tomtom.com/pricing
