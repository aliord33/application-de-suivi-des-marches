// npm test : le serveur entier, avec une mémoire et un réseau simulés.
process.env.TZ = "UTC"
import { register } from "node:module"
import { webcrypto } from "node:crypto"
import test, { mock } from "node:test"
import assert from "node:assert/strict"

const FAUX = "data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }"
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (nom, contexte, suite) =>
  nom === "cloudflare:workers" ? { url: ${JSON.stringify(FAUX)}, shortCircuit: true } : suite(nom, contexte)`)}`)
const { Chauffeur, default: entree } = await import("./src/index.js")

const JETON = "bonjeton123", DEBUT = +new Date("2026-12-28T20:00:00+01:00"), MIN = 60000
const paire = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])
const p256dh = Buffer.from(await webcrypto.subtle.exportKey("raw", paire.publicKey)).toString("base64url")
const abonnement = (nom) => ({ endpoint: `https://web.push.apple.com/${nom}`, keys: { p256dh, auth: "AAAAAAAAAAAAAAAAAAAAAA" } })
const RER_D = {
  disruptions: [{ id: "d", severity: "BLOQUANTE", title: "Panne", applicationPeriods: [{ begin: "20261228T190000", end: "20261229T010000" }] }],
  lines: [{ id: "line:IDFM:C01728", mode: "RapidTransit", shortName: "D", impactedObjects: [{ disruptionIds: ["d"] }] }],
}
const SOIREE = (titre, lieu, begin, end) => ({
  title_fr: titre, location_name: lieu, location_city: "PARIS", location_coordinates: { lat: 48.72, lon: 2.4 }, timings: JSON.stringify([{ begin, end }]),
})

/** Un serveur neuf. `monde` règle les réponses du réseau ; `avancer` fait passer le temps et sonner le réveil. */
function installer(t) {
  const memoire = new Map(), envois = [], monde = { push: 201, trafic: RER_D, jetons: [JETON], agenda: [], football: { matches: [] } }
  let reveil = null
  mock.timers.enable({ apis: ["Date"], now: DEBUT })
  const storage = {
    get: async (c) => structuredClone(memoire.get(c)), put: async (c, v) => void memoire.set(c, structuredClone(v)), delete: async (c) => memoire.delete(c), deleteAll: async () => memoire.clear(),
    getAlarm: async () => reveil, setAlarm: async (d) => { reveil = +d }, deleteAlarm: async () => { reveil = null },
  }
  const vraiFetch = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    const adresse = String(url)
    if (adresse.includes("push.apple.com")) {
      envois.push(adresse)
      await monde.pendantEnvoi?.()
      return new Response("", { status: monde.push })
    }
    if (adresse.includes("sncf")) return new Response(new Uint8Array(), { status: 200 })
    if (adresse.includes("prim.")) monde.lecturesPrim = (monde.lecturesPrim || 0) + 1
    if (adresse.includes("prim.")) return monde.jetons.includes(options.headers.apikey) ? Response.json(monde.trafic) : new Response("", { status: 401 })
    if (adresse.includes("opendatasoft")) return Response.json({ results: monde.agenda, total_count: monde.agenda.length })
    return monde.football ? Response.json(monde.football) : new Response("", { status: 500 })
  }
  t.after(() => { globalThis.fetch = vraiFetch; mock.timers.reset() })
  const chauffeur = new Chauffeur({ storage })
  const appel = async (methode, chemin, corps, cle = JETON) => {
    const r = await chauffeur.fetch(new Request(`http://x${chemin}`, { method: methode, headers: { "x-cle": cle }, body: corps && JSON.stringify(corps) }))
    return { statut: r.status, ...(await r.json()) }
  }
  const avancer = async (minutes) => {
    const but = Date.now() + minutes * MIN
    while (reveil !== null && reveil <= but) {
      mock.timers.setTime(Math.max(reveil, Date.now()))
      reveil = null
      await chauffeur.alarm()
    }
    mock.timers.setTime(but)
  }
  return {
    memoire, envois, monde, appel, avancer, reveil: () => reveil,
    async activer(nom = "a") {
      const r = await appel("POST", "/abonnement", { abonnement: abonnement(nom), rayonKm: 5 })
      await appel("POST", "/position", { lat: 48.71, lon: 2.41 })
      envois.length = 0
      return r
    },
  }
}

test("un passage toutes les 5 minutes, une seule alerte, pause après 3 heures, reprise avec une position", async (t) => {
  const s = installer(t)
  await s.activer()
  await s.avancer(170)
  assert.equal(s.envois.length, 1)
  assert.ok(s.reveil() - Date.now() <= 5 * MIN)
  await s.avancer(20)
  assert.equal(s.reveil(), null)
  await s.appel("POST", "/position", { lat: 48.71, lon: 2.41 })
  assert.ok(s.reveil() > Date.now())
})

test("une notification refusée est retentée", async (t) => {
  const s = installer(t)
  await s.activer()
  s.monde.push = 503
  await s.avancer(1)
  assert.equal((await s.appel("GET", "/etat")).erreur, "Notification refusée (503)")
  s.monde.push = 201
  await s.avancer(20)
  assert.equal(s.envois.length, 2)
})

