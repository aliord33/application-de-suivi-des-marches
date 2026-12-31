// Score Course : script pour l'appli Scriptable, lancé par un raccourci.
// Reçoit le texte de la capture d'écran, renvoie le texte de la notification.
// Avec le texte « chrono » (second raccourci, triple tap) : montée puis dépose du client, pour mesurer la vraie durée.
// Avec le texte « position » : envoie seulement la position (action à placer après la notification).
// Lancé à la main dans Scriptable, il affiche le bilan et permet de saisir plusieurs durées réelles.
// Explication des calculs et sources : score-course/CALCULS.md

// ----- Vos réglages -----
const REGLAGES = {
  coutParKm: 0.15,           // énergie + entretien + pneus : 0,14 à 0,20 en thermique, 0,09 à 0,12 en électrique
  cotisations: 0,            // en % du prix ; 21,7 pour un micro-entrepreneur qui veut voir son vrai net
  commission: 25,            // en %, ignorée si Uber affiche « Montant net de frais »
  margeMinutes: 3,           // arrêt, montée et descente du client
  attenteMinutes: 7.5,       // attente habituelle entre deux offres ; plus elle est longue, moins il faut refuser
  objectifHeure: 30,         // votre objectif personnel (⭐️), sur le temps total
  objectifMinute: 1,         // et par minute de trajet client ; le plus exigeant des deux
  correctionDuree: 1,        // 1,2 si vos trajets durent 20 % de plus que l'estimation, 0,9 si 10 % de moins
}
// ------------------------

// Référence du marché : moyennes Uber 2025 (ARPE) et 6 min d'approche.
const MARCHE = { prix: 17.3, trajetMin: 21.8, approcheMin: 6, km: 12 }
const POIDS_MARCHE = 20      // la référence nationale pèse comme 20 offres face aux vôtres
const POIDS_AUTRE_MOMENT = 0.1 // une offre de nuit renseigne peu sur la pointe
// Apprentissage des durées, en nombre de courses : plus haut = plus prudent. Voir CALCULS.md.
const PRUDENCE = { general: 1.5, moment: 4, zone: 4 }
const ECART_MAX = 0.45       // une course ne s'écarte pas de plus de ×1,57 (e^0,45) de vos courses habituelles
const REFERENCE_MIN = 15     // €/h : jamais de vert en dessous, même si toutes les offres sont mauvaises
const VERT = 1.1             // 10 % au-dessus de la référence
const ORANGE = 0.9
const LARGEUR_BARRE = 10      // carrés de couleur en haut de la notification
const MINUTES_PAR_ARRET = 3   // détour et attente à chaque arrêt demandé par le client

// km/h selon le moment, calés sur 76 durées moyennes publiées par Uber et sur TomTom : voir CALCULS.md.
const VITESSES = {
  pointe: { paris: 9.5, banlieue: 15.5, route: 48 },
  jour: { paris: 11, banlieue: 18.5, route: 59 },
  nuit: { paris: 15, banlieue: 24, route: 75 },
}
const KM_VILLE = { paris: 3, banlieue: 2.5 } // roulés en ville à chaque bout du trajet
// Non sourcé : ajouté car le chauffeur a mesuré 33 à 36 min pour 26 affichées (30/12/2026). Remettre 1 pour l'enlever.
const AJUSTEMENT_CHAUFFEUR = 1.1 // sauf la nuit

const AUTOROUTE = 95        // au-delà de 35 km de route

