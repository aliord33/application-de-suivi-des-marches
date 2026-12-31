// npm test (heure universelle, comme chez Cloudflare)
process.env.TZ = "UTC"
import test from "node:test"
import assert from "node:assert/strict"
import { lireEvenements, lireFootball, lirePerturbations } from "../web/public/donnees.js"
import { choisir, incidentsProches, sortiesProches } from "./src/regles.js"

const VIGNEUX = { lat: 48.71, lon: 2.41 }
const JUVISY = { lat: 48.69, lon: 2.38 }
const BERCY = { lat: 48.84, lon: 2.38 }
const maintenant = new Date("2026-12-28T20:00:00+01:00")
const ligne = (id, nom, rang, incident = {}) => ({
  id: `line:IDFM:${id}`, nom, rang, incidents: [{ id: `i-${nom}`, titre: "Trafic interrompu", message: "", bloquant: true, prevu: false, ...incident }],
})
const A = ligne("C01742", "RER A", 0), B = ligne("C01743", "RER B", 0), C = ligne("C01727", "RER C", 0), D = ligne("C01728", "RER D", 0), E = ligne("C01729", "RER E", 0)
const noms = (lignes, ou, rayon = 5) => incidentsProches(lignes, ou, rayon).map((i) => i.nom).sort()

test("seules les lignes proches comptent", () => {
  assert.deepEqual(noms([A, B, C, D, E], VIGNEUX), ["RER C", "RER D"])
  assert.deepEqual(noms([A, B, C, D, E], JUVISY), ["RER C", "RER D"])
  assert.equal(incidentsProches([D], VIGNEUX, 5)[0].gare.nom, "Vigneux-sur-Seine")
  assert.deepEqual(noms([B, E], VIGNEUX, 10), ["RER B"]) // à vol d'oiseau, Antony est à 9 km
  assert.deepEqual(noms([B], { lat: 48.75, lon: 2.3 }), ["RER B"]) // Antony
})

test("l'incident doit toucher la partie proche de la ligne", () => {
  const nord = ligne("C01728", "RER D", 0, { message: "<p>Interrompu entre Goussainville et Louvres.</p>" })
  assert.deepEqual(noms([nord], VIGNEUX), [])
  assert.deepEqual(noms([ligne("C01728", "RER D", 0, { message: "Interrompu entre Villeneuve-Saint-Georges et Juvisy." })], VIGNEUX), ["RER D"])
  assert.deepEqual(noms([ligne("C01728", "RER D", 0, { message: "Trains supprimés vers Goussainville." })], VIGNEUX), ["RER D"]) // une seule gare : toute la ligne
})

test("travaux et métros seulement ralentis : pas d'alerte", () => {
  assert.deepEqual(noms([ligne("C01728", "RER D", 0, { prevu: true })], VIGNEUX), [])
  assert.deepEqual(noms([ligne("C01384", "Métro 14", 2, { bloquant: false })], BERCY), [])
  assert.deepEqual(noms([ligne("C01384", "Métro 14", 2)], BERCY), ["Métro 14"])
})

test("pas de répétition, sauf aggravation", () => {
  const demander = (lignes, envoyes, apres = 0) => choisir({ lignes, evenements: [], position: VIGNEUX, rayonKm: 5, maintenant: new Date(+maintenant + apres * 60000), envoyes })
  const perturbe = ligne("C01728", "RER D", 0, { bloquant: false })
  const un = demander([perturbe], {})
  assert.deepEqual(un.notifications, [{ titre: "🚆 RER D perturbé", texte: "Trafic interrompu\nVigneux-sur-Seine, à 0 km de vous", page: "trafic" }])
  assert.equal(demander([perturbe], un.memoire, 5).notifications.length, 0)
  const pire = demander([D], un.memoire, 10)
  assert.equal(pire.notifications[0].titre, "🚆 RER D interrompu")
  assert.equal(demander([D], pire.memoire, 300).notifications.length, 0)
  assert.equal(demander([C, D], {}).notifications[0].titre, "🚆 2 lignes touchées près de vous")
})

test("sorties de salles : proches, dans les 35 minutes, une seule fois", () => {
  const arena = { titre: "Concert", type: "concert", lieu: "Accor Arena", capacite: 20000, fin: new Date(+maintenant + 31 * 60000), lat: 48.8386, lon: 2.3785 }
  assert.equal(sortiesProches([arena], VIGNEUX, 10, maintenant).length, 0)
  const un = choisir({ lignes: [], evenements: [arena], position: BERCY, rayonKm: 5, maintenant, envoyes: {} })
  assert.deepEqual(un.notifications, [{ titre: "🎵 Accor Arena", texte: "Sortie dans ≈ 30 min · à 0 km\nConcert", page: "agenda" }])
  assert.equal(choisir({ lignes: [], evenements: [arena], position: BERCY, rayonKm: 5, maintenant, envoyes: un.memoire }).notifications.length, 0)
  assert.equal(sortiesProches([{ ...arena, fin: new Date(+maintenant + 60 * 60000) }], BERCY, 5, maintenant).length, 0)
})

test("les heures restent celles de Paris sur un serveur à l'heure universelle", () => {
  const incidents = (begin, end) => lirePerturbations({
    disruptions: [{ id: "x", severity: "BLOQUANTE", cause: "PERTURBATION", title: "Panne", applicationPeriods: [{ begin, end }] }],
    lines: [{ id: "line:IDFM:C01728", mode: "RapidTransit", shortName: "D", impactedObjects: [{ disruptionIds: ["x"] }] }],
  }, maintenant).length
  assert.equal(incidents("20261228T195500", "20261228T230000"), 1)
  assert.equal(incidents("20261228T200500", "20261228T230000"), 0)
  const [match] = lireFootball({ matches: [{ team1: "Paris FC", team2: "Lille OSC", date: "2026-12-29", time: "21:00" }] }, maintenant, 7)
  assert.equal(match.debut.toISOString(), "2026-12-29T20:00:00.000Z")
  const [ete] = lireFootball({ matches: [{ team1: "Paris FC", team2: "Lille OSC", date: "2027-05-10", time: "21:00" }] }, new Date("2027-05-09"), 7)
  assert.equal(ete.debut.toISOString(), "2027-05-10T19:00:00.000Z")
  const [soir] = lireEvenements([{ title_fr: "Concert", location_name: "La Cigale", timings: JSON.stringify([{ begin: "2026-12-28T19:30:00+01:00", end: "2026-12-28T21:30:00+01:00" }]) }], maintenant, 1)
  assert.equal(soir.fin.toISOString(), "2026-12-28T21:00:00.000Z") // spectacle du soir : 2 h 30
})

test("position ancienne signalée, accents codés reconnus", () => {
  const [n] = choisir({ lignes: [D], evenements: [], position: { ...VIGNEUX, t: +maintenant - 95 * 60000 }, rayonKm: 5, maintenant, envoyes: {} }).notifications
  assert.equal(n.texte, "Trafic interrompu\nVigneux-sur-Seine, à 0 km de vous (position de 18 h 25)")
  const nord = ligne("C01742", "RER A", 0, { message: "Interrompu entre Ch&acirc;telet&nbsp;- Les Halles et Gare&#32;de Lyon." })
  assert.deepEqual(noms([nord], { lat: 48.77, lon: 2.47 }, 5), []) // au sud-est, loin du tronçon cité
})
