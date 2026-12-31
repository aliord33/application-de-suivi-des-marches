import {
  affluence, CARBURANTS, classerStations, distanceKm, libelleAffluence, lireEvenements, lireFootball, lirePerturbations, lireStations, lireTrains,
  URL_PERTURBATIONS, URL_TRAINS, urlCarburant, urlEvenements, urlFootball,
} from "./donnees.js"
import { bilan, cleJour, dateDe, entre, fraisFixes, jourDeTravail, meilleursJours } from "./journee.js"

const JOURS = 7
/** Serveur des alertes (dossier ../alertes). Vide : la carte « Alertes » n'est pas affichée. */
const SERVEUR = "https://score-course-alertes.score-course-idf.workers.dev"
const PARIS = { lat: 48.8566, lon: 2.3522 }
const { analyser, REGLAGES } = module.exports

// ---------- Stockage, uniquement sur ce téléphone ----------

const lire = (cle, defaut) => {
  try {
    return JSON.parse(localStorage.getItem(cle)) ?? defaut
  } catch (e) {
    return defaut
  }
}
const garder = (cle, valeur) => {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur))
  } catch (e) { // stockage plein ou bloqué : l'appli marche quand même, sans mémoire
    if (!cle.startsWith(MEMOIRE) && oublierDonnees()) garder(cle, valeur) // les réglages passent avant les données gardées
  }
}
/** Dernières données reçues, pour ouvrir l'appli sans attendre. Changer le numéro si leur forme change. */
const MEMOIRE = "vu1-"
function oublierDonnees() {
  try {
    const cles = Object.keys(localStorage).filter((c) => /^vu\d+-/.test(c))
    cles.forEach((c) => localStorage.removeItem(c))
    return cles.length
  } catch (e) {
    return 0
  }
}
const recues = {} // nom → heure de réception
function conserver(nom, valeur, surTelephone = true) {
  recues[nom] = Date.now()
  if (surTelephone) garder(MEMOIRE + nom, { date: recues[nom], valeur })
}
function retrouver(nom, heuresMax) {
  const { date, valeur } = lire(MEMOIRE + nom, {})
  if (!Array.isArray(valeur) || !(Date.now() - date < heuresMax * 36e5)) return null
  recues[nom] = date
  for (const o of valeur) for (const c of ["debut", "fin", "maj", "heure"]) if (o[c]) o[c] = new Date(o[c])
  return valeur
}
const age = (nom) => Math.max(0, Math.round((Date.now() - (recues[nom] ?? 0)) / 60000))
const ilYa = (minutes) => (minutes < 60 ? `il y a ${minutes} min` : minutes < 1440 ? `il y a ${Math.floor(minutes / 60)} h` : `il y a ${Math.floor(minutes / 1440)} j`)
/** Prévient quand les données affichées datent. Toujours présent : le reste de la page ne se décale pas dans la liste. */
const fraicheur = (nom, minutes) => (recues[nom] && age(nom) > minutes ? `<p class="gris">Dernières informations reçues ${ilYa(age(nom))}.</p>` : "<p hidden></p>")

const PAR_DEFAUT = { ...REGLAGES, coutParKm: 0.12, carburant: "e10", clePrim: "", alertes: false, rayonKm: 5, locationMois: 0, nettoyageSemaine: 0, joursSemaine: 6, partCotisations: 0 }
const gardes = lire("reglages", {})
if (!gardes.v) {
  // La première version gardait aussi les valeurs par défaut : elles masqueraient les nouvelles.
  const ANCIENS = { coutParKm: 0.12, cotisations: 0, commission: 25, margeMinutes: 3, attenteMinutes: 7.5, objectifHeure: 30, objectifMinute: 1, correctionDuree: 1 }
  for (const cle in ANCIENS) if (gardes[cle] === ANCIENS[cle]) delete gardes[cle]
}
const reglages = { ...PAR_DEFAUT, ...gardes, v: 2 }
/** Seulement ce qui diffère des valeurs par défaut. */
const garderReglages = () => garder("reglages", Object.fromEntries(Object.entries(reglages).filter(([cle, valeur]) => valeur !== PAR_DEFAUT[cle])))

// ---------- État ----------

const etat = {
  onglet: "accueil", filtre: "tout", jour: "", recherchePosition: false,
  evenements: null, agenda: null, football: null, erreurEvenements: false, footballAbsent: false,
  lignes: null, erreurTrafic: "",
  trains: null, erreurTrains: false, gare: "", jourSaisi: "",
  stations: null, erreurCarburant: "", position: null, positionLue: 0,
  alertes: null, erreurAlertes: "", alertesOccupees: false,
  course: { prix: "", approcheMin: "", approcheKm: "", km: "", depart: "", arrivee: "", arrets: "" },
}

