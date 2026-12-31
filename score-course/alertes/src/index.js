// Alertes Score Course : le téléphone envoie sa position, ce serveur prévient des incidents et des sorties proches.
import { DurableObject } from "cloudflare:workers"
import { lireEvenements, lireFootball, lirePerturbations, lireTrains, URL_PERTURBATIONS, URL_TRAINS, urlEvenements, urlFootball } from "../../web/public/donnees.js"
import { creerCles, envoyer } from "./push.js"
import { choisir, VALIDITE_POSITION } from "./regles.js"

const SITE = "https://score-course.expo.app"
const PERIODE = 5 * 60000
const RAYONS = [5, 10, 20]
const SERVICES = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)\//
const ENTETES = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, x-cle", "Access-Control-Allow-Methods": "GET, POST, DELETE", "Cache-Control": "no-store" }
const repondre = (corps, status = 200) => Response.json(corps, { status, headers: ENTETES })

export default {
  async fetch(requete, env) {
    if (requete.method === "OPTIONS") return new Response(null, { headers: ENTETES })
    // L'accès est public : une demande normale fait moins de 1 ko, on n'en lit pas d'énormes.
    if (+requete.headers.get("content-length") > 5000) return repondre({ erreur: "demande trop longue" }, 413)
    try {
      return await env.CHAUFFEUR.get(env.CHAUFFEUR.idFromName("moi")).fetch(requete)
    } catch (e) { // sans ces en-têtes, l'appli afficherait « Serveur injoignable »
      console.log("panne", e.message)
      return repondre({ erreur: "panne, réessayez" }, 500)
    }
  },
}

async function json(url, options) {
  const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) })
  if (!reponse.ok) throw Object.assign(new Error(`HTTP ${reponse.status}`), { statut: reponse.status })
  return reponse.json()
}

export class Chauffeur extends DurableObject {
  lire = (cle) => this.ctx.storage.get(cle)
  garder = (cle, valeur) => this.ctx.storage.put(cle, valeur)

  async fetch(requete) {
    const chemin = `${requete.method} ${new URL(requete.url).pathname}`
    if (chemin === "GET /cle") {
      return repondre({ cle: (await this.cles()).publique })
    }
    const cle = requete.headers.get("x-cle") || ""
    const profil = await this.lire("profil")
    let corps = {}
    try {
      if (requete.method === "POST") corps = await requete.json()
    } catch (e) {
      return repondre({ erreur: "demande illisible" }, 400)
    }
    if (chemin === "POST /abonnement") return this.abonner(cle, corps, profil)
    // Le jeton Île-de-France Mobilités sert de mot de passe : seul ce chauffeur le connaît.
    if (!profil || !cle || cle !== profil.cle) return repondre({ erreur: "refusé" }, 403)
    if (chemin === "POST /position") return this.situer(corps)
    if (chemin === "GET /trafic") return this.resume(async () => ({ lignes: await this.trafic(profil.cle) }))
    if (chemin === "GET /trains") return this.resume(async () => ({ trains: await this.trains() }))
    if (chemin === "GET /etat") return repondre(await this.etat(profil))
    if (chemin === "DELETE /abonnement") {
      await this.effacer()
      return repondre({})
    }
    return repondre({ erreur: "inconnu" }, 404)
  }

  /** Version courte d'une source trop lourde pour un téléphone. */
  async resume(lire) {
    try {
      return repondre(await lire())
    } catch (e) {
      return repondre({ erreur: "source indisponible" }, 502)
    }
  }

  /** Gardé 90 s en mémoire vive : l'appli et les alertes ne relisent pas deux fois la même chose. */
  recent = {}
  async garderPeu(nom, lire) {
    const connu = this.recent[nom]
    if (connu && Date.now() - connu.t < 90000) return connu.valeur
    const valeur = await lire()
    this.recent[nom] = { t: Date.now(), valeur }
    return valeur
  }
  trafic = (cle) => this.garderPeu(`trafic ${cle}`, async () => lirePerturbations(await json(URL_PERTURBATIONS, { headers: { apikey: cle } }), new Date()))
  trains = () => this.garderPeu("trains", async () => {
    const reponse = await fetch(URL_TRAINS, { signal: AbortSignal.timeout(20000) })
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
    return lireTrains(new Uint8Array(await reponse.arrayBuffer()), new Date())
  })

  async cles() {
    const connues = await this.lire("cles")
    if (connues) return connues
    const neuves = await creerCles()
    const cles = (await this.lire("cles")) || neuves // une autre demande a pu en créer entre-temps
    await this.garder("cles", cles)
    return cles
  }

  /** Oublie tout (jeton, abonnement, position), sauf les clés du serveur. */
  async effacer() {
    const cles = await this.cles()
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
    await this.garder("cles", cles)
    this.recent = {}
  }

  /** null si Île-de-France Mobilités accepte le jeton, sinon la raison. */
  async refusJeton(cle) {
    try {
      await json(URL_PERTURBATIONS, { headers: { apikey: cle } })
      return null
    } catch (e) {
      return e.statut === 401 || e.statut === 403 ? "jeton refusé" : "trafic indisponible"
    }
  }

