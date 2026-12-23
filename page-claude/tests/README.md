# Tests de la page Claude

Tests Playwright (Chromium) de `page-claude/index.html`, avec des connecteurs et une base simulés (aucune clé, aucun appel réseau réel).

Préparation, une fois :

```bash
cd page-claude/tests
npm pack lightweight-charts@4.2.0 && mkdir -p lwc && tar -xzf lightweight-charts-4.2.0.tgz -C lwc && rm lightweight-charts-4.2.0.tgz
```

Lancer un test : `node test7.js` (Playwright doit être installé).

| Test | Vérifie |
|---|---|
| test2 | graphique et outils de dessin (feuille Dessin) |
| test4 | agenda, ajout d'Anthropic après Nvidia |
| test5 | fiches des valeurs |
| test6 | outils de dessin façon TradingView, Fibonacci, PoC |
| test7 | alertes de baisse par paliers |
| test8 | boîte d'arrivée des positions ajoutées depuis Claude |
| test9 | famille Taux (OAT, BTF, US 10 ans) et palier ±0,5 % |
| test10 | carte Projections Banque de France, filtre Taux, nouvelles sources |
| test12 | argent chargé en premier, estimation via SLV quand le spot Alpha Vantage est épuisé |
| test13 | version autonome (docs/) : saisie des clés, appels REST directs, manifeste |
