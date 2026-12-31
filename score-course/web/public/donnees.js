// Lecture et calcul des données publiques, sans interface : testé par donnees.test.js.

const MIN = 60000
const H = 60 * MIN

// Salles suivies. Capacités approximatives : elles servent à classer les sorties, pas à compter les clients.
// [motif du nom, nom affiché, capacité, type]
const SALLES = [
  [/accor\s*arena|bercy arena/i, "Accor Arena", 20000],
  [/d[ée]fense arena/i, "Paris La Défense Arena", 40000],
  [/stade de france/i, "Stade de France", 80000],
  [/parc des princes/i, "Parc des Princes", 48000],
  [/jean[- ]bouin/i, "Stade Jean-Bouin", 20000],
  [/adidas/i, "Adidas Arena", 8000],
  [/z[ée]nith/i, "Zénith de Paris", 6800],
  [/d[ôo]me de paris/i, "Dôme de Paris", 4600],
  [/seine musicale/i, "La Seine Musicale", 4000],
  [/palais des congr[èe]s/i, "Palais des Congrès", 3700],
  [/grand rex/i, "Le Grand Rex", 2700],
  [/op[ée]ra bastille/i, "Opéra Bastille", 2700],
  [/pleyel/i, "Salle Pleyel", 2500],
  [/philharmonie/i, "Philharmonie de Paris", 2400],
  [/th[ée][âa]tre (musical )?du ch[âa]telet/i, "Théâtre du Châtelet", 2000],
  [/olympia/i, "L'Olympia", 2000],
  [/garnier/i, "Palais Garnier", 1900],
  [/folies berg[èe]re/i, "Folies Bergère", 1700],
  [/bataclan/i, "Le Bataclan", 1700],
  [/casino de paris/i, "Casino de Paris", 1600],
  [/mogador/i, "Théâtre Mogador", 1600],
  [/cigale/i, "La Cigale", 1400],
  [/[ée]lys[ée]e montmartre/i, "Élysée Montmartre", 1400],
  [/trianon/i, "Le Trianon", 1000],
  [/porte de versailles/i, "Paris Expo Porte de Versailles", 20000, "salon"],
  [/villepinte/i, "Parc des Expositions de Villepinte", 30000, "salon"],
  [/bourget/i, "Parc des Expositions du Bourget", 15000, "salon"],
  [/carrousel du louvre/i, "Carrousel du Louvre", 5000, "salon"],
]
const RECHERCHES = [
  "Accor Arena", "Défense Arena", "Stade de France", "Parc des Princes", "Jean Bouin", "Adidas", "Zénith", "Dôme de Paris",
  "Seine Musicale", "Palais des Congrès", "Grand Rex", "Opéra Bastille", "Pleyel", "Philharmonie", "Châtelet", "Olympia",
  "Garnier", "Folies Bergère", "Bataclan", "Casino de Paris", "Mogador", "Cigale", "Elysée Montmartre", "Trianon",
  "Porte de Versailles", "Villepinte", "Bourget", "Carrousel du Louvre",
]
const A_IGNORER = /d[ée]part du parcours|don du sang|espace d'expo|visite guid[ée]e/i
const SPORT = /basket|handball|rugby|football|boxe|judo|hockey|tennis|\bmma\b|\bufc\b|catch|fight/i

const jour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Heure de Paris, où que tourne le code : le serveur d'alertes vit à l'heure universelle. */
const HEURE_PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }) // un seul : le créer est très lent
const heureParis = (d) => (isNaN(d) ? NaN : +HEURE_PARIS.format(d))
function dateParis(an, mois, j, h, min) {
  const utc = Date.UTC(an, mois - 1, j, h, min)
  const ecart = (heureParis(new Date(utc)) - new Date(utc).getUTCHours() + 24) % 24
  const d = new Date(utc - ecart * H)
  return new Date(+d + ((h - heureParis(d) + 36) % 24 - 12) * H) // nuits de changement d'heure
}

// ---------- Événements (OpenAgenda, via Opendatasoft) ----------