test("une notification sans réponse a pu arriver : pas de répétition", async (t) => {
  const s = installer(t)
  await s.activer()
  s.monde.pendantEnvoi = () => { throw new Error("coupure") }
  await s.avancer(20)
  assert.equal(s.envois.length, 1)
})

test("arrêt pendant un passage : rien n'est envoyé ni gardé", async (t) => {
  const s = installer(t)
  await s.activer()
  const trafic = s.monde.trafic
  Object.defineProperty(s.monde, "trafic", { get: () => { s.memoire.clear(); return trafic } }) // DELETE reçu pendant la lecture
  await s.avancer(1)
  assert.equal(s.envois.length, 0)
  assert.deepEqual([...s.memoire.keys()].filter((c) => c !== "agenda"), [])
})

test("abonnement mort : tout est effacé, sauf s'il vient d'être remplacé", async (t) => {
  const s = installer(t)
  await s.activer()
  s.monde.push = 410
  await s.avancer(1)
  assert.deepEqual([...s.memoire.keys()], ["cles"]) // la position ne sert pas au prochain abonné
  assert.equal((await s.appel("GET", "/etat")).statut, 403)
  s.monde.push = 201
  await s.activer("ancien")
  s.monde.push = 410
  s.monde.pendantEnvoi = () => { s.memoire.get("profil").abonnement = abonnement("neuf") }
  await s.avancer(10)
  assert.equal((await s.appel("GET", "/etat")).statut, 200)
})

test("appli réinstallée avec un nouveau jeton : acceptée seulement si l'ancien est révoqué", async (t) => {
  const s = installer(t)
  await s.activer()
  s.monde.jetons.push("nouveau12345")
  const demande = () => s.appel("POST", "/abonnement", { abonnement: abonnement("b"), rayonKm: 5 }, "nouveau12345")
  assert.equal((await demande()).statut, 403)
  s.monde.jetons.shift()
  const r = await demande()
  assert.deepEqual([r.statut, r.positionRecue], [200, null])
  assert.equal((await s.appel("GET", "/etat")).statut, 403)
})

test("deux premières visites en même temps reçoivent la même clé", async (t) => {
  const s = installer(t)
  const [a, b] = await Promise.all([s.appel("GET", "/cle"), s.appel("GET", "/cle")])
  assert.equal(a.cle, b.cle)
  assert.equal((await s.appel("GET", "/cle")).cle, a.cle)
})

test("football en panne : relu au passage suivant, la sortie du match n'est pas manquée", async (t) => {
  const s = installer(t)
  s.monde.trafic = {}
  s.monde.football = null
  await s.activer()
  await s.appel("POST", "/position", { lat: 48.84, lon: 2.25 })
  await s.avancer(1)
  s.monde.football = { matches: [{ team1: "Paris Saint-Germain FC", team2: "Lille OSC", date: "2026-12-28", time: "18:45" }] } // sortie à 20 h 40
  await s.avancer(30)
  assert.equal(s.envois.length, 1)
})

test("beaucoup de sorties à la même heure : toutes annoncées, 4 par passage", async (t) => {
  const s = installer(t)
  s.monde.trafic = {}
  s.monde.agenda = ["Théâtre Mogador", "Folies Bergère", "Théâtre du Châtelet", "Palais des Congrès", "L'Olympia", "Le Grand Rex"]
    .map((l) => SOIREE("Spectacle", l, "2026-12-28T18:00:00+01:00", "2026-12-28T20:30:00+01:00"))
  await s.activer()
  await s.avancer(1)
  assert.equal(s.envois.length, 4)
  await s.avancer(25)
  assert.equal(s.envois.length, 6)
})

test("panne ou demande énorme : une vraie réponse, lisible par l'appli", async () => {
  const env = (fetch) => ({ CHAUFFEUR: { idFromName: () => 1, get: () => ({ fetch }) } })
  const panne = await entree.fetch(new Request("http://x/etat"), env(async () => { throw new Error("interne") }))
  assert.deepEqual([panne.status, panne.headers.get("Access-Control-Allow-Origin")], [500, "https://score-course.expo.app"])
  const gros = new Request("http://x/abonnement", { method: "POST", headers: { "content-length": "9000000" }, body: "{}" })
  assert.equal((await entree.fetch(gros, env(async () => assert.fail("lue")))).status, 413)
})

test("résumés : réservés au chauffeur, une seule lecture de la source en 90 secondes", async (t) => {
  const s = installer(t)
  assert.equal((await s.appel("GET", "/trafic")).statut, 403)
  await s.activer()
  const avant = s.monde.lecturesPrim
  assert.equal((await s.appel("GET", "/trafic")).lignes[0].nom, "RER D")
  await s.appel("GET", "/trafic")
  assert.equal(s.monde.lecturesPrim, avant + 1)
  assert.deepEqual((await s.appel("GET", "/trains")).trains, [])
  assert.equal((await s.appel("GET", "/trains", undefined, "autre")).statut, 403)
})