const $ = (id) => document.getElementById(id)
const h = (texte) => String(texte).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Les messages officiels contiennent du HTML : on n'en garde que le texte. */
const brouillon = document.implementation.createHTMLDocument("") // document inerte : aucun script ni image n'y est chargé
const sansHtml = (html) => {
  if (/[<&]/.test(html)) {
    brouillon.body.innerHTML = html.replace(/<(br|\/p|\/li)[^>]*>/gi, " ")
    html = brouillon.body.textContent
  }
  return html.replace(/\s+/g, " ").trim()
}
const heure = (d) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "\u00a0h\u00a0")
const memeJour = (a, b) => a.toDateString() === b.toDateString()
/** Temps restant avant une heure, pour ne pas avoir à compter. */
function dans(d) {
  const minutes = Math.max(0, Math.round((d - new Date()) / 60000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}\u00a0h\u00a0${String(minutes % 60).padStart(2, "0")}`
}
const loin = (o) => (etat.position && o.lat ? ` · ${Math.round(distanceKm(etat.position, o))} km` : "")
const itineraire = (o) => `https://waze.com/ul?ll=${o.lat},${o.lon}&navigate=yes`
const euros = (n, d = 2) => n.toFixed(d).replace(".", ",")

const TRACES = {
  accueil: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  trafic: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4M9 14h.01M15 14h.01"/>',
  carburant: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  calcul: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  journee: '<path d="M17 6.5A7 7 0 1 0 17 17.5M3 10.5h10M3 13.5h10"/>',
  concert: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  sport: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 8V3M15.8 10.8l4.8-1.5M14.3 15.2l3 4M9.7 15.2l-3 4M8.2 10.8L3.4 9.3"/>',
  salon: '<path d="M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-4h4v4"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  cloche: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  valide: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  probleme: '<path d="M12 4L2.5 20h19zM12 10v5M12 17.6v.01"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
}
TRACES.trains = TRACES.trafic
const icone = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[nom]}</svg>`
const pastille = (nom, ton = nom) => `<span class="pastille ${ton}">${icone(nom)}</span>`
/** Rien à lister, ou une panne : une icône et une phrase. */
const message = (texte, ic, ton) => `<div class="carte message">${pastille(ic, ton)}<p>${h(texte)}</p></div>`
/** Pendant un chargement : des lignes vides à la place de la liste. */
const ATTENTE = `<div class="liste" role="img" aria-label="Chargement">${'<div class="ligne"><div class="attente"><i></i><i></i></div></div>'.repeat(4)}</div>`
/** « 108 AV DU GENERAL DE GAULLE » → « 108 Av du General de Gaulle ». Les autres sigles courts et les numéros de route restent. */
const sansCapitales = (t) => t.replace(/[\p{L}\d]+/gu, (m) => /^(DE|DU|DES|LA|LE|LES|ET|SUR)$/.test(m) ? m.toLowerCase()
  : /^(AV|BD|PL|CH|\p{Lu}{3,})$/u.test(m) && !/^(ZAC|RER|CDG)$/.test(m) ? m[0] + m.slice(1).toLowerCase() : m)

// ---------- Pages ----------

const ONGLETS = [["accueil", "Accueil"], ["agenda", "Agenda"], ["trafic", "Trafic"], ["carburant", "Carburant"], ["calcul", "Calcul"]]
const TYPES = { concert: "Concerts", sport: "Sport", salon: "Salons" }

const incidentsReels = () => (etat.lignes || []).filter((l) => l.incidents.some((i) => !i.prevu))

function pageAccueil() {
  const maintenant = new Date()
  const { heures, pic } = affluence(etat.evenements || [], maintenant)
  const duJour = (etat.evenements || []).filter((e) => e.debut < maintenant || memeJour(e.debut, maintenant))
  const nombre = (type) => (etat.evenements ? duJour.filter((e) => e.type === type && (e.heureConnue === false || e.fin > maintenant)).length : etat.erreurEvenements ? "–" : null)
  const sorties = (etat.evenements || []).filter((e) => e.heureConnue !== false && e.fin > maintenant && e.fin - maintenant < 12 * 36e5 && e.capacite >= 1500)
    .sort((a, b) => a.fin - b.fin).slice(0, 4)
  const quand = `${memeJour(pic.debut, maintenant) ? "" : pic.debut.getHours() < 6 ? "cette nuit " : "demain "}vers ${pic.debut.getHours()} h`
  const prochaine = (type, aucune) => {
    if (!etat.evenements) return etat.erreurEvenements ? "indisponible" : "chargement…"
    const e = duJour.filter((x) => x.type === type && x.heureConnue !== false && x.fin > maintenant).sort((a, b) => a.fin - b.fin)[0]
    return e ? `${type === "salon" ? "ferme" : "sortie"} ≈ ${heure(e.fin)}` : aucune
  }
  const trainsAVenir = etat.trains?.filter((t) => t.heure > maintenant)
  const jour = journees()[jourDeTravail(maintenant)]
  const aujourdhui = jour?.gains > 0 && bilan([jour], reglages)
  const tuile = (page, ic, nom, valeur, detail, filtre = "") =>
    `<button class="tuile" data-page="${page}" data-filtre="${filtre}">${pastille(ic)}<b${valeur === null ? ' class="attente"' : /€/.test(valeur) ? ' class="somme"' : ""}>${valeur ?? "–"}</b><span>${nom}<span class="gris">${detail}</span></span></button>`
  return `
    <header><h1>Score Course</h1><button class="rond" data-page="reglages" aria-label="Réglages">${icone("reglages")}</button></header>
    <section class="affluence">
      <span class="gris">${h(maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</span>
      <strong>Pic ${quand}</strong>${libelleAffluence(pic.niveau)} (estimée)
      <div class="barres" role="img" aria-label="Affluence estimée sur 24 heures, pic ${quand}">
        ${heures.map((x) => `<i class="${x === pic ? "pic" : x.niveau >= 7 ? "fort" : ""}" style="height:${Math.round((100 * x.niveau) / Math.max(10, pic.niveau))}%"></i>`).join("")}</div>
      <div class="heures">${[0, 6, 12, 18].map((i) => `<span>${heures[i].debut.getHours()} h</span>`).join("")}</div>
    </section>
    <h2>Prochaines sorties</h2>${fraicheur("agenda", 60)}
    ${sorties.length ? `<div class="liste">${sorties.map(ligneSortie).join("")}</div>${boutonPosition("Voir les distances")}` : messageAgenda("Aucune grosse sortie dans les 12 heures.")}
    <h2>Opportunités du jour</h2>
    <div class="tuiles">
      ${tuile("agenda", "concert", "Concerts", nombre("concert"), prochaine("concert", "aucun aujourd'hui"), "concert")}
      ${tuile("agenda", "sport", "Sport", nombre("sport"), prochaine("sport", "aucun match"), "sport")}
      ${tuile("agenda", "salon", "Salons", nombre("salon"), prochaine("salon", "aucun ouvert"), "salon")}
      ${tuile("trafic", "trafic", "Perturbations", etat.lignes ? incidentsReels().length : reglages.clePrim && !etat.erreurTrafic ? null : "–",
    !reglages.clePrim ? "à activer" : !etat.lignes ? etat.erreurTrafic ? "indisponible" : "chargement…" : age("lignes") > 15 ? ilYa(age("lignes")) : incidentsReels().slice(0, 2).map((l) => h(l.nom)).join(", ") || "aucune ligne")}
      ${tuile("trains", "trains", "Trains", trainsAVenir && age("trains") < 20 ? trainsAVenir.filter((t) => t.heure - maintenant < 36e5).length : "–", trainsAVenir && age("trains") < 20 ? "arrivées dans l'heure" : "arrivées en gare")}
      ${tuile("journee", "journee", "Ma journée", aujourdhui ? `${entier(aujourdhui.benefice)}\u00a0€` : "–", aujourdhui ? "bénéfice du jour" : "à remplir")}
    </div>
    <p class="gris">Affluence estimée d'après les habitudes de la journée et les sorties de salles. Distances à vol d'oiseau.</p>`
}

function messageAgenda(vide) {
  if (!etat.evenements && !etat.erreurEvenements) return ATTENTE
  return etat.erreurEvenements ? message("Agenda indisponible. Vérifiez votre connexion, puis rouvrez l'appli.", "probleme", "travaux") : message(vide, "agenda", "neutre")
}

const RECENTE = 15 * 60000 // au-delà, le chauffeur a bougé : on propose de relire la position
const boutonPosition = (texte) => (etat.position && Date.now() - etat.positionLue < RECENTE ? "" : `<button class="bouton doux" id="localiser" ${etat.recherchePosition ? "disabled" : ""}>${etat.recherchePosition ? "Recherche…" : etat.position ? "Actualiser ma position" : texte}</button>`)

const ligneSortie = (e) => `
  <a class="ligne sortie" href="${itineraire(e)}">
    <div><b>${h(e.lieu)}</b><span class="gris">${e.type === "salon" ? "Fermeture" : "Sortie"} ≈ ${heure(e.fin)}${loin(e)}</span></div>
    <div class="droite">${e.fin - new Date() < 90000 ? '<b class="vert">maintenant</b>' : `<span class="gris">dans</span><b${e.fin - new Date() < 30 * 60000 ? ' class="vert"' : ""}>${dans(e.fin)}</b>`}</div>
  </a>`

const PETITE_SALLE = 1500

function pageAgenda() {
  const maintenant = new Date()
  const jours = Array.from({ length: 7 }, (_, i) => new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + i))
  const choisi = jours.find((j) => j.toDateString() === etat.jour) || jours[0]
  const nomCourt = (j, i) => ["Aujourd'hui", "Demain"][i] || j.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })
  const liste = (etat.evenements || [])
    .filter((e) => memeJour(e.debut < jours[0] ? jours[0] : e.debut, choisi) && (e.heureConnue === false || e.fin > maintenant))
    .filter((e) => etat.filtre === "tout" || e.type === etat.filtre)
    .sort((a, b) => (a.heureConnue === false) - (b.heureConnue === false) || a.fin - b.fin || b.capacite - a.capacite)
  const bloc = (titre, evenements) => (evenements.length ? `${titre}<div class="liste">${evenements.map(ligneEvenement).join("")}</div>` : "")
  const grandes = liste.filter((e) => e.capacite >= PETITE_SALLE)
  return `
    <header><h1>Agenda</h1></header>${fraicheur("agenda", 60)}
    <div class="choix">${jours.map((j, i) => `<button data-jour="${j.toDateString()}" aria-pressed="${j === choisi}">${nomCourt(j, i)}</button>`).join("")}</div>
    <div class="segments">${[["tout", "Tout"], ...Object.entries(TYPES)].map(([cle, nom]) => `<button data-filtre="${cle}" aria-pressed="${etat.filtre === cle}">${nom}</button>`).join("")}</div>
    ${bloc("", grandes)}${bloc("<h2>Petites salles</h2>", liste.filter((e) => e.capacite < PETITE_SALLE))}
    ${liste.length ? "" : messageAgenda("Rien de trouvé pour ce jour.")}
    <p class="gris">Classé par heure de sortie, estimée. Touchez une ligne pour y aller avec Waze. Sources : OpenAgenda (grandes salles) et openfootball (Ligue 1) ; un événement peut manquer.${etat.footballAbsent ? " Football indisponible pour l'instant." : ""}</p>`
}

function ligneEvenement(e) {
  const salon = e.type === "salon"
  const contenu = `
    ${pastille(e.type)}
    <div><b>${h(e.lieu)}</b><span class="gris">${e.heureConnue === false ? "Heure à confirmer" : `${salon ? "Ouvre" : "Début"} ${heure(e.debut)}`}${loin(e)}</span></div>
    ${e.heureConnue === false ? "" : `<div class="droite"><b>≈ ${heure(e.fin)}</b><span class="gris">${salon ? "fermeture" : "sortie"}</span></div>`}
    <span class="gris titre">${h(e.titre)}</span>`
  return e.lat ? `<a class="ligne evenement" href="${itineraire(e)}">${contenu}</a>` : `<div class="ligne evenement">${contenu}</div>`
}

function pageTrafic() {
  const entete = "<header><h1>Trafic</h1></header>"
  if (!reglages.clePrim) {
    return `${entete}
      <section class="carte"><div class="tete">${pastille("trafic")}<div><b>Activez les alertes RER, trains et métros</b><span class="gris">Clé gratuite d'Île-de-France Mobilités</span></div></div>
        <ol><li>Créez un compte sur <a class="bleu" href="https://prim.iledefrance-mobilites.fr" target="_blank" rel="noopener">prim.iledefrance-mobilites.fr</a></li>
        <li>Dans votre compte, générez un jeton d'API.</li><li>Collez-le ici. Il reste sur ce téléphone, sauf si vous activez ensuite les alertes.</li></ol>
        <form id="cle"><input class="long" name="cle" type="password" autocomplete="off" placeholder="Votre jeton" aria-label="Votre jeton"><button class="bouton">Activer</button></form>
        ${etat.erreurTrafic ? `<p class="rouge" style="margin-top:10px">${h(etat.erreurTrafic)}</p>` : ""}
      </section>`
  }
  const lignes = etat.lignes || []
  const bloc = (titre, prevus) => {
    const choisies = lignes.filter((l) => l.incidents.every((i) => i.prevu) === prevus)
    return choisies.length ? `<h2>${titre}</h2><div class="liste">${choisies.map(ligneTrafic).join("")}</div>` : ""
  }
  const calme = lignes.length && !incidentsReels().length && !etat.erreurTrafic ? message("Aucun incident en ce moment.", "valide", "ok") : ""
  const vide = etat.erreurTrafic || (etat.lignes ? "Aucune perturbation sur les RER, trains, métros et trams." : "")
  return `${entete}${fraicheur("lignes", 5)}${carteAlertes()}${calme}${bloc("Incidents en cours", false)}${bloc("Prévu : travaux et service réduit", true)}
    ${lignes.length && !etat.erreurTrafic ? "" : vide ? message(vide, ...(etat.erreurTrafic ? ["probleme", "travaux"] : ["valide", "ok"])) : ATTENTE}
    <p class="gris">Mis à jour toutes les 2 minutes quand l'appli est ouverte.</p>`
}

function carteAlertes() {
  if (!SERVEUR) return ""
  const carte = (contenu, suivi = "", ton = "neutre") => `<section class="carte alertes"><div class="tete">${pastille("cloche", ton)}<div><b>Alertes près de vous</b>${suivi && `<span class="gris">${suivi}</span>`}</div></div>${contenu}${etat.erreurAlertes ? `<p class="rouge">${h(etat.erreurAlertes)}</p>` : ""}</section>`
  if (!("PushManager" in window && "serviceWorker" in navigator)) {
    return carte(`<p class="gris">Ouvrez l'appli depuis l'écran d'accueil pour les activer : dans Safari, touchez Partager, puis « Sur l'écran d'accueil ».</p>`)
  }
  const occupe = etat.alertesOccupees ? "disabled" : ""
  if (!reglages.alertes) {
    return carte(`<p class="gris">Une notification quand un train est touché ou qu'une salle se vide autour de vous, même appli fermée. Votre jeton et votre dernière position, au kilomètre près, sont alors enregistrés sur votre serveur Cloudflare.</p>
      <button class="bouton" id="activer" ${occupe}>${occupe ? "Un instant…" : "Activer les alertes"}</button>`, "Désactivées")
  }
  const a = etat.alertes
  const age = a?.positionRecue ? Math.round((Date.now() - a.positionRecue) / 60000) : null
  const quand = age === null ? "" : age < 1 ? "à l'instant" : age < 60 ? `il y a ${age} min` : `il y a ${Math.floor(age / 60)} h`
  const suivi = !a ? (etat.erreurAlertes ? "" : "Vérification…") : a.actif && age < 180 ? `<strong class="vert">Actives</strong> · position ${quand}`
    : `<strong class="orange">En pause</strong> · ${age === null ? "aucune position" : `position ${quand}`}`
  return carte(`${a?.erreur ? `<p class="orange">${h(a.erreur)}</p>` : ""}
    <button class="bouton ${a && !a.actif ? "" : "doux"}" id="situer" ${occupe}>${occupe ? "Un instant…" : "Envoyer ma position"}</button>
    <details data-id="alertes"><summary><div>Rayon de ${h(reglages.rayonKm)} km et réglages</div></summary>
      <div class="segments" role="group" aria-label="Rayon des alertes">${[5, 10, 20].map((km) => `<button data-rayon="${km}" aria-pressed="${reglages.rayonKm === km}">${km} km</button>`).join("")}</div>
      <p class="gris">Reliez le double tap : votre position partira après chaque offre, sans retarder le résultat. Sans position depuis 3 heures, les alertes se mettent en pause.</p>
      <button class="bouton doux" id="copier">1. Copier le nouveau script</button>
      <a class="bouton doux" href="scriptable:///run/ScoreCourse?serveur=${encodeURIComponent(SERVEUR)}&cle=${encodeURIComponent(reglages.clePrim)}">2. Relier le double tap</a>
      <p class="gris">3. Dans Raccourcis, ouvrez votre raccourci et ajoutez tout en bas, sous la notification, l'action Scriptable « Run Script » : script ScoreCourse, paramètre position.</p>
      <button class="bouton danger" id="arreter" ${occupe}>Arrêter les alertes</button></details>`, suivi, !a ? "neutre" : a.actif ? "ok" : "travaux")
}

/** Une ligne touchée ; le premier titre est déjà dans l'en-tête, qui se déplie en entier. */
const ligneTrafic = (l) => {
  const { titre, bloquant, prevu } = l.incidents[0]
  return `
  <details data-id="${h(l.id)}"><summary>${pastille("trafic", bloquant ? "trafic" : "travaux")}<div><b>${h(l.nom)}${prevu && !bloquant ? "" : ` <span class="badge ${bloquant ? "rouge" : "orange"}">${bloquant ? "Interrompu" : "Perturbé"}</span>`}</b><span class="gris">${h(titre)}</span></div></summary>
    ${l.incidents.map((i, n) => `<p>${n ? `<b>${h(i.titre)}</b><br>` : ""}<span class="gris">${h(i.message)}</span></p>`).join("")}</details>`
}

const nomStations = () => `stations-${reglages.carburant}`

function pageCarburant() {
  const stations = etat.position ? classerStations(etat.stations || [], reglages.coutParKm) : etat.stations || []
  return `
    <header><h1>Carburant</h1></header>${fraicheur(nomStations(), 60)}
    <div class="choix">${Object.entries(CARBURANTS).map(([cle, nom]) => `<button data-carburant="${cle}" aria-pressed="${reglages.carburant === cle}">${nom}</button>`).join("")}</div>
    ${boutonPosition("Trouver autour de moi")}
    ${stations.length ? `<h2>${etat.position ? "Les plus avantageuses près de vous" : "Les moins chères, Paris centre"}</h2><div class="liste">${stations.slice(0, 8).map((s, i) => `
      <a class="ligne" href="${itineraire(s)}">
        <div><b>${h(sansCapitales(s.adresse))}</b><span class="gris">${euros(s.km, 1)} km · ${h(s.ville.replace(/^(?!75)\d{5} /, ""))}</span></div>
        <div class="droite prix"><b class="${i < 3 ? "vert" : ""}">${euros(s.prix, 3)} €</b><span class="gris">${memeJour(s.maj, new Date()) ? "aujourd'hui" : `le ${s.maj.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`}</span></div>
      </a>`).join("")}</div>` : etat.erreurCarburant ? message(etat.erreurCarburant, "probleme", "travaux") : etat.stations ? message("Aucune station trouvée à moins de 10 km.", "carburant", "neutre") : ATTENTE}
    <p class="gris">Prix officiels déclarés par les stations. Rayon de 10 km à vol d'oiseau.${etat.position ? " Classement estimé pour un plein de 40 L, trajet aller-retour compris." : ""}</p>`
}

const DEPARTEMENTS = { 75: "Paris", 77: "77", 78: "78", 91: "91", 92: "92", 93: "93", 94: "94", 95: "95" }

function pageCalcul() {
  const champ = (cle, nom, exemple) => `<label>${nom}<input name="${cle}" inputmode="decimal" autocomplete="off" placeholder="${exemple}" value="${h(etat.course[cle])}"></label>`
  const lieu = (cle, nom) => `<label>${nom}<select name="${cle}"><option value="">Non précisé</option>${Object.entries(DEPARTEMENTS).map(([code, d]) => `<option value="${code}" ${etat.course[cle] === code ? "selected" : ""}>${d}</option>`).join("")}</select></label>`
  return `
    <header><h1>Calcul</h1></header>
    <div id="resultat" aria-live="polite">${resultat()}</div>
    <form class="carte" id="course">
      ${champ("prix", "Prix affiché (€)", "ex. 28,49")}${champ("approcheMin", "Approche (min)", "ex. 9")}${champ("approcheKm", "Approche (km)", "ex. 2,1")}
      ${champ("km", "Course (km)", "ex. 28,5")}${champ("arrets", "Arrêts", "0")}${lieu("depart", "Départ")}${lieu("arrivee", "Arrivée")}
    </form>
    <p class="gris">Prix « net de frais », comme sur la carte Uber. Même calcul que le double tap ; les minutes sont le trajet client estimé, à l'heure actuelle.</p>`
}

/** Réécrit la saisie comme une carte Uber, pour passer par le même calcul que le raccourci. */
function resultat() {
  const c = etat.course
  const n = (cle) => parseFloat(String(c[cle]).replace(",", "."))
  if (![n("prix"), n("approcheMin"), n("approcheKm"), n("km")].every((x) => x >= 0) || !n("prix") || !n("km")) {
    return `<div class="resultat neutre"><div><b>–</b>€/km</div><div><b>–</b>min</div><div><b>–</b>€/h</div><p>Remplissez le prix, l'approche et la course.</p></div>`
  }
  const texte = [`${n("prix").toFixed(2)} €`, "Montant net de frais", `${Math.round(n("approcheMin"))} min (${n("approcheKm").toFixed(1)} km)`,
    c.depart && `${c.depart}000`, n("arrets") > 0 && `${Math.round(n("arrets"))} arrêts`, `Course de ${n("km").toFixed(1)} km`, c.arrivee && `${c.arrivee}000`]
    .filter(Boolean).join("\n")
  const r = analyser(texte, { reglages })
  if (!r.memo) return `<div class="resultat neutre"><p>Ces chiffres semblent impossibles. Vérifiez la saisie.</p></div>`
  const [parKm, minutes, parHeure] = r.message.split("\n")[1].split(" | ").map((x) => x.replace("≈ ", "").split(" "))
  const [couleur, verdict] = { "🟩": ["vert", "Rentable"], "🟧": ["orange", "Moyen"], "🟥": ["rouge", "Peu rentable"] }[r.pastille]
  const bloc = ([valeur, unite]) => `<div><b>${h(valeur)}</b>${h(unite)}</div>`
  return `<div class="resultat ${couleur}"><strong>${verdict}${r.message.includes("⭐️") ? " ⭐️ objectif atteint" : ""}</strong>${bloc(parKm)}${bloc(minutes)}${bloc(parHeure)}
    <p>${euros(r.memo.net)} € nets, voiture déduite (${euros(reglages.coutParKm)}\u00a0€/km)</p></div>`
}

const RAFRAICHIR_TRAINS = 5 // minutes

function pageTrains() {
  const maintenant = new Date()
  const trains = (etat.trains || []).filter((t) => t.heure > maintenant)
  const gares = [...new Set(trains.map((t) => t.gare))].sort((a, b) => a.localeCompare(b, "fr"))
  const choisis = gares.includes(etat.gare) ? trains.filter((t) => t.gare === etat.gare) : trains
  const ligne = (t) => `
    <a class="ligne sortie souple" href="${itineraire(t)}">
      <div><b>${h(t.gare)}</b><span class="gris">${h(t.train)}${t.nombre > 1 ? ` × ${t.nombre}` : ""} · ${heure(t.heure)}${t.retard >= 5 ? ` · <span class="orange">+${t.retard} min</span>` : ""}${loin(t)}</span></div>
      <div class="droite"><span class="gris">dans</span><b${t.heure - maintenant < 30 * 60000 ? ' class="vert"' : ""}>${dans(t.heure)}</b></div>
    </a>`
  return `
    <header><h1>Trains</h1><button class="rond" data-page="accueil" aria-label="Fermer les trains">${icone("fermer")}</button></header>${fraicheur("trains", 10)}
    ${gares.length ? `<div class="choix">${["", ...gares].map((g) => `<button data-gare="${h(g)}" aria-pressed="${g === (gares.includes(etat.gare) ? etat.gare : "")}">${h(g || "Toutes")}</button>`).join("")}</div>` : ""}
    ${choisis.length ? `<div class="liste">${choisis.slice(0, 40).map(ligne).join("")}</div>`
    : etat.erreurTrains ? message("Trains indisponibles. Vérifiez votre connexion.", "probleme", "travaux") : etat.trains ? message("Aucune arrivée connue dans les 2 heures.", "trains", "neutre") : ATTENTE}
    <p class="gris">Arrivées des 2 prochaines heures, retards compris (+) : TGV, Ouigo, Intercités. Source SNCF ; un train peut manquer, surtout les Eurostar. Touchez une ligne pour y aller avec Waze.</p>`
}

// ---------- Ma journée ----------

const journees = () => lire("journees", {})
const SAISIES = [["gains", "Gains nets de frais (€)", "ex. 210,50"], ["heures", "Heures en ligne", "ex. 10,5"], ["km", "Km parcourus", "ex. 240"], ["carburant", "Carburant (€)", "ex. 30"], ["autres", "Autres frais (€)", "0"]]
const nombreOuVide = (n) => (n || n === 0 ? h(String(n).replace(".", ",")) : "")
const jourChoisi = () => etat.jourSaisi || jourDeTravail(new Date())
const entier = (n) => `${n < 0 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString("fr-FR")}`

/** Partie calculée de la page, seule réécrite pendant la saisie. */
function bilanJour() {
  const toutes = journees()
  const jour = toutes[jourChoisi()]
  if (!(jour?.gains > 0)) return `<div class="resultat neutre"><p>Remplissez vos gains du jour, tels qu'affichés par Uber.</p></div>`
  const b = bilan([jour], reglages)
  const bloc = (valeur, unite) => `<div><b>${valeur}</b>${unite}</div>`
  return `<div class="resultat ${b.benefice > 0 ? "vert" : "rouge"}"><strong>Bénéfice du jour</strong>${bloc(entier(b.benefice), "€")}${bloc(b.parHeure === null ? "–" : entier(b.parHeure), "€/h")}${bloc(b.parKm === null ? "–" : euros(b.parKm), "€/km")}
    <p>${entier(b.gains)} € de gains − ${entier(b.frais)} € de frais</p></div>`
}

function bilanPeriodes() {
  const toutes = journees()
  const jour = dateDe(jourChoisi())
  const decaler = (n) => cleJour(new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + n, 12))
  const lundi = -((jour.getDay() + 6) % 7)
  const mois = cleJour(jour).slice(0, 7)
  const ligne = (nom, l) => {
    const b = bilan(l, reglages)
    return `<div class="ligne souple"><div><b>${nom}</b><span class="gris">${b.jours} jour${b.jours > 1 ? "s" : ""} · ${euros(b.heures, 1)} h · ${entier(b.gains)} € de gains</span></div>
      <div class="droite prix"><b class="${b.benefice > 0 ? "vert" : "rouge"}">${entier(b.benefice)} €</b><span class="gris">${b.parHeure === null ? "" : `${entier(b.parHeure)} €/h`}</span></div></div>`
  }
  const semaine = entre(toutes, decaler(lundi), decaler(lundi + 6))
  const duMois = entre(toutes, `${mois}-01`, `${mois}-31`)
  const meilleurs = meilleursJours(entre(toutes, decaler(-60), decaler(0)), reglages)
  const nomJour = (j) => ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][j]
  return `${duMois.length || semaine.length ? `<h2>Bénéfice</h2><div class="liste">${semaine.length ? ligne("Semaine", semaine) : ""}${duMois.length ? ligne(jour.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase()), duMois) : ""}</div>` : ""}
    ${meilleurs.length > 1 ? `<h2>Vos meilleurs jours</h2><div class="liste">${meilleurs.map((m, i) => `<div class="ligne"><div><b>${nomJour(m.jour)}</b><span class="gris">${m.jours} journée${m.jours > 1 ? "s" : ""}</span></div><div class="droite prix"><b${i ? "" : ' class="vert"'}>${entier(m.parHeure)} €/h</b></div></div>`).join("")}</div><p class="gris">Sur 60 jours, frais déduits.</p>` : ""}`
}