const DUREE = /(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km/gi
const TRAJET = /(?:course|trajet)\s+de\s+(\d+(?:[.,]\d+)?)\s*km/gi
const ARRETS = /^\s*(\d)\s*arr[êe]ts?\s*$/im                // « 1 arrêt »
const DUREE_MINI = /course\s+longue\D{0,5}(\d+)\s*min/i // « Course longue (+45 min) »
const PRIX = /(\d+(?:[.,]\d{1,2})?)\s*€(?!\s*\/)/g
const ILE_DE_FRANCE = ["75", "77", "78", "91", "92", "93", "94", "95"]
const GRANDE_COURONNE = ["77", "78", "91", "95"]

const nombre = (texte) => parseFloat(texte.replace(",", "."))
/** Arrondi au plus proche, la moitié vers le haut (13,975 → 13,98), comme dans l'appli. */
const virgule = (n, decimales) => {
  const unite = 10 ** decimales
  return (Math.floor(n * unite + 0.5 + 1e-7) / unite).toFixed(decimales).replace(".", ",")
}

// ---------- Lecture ----------

/** Uber affiche toujours les centimes : « 1704 € » est un « 17,04 € » dont la virgule n'a pas été lue. */
const lirePrix = (texte) => (/^\d{3,}$/.test(texte) ? Number(texte) / 100 : nombre(texte))

/** De même, « 9 min (21 km) » est une approche de 2.1 km : personne ne roule à 140 km/h en ville. */
function lireKmApproche(texte, minutes) {
  const km = nombre(texte)
  return /^\d+$/.test(texte) && km > (70 * minutes) / 60 ? km / 10 : km
}

/** Département de la première adresse du texte, ou null. */
function departement(texte) {
  const code = texte.match(/\b(\d{2})\d{3}\b/)
  return code ? code[1] : null
}

/**
 * Adresse à chercher sur la carte : les lignes jusqu'au code postal, sans le numéro de rue
 * (inutile pour une durée, et c'est autant de moins à envoyer). null sans code postal lisible.
 */
function lireAdresse(texte) {
  const lignes = texte.split("\n").map((l) => l.trim()).filter((l) => /\p{L}/u.test(l) || /\b\d{5}\b/.test(l))
  const fin = lignes.findIndex((l) => /\b\d{5}\b/.test(l))
  if (fin < 0) return null
  return lignes.slice(Math.max(0, fin - 1), fin + 1).join(" ").replace(/^\d{1,4}\s*(?:bis|ter|quater)?\b[\s,]*/i, "")
}

function lireOffre(brut) {
  // On retire nos propres notifications, si l'une d'elles est encore à l'écran.
  const texte = brut.split("\n").filter((l) => !/€\s*\/\s*h|€\s*net\b(?!\s+de)/i.test(l)).join("\n")
  const durees = [...texte.matchAll(DUREE)]
  const sansDuree = [...texte.matchAll(TRAJET)].pop()
  const trajet = sansDuree || durees[1]
  if (!trajet) return null

  // Le prix de l'offre est le dernier au-dessus du trajet, hors suppléments (« +4,18 € inclus »).
  const prix = [...texte.matchAll(PRIX)]
    .filter((p) => p.index < trajet.index && !/\+\s*$/.test(texte.slice(0, p.index))).pop()
  if (!prix) return null
  const approche = durees.filter((d) => d.index > prix.index && d.index < trajet.index).pop()
  if (!approche) return null

  const minutes = (d) => (d[1] ? Number(d[1]) * 60 : 0) + Number(d[2])
  const arrivee = texte.slice(trajet.index + trajet[0].length)
  return {
    prix: lirePrix(prix[1]),
    approche: { min: minutes(approche), km: lireKmApproche(approche[3], minutes(approche)) },
    trajet: sansDuree ? { min: null, km: nombre(sansDuree[1]) } : { min: minutes(trajet), km: nombre(trajet[3]) },
    arrets: Number((texte.match(ARRETS) || [0, 0])[1]),
    dureeMini: Number((texte.match(DUREE_MINI) || [0, 0])[1]),
    netDeFrais: /net\s+de\s+frais/i.test(texte),
    depart: departement(texte.slice(approche.index + approche[0].length, trajet.index)),
    arrivee: departement(arrivee),
    adresses: { depart: lireAdresse(texte.slice(approche.index + approche[0].length, trajet.index)), arrivee: lireAdresse(arrivee) },
    versAeroport: /a[ée]roport|\bCDG\b|\bORY\b/i.test(arrivee),
  }
}

/** Une virgule perdue par la reconnaissance de texte donne des valeurs impossibles. */
function estDouteuse(offre) {
  const parKm = offre.prix / (offre.approche.km + offre.trajet.km)
  return !(parKm >= 0.3 && parKm <= 20) || offre.prix > 500 || offre.approche.min > 60
}

// ---------- Calcul ----------

function moment(date) {
  const h = date.getHours()
  if (h >= 21 || h < 6) return "nuit"
  const semaine = date.getDay() >= 1 && date.getDay() <= 5
  return semaine && ((h >= 7 && h < 10) || (h >= 16 && h < 20)) ? "pointe" : "jour"
}

/** Durée du trajet en minutes : départ et arrivée en ville, le reste sur route. */
function estimerTrajet(offre, date, reglages) {
  const vitesses = VITESSES[moment(date)]
  const ajustement = moment(date) === "nuit" ? 1 : AJUSTEMENT_CHAUFFEUR
  const zone = (departement) => (departement === "75" ? "paris" : "banlieue")
  const depart = zone(offre.depart)
  const arrivee = zone(offre.arrivee)
  const { km } = offre.trajet
  const partVille = Math.min(1, km / (KM_VILLE[depart] + KM_VILLE[arrivee])) // trajet court : tout en ville
  const kmDepart = KM_VILLE[depart] * partVille
  const kmArrivee = KM_VILLE[arrivee] * partVille
  const kmRoute = Math.max(0, km - kmDepart - kmArrivee)

  // L'approche affichée par Uber tient compte du trafic du moment : elle corrige la vitesse au départ.
  let vitesseDepart = vitesses[depart]
  if (offre.approche.km >= 0.5 && offre.approche.min >= 2) {
    const observee = Math.min(35, Math.max(8, (60 * offre.approche.km) / offre.approche.min))
    vitesseDepart = (vitesseDepart + observee) / 2
  }
  const heures = kmDepart / vitesseDepart + kmArrivee / vitesses[arrivee] +
    Math.min(kmRoute, 35) / vitesses.route + Math.max(0, kmRoute - 35) / AUTOROUTE
  const minutes = (heures * 60 * ajustement + offre.arrets * MINUTES_PAR_ARRET) * reglages.correctionDuree
  return Math.max(offre.dureeMini, Math.round(minutes))
}

/** Kilomètres à vide probables pour retrouver des clients après la dépose. */
function kmRetour(offre) {
  if (!offre.arrivee || offre.versAeroport) return 0
  const partDIleDeFrance = ILE_DE_FRANCE.includes(offre.depart)
  if (partDIleDeFrance && !ILE_DE_FRANCE.includes(offre.arrivee)) return offre.trajet.km * 0.7
  // Vers la grande couronne la demande est plus rare, sauf si la course y reste.
  if (GRANDE_COURONNE.includes(offre.arrivee) && partDIleDeFrance && !GRANDE_COURONNE.includes(offre.depart)) return 5
  return 0
}

function evaluer(offre, reglages, date) {
  const estime = offre.trajet.min === null
  const minTrajet = estime ? estimerTrajet(offre, date, reglages) : offre.trajet.min
  const retour = kmRetour(offre)
  const km = offre.approche.km + offre.trajet.km + retour
  const min = offre.approche.min + minTrajet + reglages.margeMinutes +
    Math.round(60 * (Math.min(retour, 35) / VITESSES[moment(date)].route + Math.max(0, retour - 35) / AUTOROUTE))
  const verse = offre.prix * (offre.netDeFrais ? 1 : 1 - reglages.commission / 100)
  const net = verse * (1 - reglages.cotisations / 100) - km * reglages.coutParKm
  const objectif = Math.max((reglages.objectifHeure * min) / 60, reglages.objectifMinute * minTrajet)
  // Comme sur les autres applis de chauffeurs : prix versé par km, approche comprise.
  const parKm = verse / (offre.approche.km + offre.trajet.km)
  return { net, parKm, km, min, minTrajet, estime, retour, tauxHoraire: min > 0 ? net / (min / 60) : 0, objectifAtteint: net >= objectif }
}

// ---------- Référence du marché ----------

function referenceNationale(reglages) {
  const net = MARCHE.prix * (1 - reglages.cotisations / 100) - MARCHE.km * reglages.coutParKm
  return net / ((MARCHE.approcheMin + MARCHE.trajetMin + reglages.attenteMinutes) / 60)
}

/**
 * Gain horaire maximal, attente comprise, face à ces offres. Une course vaut la peine si elle rapporte
 * plus que ce taux pendant qu'elle vous occupe ; sinon, mieux vaut attendre la suivante.
 * C'est le r tel que : moyenne(max(0, net - r × durée)) = r × attente.
 */
function meilleurTaux(offres, attenteMin) {
  const poids = offres.reduce((s, o) => s + o.poids, 0)
  let bas = 0
  let haut = 200
  for (let i = 0; i < 50; i++) {
    const r = (bas + haut) / 2
    const surplus = offres.reduce((s, o) => s + o.poids * Math.max(0, o.net - (r * o.min) / 60), 0) / poids
    if (surplus > (r * attenteMin) / 60) bas = r
    else haut = r
  }
  return bas
}

/** Part de la moyenne nationale, puis se cale sur les offres reçues, surtout au même moment de la journée. */
function reference(offres, reglages, date) {
  const nationale = referenceNationale(reglages)
  if (!offres.length) return nationale
  const maintenant = moment(date)
  const pesees = offres.map((o) => ({ ...o, poids: moment(new Date(o.t)) === maintenant ? 1 : POIDS_AUTRE_MOMENT }))
  const poids = pesees.reduce((s, o) => s + o.poids, 0)
  const vecue = meilleurTaux(pesees, reglages.attenteMinutes)
  const melange = (POIDS_MARCHE * nationale + poids * vecue) / (POIDS_MARCHE + poids)
  return Math.max(REFERENCE_MIN, melange)
}

// ---------- Apprentissage des durées (client à bord) ----------

/** Type de trajet, pour apprendre séparément. Pas d'adresse : seulement cette étiquette est gardée. */
const typeZone = (offre) => (offre.trajet.km > 15 ? "route" : offre.depart === "75" ? "paris" : "banlieue")

/**
 * Repère de version : durée que la formule du jour donne à un trajet type de même longueur, sans l'approche.
 * Mémorisé avec l'offre, il permet de convertir l'ancien apprentissage quand la formule change.
 */
function dureeTemoin({ t, km, zone }) {
  const type = { approche: { min: 0, km: 0 }, trajet: { min: null, km }, arrets: 0, dureeMini: 0, depart: zone === "paris" ? "75" : "94", arrivee: "94" }
  return estimerTrajet(type, new Date(t), { ...REGLAGES, correctionDuree: 100 }) / 100 // ×100 : évite l'arrondi à la minute
}

/** Le même repère avec la toute première formule (décembre 2026), pour les offres mémorisées sans `temoin`. Ne pas modifier. */
function premierTemoin({ t, km }) {
  const [ville, route] = { pointe: [17, 40], jour: [22, 55], nuit: [28, 70] }[moment(new Date(t))]
  const kmVille = Math.min(km, 5)
  return 60 * (kmVille / ville + Math.min(km - kmVille, 35) / route + Math.max(0, km - kmVille - 35) / 95)
}

/** Durée estimée d'une offre mémorisée, avant correction, ramenée à la formule actuelle. */
const brutActuel = (o) => (o.km > 0 ? (o.brut * dureeTemoin(o)) / (o.temoin || premierTemoin(o)) : o.brut)

/**
 * Rapport entre vos durées réelles et les durées estimées ; `depart` (réglage correctionDuree) tant que rien n'est saisi.
 * Trois étages : toutes vos courses, puis l'écart propre au moment, puis celui du type de trajet.
 */
function correctionApprise(offres, contexte = {}, depart = 1) {
  const courses = offres.filter((o) => o.reel && o.brut).map((o) => ({
    general: true, moment: moment(new Date(o.t)), zone: o.zone,
    poids: o.approx ? 0.5 : 1, ecart: Math.log(o.reel / (brutActuel(o) * depart)),
  })).filter((c) => Math.abs(c.ecart) < 1.1) // au-delà de 3 fois plus ou moins : faute de frappe ou chrono oublié

  // Valeurs aberrantes ramenées près de la médiane ; les deux zéros la retiennent tant qu'il y a peu de courses.
  const tri = [0, 0, ...courses.map((c) => c.ecart)].sort((a, b) => a - b)
  const mediane = (tri[(tri.length - 1) >> 1] + tri[tri.length >> 1]) / 2
  for (const c of courses) c.ecart = Math.min(mediane + ECART_MAX, Math.max(mediane - ECART_MAX, c.ecart))

  let total = 0
  for (const [etage, prudence] of Object.entries(PRUDENCE)) {
    const effets = {}
    for (const c of courses) {
      const e = (effets[c[etage]] ||= { somme: 0, poids: prudence })
      e.somme += c.poids * c.ecart
      e.poids += c.poids
    }
    const effet = (cle) => (cle && effets[cle] ? effets[cle].somme / effets[cle].poids : 0)
    for (const c of courses) c.ecart -= effet(c[etage])
    total += effet({ general: true, ...contexte }[etage])
  }
  return Math.min(2, Math.max(0.5, depart * Math.exp(total)))
}

const contexteDe = (o) => ({ moment: moment(new Date(o.t)), zone: o.zone })

/** Offres passées avec la durée qu'on leur donnerait aujourd'hui : sinon le marché paraîtrait meilleur qu'il n'est. */
function rejuger(offres, reglages) {
  const corrections = {}
  return offres.map((o) => {
    if (!o.brut) return o
    const c = contexteDe(o)
    const correction = (corrections[c.moment + c.zone] ||= correctionApprise(offres, c, reglages.correctionDuree))
    return { ...o, min: o.min + Math.round(brutActuel(o) * correction) - (o.trajet || o.brut) }
  })
}

/**
 * Un geste à la montée du client, un autre à la dépose. Les oublis se rattrapent :
 * - montée oubliée : à la dépose, on part de l'heure de l'offre et on retire l'approche (`approx`, compte moitié moins) ;
 * - dépose oubliée : la course est abandonnée au bout du double du temps prévu.
 */
function chrono(offres, date = new Date(), reglages = REGLAGES) {
  const t = date.getTime()
  const prevu = (o) => brutActuel(o) * correctionApprise(offres, contexteDe(o), reglages.correctionDuree)
  const remplacer = (o, ajout) => offres.map((x) => (x === o ? { ...o, ...ajout } : x))
  const finir = (o, minutes, approx) => {
    const reel = Math.max(1, Math.round(minutes))
    const suite = remplacer(o, { reel, fin: t, ...(approx && { approx }) })
    return {
      offres: suite,
      message: `🏁 ${approx ? "≈ " : ""}${reel} min client à bord (prévu ${o.trajet || o.brut})\n` +
        `Vos trajets : ${Math.round(100 * correctionApprise(suite, contexteDe(o), reglages.correctionDuree))} % de l'estimation`,
    }
  }

  const enCours = offres.filter((o) => o.bord && !o.reel).pop()
  if (enCours) {
    const minutes = (t - enCours.bord) / 60000
    if (minutes < 1) return { offres, message: "⏱ Client à bord" } // geste répété
    if (minutes >= prevu(enCours) * 0.5 && minutes <= prevu(enCours) * 2) return finir(enCours, minutes, false)
  }

  const derniere = offres[offres.length - 1]
  const rien = { offres, message: "⏱ Aucune course en cours\nDouble tap sur l'offre d'abord" }
  if (!derniere || !derniere.brut || derniere.reel) return rien
  const approche = (derniere.approche ?? MARCHE.approcheMin) + reglages.margeMinutes
  // Course enchaînée : son approche commence à la dépose précédente.
  const minutes = (t - Math.max(derniere.t, ...offres.map((o) => o.fin || 0))) / 60000
  if (minutes > (approche + prevu(derniere)) * 2) return rien
  if (!derniere.bord && minutes > approche + prevu(derniere) * 0.6) return finir(derniere, minutes - approche, true)
  return { offres: remplacer(derniere, { bord: t }), message: "⏱ Client à bord\nRefaites le geste à la dépose" }
}

// ---------- Durée réelle avec trafic (facultatif, TomTom) ----------

const TRAFIC = "score-course-trafic" // la clé TomTom est dans le trousseau de l'iPhone, jamais dans ce fichier
const DELAI_TRAFIC = 2.5     // secondes ; au-delà, l'estimation s'affiche

/**
 * Minutes en voiture avec le trafic du moment, ou null si l'itinéraire n'est pas fiable.
 * `lire` reçoit une adresse web et renvoie le JSON. Uber donne les km : un itinéraire trop
 * différent veut dire qu'une adresse a été mal lue ou mal trouvée.
 */
async function minutesAvecTrafic({ depart, arrivee }, km, cle, lire) {
  if (!depart || !arrivee) return null
  const fin = `key=${encodeURIComponent(cle)}`
  const chercher = async (adresse) => {
    const { results } = await lire(`https://api.tomtom.com/search/2/geocode/${encodeURIComponent(adresse)}.json?countrySet=FR&limit=1&${fin}`)
    return `${results[0].position.lat},${results[0].position.lon}`
  }
  const points = await Promise.all([chercher(depart), chercher(arrivee)])
  const { routes } = await lire(`https://api.tomtom.com/routing/1/calculateRoute/${points.join(":")}/json?traffic=true&routeType=fastest&travelMode=car&${fin}`)
  const { travelTimeInSeconds, lengthInMeters } = routes[0].summary
  if (km && Math.abs(lengthInMeters / 1000 - km) > Math.max(1.5, km * 0.25)) return null
  return travelTimeInSeconds > 0 ? Math.max(1, Math.round(travelTimeInSeconds / 60)) : null
}

// ---------- Résultat ----------

/** `minutesTrafic` : durée réelle du trajet client, si elle a pu être obtenue ; elle remplace l'estimation. */
function analyser(texte, { date = new Date(), offres = [], reglages = REGLAGES, minutesTrafic = null } = {}) {
  const offre = lireOffre(texte || "")
  if (!offre) return { message: "⚪️ Offre non lue, recommencez" }
  if (estDouteuse(offre)) return { message: "⚪️ Lecture douteuse, vérifiez l'offre" }

  const zone = typeZone(offre)
  const correction = correctionApprise(offres, { moment: moment(date), zone }, reglages.correctionDuree)
  const estimation = evaluer(offre, { ...reglages, correctionDuree: correction }, date)
  const minutes = minutesTrafic && Math.max(offre.dureeMini, minutesTrafic + offre.arrets * MINUTES_PAR_ARRET)
  const s = estimation.estime && minutes ? evaluer({ ...offre, trajet: { ...offre.trajet, min: minutes } }, reglages, date) : estimation
  const ref = reference(rejuger(offres, reglages), reglages, date)
  const rapport = s.tauxHoraire / ref
  const pastille = s.net <= 0 || rapport < ORANGE ? "🟥" : rapport < VERT ? "🟧" : "🟩"
  return {
    // Minutes affichées : client à bord seulement. Le €/h compte aussi l'approche, la marge et le retour à vide.
    message: `${pastille.repeat(LARGEUR_BARRE)}${s.objectifAtteint ? "⭐️" : ""}\n` +
      `${virgule(s.parKm, 2)} €/km | ${s.estime ? "≈ " : ""}${s.minTrajet} min | ${Math.round(s.tauxHoraire)} €/h`,
    pastille,
    // Ni adresse ni texte de l'offre : seulement les chiffres utiles, et le département de départ.
    memo: {
      t: date.getTime(), prix: offre.prix, km: offre.trajet.km, net: s.net, min: s.min,
      brut: estimation.estime ? Math.max(offre.dureeMini, Math.round(estimation.minTrajet / correction)) : null, // durée estimée avant correction
      trajet: s.minTrajet, approche: offre.approche.min, zone, dep: offre.depart,
      temoin: dureeTemoin({ t: date.getTime(), km: offre.trajet.km, zone }),
    },
  }
}

/** Ajoute une offre à la mémoire, sauf si c'est la même relue dans les 2 minutes. */
function memoriser(offres, memo) {
  const dejaVue = offres.some((o) => o.prix === memo.prix && o.km === memo.km && memo.t - o.t < 120000)
  const unMois = memo.t - 30 * 24 * 3600 * 1000
  // Les 200 dernières offres, et toutes les courses mesurées du mois : elles sont plus rares et plus utiles.
  return (dejaVue ? offres : [...offres, memo]).filter((o) => o.t > unMois).filter((o, i, l) => o.reel || i >= l.length - 200)
}

/** Offres enregistrées ; toute entrée abîmée est écartée, pour ne jamais bloquer le résultat. */
function lireMemoire(json) {
  try {
    const lues = JSON.parse(json)
    return Array.isArray(lues) ? lues.filter((o) => o && [o.t, o.net, o.min].every(Number.isFinite)) : []
  } catch (e) {
    return [] // Mémoire illisible : on repart de la référence nationale.
  }
}

// ---------- Scriptable ----------

const heure = (o) => new Date(o.t).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })
const etiquette = (o) => `${heure(o)} · ${virgule(o.prix, 2)} € · ${virgule(o.km, 1)} km`

