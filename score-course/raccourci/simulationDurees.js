// Vitesse et sûreté de l'apprentissage des durées. node score-course/raccourci/simulationDurees.js
// Trajets fictifs : les écarts et la dispersion (18 % d'une course à l'autre) sont supposés, pas mesurés.
const { correctionApprise } = require("./ScoreCourse.js")

let graine = 1
function alea() { // Mulberry32 : tirages reproductibles
  graine = (graine + 0x6d2b79f5) | 0
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const normale = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea())

const HEURES = { pointe: 8, jour: 13, nuit: 23 }
const tirer = (liste) => liste[Math.floor(alea() * liste.length)]

/** L'ancienne formule : une seule correction, 60 minutes de prudence. */
function ancienne(offres) {
  const somme = (cle) => offres.reduce((s, o) => s + o[cle], 60)
  return Math.min(2, Math.max(0.5, somme("reel") / somme("brut")))
}

// Durée réelle ÷ durée estimée, selon le moment et le type de trajet.
const scenarios = {
  "+35 % partout": { biais: () => 1.35 },
  "pointe +55, jour +35, nuit +10 %": { biais: (m) => ({ pointe: 1.55, jour: 1.35, nuit: 1.1 })[m] },
  "varie aussi selon la zone": { biais: (m, z) => ({ pointe: 1.5, jour: 1.3, nuit: 1.1 })[m] * ({ paris: 1.15, banlieue: 1, route: 0.9 })[z] },
  "estimation déjà juste": { biais: () => 1 },
  "+35 %, une saisie sur dix fausse": { biais: () => 1.35, fausses: 0.1 },
}

function course({ biais, fausses = 0 }) {
  const m = tirer(Object.keys(HEURES))
  const zone = tirer(["paris", "banlieue", "route"])
  const brut = Math.round(Math.min(70, Math.max(6, 21 * Math.exp(0.45 * normale()))))
  const reel = brut * biais(m, zone) * Math.exp(0.18 * normale())
  const saisi = alea() < fausses ? reel * tirer([0.4, 0.5, 1.8, 2.5]) : reel
  return { t: new Date(2026, 11, 22, HEURES[m]).getTime(), moment: m, zone, brut, reel: Math.max(1, Math.round(saisi)) }
}

/** Écart moyen, en %, entre la durée annoncée et la durée habituelle, après n courses saisies. */
function ecart(nom, corriger, n, essais = 400) {
  graine = 7
  let somme = 0
  for (let i = 0; i < essais; i++) {
    const offres = Array.from({ length: n }, () => course(scenarios[nom]))
    const suivante = course(scenarios[nom])
    somme += Math.abs(corriger(offres, suivante) / scenarios[nom].biais(suivante.moment, suivante.zone) - 1)
  }
  return (100 * somme) / essais
}

module.exports = { ancienne, ecart, scenarios }

if (require.main === module) {
  const tailles = [0, 1, 3, 5, 10, 20, 40]
  for (const nom of Object.keys(scenarios)) {
    console.log(`\n${nom} : écart moyen en % après ${tailles.join(", ")} courses`)
    for (const [f, corriger] of [["ancienne", ancienne], ["nouvelle", correctionApprise]])
      console.log(`  ${f} : ${tailles.map((n) => ecart(nom, corriger, n).toFixed(1).padStart(5)).join(" ")}`)
  }
  console.log("\n26 min affichées, 35 réelles à chaque course :")
  for (const n of [0, 1, 2, 3, 5, 10, 20]) {
    const offres = Array(n).fill({ t: new Date(2026, 11, 30, 13).getTime(), zone: "banlieue", brut: 26, reel: 35 })
    console.log(`  ${n} courses : ${Math.round(26 * ancienne(offres))} → ${Math.round(26 * correctionApprise(offres, { moment: "jour", zone: "banlieue" }))} min`)
  }
}