function pageJournee() {
  const choisi = jourChoisi()
  const valeurs = journees()[choisi] || {}
  const dernier = dateDe(jourDeTravail(new Date()))
  const jours = Array.from({ length: 14 }, (_, i) => cleJour(new Date(dernier.getFullYear(), dernier.getMonth(), dernier.getDate() - i, 12)))
  const nom = (cle, i) => ["Aujourd'hui", "Hier"][i] || dateDe(cle).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })
  const frais = (cle, texte) => `<label>${texte}<input name="${cle}" inputmode="decimal" autocomplete="off" value="${nombreOuVide(reglages[cle])}"></label>`
  return `
    <header><h1>Ma journée</h1><button class="rond" data-page="accueil" aria-label="Fermer ma journée">${icone("fermer")}</button></header>
    <div class="choix">${jours.map((cle, i) => `<button data-date="${cle}" aria-pressed="${cle === choisi}">${nom(cle, i)}</button>`).join("")}</div>
    <div id="bilan" aria-live="polite">${bilanJour()}</div>
    <form class="carte" id="journee" data-jour-saisi="${choisi}">
      ${SAISIES.map(([cle, texte, exemple]) => `<label>${texte}<input name="${cle}" inputmode="decimal" autocomplete="off" placeholder="${exemple}" value="${nombreOuVide(valeurs[cle])}"></label>`).join("")}
    </form>
    <div id="periodes">${bilanPeriodes()}</div>
    <h2>Vos frais fixes</h2>
    <form class="carte" id="frais">
      ${frais("locationMois", "Location par mois (€)")}${frais("nettoyageSemaine", "Nettoyage par semaine (€)")}${frais("joursSemaine", "Jours travaillés par semaine")}${frais("partCotisations", "Cotisations et impôts (%)")}
    </form>
    <p class="gris" id="parJour">${partFixe()}</p>`
}
const partFixe = () => `Soit ${entier(fraisFixes(reglages))} € par jour travaillé.${reglages.partCotisations ? "" : " Bénéfice avant cotisations et impôts."} Tout reste sur ce téléphone.`

