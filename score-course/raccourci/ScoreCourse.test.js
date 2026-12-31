// node --test score-course/raccourci/ScoreCourse.test.js
const test = require("node:test")
const assert = require("node:assert/strict")
const {
  REGLAGES, lireOffre, analyser, reference, meilleurTaux, memoriser, moment, correctionApprise, ouEtQuand, chrono, noterDurees, rejuger,
  brutActuel, minutesAvecTrafic,
} = require("./ScoreCourse.js")
const { simuler, strategies, scenarios } = require("./simulation.js")
const { ancienne, ecart } = require("./simulationDurees.js")
const fs = require("node:fs")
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

test("durées proches des moyennes publiées par Uber, plus longues en pointe que la nuit", () => {
  const minutes = (depart, arrivee, km, heure) => {
    const texte = `50,00 €\nMontant net de frais\n1 min (0.4 km)\n5 Rue des Exemples, ${depart}, Ville\nCourse de ${km} km\n9 Rue des Exemples, ${arrivee}, Ville`
    return Number(analyser(texte, { date: new Date(`2026-12-22T${heure}`) }).message.match(/≈ (\d+) min/)[1])
  }
  for (const [depart, arrivee, km, uber] of [
    [75007, 75012, 7, 32], [94400, 75013, 11, 31], [91270, 75012, 25, 50], [91270, 94290, 8, 18],
    [91300, 91260, 12, 27], [94310, 91000, 20, 32], [95700, 75001, 32, 51], [91100, 94200, 36, 45],
  ]) {
    const jour = minutes(depart, arrivee, km, "14:00")
    assert.ok(jour > uber * 0.9 && jour < uber * 1.25, `${km} km : ${jour} min pour ${uber}`)
    assert.ok(minutes(depart, arrivee, km, "18:00") > jour && jour > minutes(depart, arrivee, km, "23:00"))
  }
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
  assert.equal(correctionApprise(Array(50).fill({ brut: 10, reel: 25 })), 2, "bornée")
  const options = { date: new Date("2026-12-22T14:00") }
  const avant = analyser(carte, options).memo
  const apres = analyser(carte, { ...options, offres: Array(20).fill({ ...avant, reel: avant.brut * 1.5 }) }).memo
  assert.ok(apres.min > avant.min * 1.2)
  assert.equal(apres.brut, avant.brut, "l'estimation brute ne dérive pas")
})

const T0 = new Date(2026, 11, 30, 13).getTime() // un mercredi, en journée
const minute = (n) => new Date(T0 + n * 60000)
const mesuree = (brut, reel, plus) => ({ t: T0, zone: "banlieue", brut, reel, ...plus })
const ICI = { moment: "jour", zone: "banlieue" }

test("trois courses à 35 min au lieu de 26 suffisent presque", () => {
  const annonce = (n) => 26 * correctionApprise(Array(n).fill(mesuree(26, 35)), ICI)
  assert.ok(annonce(1) < 32)
  assert.ok(annonce(3) > 33 && annonce(3) <= 35)
})

test("une saisie aberrante pèse peu", () => {
  const bonnes = Array(5).fill(mesuree(26, 35))
  const sans = correctionApprise(bonnes, ICI)
  assert.ok(correctionApprise([...bonnes, mesuree(26, 65)], ICI) < sans * 1.1)
  assert.equal(correctionApprise([...bonnes, mesuree(26, 330)], ICI), sans, "faute de frappe ignorée")
})

test("chaque moment et chaque zone a sa correction", () => {
  const nuit = new Date(2026, 11, 30, 23).getTime()
  const offres = [...Array(8).fill(mesuree(20, 30)), ...Array(8).fill(mesuree(20, 20, { t: nuit }))]
  assert.ok(correctionApprise(offres, ICI) > correctionApprise(offres, { ...ICI, moment: "nuit" }) * 1.2)
  const zones = [...Array(8).fill(mesuree(20, 30)), ...Array(8).fill(mesuree(20, 20, { zone: "route" }))]
  assert.ok(correctionApprise(zones, ICI) > correctionApprise(zones, { ...ICI, zone: "route" }) * 1.2)
})

