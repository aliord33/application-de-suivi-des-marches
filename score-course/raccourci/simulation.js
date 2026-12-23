// Compare des façons de choisir ses courses. node score-course/raccourci/simulation.js
// Marché fictif calé sur les moyennes Uber 2025 de l'ARPE : ce sont des ordres de grandeur, pas une promesse de gain.
const { REGLAGES, reference, referenceNationale } = require("./ScoreCourse.js")

let graine = 1
function alea() { // Mulberry32 : tirages reproductibles
  graine = (graine + 0x6d2b79f5) | 0
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const normale = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea())
const logNormale = (moyenne, s) => moyenne * Math.exp(s * normale() - (s * s) / 2)

function offreAuHasard(niveauPrix, erreurDuree) {
  const trajet = logNormale(21.8, 0.5)
  const approche = logNormale(6, 0.4)
  const kmH = 14 + trajet * 0.7 // les longs trajets roulent plus vite
  const km = (trajet * kmH) / 60 + approche * 0.3
  const prix = Math.max(9, (4 + 0.61 * trajet) * niveauPrix * logNormale(1, 0.25))
  const min = approche + trajet + 3
  const net = prix - km * REGLAGES.coutParKm
  return { net, min, trajet, minEstime: approche + 3 + trajet * logNormale(1, erreurDuree) }
}

const taux = (o) => (60 * o.net) / o.minEstime
const strategies = {
  "tout accepter": () => true,
  "30 €/h et 1 €/min": (o) => o.net >= Math.max(o.minEstime / 2, o.minEstime - 9),
  "marché national, orange et vert": (o, m) => taux(o) >= 0.9 * m.nationale,
  "marché appris, orange et vert": (o, m) => taux(o) >= 0.9 * m.apprise(),
  "marché appris, pile la référence": (o, m) => taux(o) >= m.apprise(),
  "marché appris, vert seulement": (o, m) => taux(o) >= 1.1 * m.apprise(),
}

function simuler(choisir, niveauPrix, erreurDuree, attente, heures = 3000) {
  graine = 42
  const midi = new Date("2026-12-22T14:00") // marché constant : un seul moment
  const vues = []
  let cache = null
  const reglages = { ...REGLAGES, attenteMinutes: attente } // le chauffeur règle son attente habituelle
  const marche = {
    nationale: referenceNationale(reglages),
    apprise: () => (cache ??= reference(vues, reglages, midi)),
  }
  let temps = 0, gain = 0, recues = 0, prises = 0
  while (temps < heures * 60) {
    temps += -attente * Math.log(1 - alea())
    const o = offreAuHasard(niveauPrix, erreurDuree)
    recues++
    if (choisir(o, marche)) { temps += o.min; gain += o.net; prises++ }
    vues.push({ t: midi.getTime(), net: o.net, min: o.minEstime })
    if (vues.length > 200) vues.shift()
    if (recues % 10 === 0) cache = null
  }
  return { parHeure: (60 * gain) / temps, acceptees: prises / recues }
}

const scenarios = {
  "normal": [1, 0.2, 7.5], "prix bas": [0.75, 0.2, 7.5], "prix hauts": [1.35, 0.2, 7.5],
  "attente 20 min": [1, 0.2, 20], "attente 3 min": [1, 0.2, 3], "durées très fausses": [1, 0.45, 7.5],
}
if (require.main === module) {
  console.log("€/h net, attente comprise (part des offres acceptées)")
  for (const [scenario, params] of Object.entries(scenarios)) {
    console.log(`\n${scenario}`)
    for (const [nom, choisir] of Object.entries(strategies)) {
      const r = simuler(choisir, ...params)
      console.log(`  ${r.parHeure.toFixed(1).padStart(5)}  ${(100 * r.acceptees).toFixed(0).padStart(3)} %  ${nom}`)
    }
  }
}
module.exports = { simuler, strategies, scenarios }