function pageReglages() {
  const champ = (cle, nom) => `<label>${nom}<input name="${cle}" inputmode="decimal" value="${h(String(reglages[cle]).replace(".", ","))}"></label>`
  return `
    <header><h1>Réglages</h1><button class="rond" data-page="accueil" aria-label="Fermer les réglages">${icone("fermer")}</button></header>
    <form class="carte" id="reglages">
      ${champ("coutParKm", "Coût par km (€)")}${champ("cotisations", "Cotisations (%)")}${champ("attenteMinutes", "Attente entre 2 offres (min)")}
      ${champ("margeMinutes", "Montée et descente (min)")}${champ("objectifHeure", "Objectif ⭐️ (€/h)")}${champ("objectifMinute", "Objectif ⭐️ (€/min)")}
    </form>
    <p class="gris">Le double tap reprend ces réglages quand vous recopiez le script dans Scriptable, à la place de l'ancien.</p>
    <button class="bouton doux" id="copier">Copier le script du double tap</button>
    ${reglages.clePrim ? `<button class="bouton danger" id="oublier">Effacer mon jeton Trafic</button>` : ""}`
}

const PAGES = { accueil: pageAccueil, agenda: pageAgenda, trafic: pageTrafic, carburant: pageCarburant, calcul: pageCalcul, reglages: pageReglages, trains: pageTrains, journee: pageJournee }