test("le réglage correctionDuree n'est pas compté deux fois", () => {
  assert.ok(Math.abs(correctionApprise(Array(5).fill(mesuree(20, 24)), ICI, 1.2) - 1.2) < 1e-9)
})

test("si la formule d'estimation change, l'ancien apprentissage est converti", () => {
  const { temoin, km, zone } = analyser(carte, { date: minute(0) }).memo
  // Ancienne formule 30 % plus courte : 26 min annoncées alors, soit 34 aujourd'hui, pour 35 réelles.
  const ancien = mesuree(26, 35, { km, zone, temoin: temoin / 1.3 })
  assert.ok(Math.abs(brutActuel(ancien) - 33.8) < 0.01)
  assert.ok(correctionApprise(Array(10).fill(ancien), ICI) < 1.05, "les deux hausses ne s'ajoutent pas")
})

test("les mémoires d'avant restent lisibles", () => {
  // Champs exacts de la première version de score-course.json.
  const offres = [{ t: T0, prix: 12.64, km: 11.2, net: 10.8, min: 32, brut: 23, reel: 31 }, { t: T0, prix: 14.2, km: 6.4, net: 9, min: 18, brut: null }]
  const { message } = analyser(carte, { date: minute(60), offres })
  assert.match(message, /€\/km \| ≈ \d+ min \| \d+ €\/h$/)
  assert.doesNotMatch(message, /NaN/)
  assert.match(chrono([{ ...offres[0], reel: undefined }], minute(12)).message, /Client à bord/)
})

test("les offres passées sont rejugées avec la durée corrigée", () => {
  const offres = Array(5).fill(mesuree(26, 35, { min: 35, net: 15, trajet: 26 }))
  const [o] = rejuger(offres, REGLAGES)
  assert.equal(o.min - 35, Math.round(brutActuel(offres[0]) * correctionApprise(offres, ICI)) - 26)
})

const offre = (plus) => ({ ...analyser(carte, { date: minute(0) }).memo, brut: 26, trajet: 26, approche: 6, ...plus })

test("chrono : montée puis dépose", () => {
  const monte = chrono([offre()], minute(9))
  assert.match(monte.message, /^⏱ Client à bord/)
  assert.equal(chrono(monte.offres, new Date(minute(9).getTime() + 20000)).offres, monte.offres, "geste répété ignoré")
  // Une autre offre analysée pendant la course ne change rien.
  const autre = offre({ t: minute(30).getTime(), prix: 9 })
  const fini = chrono([...monte.offres, autre], minute(44))
  assert.match(fini.message, /^🏁 35 min client à bord \(prévu 26\)/)
  assert.equal(fini.offres[0].reel, 35)
  assert.ok(!fini.offres[0].approx)
  // La course enchaînée : sa montée, puis sa dépose.
  const deux = chrono(chrono(fini.offres, minute(53)).offres, minute(85))
  assert.equal(deux.offres[1].reel, 32)
  assert.match(chrono(deux.offres, minute(90)).message, /Aucune course/)
})

test("chrono : gestes oubliés", () => {
  const sansMontee = chrono([offre()], minute(44)).offres[0]
  assert.deepEqual([sansMontee.reel, sansMontee.approx], [35, true], "44 min moins 6 d'approche et 3 d'attente")
  const oubliee = [...chrono([offre()], minute(9)).offres, offre({ t: minute(120).getTime() })]
  const suite = chrono(oubliee, minute(129))
  assert.ok(suite.offres[1].bord && !suite.offres[0].reel, "la course jamais terminée est abandonnée")
  assert.match(chrono([], minute(0)).message, /Aucune course/)
  assert.match(chrono([offre()], minute(600)).message, /Aucune course/)
})

test("saisie de plusieurs durées d'un coup", () => {
  const offres = [offre(), offre({ prix: 10 }), offre({ prix: 11, reel: 20, approx: true }), offre({ prix: 12 })]
  const suite = noterDurees(offres, offres.slice(0, 3), ["35", "", "0"])
  assert.equal(suite[0].reel, 35)
  assert.equal(suite[1], offres[1])
  assert.equal(suite[2].refusee, true)
  assert.equal(suite[2].reel, undefined)
  assert.equal(suite[3], offres[3])
})

