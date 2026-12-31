// npm test : l'appli entière dans une page simulée, réduite à ce qu'elle utilise.
process.env.TZ = "Europe/Paris"
import { createRequire } from "node:module"
import test, { mock } from "node:test"
import assert from "node:assert/strict"

const vraiSetTimeout = setTimeout
globalThis.module = { exports: createRequire(import.meta.url)("../raccourci/ScoreCourse.js") }
const JETON = "bonjeton123", MIN = 60000
const poser = (nom, value) => Object.defineProperty(globalThis, nom, { value, configurable: true, writable: true })
/** Laisse finir les promesses en cours. */
const calme = () => new Promise((fini) => vraiSetTimeout(fini, 30))
const trafic = (nom) => ({
  disruptions: [{ id: "x", severity: "BLOQUANTE", title: "Panne", applicationPeriods: [{ begin: "20200101T000000", end: "20990101T000000" }] }],
  lines: [{ id: "l", mode: "RapidTransit", shortName: nom, impactedObjects: [{ disruptionIds: ["x"] }] }],
})
let numero = 0

/** Ouvre une appli neuve. `monde` règle le réseau et le téléphone. */
async function ouvrir(t, { reglages, adresse = "", ...options } = {}) {
  const monde = {
    trafic: () => Response.json(trafic("D")), agenda: () => Response.json({ results: [], total_count: 0 }), football: () => Response.json({ matches: [] }),
    carburant: () => Response.json({ results: [] }), serveur: () => Response.json({ actif: true, positionRecue: Date.now() }),
    situer: (ok) => ok({ coords: { latitude: 48.7, longitude: 2.4 } }), abonnement: null, abonnes: 0, demandes: [], ...options,
  }
  mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: +new Date("2026-12-30T15:00") })
  t.after(() => mock.timers.reset())
  const noeuds = {}, gestes = {}, memoire = { reglages: JSON.stringify(reglages ?? { clePrim: JETON, v: 2 }) }
  // Une page réduite à un seul morceau de texte.
  const morceau = (html) => ({ html, isEqualNode: (m) => m.html === html, matches: () => false, getBoundingClientRect: () => ({ top: 0 }) })
  const noeud = (id) => (noeuds[id] ??= { children: [], get innerHTML() { return this.children.map((m) => m.html).join("") }, append(m) { m.replaceWith = (n) => { this.children = [n]; n.replaceWith = m.replaceWith }; this.children = [m] }, querySelectorAll: () => [], textContent: "", dataset: {}, classes: new Set(), classList: { add: (c) => noeud(id).classes.add(c), remove: (c) => noeud(id).classes.delete(c) } })
  const abonnement = (nom, cle) => ({
    nom, options: { applicationServerKey: cle.buffer }, toJSON: () => ({ endpoint: nom, keys: {} }), unsubscribe: async () => { monde.abonnement = null; return true },
  })
  if (monde.ancien) monde.abonnement = abonnement("ancien", Uint8Array.from(monde.ancien))
  const pushManager = {
    getSubscription: async () => monde.abonnement,
    subscribe: async ({ applicationServerKey: cle }) => (monde.abonnement = abonnement(`neuf${++monde.abonnes}`, cle)),
  }
  poser("document", {
    hidden: false, activeElement: null, getElementById: noeud, querySelectorAll: () => [], documentElement: { style: {} },
    implementation: { createHTMLDocument: () => ({ body: { html: "", set innerHTML(html) { this.html = html }, get textContent() { return this.html.replace(/<[^>]*>/g, "") } } }) },
    createElement: () => ({ content: { children: [], querySelectorAll: () => [] }, set innerHTML(html) { this.content.children = [morceau(html)] } }),
    addEventListener: (nom, f) => { gestes[nom] = f },
  })
  poser("window", { PushManager: class {}, addEventListener() {} })
  poser("Notification", { permission: "granted", requestPermission: async () => "granted" })
  poser("navigator", {
    geolocation: { getCurrentPosition: (ok, ko) => monde.situer(ok, ko) },
    serviceWorker: { register: async () => ({ pushManager }), ready: Promise.resolve(), getRegistration: async () => ({ pushManager }), addEventListener() {} },
  })
  poser("localStorage", { getItem: (c) => memoire[c] ?? null, setItem: (c, v) => { memoire[c] = v } })
  poser("location", { search: adresse })
  poser("scrollY", 0)
  poser("addEventListener", () => {})
  poser("scrollTo", () => {})
  const vraiFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = vraiFetch })
  globalThis.fetch = async (url, options = {}) => {
    const u = String(url)
    if (u.includes("prim.")) return monde.trafic(options.headers.apikey)
    if (u.includes("opendatasoft")) return monde.agenda()
    if (u.includes("openfootball")) return monde.football()
    if (u.includes("economie.gouv")) return monde.carburant(u)
    if (u.endsWith("/cle")) return Response.json({ cle: "AQID" })
    const demande = `${options.method} ${new URL(u).pathname}`
    monde.demandes.push([demande, options.body && JSON.parse(options.body)])
    return monde.serveur(demande, options.body && JSON.parse(options.body))
  }
  await import(`./public/app.js?essai=${++numero}`)
  await calme()
  return {
    monde, page: () => noeud("page").innerHTML, onglets: () => noeud("onglets").innerHTML, annonce: () => noeud("annonce"),
    reglages: () => JSON.parse(memoire.reglages),
    async toucher(cible) {
      const b = { id: "", textContent: "", dataset: {}, ...cible }
      gestes.click({ target: { closest: () => b } })
      await calme()
    },
    async attendre(ms) {
      mock.timers.tick(ms)
      await calme()
    },
  }
}
const refus = (status, erreur) => Response.json({ erreur }, { status })
const page = (nom) => ({ dataset: { page: nom } })
const ABONNE = { clePrim: JETON, alertes: true, v: 2 }