const DEPARTEMENTS = { 75: "Paris", 77: "Seine-et-Marne", 78: "Yvelines", 91: "Essonne", 92: "Hauts-de-Seine", 93: "Seine-Saint-Denis", 94: "Val-de-Marne", 95: "Val-d'Oise" }
const ASSEZ = 5 // offres pour qu'une moyenne veuille dire quelque chose

/** Net par heure des offres reçues en 30 jours, par tranche de 3 h et par département de départ, du meilleur au moins bon. */
function ouEtQuand(offres, reglages = REGLAGES) {
  const jugees = rejuger(offres, reglages).filter((o) => o.min > 0)
  const classer = (etiquetteDe) => {
    const groupes = {}
    for (const o of jugees) {
      const nom = etiquetteDe(o)
      if (nom) (groupes[nom] ||= []).push(o)
    }
    const somme = (l, cle) => l.reduce((s, o) => s + o[cle], 0)
    return Object.entries(groupes).filter(([, l]) => l.length >= ASSEZ)
      .map(([nom, l]) => ({ nom, offres: l.length, taux: (60 * somme(l, "net")) / somme(l, "min") })).sort((a, b) => b.taux - a.taux)
  }
  const debut = (o) => Math.floor(new Date(o.t).getHours() / 3) * 3
  return { quand: classer((o) => `${debut(o)} h – ${debut(o) + 3} h`), ou: classer((o) => DEPARTEMENTS[o.dep] || (o.zone === "paris" ? "Paris" : null)) }
}

