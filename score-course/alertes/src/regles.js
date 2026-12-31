// Quoi annoncer, selon la position : sans réseau ni horloge, testé par alertes.test.js.
import { distanceKm } from "../../web/public/donnees.js"
import { GARES } from "./gares.js"

const MIN = 60000
const H = 60 * MIN
export const VALIDITE_POSITION = 3 * H // au-delà, le chauffeur ne travaille sans doute plus
const AVANT_SORTIE = 35 * MIN
const PAR_PASSAGE = 4 // notifications au plus à la fois ; les suivantes attendent le prochain passage

const simple = (t) => ` ${t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `
const ACCENTS = { acute: "\u0301", grave: "\u0300", circ: "\u0302", cedil: "\u0327", uml: "\u0308" }
const sansHtml = (t) => t.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(n)).replace(/&rsquo;/g, "'")
  .replace(/&([a-z])(acute|grave|circ|cedil|uml);/gi, (_, l, a) => (l + ACCENTS[a.toLowerCase()]).normalize("NFC")).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()

/** Gares concernées : si le texte en cite au moins deux, la partie de la ligne qui les entoure ; sinon toute la ligne. */
function garesTouchees(gares, texte) {
  const t = simple(texte)
  const citees = gares.filter((g) => t.includes(simple(g.nom)))
  if (new Set(citees.map((g) => g.nom)).size < 2) return gares
  const centre = { lat: moyenne(citees.map((g) => g.lat)), lon: moyenne(citees.map((g) => g.lon)) }
  const rayon = Math.max(...citees.map((g) => distanceKm(centre, g))) + 1
  return gares.filter((g) => distanceKm(centre, g) <= rayon)
}
const moyenne = (l) => l.reduce((a, b) => a + b, 0) / l.length

/** Incidents non prévus dont une gare touchée est dans le rayon. Métros et trams : seulement s'ils sont interrompus. */
export function incidentsProches(lignes, position, rayonKm) {
  const proches = []
  for (const l of lignes) {
    const gares = (GARES[/C\d{5}/.exec(l.id)?.[0]] || []).map(([nom, lat, lon]) => ({ nom, lat, lon }))
    for (const i of l.incidents) {
      if (i.prevu || (l.rang >= 2 && !i.bloquant)) continue
      const [gare] = garesTouchees(gares, sansHtml(`${i.titre} ${i.message}`))
        .map((g) => ({ nom: g.nom, km: distanceKm(position, g) })).sort((a, b) => a.km - b.km)
      if (!gare || gare.km > rayonKm) continue
      proches.push({ ligne: l.id, nom: l.nom, id: i.id, bloquant: i.bloquant, titre: sansHtml(i.titre), gare })
      break // le plus grave de la ligne suffit
    }
  }
  return proches.sort((a, b) => b.bloquant - a.bloquant || a.gare.km - b.gare.km)
}

export const sortiesProches = (evenements, position, rayonKm, maintenant) => evenements.filter((e) =>
  e.heureConnue !== false && e.lat && e.capacite >= 1500 && e.fin > maintenant && e.fin - maintenant <= AVANT_SORTIE &&
  distanceKm(position, e) <= rayonKm).sort((a, b) => a.fin - b.fin)

/** Notifications à envoyer, avec les clés de mémoire de chacune (sujets), et mémoire mise à jour. Une même ligne n'est pas répétée, sauf si son état s'aggrave. */
export function choisir({ lignes, evenements, position, rayonKm, maintenant, envoyes }) {
  const memoire = Object.fromEntries(Object.entries(envoyes).filter(([, v]) => maintenant - v.t < 12 * H))
  const notifications = []
  const sujets = []
  const ancienne = maintenant - position.t > 30 * MIN // le chauffeur a pu bouger : on le dit
    ? ` (position de ${new Date(position.t).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).replace(":", " h ")})` : ""
  const nouveaux = incidentsProches(lignes, position, rayonKm).filter((i) => {
    const deja = memoire[i.ligne]
    return !deja || (i.bloquant && !deja.bloquant) || (deja.id !== i.id && maintenant - deja.t > H)
  })
  for (const i of nouveaux) memoire[i.ligne] = { t: +maintenant, id: i.id, bloquant: i.bloquant }
  if (nouveaux.length) sujets.push(nouveaux.map((i) => i.ligne))
  const etat = (i) => `${i.nom} ${i.bloquant ? "interrompu" : "perturbé"}`
  if (nouveaux.length === 1) {
    const [i] = nouveaux
    notifications.push({ titre: `🚆 ${etat(i)}`, texte: `${i.titre.slice(0, 140)}\n${i.gare.nom}, à ${Math.round(i.gare.km)} km de vous${ancienne}`, page: "trafic" })
  } else if (nouveaux.length) {
    notifications.push({
      titre: `🚆 ${nouveaux.length} lignes touchées près de vous`,
      texte: nouveaux.slice(0, 5).map((i) => `${etat(i)} · ${i.gare.nom}, ${Math.round(i.gare.km)} km`).join("\n") + ancienne, page: "trafic",
    })
  }
  for (const e of sortiesProches(evenements, position, rayonKm, maintenant)) {
    const cle = `${e.lieu}|${+e.fin}`
    if (memoire[cle]) continue
    if (notifications.length >= PAR_PASSAGE) break
    memoire[cle] = { t: +maintenant }
    sujets.push([cle])
    notifications.push({
      titre: `${e.type === "sport" ? "🏟️" : e.type === "salon" ? "🏢" : "🎵"} ${e.lieu}`,
      texte: `${e.type === "salon" ? "Fermeture" : "Sortie"} dans ≈ ${Math.max(5, Math.round((e.fin - maintenant) / MIN / 5) * 5)} min · à ${Math.round(distanceKm(position, e))} km${ancienne}\n${e.titre.slice(0, 80)}`,
      page: "agenda",
    })
  }
  return { notifications, memoire, sujets }
}
