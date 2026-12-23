// Score Course : script pour l'appli Scriptable, lancé par un raccourci.
// Reçoit le texte de la capture d'écran, renvoie le texte de la notification.

// ----- Vos réglages -----
const REGLAGES = {
  euroParHeure: 30,          // sur le temps total : approche + trajet + marge
  euroParMinute: 1,          // par minute de trajet client ; le plus exigeant des deux s'applique
  coutParKm: 0.15,
  margeMinutes: 3,
  commission: 25,            // en %, ignorée si Uber affiche « Montant net de frais »
  vitesseVille: 20,          // km/h, 5 premiers km
  vitesseRoute: 50,          // km/h, au-delà
}
// ------------------------

const DUREE = /(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km/gi
const TRAJET = /(?:course|trajet)\s+de\s+(\d+(?:[.,]\d+)?)\s*km/gi
const PRIX = /(\d+(?:[.,]\d{1,2})?)\s*€(?!\s*\/)/g

const nombre = (texte) => parseFloat(texte.replace(",", "."))
const virgule = (n, decimales) => n.toFixed(decimales).replace(".", ",")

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
  return {
    prix: nombre(prix[1]),
    approche: { min: minutes(approche), km: nombre(approche[3]) },
    trajet: sansDuree ? { min: null, km: nombre(sansDuree[1]) } : { min: minutes(trajet), km: nombre(trajet[3]) },
    netDeFrais: /net\s+de\s+frais/i.test(texte),
  }
}

function calculer(offre, r) {
  const estime = offre.trajet.min === null
  const kmTrajet = offre.trajet.km
  const minTrajet = estime
    ? Math.round(60 * (Math.min(kmTrajet, 5) / r.vitesseVille + Math.max(0, kmTrajet - 5) / r.vitesseRoute))
    : offre.trajet.min
  const km = offre.approche.km + kmTrajet
  const min = offre.approche.min + minTrajet + r.margeMinutes
  const net = offre.prix * (offre.netDeFrais ? 1 : 1 - r.commission / 100) - km * r.coutParKm
  const objectif = Math.max((r.euroParHeure * min) / 60, r.euroParMinute * minTrajet)
  const pastille = net <= 0 || net < 0.75 * objectif ? "🔴" : net < objectif ? "🟠" : "🟢"
  return { pastille, net, km, min, estime, tauxHoraire: min > 0 ? net / (min / 60) : 0 }
}

function message(texte) {
  const offre = lireOffre(texte || "")
  if (!offre) return "⚪️ Offre non lue, recommencez"
  const s = calculer(offre, REGLAGES)
  return `${s.pastille} ${Math.round(s.tauxHoraire)} €/h\n` +
    `${virgule(s.net, 2)} € net · ${s.estime ? "≈ " : ""}${s.min} min · ${virgule(s.km, 1)} km`
}

if (typeof Script !== "undefined") {
  const recu = args.shortcutParameter || args.plainTexts.join("\n")
  Script.setShortcutOutput(message(String(recu || "")))
  Script.complete()
} else {
  module.exports = { lireOffre, message }
}