async function montrerOuEtQuand(offres) {
  const { ou, quand } = ouEtQuand(offres)
  const lister = (l) => l.map((g) => `${g.nom} : ${Math.round(g.taux)} €/h (${g.offres} offres)`).join("\n") || `Pas encore ${ASSEZ} offres au même endroit ou moment.`
  const a = new Alert()
  a.title = "Où et quand"
  a.message = `Offres analysées en 30 jours, attente non comprise.\n\nQUAND\n${lister(quand)}\n\nOÙ (départ du client)\n${lister(ou)}`
  a.addCancelAction("Retour")
  await a.presentAlert()
}

/** Ajoute les minutes saisies (client à bord) à ces courses : 0 = course refusée, case vide = inchangée. */
function noterDurees(offres, choisies, textes) {
  return offres.map((o) => {
    const minutes = parseInt(textes[choisies.indexOf(o)], 10)
    const { reel, approx, refusee, ...reste } = o
    if (minutes === 0) return { ...reste, refusee: true }
    return minutes >= 1 && minutes <= 600 ? { ...reste, reel: minutes } : o
  })
}

/** Saisie des durées de ces courses sur un seul écran. Renvoie les offres mises à jour, ou null. */
async function saisirDurees(offres, choisies) {
  const saisie = new Alert()
  saisie.title = "Minutes client à bord"
  saisie.message = "Sans l'approche.\n\n" + choisies.map((o, i) => `${i + 1}. ${etiquette(o)}`).join("\n") +
    "\n\nCase vide : inchangée. 0 : course refusée."
  choisies.forEach((o, i) => saisie.addTextField(`${i + 1}. prévu ${o.trajet || o.brut} min`).setNumberPadKeyboard())
  saisie.addAction("Enregistrer")
  saisie.addCancelAction("Annuler")
  if ((await saisie.presentAlert()) < 0) return null
  return noterDurees(offres, choisies, choisies.map((o, i) => saisie.textFieldValue(i)))
}