/** Remplace seulement les morceaux qui ont changé : pas de saut, pas de toucher perdu. Rend les morceaux neufs. */
function poser(parent, html) {
  if (parent.pose === html) return []
  parent.pose = html
  const modele = document.createElement("template")
  modele.innerHTML = html
  const ouverts = [...parent.querySelectorAll("details[open]")].map((d) => d.dataset.id)
  modele.content.querySelectorAll("details").forEach((d) => { d.open = ouverts.includes(d.dataset.id) })
  const anciens = [...parent.children]
  const neufs = [...modele.content.children]
  anciens.slice(neufs.length).forEach((a) => a.remove())
  return neufs.filter((n, i) => {
    if (anciens[i]?.isEqualNode(n)) return false
    if (anciens[i]) anciens[i].replaceWith(n)
    else parent.append(n)
    return true
  })
}

document.documentElement.style.overflowAnchor = "none" // on garde la place nous-mêmes : Safari ne le fait pas

function afficher() {
  const page = $("page")
  const haut = (i) => page.children[i]?.getBoundingClientRect().top
  // Repère : le premier bloc dont le haut est à l'écran ; il doit rester où il est.
  const repere = scrollY > 0 ? [...page.children].findIndex((c, i) => !c.hidden && haut(i) >= 0 && haut(i) < innerHeight) : -1
  const avant = haut(repere)
  page.className = page.dataset.nom === etat.onglet ? "" : "entre" // fondu au changement de page seulement
  page.dataset.nom = etat.onglet
  for (const morceau of poser(page, PAGES[etat.onglet]())) {
    const c = morceau.matches(".choix") ? morceau.querySelector("[aria-pressed=true]") : null // le choix actif reste visible
    if (c) morceau.scrollLeft = c.offsetLeft - (morceau.clientWidth - c.offsetWidth) / 2
  }
  if (repere >= 0 && haut(repere) !== undefined) scrollBy(0, haut(repere) - avant)
  const incidents = age("lignes") > 15 ? 0 : incidentsReels().length // un vieux nombre tromperait
  poser($("onglets"), ONGLETS.map(([cle, nom]) => `<button data-page="${cle}" ${etat.onglet === cle ? 'aria-current="page"' : ""}>${icone(cle)}${nom}${cle === "trafic" && incidents ? `<em>${incidents}</em>` : ""}</button>`).join(""))
}

