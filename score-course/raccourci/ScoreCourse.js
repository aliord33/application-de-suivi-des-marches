// Score Course : script pour l'appli Scriptable, lancé par un raccourci.
// Reçoit le texte de la capture d'écran, renvoie le texte de la notification.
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
const REFERENCE_MIN = 15     // €/h : jamais de vert en dessous, même si toutes les offres sont mauvaises
const VERT = 1.1             // 10 % au-dessus de la référence
const ORANGE = 0.9

// km/h selon le moment. Estimations : voir CALCULS.md.
const VITESSES = {
  pointe: { paris: 10, banlieue: 17, route: 40 },
  jour: { paris: 12, banlieue: 22, route: 55 },
  nuit: { paris: 20, banlieue: 28, route: 70 },
}

const AUTOROUTE = 95        // au-delà de 35 km de route

const DUREE = /(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km/gi
const TRAJET = /(?:course|trajet)\s+de\s+(\d+(?:[.,]\d+)?)\s*km/gi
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

/** Département de la première adresse du texte, ou null. */
function departement(texte) {
  const code = texte.match(/\b(\d{2})\d{3}\b/)
  return code ? code[1] : null
}

function lireOffre(brut) {
  // On retire nos propres notifications, si l'une d'elles est encore à l'écran.
  const texte = brut.split("\n").filter((l) => !/€\s*\/\s*h|\bnet\b.*\d\s*min.*km/i.test(l)).join("\n")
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
    prix: nombre(prix[1]),
    approche: { min: minutes(approche), km: nombre(approche[3]) },
    trajet: sansDuree ? { min: null, km: nombre(sansDuree[1]) } : { min: minutes(trajet), km: nombre(trajet[3]) },
    netDeFrais: /net\s+de\s+frais/i.test(texte),
    depart: departement(texte.slice(approche.index + approche[0].length, trajet.index)),
    arrivee: departement(arrivee),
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
  const enVille = (zone) => (zone === "75" ? vitesses.paris : vitesses.banlieue)
  const { km } = offre.trajet
  const kmVille = Math.min(km, offre.depart === "75" && offre.arrivee === "75" ? 8 : 5)

  // L'approche affichée par Uber tient compte du trafic du moment : elle corrige la vitesse au départ.
  let vitesseDepart = enVille(offre.depart)
  if (offre.approche.km >= 0.5 && offre.approche.min >= 2) {
    const observee = Math.min(35, Math.max(8, (60 * offre.approche.km) / offre.approche.min))
    vitesseDepart = (vitesseDepart + observee) / 2
  }
  const heures = (kmVille * 0.6) / vitesseDepart + (kmVille * 0.4) / enVille(offre.arrivee) +
    Math.min(km - kmVille, 35) / vitesses.route + Math.max(0, km - kmVille - 35) / AUTOROUTE
  return Math.round(heures * 60 * reglages.correctionDuree)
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
  return { net, km, min, minTrajet, estime, retour, tauxHoraire: min > 0 ? net / (min / 60) : 0, objectifAtteint: net >= objectif }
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
  let bas = 0
  let haut = 200
  for (let i = 0; i < 50; i++) {
    const r = (bas + haut) / 2
    const surplus = offres.reduce((s, o) => s + Math.max(0, o.net - (r * o.min) / 60), 0) / offres.length
    if (surplus > (r * attenteMin) / 60) bas = r
    else haut = r
  }
  return bas
}

/** Part de la moyenne nationale, puis se cale sur les offres que vous recevez vraiment. */
function reference(offres, reglages) {
  const nationale = referenceNationale(reglages)
  if (!offres.length) return nationale
  const vecue = meilleurTaux(offres, reglages.attenteMinutes)
  const melange = (POIDS_MARCHE * nationale + offres.length * vecue) / (POIDS_MARCHE + offres.length)
  return Math.max(REFERENCE_MIN, melange)
}

// ---------- Résultat ----------

function analyser(texte, { date = new Date(), offres = [], reglages = REGLAGES } = {}) {
  const offre = lireOffre(texte || "")
  if (!offre) return { message: "⚪️ Offre non lue, recommencez" }
  if (estDouteuse(offre)) return { message: "⚪️ Lecture douteuse, vérifiez l'offre" }

  const s = evaluer(offre, reglages, date)
  const ref = reference(offres, reglages)
  const rapport = s.tauxHoraire / ref
  const pastille = s.net <= 0 || rapport < ORANGE ? "🔴" : rapport < VERT ? "🟠" : "🟢"
  const lignes = [
    `${pastille}${s.objectifAtteint ? "⭐️" : ""} ${Math.round(s.tauxHoraire)} €/h (marché ${Math.round(ref)} €/h)`,
    `${virgule(s.net, 2)} € net · ${s.estime ? "≈ " : ""}${s.min} min · ${virgule(s.km, 1)} km`,
  ]
  if (s.retour > 0) lignes.push(`dont retour à vide probable : ${Math.round(s.retour)} km`)
  return {
    message: lignes.join("\n"),
    pastille,
    // Ni adresse ni texte de l'offre : seulement les chiffres utiles à la référence.
    memo: { t: date.getTime(), prix: offre.prix, km: offre.trajet.km, net: s.net, min: s.min },
  }
}

/** Ajoute une offre à la mémoire, sauf si c'est la même relue dans les 2 minutes. */
function memoriser(offres, memo) {
  const dejaVue = offres.some((o) => o.prix === memo.prix && o.km === memo.km && memo.t - o.t < 120000)
  const unMois = memo.t - 30 * 24 * 3600 * 1000
  return (dejaVue ? offres : [...offres, memo]).filter((o) => o.t > unMois).slice(-200)
}

if (typeof Script !== "undefined") {
  const fichiers = FileManager.local()
  const chemin = fichiers.joinPath(fichiers.documentsDirectory(), "score-course.json")
  let offres = []
  try {
    if (fichiers.fileExists(chemin)) offres = JSON.parse(fichiers.readString(chemin))
  } catch (e) {
    offres = [] // Mémoire illisible : on repart de la référence nationale.
  }
  const recu = args.shortcutParameter || args.plainTexts.join("\n")
  const resultat = analyser(String(recu || ""), { offres })
  if (resultat.memo) fichiers.writeString(chemin, JSON.stringify(memoriser(offres, resultat.memo)))
  Script.setShortcutOutput(resultat.message)
  Script.complete()
} else {
  module.exports = { REGLAGES, lireOffre, analyser, evaluer, reference, referenceNationale, meilleurTaux, memoriser, moment }
}