/** Bilan, puis saisie autant de fois que voulu. */
async function ouvrirBilan(offres, enregistrer) {
  while (true) {
    const recentes = offres.filter((o) => o.brut && !o.refusee).slice(-12).reverse()
    const aNoter = recentes.filter((o) => !o.reel).slice(0, 5)
    const part = (m) => Math.round(100 * correctionApprise(offres, { moment: m }, REGLAGES.correctionDuree))
    const bilan = new Alert()
    bilan.title = "Score Course"
    bilan.message = `Marché en ce moment : ${Math.round(reference(rejuger(offres, REGLAGES), REGLAGES, new Date()))} €/h\n` +
      `En 30 jours : ${offres.length} offres, ${offres.filter((o) => o.reel).length} courses mesurées\n` +
      `Vos trajets, face à l'estimation :\npointe ${part("pointe")} % · jour ${part("jour")} % · nuit ${part("nuit")} %\n\n` +
      (recentes.length ? "Touchez une course pour noter ou corriger sa durée." : "Aucune offre pour l'instant.")
    const groupe = aNoter.length > 1 ? 1 : 0
    if (groupe) bilan.addAction(`Noter ${aNoter.length} courses d'un coup`)
    for (const o of recentes) bilan.addAction(etiquette(o) + (o.reel ? ` · ${o.reel} min ✓` : ""))
    bilan.addAction("Où et quand ça paie le mieux")
    bilan.addAction(`Durée avec trafic : ${Keychain.contains(TRAFIC) ? "activée" : "désactivée"}`)
    bilan.addCancelAction("Fermer")
    const choix = await bilan.presentSheet()
    if (choix < 0) return
    if (choix === recentes.length + groupe) {
      await montrerOuEtQuand(offres)
      continue
    }
    if (choix === recentes.length + groupe + 1) {
      await reglerTrafic()
      continue
    }
    const modifiees = await saisirDurees(offres, choix < groupe ? aNoter : [recentes[choix - groupe]])
    if (modifiees) enregistrer((offres = modifiees))
  }
}

