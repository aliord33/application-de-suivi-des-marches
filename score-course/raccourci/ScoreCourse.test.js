// node --test score-course/raccourci/ScoreCourse.test.js
const test = require("node:test")
const assert = require("node:assert/strict")
const { REGLAGES, lireOffre, analyser, reference, meilleurTaux, memoriser, moment, correctionApprise } = require("./ScoreCourse.js")
const { simuler, strategies, scenarios } = require("./simulation.js")
const cas = require("../cas.json")

const carte = cas.find((c) => c.nom === "supplément inclus").texte
const NON_LUE = "⚪️ Offre non lue, recommencez"

for (const { nom, date, texte, message } of cas) {
  test(nom, () => assert.equal(analyser(texte, { date: new Date(date) }).message, message))
}

test("autres notifications ignorées", () => {
  const bruit = "99,99 € · 45 min · 21,5 km\nCourse 38 min (19,4 km) · 0,83 €/km\n🔴 21 €/h (marché 26 €/h)\n10,78 € net\n0,93 €/km | ≈ 36 min | 34 €/h\n"
  assert.deepEqual(lireOffre(bruit + carte), lireOffre(carte))
})

test("lecture incomplète ou absurde : pas de score", () => {
  for (const texte of [undefined, "", "85,40 €\nVous êtes en ligne", "17 €\n9 min (2.1 km)", "17 €\nCourse de 23.8 km"])
    assert.equal(analyser(texte).message, NON_LUE)
  for (const texte of [carte.replace("29.1", "291"), carte.replace("23,42", "2")])
    assert.match(analyser(texte).message, /douteuse/)
})

test("arrêts et course longue allongent le trajet estimé", () => {
  const date = new Date("2026-12-22T14:00")
  const minutes = (ajout) => Number(analyser(carte + ajout, { date }).message.match(/(\d+) min/)[1])
  assert.equal(minutes("\n2 arrêts\n"), minutes("") + 6)
  assert.equal(minutes("\nCourse longue (+90 min)"), 90)
  assert.equal(minutes("\nCourse longue (+5 min)"), minutes(""))
  assert.equal(minutes("\n2 Arrêt des Exemples"), minutes(""), "une adresse n'est pas un arrêt")
})

test("virgule perdue à la lecture : réparée", () => {
  // Vu sur une vraie capture : « 17,04 € » lu « 1704 € ».
  assert.deepEqual(lireOffre(carte.replace("23,42", "2342")), lireOffre(carte))
  assert.deepEqual(lireOffre(carte.replace("(1.3 km)", "(13 km)")), lireOffre(carte))
  assert.equal(lireOffre("120,50 €\n9 min (6 km)\nCourse de 80 km").approche.km, 6, "valeur plausible conservée")
})

test("la référence s'adapte aux offres reçues, au même moment", () => {
  const jour = new Date("2026-12-22T14:00")
  const nuit = new Date("2026-12-22T23:00")
  const offres = (net, date = jour) => Array(100).fill({ t: date.getTime(), net, min: 30 })
  const nationale = reference([], REGLAGES, jour)
  assert.ok(reference(offres(20), REGLAGES, jour) > nationale)
  assert.ok(reference(offres(8), REGLAGES, jour) < nationale)
  assert.equal(reference(offres(1), REGLAGES, jour), 15, "plancher")
  assert.ok(reference(offres(20, nuit), REGLAGES, jour) < reference(offres(20), REGLAGES, jour))
  // Offres toutes identiques : le mieux est de toutes les prendre, soit net / (durée + attente).
  assert.ok(Math.abs(meilleurTaux(offres(15).map((o) => ({ ...o, poids: 1 })), 7.5) - 15 / (37.5 / 60)) < 1e-6)
})

test("une offre relue ne compte qu'une fois", () => {
  const memo = { t: 1e12, prix: 10, km: 5, net: 9, min: 20 }
  const une = memoriser([], memo)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 60000 }).length, 1)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 300000 }).length, 2)
  assert.equal(memoriser(une, { ...memo, t: 1e12 + 40 * 86400000 }).length, 1, "oubliée après un mois")
})

test("les durées réelles corrigent l'estimation", () => {
  assert.equal(correctionApprise([{ brut: 30 }]), 1)
  assert.equal(correctionApprise([{ brut: 30, reel: 45 }, { brut: 30, reel: 45 }]), 1.25)
  assert.equal(correctionApprise(Array(50).fill({ brut: 10, reel: 100 })), 2, "bornée")
  const options = { date: new Date("2026-12-22T14:00") }
  const avant = analyser(carte, options).memo
  const apres = analyser(carte, { ...options, offres: Array(20).fill({ ...avant, t: 0, reel: avant.brut * 1.5 }) }).memo
  assert.ok(apres.min > avant.min * 1.2)
  assert.equal(apres.brut, avant.brut, "l'estimation brute ne dérive pas")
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