export function urlEvenements(maintenant, jours, decalage = 0) {
  const fin = jour(new Date(+maintenant + (jours + 1) * 24 * H))
  const debut = jour(new Date(+maintenant - 6 * H)) // après minuit, les spectacles de la veille finissent encore
  const lieux = RECHERCHES.map((r) => `search(location_name,'${r}')`).join(" or ")
  const parametres = new URLSearchParams({
    where: `location_region='Île-de-France' and lastdate_end>=date'${debut}' and firstdate_begin<=date'${fin}'` +
      ` and not search(location_name,'parcours') and (${lieux})`,
    select: "uid,title_fr,location_name,location_city,location_coordinates,timings",
    order_by: "uid", limit: 100, offset: decalage,
  })
  return `https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records?${parametres}`
}

/** « Le Roi Lion - Saison 6 - Théâtre Mogador, Paris » → « Le Roi Lion » ; un titre tout en majuscules est adouci. */
function titreCourt(titre, salle) {
  const motif = SALLES.find((s) => s[1] === salle)[0]
  const morceaux = titre.split(/\s+[-–—]\s+/)
  const court = morceaux.filter((m, i) => i === 0 || !(motif.test(m) || /^(saison \d|tourn[ée]e|billet|paris\b)/i.test(m))).join(" - ")
  const doux = court === court.toUpperCase() || court === court.toLowerCase()
    ? court.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : court
  return doux.trim()
}

/** Les billetteries mettent presque toujours « + 2 h » par défaut ; un concert du soir finit plutôt 2 h 30 après. */
function sortie(debut, fin, type) {
  const duree = fin - debut
  if (type === "concert" && duree <= 2 * H && heureParis(debut) >= 19) return new Date(+debut + 2.5 * H)
  return duree >= 45 * MIN ? fin : new Date(+debut + 2 * H)
}

export function lireEvenements(lignes, maintenant, jours) {
  const limite = +maintenant + jours * 24 * H
  const vus = new Map()
  for (const l of lignes) {
    const nom = l.location_name || ""
    const salle = SALLES.find((s) => s[0].test(nom))
    if (!salle || !l.title_fr || A_IGNORER.test(nom) || A_IGNORER.test(l.title_fr)) continue
    const [, lieu, capacite, special] = salle
    // Homonymes hors de Paris (Palais des Congrès de Versailles…) : on garde leur nom et une petite capacité.
    const homonyme = lieu === "Palais des Congrès" && !/^paris/i.test(l.location_city || "")
    const type = special || (SPORT.test(l.title_fr) ? "sport" : "concert")
    let seances
    try {
      seances = JSON.parse(l.timings || "[]").map((t) => [new Date(t.begin), new Date(t.end)])
    } catch (e) {
      continue
    }
    if (type === "salon") seances = parJour(seances)
    for (const [debut, fin] of seances) {
      if (!(fin > debut) || +debut > limite) continue
      if (type !== "salon" && fin - debut > 5 * H) continue // exposition ou billet valable toute la journée
      const fini = sortie(debut, fin, type)
      if (fini < maintenant) continue
      const cle = `${homonyme ? nom : lieu}|${+debut}`
      const titre = titreCourt(l.title_fr, lieu)
      const deja = vus.get(cle)
      if (deja && deja.titre.length <= titre.length) continue
      const c = l.location_coordinates
      vus.set(cle, {
        titre, type, lieu: homonyme ? `${nom} (${l.location_city})` : lieu, capacite: homonyme ? 1000 : capacite,
        debut, fin: fini, lat: c && c.lat, lon: c && c.lon,
      })
    }
  }
  return trier([...vus.values()])
}

/** Un salon vend des créneaux : on ne garde que l'ouverture et la fermeture de chaque journée. */
function parJour(seances) {
  const jours = new Map()
  for (const [d, f] of seances) {
    const j = jours.get(jour(d))
    jours.set(jour(d), j ? [new Date(Math.min(j[0], d)), new Date(Math.max(j[1], f))] : [d, f])
  }
  return [...jours.values()]
}

const trier = (evenements) => evenements.sort((a, b) => a.debut - b.debut || b.capacite - a.capacite)

// ---------- Football (openfootball) ----------

export function urlFootball(maintenant) {
  const an = maintenant.getMonth() >= 6 ? maintenant.getFullYear() : maintenant.getFullYear() - 1
  return `https://raw.githubusercontent.com/openfootball/football.json/master/${an}-${String(an + 1).slice(2)}/fr.1.json`
}