/** Durée avec trafic, ou null dès que le délai est dépassé ou que quoi que ce soit échoue. */
async function demanderTrafic(adresses, km, cle, delaiSecondes) {
  const lire = (url) => {
    const requete = new Request(url)
    requete.timeoutInterval = delaiSecondes
    return requete.loadJSON()
  }
  let minuterie
  const limite = new Promise((fini) => { minuterie = Timer.schedule(delaiSecondes * 1000, false, () => fini(null)) })
  const minutes = await Promise.race([minutesAvecTrafic(adresses, km, cle, lire).catch(() => null), limite])
  minuterie.invalidate()
  return minutes
}

/** Activer (coller la clé TomTom, essayée aussitôt sur un trajet entre deux places connues) ou désactiver. */
async function reglerTrafic() {
  const saisie = new Alert()
  saisie.title = "Durée avec trafic"
  saisie.message = "À chaque offre, la rue et la ville de départ et d'arrivée (sans le numéro) seront envoyées à TomTom. " +
    "Collez votre clé TomTom."
  saisie.addTextField("clé TomTom")
  saisie.addAction("Activer")
  if (Keychain.contains(TRAFIC)) saisie.addDestructiveAction("Désactiver")
  saisie.addCancelAction("Annuler")
  const choix = await saisie.presentAlert()
  if (choix === 1) Keychain.remove(TRAFIC)
  if (choix !== 0) return

  const cle = saisie.textFieldValue(0).trim()
  const essai = { depart: "Place de la Nation, 75012 Paris", arrivee: "Place Charles de Gaulle, 75008 Paris" }
  const minutes = cle && (await demanderTrafic(essai, null, cle, 10))
  if (minutes) Keychain.set(TRAFIC, cle)
  const message = new Alert()
  message.title = minutes ? "Durée avec trafic activée ✓" : "Ça n'a pas marché"
  message.message = minutes ? `Essai : de Nation à l'Étoile, ${minutes} min en ce moment. Comparez avec Waze.` : "Rien n'est changé. Vérifiez la clé et le réseau, puis recommencez."
  message.addAction("OK")
  await message.presentAlert()
}

