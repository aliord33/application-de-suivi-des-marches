// node --test score-course/raccourci/
const test = require("node:test")
const assert = require("node:assert/strict")
const { lireOffre, message } = require("./ScoreCourse.js")

// Présentation réelle d'Uber, adresses inventées.
const carte = (prix, approche, trajet, plus = "") =>
  `04:58\n5G\nParis\nUberX\nExclusivité\n${prix}\n4,86\nMontant net de frais\n${plus}${approche}\n5 Rue des Exemples, 75000, Paris\n${trajet}\nTerminal 9, 95000, Paris\nAccepter`

test("vraies cartes", () => {
  const cas = [
    ["12,64 €", "6 min • 1.2 km", "Course de 11.2 km", "🔴 21 €/h\n10,78 € net · ≈ 31 min · 12,4 km"],
    ["17,86 €", "9 min (2.1 km)", "Course de 23.8 km", "🔴 17 €/h\n13,97 € net · ≈ 50 min · 25,9 km"],
    ["23,94 €", "6 min (2.2 km)", "Course de 31.9 km", "🔴 20 €/h\n18,83 € net · ≈ 56 min · 34,1 km"],
    ["10,08 €", "8 min (2.6 km)", "Course de 10.3 km", "🔴 15 €/h\n8,14 € net · ≈ 32 min · 12,9 km"],
    ["17,04 €", "3 min (0.9 km)", "Course de 16.1 km", "🔴 26 €/h\n14,49 € net · ≈ 34 min · 17,0 km"],
  ]
  for (const [prix, approche, trajet, attendu] of cas) assert.equal(message(carte(prix, approche, trajet)), attendu)
})

test("supplément inclus et notifications ignorés", () => {
  const texte = "99,99 € · 45 min · 21,5 km\nCourse 38 min (19,4 km) · 0,83 €/km\n🔴 21 €/h\n10,78 € net · ≈ 31 min · 12,4 km\n" +
    carte("23,42 €", "4 min (1.3 km)", "Course de 29.1 km", "+4,18 € inclus pour la prise en charge pr...\n")
  assert.deepEqual(lireOffre(texte), {
    prix: 23.42, approche: { min: 4, km: 1.3 }, trajet: { min: null, km: 29.1 }, netDeFrais: true,
  })
})

test("trajet avec durée, commission déduite", () => {
  assert.equal(message("14,20 €\n3 min (1,2 km)\nTrajet de 12 min (6,4 km)"), "🟠 32 €/h\n9,51 € net · 18 min · 7,6 km")
})

test("lecture incomplète : pas de score", () => {
  for (const texte of [undefined, "", "85,40 €\nVous êtes en ligne", "17 €\n9 min (2.1 km)", "17 €\nCourse de 23.8 km"])
    assert.equal(message(texte), "⚪️ Offre non lue, recommencez")
})
