// node --test score-course/raccourci/ScoreCourse.test.js
const test = require("node:test")
const assert = require("node:assert/strict")
const { REGLAGES, lireOffre, analyser, reference, meilleurTaux, memoriser, moment } = require("./ScoreCourse.js")
const { simuler, strategies, scenarios } = require("./simulation.js")
const cas = require("../cas.json")

const carte = cas.find((c) => c.nom === "supplément inclus").texte
const NON_LUE = "⚪️ Offre non lue, recommencez"

for (const { nom, date, texte, message } of cas) {
  test(nom, () => assert.equal(analyser(texte, { date: new Date(date) }).message, message))
}

test("autres notifications ignorées", () => {
  const bruit = "99,99 € · 45 min · 21,5 km\nCourse 38 min (19,4 km) · 0,83 €/km\n🔴 21 €/h (marché 26 €/h)\n10,78 € net · ≈ 31 min · 12,4 km\n"
  assert.deepEqual(lireOffre(bruit + carte), lireOffre(carte))
})

test("lecture incomplète ou absurde : pas de score", () => {
  for (const texte of [undefined, "", "85,40 €\nVous êtes en ligne", "17 €\n9 min (2.1 km)", "17 €\nCourse de 23.8 km"])
    assert.equal(analyser(texte).message, NON_LUE)
  for (const texte of [carte.replace("29.1", "291"), carte.replace("23,42", "2342")])
    assert.match(analyser(texte).message, /douteuse/)
})

test("la référence s'adapte aux offres reçues", () => {
  const offres = (net) => Array(100).fill({ net, min: 30 })
  const nationale = reference([], REGLAGES)
  assert.ok(reference(offres(20), REGLAGES) > nationale)
  assert.ok(reference(offres(8), REGLAGES) < nationale)
  assert.equal(reference(offres(1), REGLAGES), 15, "plancher")
  // Offres toutes identiques : le mieux est de toutes les prendre, soit net / (durée + attente).
  assert.ok(Math.abs(meilleurTaux(offres(15), 7.5) - 15 / (37.5 / 60)) < 1e-6)
})

test("une offre relue ne compte qu'une fois", () => {
  const memo = { t: 1e12, prix: 10, km: 5, net: 9, min: 20 }
  const une = memoriser([], memo)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 60000 }).length, 1)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 300000 }).length, 2)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 40 * 86400000 }).length, 1, "oubliée après un mois")
})

test("moments de la journée", () => {
  assert.equal(moment(new Date("2026-12-22T08:00")), "pointe")
  assert.equal(moment(new Date("2026-12-26T08:00")), "jour")
  assert.equal(moment(new Date("2026-12-22T23:00")), "nuit")
})

test("la simulation confirme la stratégie", () => {
  for (const [nom, params] of Object.entries(scenarios)) {
    const gain = (strategie) => simuler(strategies[strategie], ...params).parHeure
    assert.ok(gain("marché appris, orange et vert") >= gain("tout accepter"), nom)
    assert.ok(gain("marché appris, orange et vert") > gain("30 €/h et 1 €/min"), nom)
  }
})