// ---------- Position, pour les alertes de l'appli web ----------

const LIAISON = "score-course-alertes"

/** Le bouton « Relier le double tap » de l'appli ouvre ce script avec l'adresse du serveur et le jeton. */
async function relier({ serveur, cle }) {
  Keychain.set(LIAISON, JSON.stringify({ serveur, cle }))
  const recue = await envoyerPosition(15)
  const message = new Alert()
  message.title = recue ? "Double tap relié ✓" : "Position non envoyée"
  message.message = recue ? "Dernière étape, une seule fois : dans Raccourcis, ouvrez votre raccourci et ajoutez tout en bas, sous la notification, l'action Scriptable « Run Script ». Script : ScoreCourse. Parameter : position. Run In App : désactivé." : "Autorisez la position pour Scriptable dans Réglages, puis touchez de nouveau « Relier »."
  message.addAction("OK")
  await message.presentAlert()
}

/** Au plus une fois toutes les 5 minutes. Jamais pendant l'analyse d'une offre : la notification attendrait. */
async function envoyerPosition(delaiSecondes) {
  let minuterie
  try {
    if (!Keychain.contains(LIAISON)) return false
    const liaison = JSON.parse(Keychain.get(LIAISON))
    if (delaiSecondes < 10 && Date.now() - (liaison.envoi || 0) < 5 * 60000) return false
    const envoi = async () => {
      Location.setAccuracyToKilometer()
      const { latitude, longitude } = await Location.current()
      const requete = new Request(liaison.serveur + "/position")
      requete.method = "POST"
      requete.headers = { "content-type": "application/json", "x-cle": liaison.cle }
      requete.body = JSON.stringify({ lat: Number(latitude.toFixed(2)), lon: Number(longitude.toFixed(2)) })
      requete.timeoutInterval = delaiSecondes
      const { ok } = await requete.loadJSON()
      if (ok) Keychain.set(LIAISON, JSON.stringify({ ...liaison, envoi: Date.now() }))
      return ok === true
    }
    const limite = new Promise((fini) => { minuterie = Timer.schedule(delaiSecondes * 1000, false, () => fini(false)) })
    return await Promise.race([envoi(), limite])
  } catch (e) {
    return false
  } finally {
    if (minuterie) minuterie.invalidate()
  }
}