  async abonner(cle, { abonnement, rayonKm }, profil) {
    if (!/^[\x21-\x7e]{8,200}$/.test(cle)) return repondre({ erreur: "jeton invalide" }, 400)
    if (!SERVICES.test(abonnement?.endpoint || "") || !abonnement.keys?.p256dh || !abonnement.keys?.auth || !RAYONS.includes(rayonKm)) {
      return repondre({ erreur: "abonnement invalide" }, 400)
    }
    const memeTelephone = profil?.abonnement.endpoint === abonnement.endpoint
    if (cle !== profil?.cle) {
      const refus = await this.refusJeton(cle) // le jeton doit marcher depuis ici aussi
      if (refus) return repondre({ erreur: refus }, 502)
      if (profil && !memeTelephone) {
        // Appli réinstallée avec un nouveau jeton : la place n'est libre que si l'ancien jeton ne vaut plus rien.
        if (await this.refusJeton(profil.cle) !== "jeton refusé") return repondre({ erreur: "déjà utilisé" }, 403)
        await this.effacer()
      }
    }
    if (!memeTelephone) {
      const statut = await envoyer(await this.cles(), abonnement, {
        titre: "Alertes activées", texte: `Trains et sorties de salles à moins de ${rayonKm} km de vous.`, page: "trafic",
      }).catch(() => 0)
      if (statut !== 201) return repondre({ erreur: `notification refusée (${statut})` }, 502)
    }
    const nouveau = { cle, abonnement: { endpoint: abonnement.endpoint, keys: { p256dh: abonnement.keys.p256dh, auth: abonnement.keys.auth } }, rayonKm }
    await this.garder("profil", nouveau)
    if (await this.lire("position")) await this.reveiller()
    return repondre(await this.etat(nouveau))
  }

  async situer({ lat, lon }) {
    if (!(lat > 47.5 && lat < 50 && lon > 1 && lon < 4)) return repondre({ erreur: "hors d'Île-de-France" }, 400)
    // Au kilomètre près : suffisant pour les alertes. Seule la dernière position est gardée.
    await this.garder("position", { lat: +lat.toFixed(2), lon: +lon.toFixed(2), t: Date.now() })
    await this.reveiller()
    return repondre({ ok: true })
  }

  async reveiller() {
    const prevu = await this.ctx.storage.getAlarm()
    const dernier = (await this.lire("dernier")) || 0
    if (prevu === null) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, dernier + PERIODE))
  }

  async etat(profil) {
    const position = await this.lire("position")
    return {
      rayonKm: profil.rayonKm, positionRecue: position?.t || null, actif: Boolean(position && Date.now() - position.t < VALIDITE_POSITION),
      erreur: (await this.lire("erreur")) || "",
    }
  }

  async evenements(maintenant) {
    const memoire = await this.lire("agenda")
    const dates = (l) => l.map((e) => ({ ...e, debut: new Date(e.debut), fin: new Date(e.fin) }))
    if (memoire && maintenant - memoire.t < 3600000) return dates(memoire.liste)
    const agenda = async () => {
      const lignes = []
      for (let page = 0; page < 4; page++) {
        const { results, total_count: total } = await json(urlEvenements(maintenant, 1, page * 100))
        lignes.push(...results)
        if (lignes.length >= total || !results.length) break
      }
      return lireEvenements(lignes, maintenant, 1)
    }
    const lus = await Promise.allSettled([agenda(), json(urlFootball(maintenant)).then((d) => lireFootball(d, maintenant, 1))])
    if (lus[0].status === "rejected") return memoire ? dates(memoire.liste) : []
    const liste = lus.flatMap((l) => l.value || [])
    // Sans le football, on n'attend pas une heure pour réessayer : la sortie du match serait manquée.
    const t = +maintenant - (lus[1].status === "rejected" ? 3600000 : 0)
    await this.garder("agenda", { t, liste: liste.map((e) => ({ ...e, debut: +e.debut, fin: +e.fin })) })
    return liste
  }

  async alarm() {
    const maintenant = new Date()
    let [profil, position] = [await this.lire("profil"), await this.lire("position")]
    if (!profil || !position || maintenant - position.t >= VALIDITE_POSITION) return // la prochaine position relancera les passages
    await this.ctx.storage.setAlarm(+maintenant + PERIODE)
    await this.garder("dernier", +maintenant)
    let lignes = []
    let erreur = ""
    try {
      lignes = await this.trafic(profil.cle)
    } catch (e) {
      erreur = e.statut === 401 || e.statut === 403 ? "Jeton refusé" : "Trafic indisponible"
      console.log("trafic", e.message)
    }
    const evenements = await this.evenements(maintenant)
    // Ces lectures prennent plusieurs secondes : l'arrêt, un autre rayon ou une autre position ont pu arriver entre-temps.
    ;[profil, position] = [await this.lire("profil"), await this.lire("position")]
    if (!profil || !position) return
    const envoyes = (await this.lire("envoyes")) || {}
    const { notifications, memoire, sujets } = choisir({ lignes, evenements, position, rayonKm: profil.rayonKm, maintenant, envoyes })
    await this.garder("envoyes", memoire) // avant l'envoi : mieux vaut une alerte perdue que répétée
    const cles = await this.cles()
    for (const [i, n] of notifications.entries()) {
      const statut = await envoyer(cles, profil.abonnement, n).catch(() => 0)
      if ((await this.lire("profil"))?.abonnement.endpoint !== profil.abonnement.endpoint) return // arrêté ou réactivé pendant l'envoi
      if (statut === 404 || statut === 410) return this.effacer() // abonnement mort : l'appli proposera de réactiver
      if (statut === 201) continue
      erreur ||= statut ? `Notification refusée (${statut})` : "Notification non envoyée"
      if (!statut) continue // sans réponse, elle a pu partir : pas de répétition
      for (const s of sujets[i]) { // refusée, donc pas reçue : on la retentera au prochain passage
        if (envoyes[s]) memoire[s] = envoyes[s]
        else delete memoire[s]
      }
      await this.garder("envoyes", memoire)
    }
    await this.garder("erreur", erreur)
  }
}