/** Lance le script entier avec de faux objets Scriptable. `ecrans` : choix faits à chaque écran. */
async function lancer(memoire, recu, ecrans = []) {
  const etat = { fichier: memoire && JSON.stringify(memoire), sortie: null, ecrans: [] }
  class Alert {
    constructor() { this.actions = []; this.champs = []; etat.ecrans.push(this) }
    addAction(a) { this.actions.push(a) }
    addCancelAction() {}
    addTextField(p) { this.champs.push(p); return { setNumberPadKeyboard() {} } }
    textFieldValue(i) { return this.reponse.champs[i] || "" }
    async presentAlert() { this.reponse = ecrans.shift(); return this.reponse.choix }
    presentSheet() { return this.presentAlert() }
  }
  let fini
  const fin = new Promise((r) => { fini = r })
  const faux = {
    Alert, args: { shortcutParameter: recu, plainTexts: [], queryParameters: {} }, config: { runsInApp: !recu },
    Keychain: { contains: () => false }, Script: { setShortcutOutput: (m) => { etat.sortie = m }, complete: () => fini() },
    FileManager: { local: () => ({ documentsDirectory: () => "", joinPath: (a, b) => b, fileExists: () => !!etat.fichier, readString: () => etat.fichier, writeString: (_, t) => { etat.fichier = t } }) },
  }
  new Function(...Object.keys(faux), fs.readFileSync(__dirname + "/ScoreCourse.js", "utf8"))(...Object.values(faux))
  await fin
  return { ...etat, offres: JSON.parse(etat.fichier || "[]") }
}

test("script complet : offre, chrono, puis saisie groupée", async () => {
  const lue = await lancer(null, carte)
  assert.equal(lue.offres.length, 1)
  const monte = await lancer([{ ...lue.offres[0], t: Date.now() - 6 * 60000 }], "chrono\n")
  assert.match(monte.sortie, /Client à bord/)
  assert.ok(monte.offres[0].bord)

  const offres = [1, 2, 3].map((n) => ({ ...lue.offres[0], prix: 10 + n }))
  const bilan = await lancer(offres, "", [{ choix: 0 }, { choix: 0, champs: ["36", "0", "33"] }, { choix: -1 }])
  assert.deepEqual(bilan.offres.map((o) => o.reel), [33, undefined, 36], "la plus récente en premier")
  assert.equal(bilan.ecrans.length, 3, "retour au bilan après la saisie")
  const une = await lancer(offres, "", [{ choix: 1 }, { choix: 0, champs: ["40"] }, { choix: -1 }])
  assert.equal(une.offres[2].reel, 40)
})

test("la simulation confirme l'apprentissage", () => {
  for (const nom of ["+35 % partout", "pointe +55, jour +35, nuit +10 %", "varie aussi selon la zone", "+35 %, une saisie sur dix fausse"])
    assert.ok(ecart(nom, correctionApprise, 5) < ecart(nom, ancienne, 5), nom)
  assert.ok(ecart("estimation déjà juste", correctionApprise, 5) < 8)
})

test("adresses : jusqu'au code postal, sans numéro ni texte autour", () => {
  const lire = (depart, arrivee) => lireOffre(`12,64 €\n6 min (1.2 km)\n${depart}\n4,91\n1 arrêt\nCourse de 11.2 km\n${arrivee}\nAccepter`).adresses
  assert.deepEqual(lire("5 bis Rue des Exemples, 91270, Ville", "4,86\n12 Avenue du\n8 Mai, 94390, Ville"),
    { depart: "Rue des Exemples, 91270, Ville", arrivee: "Avenue du 8 Mai, 94390, Ville" })
  assert.deepEqual(lire("91270 Ville", "Rue sans code"), { depart: "91270 Ville", arrivee: null })
})

