// npm test (heure de Paris)
process.env.TZ = "Europe/Paris"
import test from "node:test"
import assert from "node:assert/strict"
import { affluence, classerStations, lireEvenements, lireFootball, lirePerturbations, lireStations, urlFootball } from "./public/donnees.js"

const maintenant = new Date("2026-12-24T15:00")
const ligne = (titre, lieu, seances, ville = "PARIS") => ({
  title_fr: titre, location_name: lieu, location_city: ville, location_coordinates: { lat: 48.8, lon: 2.3 },
  timings: JSON.stringify(seances.map(([begin, end]) => ({ begin: `${begin}:00+01:00`, end: `${end}:00+01:00` }))),
})
const evenements = (...lignes) => lireEvenements(lignes, maintenant, 7)

test("doublons de billetterie réunis, titre nettoyé, sortie estimée", () => {
  const soir = [["2026-12-26T20:00", "2026-12-26T22:00"]]
  const [e, ...reste] = evenements(ligne("Orelsan - Accor Arena, Paris", "Accor Arena", soir), ligne("ORELSAN", "ACCOR ARENA", soir))
  assert.equal(reste.length, 0)
  assert.deepEqual([e.titre, e.lieu, e.type, e.fin.getHours(), e.fin.getMinutes()], ["Orelsan", "Accor Arena", "concert", 22, 30])
  const [roi] = evenements(ligne("Le Roi Lion - Saison 6 - Théâtre Mogador, Paris", "Théâtre Mogador", [["2026-12-26T15:00", "2026-12-26T17:00"]]))
  assert.deepEqual([roi.titre, roi.fin.getHours()], ["Le Roi Lion", 17])
})

test("sport, salons et homonymes", () => {
  const [basket] = evenements(ligne("Paris Basketball - Saison 2026/2027", "Accor Arena", [["2026-12-30T20:45", "2026-12-30T22:45"]]))
  assert.deepEqual([basket.type, basket.fin.getHours()], ["sport", 22])
  const salon = evenements(ligne("Happy Air World", "Paris Expo Porte de Versailles", [
    ["2026-12-26T10:30", "2026-12-26T12:30"], ["2026-12-26T18:30", "2026-12-26T20:30"], ["2026-12-27T10:30", "2026-12-27T12:30"]]))
  assert.deepEqual(salon.map((s) => [s.type, s.debut.getHours(), s.fin.getHours()]), [["salon", 10, 20], ["salon", 10, 12]])
  const [versailles] = evenements(ligne("Concert", "Versailles Palais des Congrès", [["2026-12-26T20:00", "2026-12-26T22:00"]], "Versailles"))
  assert.equal(versailles.capacite, 1000)
})

test("ce qui n'est pas une sortie est écarté", () => {
  assert.deepEqual(evenements(
    ligne("Billet", "Disneyland Paris", [["2026-12-26T00:00", "2026-12-26T02:00"]]),
    ligne("Expo", "Philharmonie de Paris", [["2026-12-25T12:00", "2026-12-25T18:00"]]),
    ligne("Concert passé", "La Cigale", [["2026-12-23T20:00", "2026-12-23T22:00"]]),
    ligne("Trop loin", "La Cigale", [["2027-01-23T20:00", "2027-01-23T22:00"]]),
    { title_fr: "Abîmé", location_name: "La Cigale", timings: "{" },
  ), [])
})

test("football : matchs à domicile à Paris, heure parfois inconnue", () => {
  const matchs = [
    { date: "2026-12-27", time: "20:45", team1: "Paris Saint-Germain FC", team2: "Olympique de Marseille" },
    { date: "2026-12-24", team1: "Paris FC", team2: "AJ Auxerre" },
    { date: "2026-12-27", time: "20:45", team1: "RC Strasbourg Alsace", team2: "Paris FC" },
  ]
  const lus = lireFootball({ matches: matchs }, new Date("2026-12-24T23:00"), 7)
  assert.deepEqual(lus.map((m) => [m.titre, m.lieu, m.heureConnue]), [
    ["Paris FC – AJ Auxerre", "Stade Jean-Bouin", false], ["PSG – Olympique de Marseille", "Parc des Princes", true]])
  assert.match(urlFootball(new Date("2027-02-01")), /2026-27/)
})