const STADES = {
  "Paris Saint-Germain FC": { lieu: "Parc des Princes", capacite: 48000, lat: 48.8414, lon: 2.253 },
  "Paris FC": { lieu: "Stade Jean-Bouin", capacite: 20000, lat: 48.843, lon: 2.2529 },
}

export function lireFootball(donnees, maintenant, jours) {
  const resultat = []
  for (const m of donnees.matches || []) {
    const stade = STADES[m.team1]
    if (!stade) continue
    const heureConnue = /^\d\d:\d\d$/.test(m.time || "")
    const debut = dateParis(...m.date.split("-"), ...(heureConnue ? m.time : "20:00").split(":").map(Number))
    const fin = new Date(+debut + 115 * MIN)
    const encore = heureConnue ? fin >= maintenant : m.date >= jour(maintenant)
    if (!encore || +debut > +maintenant + jours * 24 * H) continue
    const court = (e) => e.replace(/\s+(FC|AC|29|1901)$/, "").replace("Paris Saint-Germain", "PSG")
    resultat.push({
      titre: `${m.team1 === "Paris FC" ? "Paris FC" : "PSG"} – ${court(m.team2)}`, type: "sport", ...stade, debut, fin, heureConnue,
    })
  }
  return trier(resultat)
}

// ---------- Affluence (estimation) ----------

// Niveau habituel de 0 à 10, heure par heure. Hypothèses tirées des pointes connues, pas des mesures.
const SEMAINE = [2, 1, 1, 1, 2, 4, 5, 8, 9, 7, 5, 5, 6, 5, 5, 6, 7, 9, 9, 8, 6, 5, 5, 3]
const VENDREDI = [2, 1, 1, 1, 2, 4, 5, 8, 9, 7, 5, 5, 6, 6, 6, 7, 8, 9, 10, 9, 8, 7, 8, 8]
const SAMEDI = [8, 7, 6, 5, 4, 4, 3, 3, 4, 5, 6, 6, 6, 6, 6, 7, 7, 8, 9, 9, 8, 7, 8, 9]
const DIMANCHE = [9, 8, 6, 5, 4, 4, 3, 3, 4, 5, 6, 6, 6, 6, 6, 7, 8, 9, 8, 7, 6, 5, 4, 3]
const PROFILS = [DIMANCHE, SEMAINE, SEMAINE, SEMAINE, SEMAINE, VENDREDI, SAMEDI]
const NOUVEL_AN = [10, 10, 10, 9, 8, 6, ...DIMANCHE.slice(6)]
function profil(d) {
  const date = `${d.getDate()}/${d.getMonth() + 1}`
  return date === "31/12" ? SAMEDI : date === "1/1" ? NOUVEL_AN : PROFILS[d.getDay()]
}

/** 24 heures à partir de maintenant : niveau habituel, plus les sorties de salles de l'heure. */
export function affluence(evenements, maintenant) {
  const depart = new Date(maintenant)
  depart.setMinutes(0, 0, 0)
  const heures = Array.from({ length: 24 }, (_, i) => {
    const debut = new Date(+depart + i * H)
    const sorties = evenements.filter((e) => e.heureConnue !== false && e.fin >= debut && +e.fin < +debut + H)
    const bonus = sorties.reduce((s, e) => s + e.capacite, 0) / 8000
    return { debut, niveau: profil(debut)[debut.getHours()] + Math.min(5, bonus), sorties }
  })
  const pic = heures.reduce((a, b) => (b.niveau > a.niveau ? b : a))
  return { heures, pic }
}

export const libelleAffluence = (n) => (n >= 9 ? "Très forte affluence" : n >= 7 ? "Forte affluence" : n >= 5 ? "Affluence moyenne" : "Calme")

// ---------- Carburant (data.economie.gouv.fr) ----------

export const CARBURANTS = { e10: "SP95-E10", sp98: "SP98", gazole: "Gazole", e85: "E85", gplc: "GPL" }

export function urlCarburant(carburant, lat, lon, rayonKm = 10) {
  const parametres = new URLSearchParams({
    where: `within_distance(geom, geom'POINT(${lon} ${lat})', ${rayonKm}km) and ${carburant}_prix is not null`,
    select: `id,adresse,ville,cp,geom,${carburant}_prix as prix,${carburant}_maj as maj`,
    order_by: `${carburant}_prix`, limit: 60,
  })
  return `https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records?${parametres}`
}