const TEXTE_MAXI = 5000 // un écran en compte dix fois moins ; au-delà, la lecture ralentit

/** Texte transmis par le raccourci : une chaîne, ou une liste de blocs. */
function texteRecu() {
  const recu = args.shortcutParameter || args.plainTexts || ""
  return (Array.isArray(recu) ? recu.join("\n") : String(recu)).slice(-TEXTE_MAXI)
}

async function principal() {
  const recu = texteRecu()
  if (/^\s*position\s*$/i.test(recu)) {
    await envoyerPosition(5) // iOS arrête un script après 8 à 10 s environ
    return Script.complete()
  }

  const lien = args.queryParameters || {}
  if (lien.cle && /^https:\/\/score-course-alertes\.[a-z0-9-]+\.workers\.dev$/.test(lien.serveur)) {
    await relier(lien)
    return Script.complete()
  }

  const fichiers = FileManager.local()
  const chemin = fichiers.joinPath(fichiers.documentsDirectory(), "score-course.json")
  const enregistrer = (offres) => fichiers.writeString(chemin, JSON.stringify(offres))
  let offres = []
  let accessible = true
  try {
    if (fichiers.fileExists(chemin)) offres = lireMemoire(fichiers.readString(chemin))
  } catch (e) {
    accessible = false // Fichier momentanément inaccessible : ne pas l'écraser.
  }

  if (!recu && config.runsInApp) {
    await ouvrirBilan(offres, (l) => accessible && enregistrer(l))
    return Script.complete()
  }
  if (/^\s*chrono\s*$/i.test(recu)) {
    const mesure = chrono(offres)
    Script.setShortcutOutput(mesure.message)
    if (mesure.offres !== offres && accessible) enregistrer(mesure.offres)
    return Script.complete()
  }

  // Seule attente possible avant le résultat : la durée avec trafic, si elle est activée.
  let resultat
  try {
    const cle = Keychain.contains(TRAFIC) && Keychain.get(TRAFIC)
    const offre = cle ? lireOffre(recu) : null
    const minutesTrafic = offre && offre.trajet.min === null && !estDouteuse(offre)
      ? await demanderTrafic(offre.adresses, offre.trajet.km, cle, DELAI_TRAFIC) : null
    resultat = analyser(recu, { offres, minutesTrafic })
  } catch (e) {
    resultat = { message: `⚪️ Erreur du script : ${e.message}` } // la dire plutôt que rester muet
  }
  Script.setShortcutOutput(resultat.message)
  try {
    if (resultat.memo && accessible) enregistrer(memoriser(offres, resultat.memo))
  } catch (e) {} // Mémoire pleine : le résultat compte davantage.
  Script.complete()
}

if (typeof Script !== "undefined") principal()
else module.exports = {
  REGLAGES, lireOffre, analyser, reference, referenceNationale, meilleurTaux, memoriser, lireMemoire, moment,
  correctionApprise, ouEtQuand, chrono, noterDurees, rejuger, brutActuel, minutesAvecTrafic,
}

// Fin du script : si cette ligne est visible dans Scriptable, tout a été copié.