test("affluence : une grosse sortie déplace le pic", () => {
  const lundi = new Date("2026-12-28T12:00")
  assert.equal(affluence([], lundi).pic.debut.getHours(), 17)
  const concert = { fin: new Date("2026-12-28T22:30"), capacite: 48000 }
  assert.equal(affluence([concert], lundi).pic.debut.getHours(), 22)
  assert.equal(affluence([{ ...concert, heureConnue: false }], lundi).pic.debut.getHours(), 17)
  assert.equal(affluence([], lundi).heures.length, 24)
})

test("stations : prix récents, du moins cher au plus cher", () => {
  const s = (prix, maj) => ({ adresse: "a", ville: "V", cp: "75000", prix, maj, geom: { lat: 48.9, lon: 2.35 } })
  const lues = lireStations([s(1.9, "2026-12-24"), s(1.8, "2026-12-23"), s(1.1, "2026-11-01"), s(0, "2026-12-24")], { lat: 48.8, lon: 2.35 }, maintenant)
  assert.deepEqual(lues.map((x) => x.prix), [1.8, 1.9])
  assert.ok(Math.abs(lues[0].km - 11.1) < 0.1)
})

test("stations : le détour compte dans le classement", () => {
  const [a, b] = [{ prix: 1.799, km: 7 }, { prix: 1.809, km: 2.4 }]
  assert.deepEqual(classerStations([a, b], 0.12), [b, a])
  assert.deepEqual(classerStations([b, a], 0), [a, b])
})

test("perturbations : lignes touchées maintenant, incidents avant travaux", () => {
  const d = (id, severity, cause, begin, end) => ({ id, severity, cause, title: id, applicationPeriods: [{ begin, end }] })
  const l = (id, mode, shortName, ...disruptionIds) => ({ id, mode, shortName, impactedObjects: [{ disruptionIds }] })
  const lignes = lirePerturbations({
    disruptions: [
      d("panne", "BLOQUANTE", "PERTURBATION", "20261224T140000", "20261224T180000"),
      d("travaux", "BLOQUANTE", "TRAVAUX", "20261220T000000", "20261230T000000"),
      d("demain", "BLOQUANTE", "PERTURBATION", "20261225T140000", "20261225T180000"),
      d("info", "INFORMATION", "PERTURBATION", "20261224T000000", "20261225T000000"),
      d("retard", "PERTURBEE", "PERTURBATION", "20261224T140000", "20261224T180000"),
    ],
    lines: [
      l("1", "Metro", "1", "travaux"), l("2", "RapidTransit", "B", "panne", "travaux"), l("3", "RapidTransit", "A", "demain", "info"),
      l("4", "Bus", "38", "panne"), l("5", "LocalTrain", "N", "retard"),
    ],
  }, maintenant)
  assert.deepEqual(lignes.map((x) => x.nom), ["RER B", "Train N", "Métro 1"])
  assert.equal(lignes[0].incidents[0].id, "panne")
  assert.deepEqual(lirePerturbations({}, maintenant), [])

  // Vu dans les vraies données : service réduit des vacances, titre qui répète la ligne, résumé moins utile que le message.
  const vraies = lirePerturbations({
    disruptions: [
      { ...d("offre", "PERTURBEE", "PERTURBATION", "20261224T050000", "20261225T020000"), title: "Ligne H : adaptation de l'offre", shortMessage: "Trafic fortement perturbé", message: "Un train sur deux." },
      { ...d("long", "PERTURBEE", "PERTURBATION", "20261221T000000", "20270103T000000"), title: "Ligne K:du 21/12 au 03/01" },
      { ...d("coupe", "BLOQUANTE", "PERTURBATION", "20261221T000000", "20270103T000000"), title: "Interruption Antony" },
    ],
    lines: [l("1", "LocalTrain", "H", "offre"), l("2", "LocalTrain", "K", "long"), l("3", "RapidTransit", "B", "coupe")],
  }, maintenant)
  assert.deepEqual(vraies.map((x) => [x.nom, x.incidents[0].titre, x.incidents[0].prevu]), [
    ["RER B", "Interruption Antony", false], ["Train H", "Adaptation de l'offre", true], ["Train K", "Du 21/12 au 03/01", true]])
  assert.equal(vraies[1].incidents[0].message, "Un train sur deux.")
})
