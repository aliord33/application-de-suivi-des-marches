// npm test (heure de Paris)
process.env.TZ = "Europe/Paris"
import test from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { affluence, classerStations, lireEvenements, lireFootball, lirePerturbations, lireStations, lireTrains, urlEvenements, urlFootball } from "./public/donnees.js"
import { bilan, entre, fraisFixes, jourDeTravail, meilleursJours } from "./public/journee.js"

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

test("nuit du Nouvel An : forte, avec les spectacles qui finissent après minuit", () => {
  const { heures, pic } = affluence([], new Date("2026-12-31T15:00"))
  assert.deepEqual([pic.debut.getDate(), pic.debut.getHours()], [1, 0])
  assert.ok(heures.filter((x) => x.debut.getDate() === 1 && x.debut.getHours() < 4).every((x) => x.niveau >= 9))
  const url = (d) => decodeURIComponent(urlEvenements(new Date(d), 7))
  assert.match(url("2027-01-01T00:10"), /lastdate_end>=date'2026-12-31'/)
  assert.match(url("2027-01-01T09:00"), /lastdate_end>=date'2027-01-01'/)
})

test("un bar « Châtelet » n'est pas le Théâtre du Châtelet", () => {
  const soir = [["2026-12-26T20:00", "2026-12-26T22:00"]]
  assert.deepEqual(evenements(ligne("DJ", "Hide Pub / Club Châtelet", soir), ligne("Les Misérables", "THEATRE DU CHATELET", soir)).map((e) => e.titre), ["Les Misérables"])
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

test("incident avec un nombre dans le titre : pas pris pour des travaux ; noms de lignes voisins", () => {
  const lu = (title, shortName, mode = "RapidTransit") => lirePerturbations({
    disruptions: [{ id: "x", severity: "PERTURBEE", cause: "PERTURBATION", title, applicationPeriods: [{ begin: "20261224T140000", end: "20261224T180000" }] }],
    lines: [{ id: "1", mode, shortName, impactedObjects: [{ disruptionIds: ["x"] }] }],
  }, maintenant)[0].incidents[0]
  assert.equal(lu("Panne de signalisation à hauteur du 8 Mai 1945", "B").prevu, false)
  assert.equal(lu("Offre réduite du 21 décembre au 3 janvier", "B").prevu, true)
  assert.equal(lu("Ligne 14 : panne", "1", "Metro").titre, "Ligne 14 : panne")
  assert.equal(lu("Ligne 1 : panne", "1", "Metro").titre, "Panne")
  assert.equal(lu("Panne", "TER (Nord", "LocalTrain").titre, "Panne")
})

test("ouverture sans réseau : sw.js garde tous les fichiers de l'appli", () => {
  const gardes = readFileSync(new URL("public/sw.js", import.meta.url), "utf8").match(/FICHIERS = (\[.*\])/)[1]
  const fichiers = readdirSync(new URL("public", import.meta.url)).filter((f) => /\.(js|css)$/.test(f) && f !== "sw.js")
  // ScoreCourse.js n'est copié ici qu'à la mise en ligne (prepare-site).
  assert.deepEqual(JSON.parse(gardes).sort(), [...new Set(["./", "ScoreCourse.js", ...fichiers])].sort())
})

/** Écrit un message protobuf : [numéro, nombre | texte | sous-message]. */
function proto(...champs) {
  const entier = (n) => { const o = []; do { o.push((n % 128) + (n > 127 ? 128 : 0)); n = Math.floor(n / 128) } while (n); return o }
  return champs.flatMap(([n, v]) => (typeof v === "number" ? [...entier(n * 8), ...entier(v)] : (() => {
    const o = typeof v === "string" ? [...Buffer.from(v)] : v
    return [...entier(n * 8 + 2), ...entier(o.length), ...o]
  })()))
}

test("trains : arrivées des 2 heures, retard, rames doubles ; départs, TER et suppressions écartés", () => {
  const t = +new Date("2026-12-31T10:00:00Z") / 1000
  const arret = (stop, minutes, retard = 0, relation = 0) => [2, proto([2, proto([1, retard], [2, t + minutes * 60])], [4, `StopPoint:OCE${stop}`], [5, relation])]
  const course = (relation, ...arrets) => [2, proto([1, "id"], [3, proto([1, proto([4, relation])], ...arrets)])]
  const origine = arret("TGV INOUI-87755009", -100)
  const flux = new Uint8Array(proto(
    course(0, origine, arret("TGV INOUI-87686006", 20, 900)), course(0, origine, arret("TGV INOUI-87686006", 20, 900)),
    course(0, arret("OUIGO-87391003", 5), arret("OUIGO-87755009", 90)), // part de Montparnasse
    course(3, origine, arret("TGV INOUI-87391003", 30)), course(0, origine, arret("TGV INOUI-87391003", 30, 0, 1)),
    course(0, origine, arret("Train TER-87686006", 10)), course(0, origine, arret("INTERCITES-87547000", 130)), course(0, origine, arret("OUIGO-87393702", 10), arret("OUIGO-87391003", 25)),
  ))
  assert.deepEqual(lireTrains(flux, new Date(t * 1000)).map((x) => [x.gare, x.train, x.retard, x.nombre]),
    [["Massy TGV", "Ouigo", 0, 1], ["Gare de Lyon", "TGV", 15, 2], ["Montparnasse", "Ouigo", 0, 1]])
  assert.throws(() => lireTrains(flux.subarray(0, 40), new Date(t * 1000)))
})

test("ma journée : frais répartis, moyennes sans les cases vides, nuit rattachée à la veille", () => {
  const f = { locationMois: 520, nettoyageSemaine: 30, joursSemaine: 6, partCotisations: 10 } // 520 × 12 / 52 = 120 par semaine
  assert.equal(fraisFixes(f), 25)
  const j = { gains: 200, heures: 10, km: 200, carburant: 30, autres: 5 }
  const b = bilan([j], f)
  assert.deepEqual([b.frais, b.benefice, b.parHeure, b.parKm], [80, 120, 12, 0.6])
  assert.equal(bilan([j, { gains: 500 }], f).parHeure, 12)
  assert.equal(bilan([{ gains: 100 }], f).parHeure, null)
  assert.equal(jourDeTravail(new Date(2027, 0, 1, 3)), "2026-12-31")
  assert.equal(jourDeTravail(new Date(2027, 0, 1, 8)), "2027-01-01")
  const toutes = { "2026-12-28": j, "2026-12-31": { ...j, gains: 300 }, "2026-12-30": { heures: 3 } }
  assert.equal(entre(toutes, "2026-12-28", "2026-12-31").length, 2)
  assert.deepEqual(meilleursJours(entre(toutes, "2026-12-01", "2026-12-31"), f).map((m) => m.jour), [4, 1])
})