test("durée avec trafic : fiable ou rien", async () => {
  const adresses = { depart: "Rue des Exemples, 91270, Ville", arrivee: "Rue A/B?, 94390, Ville" }
  const demandes = []
  const service = (metres, secondes) => async (url) => {
    demandes.push(url)
    return url.includes("/geocode/") ? { results: [{ position: { lat: 48.7, lon: 2.4 } }] }
      : { routes: [{ summary: { lengthInMeters: metres, travelTimeInSeconds: secondes } }] }
  }
  assert.equal(await minutesAvecTrafic(adresses, 11.2, "CLE", service(12000, 1980)), 33)
  assert.equal(demandes.length, 3)
  assert.ok(demandes[1].includes("Rue%20A%2FB%3F%2C%2094390"))
  assert.ok(demandes[2].includes("/48.7,2.4:48.7,2.4/json?traffic=true"))
  assert.equal(await minutesAvecTrafic(adresses, 11.2, "CLE", service(19000, 1980)), null, "itinéraire trop différent des km d'Uber")
  assert.equal(await minutesAvecTrafic({ ...adresses, arrivee: null }, 11.2, "CLE", assert.fail), null, "aucun envoi sans adresse")
  await assert.rejects(minutesAvecTrafic(adresses, 11.2, "CLE", async () => ({ results: [] })))
})

test("la durée avec trafic remplace l'estimation sans fausser l'apprentissage", () => {
  const options = { date: new Date("2026-12-22T14:00") }
  const estimee = analyser(carte, options)
  const reelle = analyser(carte + "\n1 arrêt\n", { ...options, minutesTrafic: 50 })
  assert.match(reelle.message, /\| 53 min \|/)
  assert.ok(reelle.memo.min > estimee.memo.min)
  assert.equal(analyser(carte, { ...options, minutesTrafic: 50 }).memo.brut, estimee.memo.brut)
  assert.deepEqual(analyser(carte, { ...options, minutesTrafic: null }), estimee)
})

/** Exécute le vrai script avec un faux Scriptable. `repondre(url)` joue TomTom. */
async function doubleTap(repondre, trousseau) {
  const source = require("node:fs").readFileSync(require.resolve("./ScoreCourse.js"), "utf8")
  let sortie
  const gestionnaire = { documentsDirectory: () => "", joinPath: () => "", fileExists: () => false, writeString() {} }
  await new Promise((resolve) => require("node:vm").runInNewContext(source, {
    Script: { setShortcutOutput: (m) => { sortie = m }, complete: resolve },
    FileManager: { local: () => gestionnaire },
    args: { shortcutParameter: carte }, config: {},
    Keychain: { contains: (k) => k in trousseau, get: (k) => trousseau[k] },
    Timer: { schedule: (ms, _, f) => { const t = setTimeout(f, ms); return { invalidate: () => clearTimeout(t) } } },
    Request: class { constructor(url) { this.url = url } loadJSON() { return repondre(this.url) } },
  }))
  return sortie
}

test("double tap : trafic désactivé, en panne, trop lent ou reçu", async () => {
  const cle = { "score-course-trafic": "CLE" }
  assert.match(await doubleTap(assert.fail, {}), /≈/)
  assert.match(await doubleTap(async () => { throw new Error("réseau") }, cle), /≈/)
  const debut = Date.now()
  assert.match(await doubleTap(() => new Promise(() => {}), cle), /≈/)
  assert.ok(Date.now() - debut < 3000)
  const service = async (url) => (url.includes("/geocode/") ? { results: [{ position: { lat: 48.7, lon: 2.4 } }] }
    : { routes: [{ summary: { lengthInMeters: 29000, travelTimeInSeconds: 2820 } }] })
  assert.match(await doubleTap(service, cle), /\| 47 min \|/)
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

test("où et quand : classé par gain horaire, à partir de 5 offres", () => {
  const offre = (heure, dep, net) => ({ t: +new Date(2026, 11, 29, heure), net, min: 30, dep })
  const offres = [...Array(5).fill(offre(19, "75", 15)), ...Array(5).fill(offre(10, "91", 10)), offre(4, "93", 90)]
  const { ou, quand } = ouEtQuand(offres)
  assert.deepEqual(quand.map((g) => [g.nom, g.offres, g.taux]), [["18 h – 21 h", 5, 30], ["9 h – 12 h", 5, 20]])
  assert.deepEqual(ou.map((g) => g.nom), ["Paris", "Essonne"])
})