test("jeton effacé pendant une lecture du trafic : la réponse tardive est ignorée", async (t) => {
  let repondre
  const a = await ouvrir(t, { trafic: () => new Promise((ok) => { repondre = ok }) })
  await a.toucher({ id: "oublier" })
  repondre(Response.json(trafic("D")))
  await calme()
  assert.doesNotMatch(a.onglets(), /<em>/)
})

test("trafic : 401 efface le jeton, 403 (blocage passager) le garde", async (t) => {
  const a = await ouvrir(t, { trafic: () => refus(403) })
  assert.equal(a.reglages().clePrim, JETON)
  a.monde.trafic = () => refus(401)
  await a.attendre(2 * MIN)
  assert.equal(a.reglages().clePrim, undefined)
})

test("accueil : une panne n'est pas présentée comme « aucune »", async (t) => {
  const a = await ouvrir(t, { trafic: () => refus(500), agenda: () => refus(500) })
  assert.doesNotMatch(a.page(), /aucune ligne|aucun aujourd'hui|class="attente"/)
  assert.match(a.page(), /indisponible/)
})

test("football en panne : les matchs déjà lus restent", async (t) => {
  const match = { matches: [{ team1: "Paris FC", team2: "Lille OSC", date: "2026-12-30", time: "21:00" }] }
  const a = await ouvrir(t, { football: () => Response.json(match) })
  assert.match(a.page(), /Stade Jean-Bouin/)
  a.monde.football = () => refus(500)
  await a.attendre(32 * MIN)
  assert.match(a.page(), /Stade Jean-Bouin/)
})

test("carburant : ouvert par une adresse, prix et position vieillis", async (t) => {
  const urls = []
  const a = await ouvrir(t, { adresse: "?page=carburant", carburant: (u) => { urls.push(u); return Response.json({ results: [] }) } })
  assert.equal(urls.length, 1)
  await a.toucher({ id: "localiser" })
  assert.doesNotMatch(a.page(), /id="localiser"/)
  await a.attendre(31 * MIN)
  await a.toucher(page("carburant"))
  assert.match(a.page(), /Actualiser ma position/)
  assert.equal(urls.length, 3)
})

test("position : iOS ne répond jamais, les boutons reviennent", async (t) => {
  const a = await ouvrir(t, { situer: () => {}, reglages: ABONNE, adresse: "?page=carburant" })
  await a.toucher({ id: "localiser" })
  assert.match(a.page(), /Recherche…/)
  await a.attendre(31000)
  assert.doesNotMatch(a.page(), /Recherche…/)
  await a.toucher(page("trafic"))
  await a.toucher({ id: "situer" })
  assert.match(a.page(), /Un instant…/)
  await a.attendre(31000)
  assert.match(a.page(), /Position introuvable/)
  assert.doesNotMatch(a.page(), /Un instant…/)
})

test("annonces : la fin de la première ne masque pas la suivante", async (t) => {
  const a = await ouvrir(t, { situer: (ok, ko) => ko({ code: 2 }) })
  await a.toucher({ id: "localiser" })
  await a.attendre(5000)
  await a.toucher({ id: "localiser" })
  await a.attendre(2000)
  assert.ok(a.annonce().classes.has("visible"))
  await a.attendre(5000)
  assert.ok(!a.annonce().classes.has("visible"))
})

test("activation : un abonnement mort ou fait pour une autre clé est remplacé", async (t) => {
  const mort = await ouvrir(t, {
    ancien: [1, 2, 3], serveur: (d, corps) => (corps?.abonnement?.endpoint === "ancien" ? refus(502, "notification refusée (410)") : Response.json({ actif: true, positionRecue: Date.now() })),
  })
  await mort.toucher({ id: "activer" })
  assert.equal(mort.reglages().alertes, true)
  mock.timers.reset()
  const autreCle = await ouvrir(t, { ancien: [9, 9, 9] })
  await autreCle.toucher({ id: "activer" })
  assert.equal(autreCle.monde.demandes.find(([d]) => d === "POST /abonnement")[1].abonnement.endpoint, "neuf1")
})

test("alertes : arrêt déjà fait, serveur muet, message exact", async (t) => {
  const a = await ouvrir(t, { reglages: ABONNE, adresse: "?page=trafic", serveur: (d) => (d === "GET /etat" ? Promise.reject(new TypeError("Load failed")) : refus(403, "refusé")) })
  assert.match(a.page(), /Serveur injoignable/)
  assert.doesNotMatch(a.page(), /Vérification…/)
  await a.toucher({ id: "situer" })
  assert.match(a.page(), /Les alertes se sont arrêtées/)
  mock.timers.reset()
  const b = await ouvrir(t, { reglages: ABONNE, adresse: "?page=trafic" })
  b.monde.serveur = () => refus(403, "refusé")
  await b.toucher({ id: "arreter" })
  assert.equal(b.reglages().alertes, undefined)
  assert.doesNotMatch(b.page(), /déjà relié/)
})

test("rayon : une seule demande à la fois, ancien rayon gardé si le serveur refuse", async (t) => {
  const a = await ouvrir(t, { reglages: ABONNE, adresse: "?page=trafic" })
  let repondre
  a.monde.serveur = () => new Promise((ok) => { repondre = ok })
  await a.toucher({ dataset: { rayon: "10" } })
  await a.toucher({ dataset: { rayon: "20" } })
  assert.equal(a.monde.demandes.filter(([d]) => d === "POST /abonnement").length, 1)
  repondre(refus(500, "panne"))
  await calme()
  assert.match(a.page(), /data-rayon="5" aria-pressed="true"/)
})

test("effacer le jeton sans réseau : rien n'est effacé, et c'est dit", async (t) => {
  const a = await ouvrir(t, { reglages: ABONNE })
  a.monde.serveur = () => Promise.reject(new TypeError("Load failed"))
  await a.toucher({ id: "oublier" })
  assert.equal(a.reglages().clePrim, JETON)
  assert.match(a.annonce().textContent, /rien n'est effacé/)
})

test("réglages : seules les valeurs changées sont gardées, les anciennes valeurs par défaut sont oubliées", async (t) => {
  const a = await ouvrir(t, { reglages: { clePrim: JETON, margeMinutes: 3, correctionDuree: 1, attenteMinutes: 12, carburant: "e10" } })
  await a.toucher({ dataset: { carburant: "gazole" } })
  assert.deepEqual(a.reglages(), { clePrim: JETON, attenteMinutes: 12, carburant: "gazole", v: 2 })
})

test("pic après minuit : « cette nuit »", async (t) => {
  const a = await ouvrir(t)
  mock.timers.setTime(+new Date("2026-12-31T15:00"))
  await a.toucher(page("accueil"))
  assert.match(a.page(), /Pic cette nuit vers 0 h/)
})