/** Des données viennent d'arriver : on ne touche ni à un formulaire en cours de saisie, ni à l'écran sous le doigt. */
let doigt = false
let enAttente = false
const rafraichir = (...pages) => {
  if (!pages.includes(etat.onglet) || ["INPUT", "SELECT"].includes(document.activeElement?.tagName)) return
  if (doigt) enAttente = true
  else afficher()
}
let relache
document.addEventListener("touchstart", () => { // sert aussi à iOS pour appliquer :active
  clearTimeout(relache)
  doigt = true
}, { passive: true })
for (const fin of ["touchend", "touchcancel"]) {
  document.addEventListener(fin, () => {
    clearTimeout(relache)
    relache = setTimeout(() => { // le clic arrive juste après le lever du doigt
      doigt = false
      if (enAttente) rafraichir(etat.onglet)
      enAttente = false
    }, 300)
  }, { passive: true })
}

// ---------- Chargements ----------

/** Une coupure de réseau est retentée une fois ; un refus (4xx) ne l'est pas. */
async function json(url, options, delai = 8000) {
  for (let essai = 1; ; essai++) {
    try {
      const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout?.(delai * essai) })
      if (!reponse.ok) throw Object.assign(new Error(`HTTP ${reponse.status}`), { statut: reponse.status })
      return await reponse.json()
    } catch (e) {
      if (essai > 1 || e.statut < 500 || !navigator.onLine) throw e
      await new Promise((suite) => setTimeout(suite, 1000))
    }
  }
}

/** Pas deux fois la même demande en même temps. */
const enCours = new Set()
async function uneFois(nom, charger) {
  if (enCours.has(nom)) return
  enCours.add(nom)
  await charger().finally(() => enCours.delete(nom))
}

const reunir = () => {
  etat.evenements = etat.agenda && [...etat.agenda, ...(etat.football || [])].sort((x, y) => x.debut - y.debut || y.capacite - x.capacite)
}

async function lireAgenda(maintenant) {
  const page = (n) => json(urlEvenements(maintenant, JOURS, n * 100))
  const premiere = await page(0)
  const pages = Math.min(4, Math.ceil(premiere.total_count / 100))
  const suite = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => page(i + 1)))
  return lireEvenements([premiere, ...suite].flatMap((p) => p.results), maintenant, JOURS)
}

/** L'agenda et le football arrivent chacun de leur côté ; en cas d'échec, les données précédentes restent. */
function chargerEvenements() {
  const maintenant = new Date()
  const recevoir = (nom, demande) => uneFois(nom, async () => {
    try {
      etat[nom] = await demande()
      conserver(nom, etat[nom])
      reunir()
    } catch (e) { /* l'âge des données, ou leur absence, est affiché */ }
    if (nom === "agenda") etat.erreurEvenements = !etat.agenda
    else etat.footballAbsent = !etat.football
    rafraichir("accueil", "agenda")
  })
  if (age("agenda") >= 30) recevoir("agenda", () => lireAgenda(maintenant))
  if (age("football") >= 180) recevoir("football", async () => lireFootball(await json(urlFootball(maintenant)), maintenant, JOURS))
}

async function chargerTrafic() {
  const cle = reglages.clePrim
  if (cle) await uneFois(`trafic ${cle}`, () => lireTrafic(cle))
}
async function lireTrafic(cle) {
  try {
    // Alertes activées : le serveur connaît déjà le jeton et renvoie un résumé, au lieu de plusieurs Mo.
    const lignes = (await parServeur("/trafic"))?.lignes || lirePerturbations(await json(URL_PERTURBATIONS, { headers: { apikey: cle } }, 20000), new Date())
    if (cle !== reglages.clePrim) return // jeton effacé ou changé entre-temps
    for (const i of lignes.flatMap((l) => l.incidents)) {
      i.titre = sansHtml(i.titre)
      i.message = sansHtml(i.message)
    }
    etat.lignes = lignes
    etat.erreurTrafic = ""
    conserver("lignes", lignes)
    annoncerNouveautes()
  } catch (e) {
    if (cle !== reglages.clePrim) return
    if (e.statut === 401) { // 403 : blocage passager possible, on garde le jeton
      reglages.clePrim = ""
      garderReglages()
      etat.lignes = null
      etat.erreurTrafic = "Jeton refusé. Vérifiez-le, puis collez-le de nouveau."
    } else {
      etat.erreurTrafic = "Informations trafic indisponibles pour l'instant."
    }
  }
  rafraichir("accueil", "trafic")
}

/** Résumé préparé par le serveur des alertes, ou null : on lit alors la source nous-mêmes. */
const parServeur = (chemin) => (SERVEUR && reglages.alertes ? json(SERVEUR + chemin, { headers: { "x-cle": reglages.clePrim } }, 12000).catch(() => null) : null)