export function distanceKm(a, b) {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

export function lireStations(lignes, position, maintenant) {
  return lignes
    .filter((l) => l.geom && l.prix > 0.3 && maintenant - new Date(l.maj) < 7 * 24 * H) // prix trop vieux : écarté
    .map((l) => ({
      adresse: l.adresse, ville: `${l.cp} ${l.ville}`, prix: l.prix, maj: new Date(l.maj),
      lat: l.geom.lat, lon: l.geom.lon, km: distanceKm(position, l.geom),
    }))
    .sort((a, b) => a.prix - b.prix || a.km - b.km)
}

/** Coût d'un plein de 40 L, aller-retour jusqu'à la station compris. */
export const classerStations = (stations, coutParKm) => {
  const cout = (s) => 40 * s.prix + 2 * s.km * coutParKm
  return [...stations].sort((a, b) => cout(a) - cout(b))
}

// ---------- Perturbations (Île-de-France Mobilités, PRIM) ----------

export const URL_PERTURBATIONS = "https://prim.iledefrance-mobilites.fr/marketplace/disruptions_bulk/disruptions/v2"
const MODES = { RapidTransit: ["RER", 0], LocalTrain: ["Train", 1], Metro: ["Métro", 2], Tramway: ["Tram", 3] }
const GRAVITES = { BLOQUANTE: 0, PERTURBEE: 1 }

/** « 20261224T153000 » → Date, à l'heure locale. */
function dateCompacte(t) {
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/.exec(t || "")
  return m ? dateParis(m[1], m[2], m[3], +m[4], +m[5]) : null
}

/** Service réduit des vacances, travaux : connu d'avance, donc pas un incident du moment. */
function estPrevu(d) {
  if (d.cause === "TRAVAUX") return true
  if (d.severity === "BLOQUANTE") return false
  const bornes = (d.applicationPeriods || []).flatMap((p) => [dateCompacte(p.begin), dateCompacte(p.end)]).filter(Boolean)
  return /adaptation|\bdu \d{1,2}[ /].*\bau \d/i.test(d.title || "") || Math.max(...bornes) - Math.min(...bornes) > 48 * H
}

/** « Ligne H : adaptation… » → « Adaptation… » : le nom de la ligne est affiché à côté. */
function sansNomDeLigne(titre, nom) {
  const exact = String(nom).replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")
  const court = titre.replace(new RegExp(`^(ligne|rer|train|m[ée]tro|tram)\\s+${exact}(?![\\p{L}\\p{N}])\\s*[:–-]?\\s*`, "iu"), "")
  return court ? court[0].toUpperCase() + court.slice(1) : titre
}

/** Une entrée par ligne touchée en ce moment, la plus grave d'abord. Les simples informations sont ignorées. */
export function lirePerturbations(donnees, maintenant) {
  const parId = new Map((donnees.disruptions || []).map((d) => [d.id, d]))
  const enCours = (d) => (d.applicationPeriods || []).some((p) => {
    const debut = dateCompacte(p.begin)
    const fin = dateCompacte(p.end)
    return (!debut || debut <= maintenant) && (!fin || fin >= maintenant)
  })
  const lignes = []
  for (const l of donnees.lines || []) {
    const mode = MODES[l.mode]
    if (!mode) continue
    const ids = new Set((l.impactedObjects || []).flatMap((o) => o.disruptionIds || []))
    const incidents = [...ids].map((id) => parId.get(id)).filter((d) => d && d.severity in GRAVITES && enCours(d))
      .map((d) => ({
        id: d.id, titre: sansNomDeLigne(d.title || "Perturbation", l.shortName || l.name), message: d.message || d.shortMessage || "",
        bloquant: d.severity === "BLOQUANTE", prevu: estPrevu(d),
      }))
      .sort((a, b) => a.prevu - b.prevu || b.bloquant - a.bloquant)
    if (incidents.length) {
      lignes.push({ id: l.id, nom: `${mode[0]} ${l.shortName || l.name}`, rang: mode[1], incidents })
    }
  }
  const poids = (l) => (l.incidents[0].prevu ? 2 : 0) + (l.incidents[0].bloquant ? 0 : 1)
  return lignes.sort((a, b) => poids(a) - poids(b) || a.rang - b.rang || a.nom.localeCompare(b.nom, "fr", { numeric: true }))
}

// ---------- Trains : arrivées en gare (SNCF, horaires en direct) ----------

export const URL_TRAINS = "https://proxy.transport.data.gouv.fr/resource/sncf-gtfs-rt-trip-updates"
export const GARES_TRAINS = {
  87686006: ["Gare de Lyon", 48.8443, 2.3735], 87271007: ["Gare du Nord", 48.8809, 2.3553], 87113001: ["Gare de l'Est", 48.8768, 2.3592],
  87391003: ["Montparnasse", 48.8412, 2.3205], 87384008: ["Saint-Lazare", 48.8763, 2.3254], 87547000: ["Austerlitz", 48.8424, 2.365], 87686667: ["Bercy", 48.8391, 2.3829],
  87393702: ["Massy TGV", 48.7257, 2.2614], 87271494: ["CDG 2 TGV", 49.0041, 2.5711], 87111849: ["Marne-la-Vallée TGV", 48.8704, 2.7826],
}
/** Grandes lignes seulement : leurs voyageurs ont des bagages, et arrivent tous ensemble. */
const GRANDES_LIGNES = /^(TGV INOUI|OUIGO|INTERCITES|INTERCITES de nuit|ICE|Lyria|Train)$/

/** Lecture minimale du format protobuf : liste de [numéro, valeur], valeur = nombre ou octets. */
function champs(octets) {
  const lus = []
  let i = 0
  const entier = () => {
    let r = 0
    for (let poids = 1; ; poids *= 128) {
      if (i >= octets.length) throw new Error("données coupées")
      const o = octets[i++]
      r += (o & 127) * poids
      if (o < 128) return r
    }
  }
  while (i < octets.length) {
    const cle = entier()
    const genre = cle & 7
    const taille = genre === 2 ? entier() : { 1: 8, 5: 4 }[genre]
    if (genre === 0) lus.push([cle >> 3, entier()])
    else if (taille === undefined || i + taille > octets.length) throw new Error("données coupées ou format inconnu")
    else lus.push([cle >> 3, octets.subarray(i, (i += taille))])
  }
  return lus
}
const un = (message, numero) => message.find(([n]) => n === numero)?.[1]
const tous = (message, numero) => message.filter(([n]) => n === numero).map(([, v]) => v)

/** Arrivées des deux prochaines heures : { gare, lat, lon, train, heure, retard (min), nombre }. */
export function lireTrains(octets, maintenant) {
  const texte = new TextDecoder()
  const arrivees = new Map()
  for (const entite of tous(champs(octets), 2)) {
    const course = un(champs(entite), 3)
    if (!course) continue
    const trajet = champs(course)
    if (un(champs(un(trajet, 1)), 4) === 3) continue // supprimé
    tous(trajet, 2).map(champs).forEach((arret, rang) => {
      const [, train, code] = /^StopPoint:OCE(.*)-(\d{8})$/.exec(texte.decode(un(arret, 4) || new Uint8Array())) || []
      const gare = GARES_TRAINS[code]
      if (!gare || !rang || !GRANDES_LIGNES.test(train) || un(arret, 5) === 1 || !un(arret, 2)) return // 1 : arrêt supprimé
      const arrivee = champs(un(arret, 2))
      const heure = new Date((un(arrivee, 2) || 0) * 1000)
      if (heure < maintenant || heure - maintenant > 2 * 36e5) return
      const retard = un(arrivee, 1) || 0
      const cle = `${code} ${+heure} ${train}`
      const deja = arrivees.get(cle)
      if (deja) deja.nombre++
      else arrivees.set(cle, { gare: gare[0], lat: gare[1], lon: gare[2], train: train.replace("INTERCITES", "Intercités").replace("OUIGO", "Ouigo").replace("INOUI", "").trim(), heure, retard: retard < 86400 ? Math.round(retard / 60) : 0, nombre: 1 })
    })
  }
  return [...arrivees.values()].sort((a, b) => a.heure - b.heure || a.gare.localeCompare(b.gare, "fr"))
}
