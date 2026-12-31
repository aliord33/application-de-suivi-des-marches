// 1. Ouvre l'appli depuis le téléphone, même sans réseau, puis vérifie en arrière-plan s'il existe une nouvelle version.
//    Les fichiers changent tous ensemble ou pas du tout : jamais un mélange de deux versions. Aucun numéro à changer à la main.
const FICHIERS = ["./", "app.js", "donnees.js", "journee.js", "ScoreCourse.js", "style.css"]
const PREFIXE = "appli-"
const NAVIGATION_MS = 3000 // laisse la page finir de s'ouvrir avant de vérifier

/** Le lot de fichiers le plus récent, s'il est complet. */
async function lot() {
  for (const nom of (await caches.keys()).filter((n) => n.startsWith(PREFIXE)).sort().reverse()) {
    const cache = await caches.open(nom)
    if ((await Promise.all(FICHIERS.map((f) => cache.match(f)))).every(Boolean)) return cache
  }
}

/** « no-cache » : redemande au serveur malgré le cache d'une heure de l'hébergeur (réponse vide si rien n'a changé). */
async function telecharger(f) {
  const r = await fetch(f, { cache: "no-cache", signal: AbortSignal.timeout?.(30000) })
  const type = r.headers.get("content-type") || ""
  // L'hébergeur renvoie la page d'accueil, sans erreur, à la place d'un fichier absent.
  if (!r.ok || r.redirected || type.includes("html") !== (f === "./")) throw new Error(`${f} : réponse inattendue`)
  return { f, type, texte: await r.text() }
}

async function verifier() {
  const ancien = await lot()
  const neufs = await Promise.all(FICHIERS.map(telecharger))
  const pareils = ancien && await Promise.all(neufs.map(async ({ f, texte }) => await (await ancien.match(f)).text() === texte))
  if (pareils && pareils.every(Boolean)) return
  const anciens = (await caches.keys()).filter((n) => n.startsWith(PREFIXE))
  const nom = PREFIXE + Date.now()
  const cache = await caches.open(nom)
  try {
    for (const { f, type, texte } of neufs) await cache.put(f, new Response(texte, { headers: { "content-type": type } }))
  } catch (e) { // plus de place : on garde l'ancienne version
    await caches.delete(nom)
    throw e
  }
  await Promise.all(anciens.map((n) => caches.delete(n)))
  if (!anciens.length) return
  for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage({ maj: true })
}
let enCours = null
const verifierUneFois = () => (enCours ??= verifier().catch(() => {}).finally(() => { enCours = null })) // sans réseau : la prochaine fois

self.addEventListener("install", (e) => e.waitUntil(verifierUneFois().then(() => self.skipWaiting())))
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()))
self.addEventListener("message", (e) => { if (e.data === "verifier") e.waitUntil(verifierUneFois()) })
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return // les données ne passent jamais par ici
  const accueil = e.request.mode === "navigate" && /^\/(index\.html)?$/.test(url.pathname)
  if (accueil) e.waitUntil(new Promise((suite) => setTimeout(suite, NAVIGATION_MS)).then(verifierUneFois))
  e.respondWith(lot().then((cache) => cache?.match(accueil ? "./" : e.request, { ignoreSearch: true })).catch(() => {}).then((r) => r || fetch(e.request)))
})

// 2. Reçoit les alertes du serveur, même quand l'appli est fermée.
self.addEventListener("push", (e) => {
  const n = e.data ? e.data.json() : { titre: "Score Course", texte: "" }
  e.waitUntil(self.registration.showNotification(n.titre, { body: n.texte, icon: "icon-192.png", data: { page: n.page } }))
})
self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const page = e.notification.data?.page || "accueil"
  e.waitUntil((async () => {
    const [fenetre] = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
    if (!fenetre) return self.clients.openWindow(`/?page=${page}`)
    fenetre.postMessage({ page })
    return fenetre.focus()
  })())
})