/** `direct` : près d'1 Mo sans le serveur, donc seulement quand la page Trains est ouverte. */
const chargerTrains = (direct) => uneFois("trains", async () => {
  try {
    const recu = await parServeur("/trains")
    if (recu) etat.trains = recu.trains.map((t) => ({ ...t, heure: new Date(t.heure) }))
    else if (direct) {
      const reponse = await fetch(URL_TRAINS, { signal: AbortSignal.timeout?.(20000) })
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`)
      etat.trains = lireTrains(new Uint8Array(await reponse.arrayBuffer()), new Date())
    } else return
    etat.erreurTrains = false
    conserver("trains", etat.trains)
  } catch (e) {
    etat.erreurTrains = true
  }
  rafraichir("accueil", "trains")
})

/** Signale les incidents apparus depuis la dernière lecture, avec le nom des lignes. */
function annoncerNouveautes() {
  const connus = lire("incidents", null)
  const actuels = incidentsReels().flatMap((l) => l.incidents.filter((i) => !i.prevu).map((i) => ({ cle: `${l.id}|${i.id}`, nom: l.nom })))
  garder("incidents", actuels.map((i) => i.cle))
  if (!connus) return
  const noms = [...new Set(actuels.filter((i) => !connus.includes(i.cle)).map((i) => i.nom))]
  if (!noms.length) return
  annoncer(`Nouvel incident : ${noms.slice(0, 4).join(", ")}${noms.length > 4 ? "…" : ""}`, 8000)
}

async function chargerCarburant() {
  const demande = reglages.carburant
  const position = etat.position || PARIS
  if (!etat.stations && !etat.position) {
    etat.stations = retrouver(nomStations(), 48)
    rafraichir("carburant")
  }
  try {
    const { results } = await json(urlCarburant(demande, position.lat, position.lon))
    if (demande !== reglages.carburant || position !== (etat.position || PARIS)) return // une demande plus récente est partie
    etat.stations = lireStations(results, position, new Date())
    etat.erreurCarburant = ""
    conserver(nomStations(), etat.stations, !etat.position)
  } catch (e) {
    if (demande !== reglages.carburant || position !== (etat.position || PARIS)) return
    etat.erreurCarburant = "Prix indisponibles. Vérifiez votre connexion."
  }
  rafraichir("carburant")
}

let finAnnonce
function annoncer(texte, duree) {
  clearTimeout(finAnnonce) // sinon la fin du message précédent masque celui-ci
  $("annonce").textContent = texte
  $("annonce").classList.add("visible")
  finAnnonce = setTimeout(() => $("annonce").classList.remove("visible"), duree)
}

/** iOS oublie parfois de répondre : après le délai, on rend la main. */
const auPlus = (ms, message, promesse) => Promise.race([promesse, new Promise((_, ko) => { setTimeout(() => ko(new Error(message)), ms) })])

const INTROUVABLE = "Position introuvable. Réessayez."
const lirePosition = () => auPlus(30000, INTROUVABLE, new Promise((ok, ko) => {
  navigator.geolocation.getCurrentPosition(({ coords }) => ok(coords),
    (e) => ko(new Error(e.code === 1 ? "Position refusée. Autorisez-la pour Safari dans les Réglages." : INTROUVABLE)), { timeout: 10000, maximumAge: 60000 })
}))

async function localiser() {
  etat.recherchePosition = true
  afficher()
  try {
    const coords = await lirePosition()
    etat.position = { lat: +coords.latitude.toFixed(3), lon: +coords.longitude.toFixed(3) } // au quartier près
    etat.positionLue = Date.now()
    etat.stations = null
    etat.erreurCarburant = ""
    chargerCarburant()
  } catch (e) {
    annoncer(e.message, 6000)
  }
  etat.recherchePosition = false
  rafraichir("accueil", "carburant", "agenda")
}

// ---------- Alertes ----------

const REFUSEES = "Notifications refusées. Autorisez-les dans Réglages › Notifications › Score Course."

async function serveur(methode, chemin, corps) {
  const reponse = await fetch(SERVEUR + chemin, {
    method: methode, headers: { "x-cle": reglages.clePrim, ...(corps && { "content-type": "application/json" }) },
    body: corps && JSON.stringify(corps), signal: AbortSignal.timeout?.(30000),
  })
  const recu = await reponse.json().catch(() => ({}))
  if (!reponse.ok) {
    const message = reponse.status !== 403 ? `Serveur : ${recu.erreur || reponse.status}.`
      : chemin === "/abonnement" && methode === "POST" ? "Ce serveur est déjà relié à un autre jeton." : "Les alertes se sont arrêtées. Activez-les de nouveau."
    throw Object.assign(new Error(message), { statut: reponse.status })
  }
  return recu
}

function messageAlertes(e) {
  if (e.statut === 403) { // le serveur ne nous connaît plus : à réactiver d'un geste
    reglages.alertes = false
    garderReglages()
  }
  return e.name === "TypeError" || e.name === "TimeoutError" ? "Serveur injoignable. Réessayez."
    : e.name === "NotAllowedError" ? REFUSEES : e.name === "Error" ? e.message : "Notifications indisponibles pour l'instant. Réessayez."
}

/** Une action à la fois ; l'erreur éventuelle s'affiche dans la carte. */
async function agir(action) {
  if (etat.alertesOccupees) return
  etat.alertesOccupees = true
  etat.erreurAlertes = ""
  const travail = action()
  afficher()
  try {
    await travail
  } catch (e) {
    etat.erreurAlertes = messageAlertes(e)
  }
  etat.alertesOccupees = false
  rafraichir("trafic")
}

async function abonner() {
  const { pushManager } = await navigator.serviceWorker.register("sw.js")
  await auPlus(15000, "Installation impossible. Fermez l'appli, puis rouvrez-la.", navigator.serviceWorker.ready)
  const { cle } = await serveur("GET", "/cle")
  const octets = Uint8Array.from(atob(cle.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
  const inscrire = async (abonnement) => serveur("POST", "/abonnement", {
    abonnement: (abonnement || await auPlus(30000, "Notifications indisponibles. Réessayez.",
      pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets }))).toJSON(),
    rayonKm: reglages.rayonKm,
  })
  let actuel = await pushManager.getSubscription()
  const cleActuelle = actuel?.options?.applicationServerKey
  if (cleActuelle && String(new Uint8Array(cleActuelle)) !== String(octets)) { // fait pour un ancien serveur
    await actuel.unsubscribe()
    actuel = null
  }
  try {
    etat.alertes = await inscrire(actuel)
  } catch (e) {
    if (!actuel || !/notification refusée \(4/.test(e.message)) throw e
    await actuel.unsubscribe() // abonnement mort : le téléphone redonnerait toujours le même
    etat.alertes = await inscrire()
  }
  reglages.alertes = true
  garderReglages()
}

function activer() {
  const permission = Notification.requestPermission() // tout de suite : iOS l'exige pendant le toucher
  agir(async () => {
    if (await permission !== "granted") throw new Error(REFUSEES)
    await abonner()
    await envoyerPosition().catch(() => { etat.erreurAlertes = "Alertes activées. Il manque votre position : touchez « Envoyer ma position »." })
  })
}

async function envoyerPosition() {
  const coords = await lirePosition()
  await serveur("POST", "/position", { lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) })
  etat.alertes = await serveur("GET", "/etat")
}

async function changerRayon(km) {
  const avant = reglages.rayonKm
  reglages.rayonKm = km
  try {
    await abonner()
  } catch (e) {
    reglages.rayonKm = avant // le serveur est resté sur l'ancien
    throw e
  }
}

async function arreter() {
  const enregistrement = await navigator.serviceWorker.getRegistration()
  await serveur("DELETE", "/abonnement").catch((e) => { if (e.statut !== 403) throw e }) // 403 : déjà arrêtées
  await enregistrement?.pushManager.getSubscription().then((a) => a?.unsubscribe()).catch(() => {})
  reglages.alertes = false
  etat.alertes = null
  garderReglages()
}

async function suivreAlertes() {
  if (!SERVEUR || !reglages.alertes || !reglages.clePrim || etat.alertesOccupees) return
  try {
    const recu = await serveur("GET", "/etat")
    if (etat.alertesOccupees) return
    etat.alertes = recu
    etat.erreurAlertes = Notification.permission === "granted" ? "" : REFUSEES
  } catch (e) {
    if (etat.alertesOccupees) return
    const message = messageAlertes(e)
    if (e.statut === 403 || !etat.alertes) etat.erreurAlertes = message // sinon, l'état connu reste affiché
  }
  rafraichir("trafic")
}

/** Le script du double tap, avec les réglages de l'appli : les deux donnent alors le même résultat. */
const avecReglages = (script) => ["coutParKm", "cotisations", "attenteMinutes", "margeMinutes", "objectifHeure", "objectifMinute"]
  .reduce((t, cle) => t.replace(new RegExp(`^(  ${cle}: )[\\d.]+`, "m"), `$1${reglages[cle]}`), script)

// ---------- Gestes ----------

const ouvrir = (page) => {
  if (!PAGES[page]) return
  etat.onglet = page
  afficher()
  scrollTo(0, 0)
  if (page === "carburant" && (!etat.stations || age(nomStations()) >= 30)) chargerCarburant()
  if (page === "trains" && age("trains") >= 1) chargerTrains(true)
}
navigator.serviceWorker?.addEventListener("message", (e) => (e.data?.maj ? versionPrete() : ouvrir(e.data?.page)))

// ---------- Nouvelle version (voir sw.js) ----------

let touchee = false // l'utilisateur s'est déjà servi de la page
let prete = false
document.addEventListener("pointerdown", () => { touchee = true }, { passive: true })
function versionPrete() {
  prete = true
  if (!touchee) changerVersion()
}
/** Recharge depuis le téléphone, sans couper une saisie ou une activation. Une fois par minute au plus. */
function changerVersion() {
  if (!prete || etat.alertesOccupees || etat.recherchePosition || document.querySelector("#page input")) return
  try {
    if (Date.now() - (sessionStorage.getItem("maj") || 0) < 60000) return
    sessionStorage.setItem("maj", Date.now())
  } catch (e) {
    return // sans mémoire, pas de garde-fou : la version servira à la prochaine ouverture
  }
  location.replace(`/?page=${etat.onglet}`)
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button")
  if (!b) return
  if (b.dataset.page) {
    if (b.dataset.page === "agenda") {
      etat.filtre = b.dataset.filtre || "tout"
      etat.jour = ""
    }
    ouvrir(b.dataset.page)
  } else if (b.dataset.jour) {
    etat.jour = b.dataset.jour
    afficher()
  } else if (b.dataset.date) {
    etat.jourSaisi = b.dataset.date === jourDeTravail(new Date()) ? "" : b.dataset.date
    afficher()
  } else if ("gare" in b.dataset) {
    etat.gare = b.dataset.gare
    afficher()
  } else if (b.dataset.filtre) {
    etat.filtre = b.dataset.filtre
    afficher()
  } else if (b.dataset.carburant) {
    reglages.carburant = b.dataset.carburant
    garderReglages()
    etat.stations = null
    etat.erreurCarburant = ""
    afficher()
    chargerCarburant()
  } else if (b.id === "localiser") {
    localiser()
  } else if (b.id === "activer") {
    activer()
  } else if (b.id === "situer") {
    agir(envoyerPosition)
  } else if (b.dataset.rayon) {
    agir(() => changerRayon(+b.dataset.rayon))
  } else if (b.id === "copier") {
    const script = fetch("ScoreCourse.js").then((r) => (r.ok ? r.text() : Promise.reject(new Error("absent")))).then((t) => new Blob([avecReglages(t)], { type: "text/plain" }))
    navigator.clipboard.write([new ClipboardItem({ "text/plain": script })]) // iOS exige la copie pendant le toucher
      .then(() => { b.textContent = "Copié ✓ Collez-le dans Scriptable" }, () => { b.textContent = "Copie impossible. Réessayez." })
  } else if (b.id === "arreter") {
    agir(arreter)
  } else if (b.id === "oublier") {
    const oublier = () => {
      reglages.clePrim = ""
      reglages.alertes = false
      garderReglages()
      etat.lignes = null
      afficher()
    }
    // Le serveur efface aussi sa copie du jeton : sans lui, on n'efface rien plutôt que de le laisser croire.
    if (reglages.alertes) arreter().then(oublier, () => annoncer("Serveur injoignable : rien n'est effacé. Réessayez.", 6000))
    else oublier()
  }
})

document.addEventListener("submit", (e) => {
  e.preventDefault()
  document.activeElement?.blur()
  if (e.target.id !== "cle") return
  const cle = new FormData(e.target).get("cle").trim()
  if (!cle) return
  if (/[^\x21-\x7e]/.test(cle)) {
    etat.erreurTrafic = "Jeton invalide : recopiez-le sans espace ni accent."
    return afficher()
  }
  reglages.clePrim = cle
  garderReglages()
  etat.erreurTrafic = ""
  afficher()
  chargerTrafic()
})

document.addEventListener("input", (e) => {
  const formulaire = e.target.form?.id
  if (formulaire === "course") {
    etat.course[e.target.name] = e.target.value
    $("resultat").innerHTML = resultat()
  } else if (formulaire === "journee" || formulaire === "frais") {
    const texte = e.target.value.trim().replace(/\s/g, "").replace(",", ".")
    const n = texte === "" ? 0 : Number(texte)
    if (!(n >= 0 && n <= 20000)) return
    if (formulaire === "frais") {
      reglages[e.target.name] = n
      garderReglages()
      $("parJour").textContent = partFixe()
    } else {
      const toutes = journees()
      const cle = e.target.form.dataset.jourSaisi // le jour affiché, même si minuit est passé
      const jour = { ...toutes[cle], [e.target.name]: n }
      if (Object.values(jour).some(Boolean)) toutes[cle] = jour
      else delete toutes[cle]
      garder("journees", toutes)
    }
    $("bilan").innerHTML = bilanJour()
    $("periodes").innerHTML = bilanPeriodes()
  } else if (formulaire === "reglages") {
    const n = parseFloat(e.target.value.replace(",", "."))
    if (n >= 0 && n <= 200) {
      reglages[e.target.name] = n
      garderReglages()
    }
  }
})

function actualiser() {
  if (document.hidden) return
  rafraichir("accueil", "agenda", "trafic", "trains") // heures et âges
  if (age("trains") >= RAFRAICHIR_TRAINS) chargerTrains(etat.onglet === "trains")
  if (age("lignes") >= 1) chargerTrafic()
  suivreAlertes()
  if (etat.erreurCarburant) chargerCarburant()
  chargerEvenements()
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return
  changerVersion()
  navigator.serviceWorker?.controller?.postMessage("verifier")
  actualiser()
})
addEventListener("online", actualiser)
setInterval(actualiser, 120000)

const demandee = new URLSearchParams(location.search).get("page")
if (PAGES[demandee]) etat.onglet = demandee
try { // d'abord les dernières données gardées, avec leur âge ; elles sont rafraîchies juste après
  etat.agenda = retrouver("agenda", 48)
  etat.football = retrouver("football", 48)
  if (reglages.clePrim) etat.lignes = retrouver("lignes", 2)
  etat.trains = retrouver("trains", 1)
  reunir()
  afficher()
} catch (e) { // données abîmées : on repart de zéro plutôt que de rester sur un écran vide
  oublierDonnees()
  for (const nom in recues) delete recues[nom]
  Object.assign(etat, { agenda: null, football: null, evenements: null, lignes: null, trains: null })
  afficher()
}
if (etat.onglet === "carburant") chargerCarburant()
actualiser()
navigator.serviceWorker?.register("sw.js").catch(() => {}) // ouverture sans réseau ; les notifications s'activent à part
