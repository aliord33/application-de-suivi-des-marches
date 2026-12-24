// Alertes Score Course : le téléphone envoie sa position, ce serveur prévient des incidents et des sorties proches.
import { DurableObject } from "cloudflare:workers"
import { lireEvenements, lireFootball, lirePerturbations, URL_PERTURBATIONS, urlEvenements, urlFootball } from "../../web/public/donnees.js"
import { creerCles, envoyer } from "./push.js"
import { choisir, VALIDITE_POSITION } from "./regles.js"

const SITE = "https://score-course.expo.app"
const PERIODE = 5 * 60000
const RAYONS = [5, 10, 20]
const SERVICES = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)\//
const ENTETES = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, x-cle", "Access-Control-Allow-Methods": "GET, POST, DELETE" }
const repondre = (corps, status = 200) => Response.json(corps, { status, headers: ENTETES })

export default {
  async fetch(requete, env) {
    if (requete.method === "OPTIONS") return new Response(null, { headers: ENTETES })
    return env.CHAUFFEUR.get(env.CHAUFFEUR.idFromName("moi")).fetch(requete)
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
    if (chemin === "GET /etat") return repondre(await this.etat(profil))
    if (chemin === "DELETE /abonnement") {
      const cles = await this.cles()
      await this.ctx.storage.deleteAlarm()
      await this.ctx.storage.deleteAll()
      await this.garder("cles", cles)
      return repondre({})
    }
    return repondre({ erreur: "inconnu" }, 404)
  }

  async cles() {
    const cles = (await this.lire("cles")) || (await creerCles())
    await this.garder("cles", cles)
    return cles
  }

  async abonner(cle, { abonnement, rayonKm }, profil) {
    if (!/^[\x21-\x7e]{8,200}$/.test(cle)) return repondre({ erreur: "jeton invalide" }, 400)
    if (!SERVICES.test(abonnement?.endpoint || "") || !abonnement.keys?.p256dh || !abonnement.keys?.auth || !RAYONS.includes(rayonKm)) {
      return repondre({ erreur: "abonnement invalide" }, 400)
    }
    const memeTelephone = profil?.abonnement.endpoint === abonnement.endpoint
    if (profil && cle !== profil.cle && !memeTelephone) return repondre({ erreur: "déjà utilisé" }, 403)
    if (cle !== profil?.cle) {
      try {
        await json(URL_PERTURBATIONS, { headers: { apikey: cle } }) // le jeton doit marcher depuis ici aussi
      } catch (e) {
        return repondre({ erreur: e.statut === 401 || e.statut === 403 ? "jeton refusé" : "trafic indisponible" }, 502)
      }
    }
    if (!memeTelephone) {
      const statut = await envoyer(await this.cles(), abonnement, {
        titre: "Alertes activées", texte: `Trains et sorties de salles à moins de ${rayonKm} km de vous.`, page: "trafic",
      })
      if (statut >= 300) return repondre({ erreur: `notification refusée (${statut})` }, 502)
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
    await this.garder("agenda", { t: +maintenant, liste: liste.map((e) => ({ ...e, debut: +e.debut, fin: +e.fin })) })
    return liste
  }

  async alarm() {
    const maintenant = new Date()
    const [profil, position] = [await this.lire("profil"), await this.lire("position")]
    if (!profil || !position || maintenant - position.t >= VALIDITE_POSITION) return // la prochaine position relancera les passages
    await this.ctx.storage.setAlarm(+maintenant + PERIODE)
    await this.garder("dernier", +maintenant)
    let lignes = []
    let erreur = ""
    try {
      lignes = lirePerturbations(await json(URL_PERTURBATIONS, { headers: { apikey: profil.cle } }), maintenant)
    } catch (e) {
      erreur = e.statut === 401 || e.statut === 403 ? "Jeton refusé" : "Trafic indisponible"
      console.log("trafic", e.message)
    }
    const { notifications, memoire } = choisir({
      lignes, evenements: await this.evenements(maintenant), position, rayonKm: profil.rayonKm, maintenant, envoyes: (await this.lire("envoyes")) || {},
    })
    await this.garder("envoyes", memoire) // avant l'envoi : mieux vaut une alerte perdue que répétée
    const cles = await this.cles()
    for (const n of notifications.slice(0, 4)) {
      const statut = await envoyer(cles, profil.abonnement, n).catch(() => 0)
      if (statut === 404 || statut === 410) {
        await this.ctx.storage.delete("profil") // l'appli proposera de réactiver
        await this.ctx.storage.deleteAlarm()
        return
      }
      if (statut !== 201) erreur ||= `Notification refusée (${statut})`
    }
    await this.garder("erreur", erreur)
  }
}
