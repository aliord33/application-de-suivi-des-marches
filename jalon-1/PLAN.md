# Atelier marchés : plan et sources de données

Mis à jour le 13 décembre 2026. L'application ne passe aucun ordre et ne donne aucun conseil d'investissement.

## Choix technique

Application native **Expo / React Native** (option B, SDK 58), thème sombre de la section 18.
Pourquoi pas la PWA : sur iPhone, une PWA ne sonne pas de façon fiable application fermée,
et le prototype web a déjà montré cette limite. Les rappels de tâches et d'annonces passent
par les notifications locales d'iOS : elles sonnent application fermée, sans serveur.
Les alertes de prix demandent un petit serveur (jalon 3).

## Les 6 jalons

| # | Contenu | État |
|---|---------|------|
| 1 | Squelette, 5 segments, stockage local, tâches, agenda (heures de Paris, rappels locaux), formules de calcul testées, export JSON | **Fait** |
| 2 | Cours en direct (serveur relais, clés côté serveur), file d'attente Twelve Data, Alpha Vantage, état « indisponible », alertes visuelles dans l'app, mini-courbes | À faire |
| 3 | Serveur d'alertes (Node + SQLite) qui surveille les prix et envoie des notifications push APNs avec sons distincts, ne pas déranger, alertes urgentes pour les stops, alerte sur clôture 4 h | À faire |
| 4 | Portefeuille : position argent, échelle Solana, jauge stop-objectif, écran Marge (paliers 80/60/50 %), plafond de risque, saisie des positions | À faire |
| 5 | Fiche actif (graphique 1J/1S/1M/3M, niveaux tracés, notes thèse/invalidation), actualités, rubrique Hors Bourse, journal de trades et statistiques | À faire |
| 6 | Synchronisation calendrier iPhone (ICS / EventKit), bilans de session Londres et New York, widgets, Live Activity, Face ID | À faire |

## Sources de prix (vérifiées le 13 décembre 2026)

| Actif | Source | Résultat |
|-------|--------|----------|
| Or, Bitcoin, Solana, Nvidia, Tesla | Twelve Data | OK (test du 12/12) |
| TSMC (TSM), Alibaba (BABA), Alphabet (GOOGL), Lululemon (LULU), Novo Nordisk (NVO), AT&T (T), Rivian (RIVN) | Twelve Data | **OK le 13/12** : 7 cotations reçues, clôture du 11/12 |
| Argent (XAG) | Alpha Vantage `GOLD_SILVER_SPOT` | OK (test du 12/12) |
| Schneider Electric (SU.PAR, €) | Alpha Vantage `GLOBAL_QUOTE` | OK, clôture de la veille |
| BYD (BYDDY, certificat américain) | Alpha Vantage `GLOBAL_QUOTE` | OK ; Hong Kong (1211) non couvert |

### Limites à connaître

- **Twelve Data, offre Basic actuelle : 8 crédits par minute et 800 par jour** (lu sur le compte le 13/12).
  Le prototype interrogeait 3 symboles toutes les 30 s, soit 8 640 crédits par jour : le quota du jour
  serait épuisé en un peu plus de 2 h. 800 crédits par jour représentent environ 33 crédits par heure
  sur 24 h. Proposition pour le jalon 2 : argent, Solana, or et Bitcoin toutes les 2 à 5 minutes
  pendant les heures actives, actions seulement pendant la séance américaine, rien la nuit. Sinon, il faut
  passer à une offre payante (je te demanderai avant).
- **Alpha Vantage, offre gratuite** : de mémoire, 25 requêtes par jour, mais ce chiffre est **à confirmer** sur ton compte.
  Ce volume ne permet pas de suivre l'argent en continu : environ une mesure par heure pendant la séance.
  C'est la contrainte la plus forte du projet.
- Les cours « spot » de la source peuvent différer de ceux du courtier : l'application l'indique, et le prix manuel reste disponible.

### Calendrier macro

Les pages officielles (federalreserve.gov, ecb.europa.eu, bankofengland.co.uk, boj.or.jp)
sont **bloquées par le réseau de l'environnement de développement**. Les dates de décembre 2026
(section 12) sont saisies. Pour 2027, deux options : autoriser ces 4 sites dans l'environnement,
ou fournir les dates déjà présentes dans ton calendrier.
Les heures sont stockées dans le fuseau de chaque institution (Fed : 14h00 New York) et
converties en heure de Paris. Le décalage de mars et d'octobre-novembre est géré et testé.
Exemple : une décision de la Fed le 17 mars 2027 s'affiche à 19h00 à Paris, pas à 20h00.

## Questions ouvertes

1. Plafond de risque : « 30 € par trade » et « risque cumulé ». Pour l'instant, deux plafonds réglables, tous deux à 30 €.
2. Écran Marge : la formule de la section 17 (marge fixe) donne une fermeture vers 32,36 $.
   Si la marge baisse avec le prix, on obtient 31,76 $. Les deux sont codées et testées :
   à vérifier chez le courtier.
3. Sessions : définies dans le fuseau de chaque place. L'Asie ouvre à 01h00 à Paris en hiver, mais à 02h00 en été.
