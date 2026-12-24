import {
  affluence, CARBURANTS, classerStations, distanceKm, libelleAffluence, lireEvenements, lireFootball, lirePerturbations, lireStations,
  URL_PERTURBATIONS, urlCarburant, urlEvenements, urlFootball,
} from "./donnees.js"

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
  } catch (e) { /* stockage plein ou bloqué : l'appli marche quand même, sans mémoire */ }
}
const reglages = { ...REGLAGES, coutParKm: 0.12, carburant: "e10", clePrim: "", alertes: false, rayonKm: 5, ...lire("reglages", {}) }

// ---------- État ----------

const etat = {
  onglet: "accueil", filtre: "tout", jour: "", recherchePosition: false,
  evenements: null, erreurEvenements: false, footballAbsent: false,
  lignes: null, erreurTrafic: "",
  stations: null, erreurCarburant: "", position: null,
  alertes: null, erreurAlertes: "", alertesOccupees: false,
  course: { prix: "", approcheMin: "", approcheKm: "", km: "", depart: "", arrivee: "", arrets: "" },
}

const $ = (id) => document.getElementById(id)
const h = (texte) => String(texte).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Les messages officiels contiennent du HTML : on n'en garde que le texte. */
const sansHtml = (html) => new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li)[^>]*>/gi, " "), "text/html").body.textContent.replace(/\s+/g, " ").trim()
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
  concert: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  sport: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 8V3M15.8 10.8l4.8-1.5M14.3 15.2l3 4M9.7 15.2l-3 4M8.2 10.8L3.4 9.3"/>',
  salon: '<path d="M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-4h4v4"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
}
const icone = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[nom]}</svg>`
const pastille = (nom, ton = nom) => `<span class="pastille ${ton}">${icone(nom)}</span>`
/** Pendant un chargement : des lignes vides à la place de la liste. */
const ATTENTE = `<div class="liste" role="img" aria-label="Chargement">${'<div class="ligne"><div class="attente"><i></i><i></i></div></div>'.repeat(4)}</div>`
/** « 108 AV DU GENERAL DE GAULLE » → « 108 Av du General de Gaulle ». Les sigles courts et les numéros de route restent. */
const sansCapitales = (t) => t.replace(/[\p{L}\d]+/gu, (m) => /^(DE|DU|DES|LA|LE|LES|ET|SUR)$/.test(m) ? m.toLowerCase()
  : /^\p{Lu}{3,}$/u.test(m) && !/^(ZAC|RER|CDG)$/.test(m) ? m[0] + m.slice(1).toLowerCase() : m)

// ---------- Pages ----------

const ONGLETS = [["accueil", "Accueil"], ["agenda", "Agenda"], ["trafic", "Trafic"], ["carburant", "Carburant"], ["calcul", "Calcul"]]
const TYPES = { concert: "Concerts", sport: "Sport", salon: "Salons" }

const incidentsReels = () => (etat.lignes || []).filter((l) => l.incidents.some((i) => !i.prevu))

function pageAccueil() {
  const maintenant = new Date()
  const { heures, pic } = affluence(etat.evenements || [], maintenant)
  const duJour = (etat.evenements || []).filter((e) => e.debut < maintenant || memeJour(e.debut, maintenant))
  const nombre = (type) => (etat.evenements ? duJour.filter((e) => e.type === type && (e.heureConnue === false || e.fin > maintenant)).length : null)
  const sorties = (etat.evenements || []).filter((e) => e.heureConnue !== false && e.fin > maintenant && e.fin - maintenant < 12 * 36e5 && e.capacite >= 1500)
    .sort((a, b) => a.fin - b.fin).slice(0, 4)
  const quand = `${memeJour(pic.debut, maintenant) ? "" : "demain "}vers ${pic.debut.getHours()} h`
  const prochaine = (type, aucune) => {
    const e = duJour.filter((x) => x.type === type && x.heureConnue !== false && x.fin > maintenant).sort((a, b) => a.fin - b.fin)[0]
    return e ? `${type === "salon" ? "ferme" : "sortie"} ≈ ${heure(e.fin)}` : aucune
  }
  const tuile = (page, ic, nom, valeur, detail, filtre = "") =>
    `<button class="tuile" data-page="${page}" data-filtre="${filtre}">${pastille(ic)}<b${valeur === null ? ' class="attente"' : ""}>${valeur ?? "–"}</b><span>${nom}<span class="gris">${detail}</span></span></button>`
  return `
    <header><h1>Score Course</h1><button class="rond" data-page="reglages" aria-label="Réglages">${icone("reglages")}</button></header>
    <section class="affluence">
      <span class="gris">${h(maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</span>
      <strong>Pic ${quand}</strong>${libelleAffluence(pic.niveau)} (estimée)
      <div class="barres" role="img" aria-label="Affluence estimée sur 24 heures, pic ${quand}">
        ${heures.map((x) => `<i class="${x === pic ? "pic" : x.niveau >= 7 ? "fort" : ""}" style="height:${Math.round((100 * x.niveau) / Math.max(10, pic.niveau))}%"></i>`).join("")}</div>
      <div class="heures">${[0, 6, 12, 18].map((i) => `<span>${heures[i].debut.getHours()} h</span>`).join("")}</div>
    </section>
    <h2>Prochaines sorties</h2>
    ${sorties.length ? `<div class="liste">${sorties.map(ligneSortie).join("")}</div>${boutonPosition("Voir les distances")}` : messageAgenda("Aucune grosse sortie dans les 12 heures.")}
    <h2>Opportunités du jour</h2>
    <div class="tuiles">
      ${tuile("agenda", "concert", "Concerts", nombre("concert"), prochaine("concert", "aucun aujourd'hui"), "concert")}
      ${tuile("agenda", "sport", "Sport", nombre("sport"), prochaine("sport", "aucun match"), "sport")}
      ${tuile("agenda", "salon", "Salons", nombre("salon"), prochaine("salon", "aucun ouvert"), "salon")}
      ${tuile("trafic", "trafic", "Perturbations", etat.lignes ? incidentsReels().length : reglages.clePrim && !etat.erreurTrafic ? null : "–",
    !reglages.clePrim ? "à activer" : incidentsReels().slice(0, 2).map((l) => h(l.nom)).join(", ") || "aucune ligne")}
    </div>
    <p class="gris">Affluence estimée d'après les habitudes de la journée et les sorties de salles. Distances à vol d'oiseau.</p>`
}

function messageAgenda(vide) {
  if (!etat.evenements && !etat.erreurEvenements) return ATTENTE
  return `<p class="carte gris">${etat.erreurEvenements ? "Agenda indisponible. Vérifiez votre connexion, puis rouvrez l'appli." : vide}</p>`
}

const boutonPosition = (texte) => (etat.position ? "" : `<button class="bouton doux" id="localiser" ${etat.recherchePosition ? "disabled" : ""}>${etat.recherchePosition ? "Recherche…" : texte}</button>`)

const ligneSortie = (e) => `
  <a class="ligne sortie" href="${itineraire(e)}">
    <div><b>${h(e.lieu)}</b><span class="gris">${e.type === "salon" ? "Fermeture" : "Sortie"} ≈ ${heure(e.fin)}${loin(e)}</span></div>
    <div class="droite">${e.fin - new Date() < 90000 ? "<b>maintenant</b>" : `<span class="gris">dans</span><b>≈ ${dans(e.fin)}</b>`}</div>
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
    <header><h1>Agenda</h1></header>
    <div class="choix">${jours.map((j, i) => `<button data-jour="${j.toDateString()}" aria-pressed="${j === choisi}">${nomCourt(j, i)}</button>`).join("")}</div>
    <div class="choix">${[["tout", "Tout"], ...Object.entries(TYPES)].map(([cle, nom]) => `<button data-filtre="${cle}" aria-pressed="${etat.filtre === cle}">${nom}</button>`).join("")}</div>
    ${bloc("", grandes)}${bloc("<h2>Petites salles</h2>", liste.filter((e) => e.capacite < PETITE_SALLE))}
    ${liste.length ? "" : messageAgenda("Rien de trouvé pour ce jour.")}
    <p class="gris">Classé par heure de sortie, estimée. Touchez une ligne pour y aller avec Waze. Sources : OpenAgenda (grandes salles) et openfootball (Ligue 1) ; un événement peut manquer.${etat.footballAbsent ? " Football indisponible pour l'instant." : ""}</p>`
}

function ligneEvenement(e) {
  const horaire = e.heureConnue === false ? "Heure à confirmer" : e.type === "salon"
    ? `${heure(e.debut)} à ${heure(e.fin)}` : `Début ${heure(e.debut)}`
  const contenu = `
    ${pastille(e.type)}
    <div><b>${h(e.lieu)}</b><span class="gris">${h(e.titre)}</span><span class="gris">${horaire}${loin(e)}</span></div>
    ${e.type === "salon" || e.heureConnue === false ? "" : `<div class="droite"><b>≈ ${heure(e.fin)}</b><span class="gris">sortie</span></div>`}`
  return e.lat ? `<a class="ligne" href="${itineraire(e)}">${contenu}</a>` : `<div class="ligne">${contenu}</div>`
}

function pageTrafic() {
  const entete = "<header><h1>Trafic</h1></header>"
  if (!reglages.clePrim) {
    return `${entete}
      <section class="carte"><b>Activez les alertes RER, trains et métros</b>
        <p class="gris" style="margin:8px 0">Île-de-France Mobilités donne une clé gratuite :</p>
        <p>1. Créez un compte sur <a class="bleu" href="https://prim.iledefrance-mobilites.fr" target="_blank" rel="noopener">prim.iledefrance-mobilites.fr</a>.<br>
        2. Dans votre compte, générez un jeton d'API.<br>3. Collez-le ici. Il reste sur ce téléphone, sauf si vous activez ensuite les alertes.</p>
        <form id="cle"><input class="long" name="cle" type="password" autocomplete="off" placeholder="Votre jeton" aria-label="Votre jeton"><button class="bouton">Activer</button></form>
        ${etat.erreurTrafic ? `<p class="rouge" style="margin-top:10px">${h(etat.erreurTrafic)}</p>` : ""}
      </section>`
  }
  const lignes = etat.lignes || []
  const bloc = (titre, prevus) => {
    const choisies = lignes.filter((l) => l.incidents.every((i) => i.prevu) === prevus)
    return choisies.length ? `<h2>${titre}</h2><div class="liste">${choisies.map(ligneTrafic).join("")}</div>` : ""
  }
  const vide = etat.erreurTrafic || (etat.lignes ? "Aucune perturbation sur les RER, trains, métros et trams." : "")
  return `${entete}${carteAlertes()}${bloc("Incidents en cours", false)}${bloc("Prévu : travaux et service réduit", true)}
    ${lignes.length && !etat.erreurTrafic ? "" : vide ? `<p class="carte gris">${h(vide)}</p>` : ATTENTE}
    <p class="gris">Mis à jour toutes les 2 minutes quand l'appli est ouverte.</p>`
}

function carteAlertes() {
  if (!SERVEUR) return ""
  const carte = (contenu) => `<section class="carte alertes"><b>Alertes près de vous</b>${contenu}${etat.erreurAlertes ? `<p class="rouge">${h(etat.erreurAlertes)}</p>` : ""}</section>`
  if (!("PushManager" in window && "serviceWorker" in navigator)) {
    return carte(`<p class="gris">Ouvrez l'appli depuis l'écran d'accueil pour les activer : dans Safari, touchez Partager, puis « Sur l'écran d'accueil ».</p>`)
  }
  const occupe = etat.alertesOccupees ? "disabled" : ""
  if (!reglages.alertes) {
    return carte(`<p class="gris">Une notification quand un train est touché ou qu'une salle se vide autour de vous, même appli fermée. Votre jeton et votre dernière position, au kilomètre près, sont alors enregistrés sur votre serveur Cloudflare.</p>
      <button class="bouton" id="activer" ${occupe}>${occupe ? "Un instant…" : "Activer les alertes"}</button>`)
  }
  const a = etat.alertes
  const age = a?.positionRecue ? Math.round((Date.now() - a.positionRecue) / 60000) : null
  const quand = age === null ? "" : age < 1 ? "à l'instant" : age < 60 ? `il y a ${age} min` : `il y a ${Math.floor(age / 60)} h`
  const suivi = !a ? "Vérification…" : a.actif ? `<span class="vert">●</span> Actives · position reçue ${quand}`
    : `<span class="orange">●</span> En pause · ${age === null ? "aucune position reçue" : `dernière position ${quand}`}`
  return carte(`<p>${suivi}</p>${a?.erreur ? `<p class="orange">${h(a.erreur)}</p>` : ""}
    <div class="choix">${[5, 10, 20].map((km) => `<button data-rayon="${km}" aria-pressed="${reglages.rayonKm === km}">${km} km</button>`).join("")}</div>
    <button class="bouton" id="situer" ${occupe}>${occupe ? "Un instant…" : "Envoyer ma position"}</button>
    <details data-id="alertes"><summary><div>Position automatique et arrêt</div></summary>
      <p class="gris">Reliez le double tap : chaque offre analysée enverra votre position. Sans position depuis 3 heures, les alertes se mettent en pause.</p>
      <button class="bouton doux" id="copier">1. Copier le nouveau script</button>
      <a class="bouton doux" href="scriptable:///run/ScoreCourse?serveur=${encodeURIComponent(SERVEUR)}&cle=${encodeURIComponent(reglages.clePrim)}">2. Relier le double tap</a>
      <button class="bouton danger" id="arreter" ${occupe}>Arrêter les alertes</button></details>`)
}

const ligneTrafic = (l) => `
  <details data-id="${h(l.id)}"><summary>${pastille("trafic", l.incidents[0].bloquant ? "trafic" : "travaux")}<div><b>${h(l.nom)}</b><span class="gris">${h(sansHtml(l.incidents[0].titre))}</span></div>
    <span class="badge ${l.incidents[0].bloquant ? "rouge" : "orange"}">${l.incidents[0].bloquant ? "Interrompu" : "Perturbé"}</span></summary>
    ${l.incidents.map((i) => `<p><b>${h(sansHtml(i.titre))}</b><br><span class="gris">${h(sansHtml(i.message))}</span></p>`).join("")}</details>`

function pageCarburant() {
  const stations = etat.position ? classerStations(etat.stations || [], reglages.coutParKm) : etat.stations || []
  return `
    <header><h1>Carburant</h1></header>
    <div class="choix">${Object.entries(CARBURANTS).map(([cle, nom]) => `<button data-carburant="${cle}" aria-pressed="${reglages.carburant === cle}">${nom}</button>`).join("")}</div>
    ${boutonPosition("Trouver autour de moi")}
    ${stations.length ? `<h2>${etat.position ? "Les plus avantageuses près de vous" : "Les moins chères, Paris centre"}</h2><div class="liste">${stations.slice(0, 8).map((s, i) => `
      <a class="ligne" href="${itineraire(s)}">
        <div><b>${h(sansCapitales(s.adresse))}</b><span class="gris">${euros(s.km, 1)} km · ${h(s.ville)}</span></div>
        <div class="droite"><b class="${i < 3 ? "vert" : ""}">${euros(s.prix, 3)} €</b><span class="gris">${memeJour(s.maj, new Date()) ? "aujourd'hui" : `le ${s.maj.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`}</span></div>
      </a>`).join("")}</div>` : etat.erreurCarburant || etat.stations ? `<p class="carte gris">${h(etat.erreurCarburant || "Aucune station trouvée à moins de 10 km.")}</p>` : ATTENTE}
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
      ${champ("prix", "Prix affiché (€)", "28,49")}${champ("approcheMin", "Approche (min)", "9")}${champ("approcheKm", "Approche (km)", "2,1")}
      ${champ("km", "Course (km)", "28,5")}${champ("arrets", "Arrêts", "0")}${lieu("depart", "Départ")}${lieu("arrivee", "Arrivée")}
    </form>
    <p class="gris">Prix « net de frais », comme sur la carte Uber. Même calcul que le double tap ; les minutes sont le trajet client estimé, à l'heure actuelle.</p>`
}

/** Réécrit la saisie comme une carte Uber, pour passer par le même calcul que le raccourci. */
function resultat() {
  const c = etat.course
  const n = (cle) => parseFloat(String(c[cle]).replace(",", "."))
  if (![n("prix"), n("approcheMin"), n("approcheKm"), n("km")].every((x) => x >= 0) || !n("prix") || !n("km")) {
    return `<div class="resultat neutre"><div><b>–</b>€/km</div><div><b>–</b>min</div><div><b>–</b>€/h</div></div>
    <p class="carte gris">Remplissez le prix, l'approche et la course.</p>`
  }
  const texte = [`${n("prix").toFixed(2)} €`, "Montant net de frais", `${Math.round(n("approcheMin"))} min (${n("approcheKm").toFixed(1)} km)`,
    c.depart && `${c.depart}000`, n("arrets") > 0 && `${Math.round(n("arrets"))} arrêts`, `Course de ${n("km").toFixed(1)} km`, c.arrivee && `${c.arrivee}000`]
    .filter(Boolean).join("\n")
  const r = analyser(texte, { reglages })
  if (!r.memo) return `<p class="carte gris">Ces chiffres semblent impossibles. Vérifiez la saisie.</p>`
  const [parKm, minutes, parHeure] = r.message.split("\n")[1].split(" | ").map((x) => x.replace("≈ ", "").split(" "))
  const [couleur, verdict] = { "🟩": ["vert", "Rentable"], "🟧": ["orange", "Moyen"], "🟥": ["rouge", "Peu rentable"] }[r.pastille]
  const bloc = ([valeur, unite]) => `<div><b>${h(valeur)}</b>${h(unite)}</div>`
  return `<div class="resultat ${couleur}">${bloc(parKm)}${bloc(minutes)}${bloc(parHeure)}</div>
    <p class="carte verdict"><b>${verdict}${r.message.includes("⭐️") ? " ⭐️ objectif atteint" : ""}</b><span class="gris">${euros(r.memo.net)} € nets, voiture déduite (${euros(reglages.coutParKm)} €/km)</span></p>`
}

function pageReglages() {
  const champ = (cle, nom) => `<label>${nom}<input name="${cle}" inputmode="decimal" value="${h(String(reglages[cle]).replace(".", ","))}"></label>`
  return `
    <header><h1>Réglages</h1><button class="rond" data-page="accueil" aria-label="Fermer les réglages">${icone("fermer")}</button></header>
    <form class="carte" id="reglages">
      ${champ("coutParKm", "Coût par km (€)")}${champ("cotisations", "Cotisations (%)")}${champ("attenteMinutes", "Attente entre 2 offres (min)")}
      ${champ("margeMinutes", "Montée et descente (min)")}${champ("objectifHeure", "Objectif ⭐️ (€/h)")}${champ("objectifMinute", "Objectif ⭐️ (€/min)")}
    </form>
    <p class="gris">Ces réglages servent au calcul de cette appli. Ceux du double tap se changent dans Scriptable.</p>
    ${reglages.clePrim ? `<button class="bouton danger" id="oublier">Effacer mon jeton Trafic</button>` : ""}`
}

const PAGES = { accueil: pageAccueil, agenda: pageAgenda, trafic: pageTrafic, carburant: pageCarburant, calcul: pageCalcul, reglages: pageReglages }

function afficher() {
  const ouverts = [...document.querySelectorAll("details[open]")].map((d) => d.dataset.id)
  $("page").innerHTML = PAGES[etat.onglet]()
  document.querySelectorAll("details").forEach((d) => { d.open = ouverts.includes(d.dataset.id) })
  document.querySelectorAll(".choix [aria-pressed=true]").forEach((c) => { // le choix actif reste visible
    c.parentNode.scrollLeft = c.offsetLeft - (c.parentNode.clientWidth - c.offsetWidth) / 2
  })
  const incidents = incidentsReels().length
  $("onglets").innerHTML = ONGLETS.map(([cle, nom]) => `<button data-page="${cle}" ${etat.onglet === cle ? 'aria-current="page"' : ""}>${icone(cle)}${nom}${cle === "trafic" && incidents ? `<em>${incidents}</em>` : ""}</button>`).join("")
}
/** Des données viennent d'arriver : on ne touche pas à un formulaire en cours de saisie. */
const rafraichir = (...pages) => {
  if (pages.includes(etat.onglet) && !["INPUT", "SELECT"].includes(document.activeElement?.tagName)) afficher()
}

// ---------- Chargements ----------

async function json(url, options) {
  const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout?.(20000) })
  if (!reponse.ok) throw Object.assign(new Error(`HTTP ${reponse.status}`), { statut: reponse.status })
  return reponse.json()
}

async function chargerEvenements() {
  const maintenant = new Date()
  const agenda = (async () => {
    const lignes = []
    for (let page = 0; page < 4; page++) {
      const { results, total_count: total } = await json(urlEvenements(maintenant, JOURS, page * 100))
      lignes.push(...results)
      if (lignes.length >= total || !results.length) break
    }
    return lireEvenements(lignes, maintenant, JOURS)
  })()
  const football = json(urlFootball(maintenant)).then((d) => lireFootball(d, maintenant, JOURS))
  agenda.then((e) => { // n'attend pas le football, parfois plus lent
    etat.evenements ??= e
    rafraichir("accueil", "agenda")
  }, () => {})
  const [a, f] = await Promise.allSettled([agenda, football])
  etat.footballAbsent = f.status === "rejected"
  etat.erreurEvenements = a.status === "rejected"
  if (a.status === "fulfilled") {
    etat.evenements = [...a.value, ...(f.value || [])].sort((x, y) => x.debut - y.debut || y.capacite - x.capacite)
  }
  rafraichir("accueil", "agenda")
}

async function chargerTrafic() {
  if (!reglages.clePrim) return
  try {
    etat.lignes = lirePerturbations(await json(URL_PERTURBATIONS, { headers: { apikey: reglages.clePrim } }), new Date())
    etat.erreurTrafic = ""
    annoncerNouveautes()
  } catch (e) {
    if (e.statut === 401 || e.statut === 403) {
      reglages.clePrim = ""
      garder("reglages", reglages)
      etat.lignes = null
      etat.erreurTrafic = "Jeton refusé. Vérifiez-le, puis collez-le de nouveau."
    } else {
      etat.erreurTrafic = "Informations trafic indisponibles pour l'instant."
    }
  }
  rafraichir("accueil", "trafic")
}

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
  try {
    const { results } = await json(urlCarburant(demande, position.lat, position.lon))
    if (demande !== reglages.carburant || position !== (etat.position || PARIS)) return // une demande plus récente est partie
    etat.stations = lireStations(results, position, new Date())
    etat.erreurCarburant = ""
  } catch (e) {
    etat.erreurCarburant = "Prix indisponibles. Vérifiez votre connexion."
  }
  rafraichir("carburant")
}

function annoncer(texte, duree) {
  $("annonce").textContent = texte
  $("annonce").classList.add("visible")
  setTimeout(() => $("annonce").classList.remove("visible"), duree)
}

function localiser() {
  const fini = () => {
    etat.recherchePosition = false
    rafraichir("accueil", "carburant", "agenda")
  }
  etat.recherchePosition = true
  afficher()
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      etat.position = { lat: +coords.latitude.toFixed(3), lon: +coords.longitude.toFixed(3) } // au quartier près
      etat.stations = null
      fini()
      chargerCarburant()
    },
    () => {
      fini()
      annoncer("Position refusée ou introuvable. Autorisez-la pour Safari dans les Réglages.", 6000)
    },
    { timeout: 10000, maximumAge: 60000 },
  )
}

// ---------- Alertes ----------

const ERREURS_ALERTES = { 400: "Demande refusée par le serveur.", 403: "Ce serveur est déjà relié à un autre jeton." }

async function serveur(methode, chemin, corps) {
  const reponse = await fetch(SERVEUR + chemin, {
    method: methode, headers: { "x-cle": reglages.clePrim, ...(corps && { "content-type": "application/json" }) },
    body: corps && JSON.stringify(corps), signal: AbortSignal.timeout?.(30000),
  })
  const recu = await reponse.json().catch(() => ({}))
  if (!reponse.ok) throw Object.assign(new Error(ERREURS_ALERTES[reponse.status] || `Serveur : ${recu.erreur || reponse.status}.`), { statut: reponse.status })
  return recu
}

/** Une action à la fois ; l'erreur éventuelle s'affiche dans la carte. */
async function agir(action) {
  etat.alertesOccupees = true
  etat.erreurAlertes = ""
  afficher()
  try {
    await action()
  } catch (e) {
    etat.erreurAlertes = e.name === "TypeError" || e.name === "TimeoutError" ? "Serveur injoignable. Réessayez." : e.message
  }
  etat.alertesOccupees = false
  rafraichir("trafic")
}

async function abonner() {
  const enregistrement = await navigator.serviceWorker.register("sw.js")
  await navigator.serviceWorker.ready
  const { cle } = await serveur("GET", "/cle")
  const octets = Uint8Array.from(atob(cle.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
  const abonnement = await enregistrement.pushManager.getSubscription() ||
    await enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets })
  etat.alertes = await serveur("POST", "/abonnement", { abonnement: abonnement.toJSON(), rayonKm: reglages.rayonKm })
  reglages.alertes = true
  garder("reglages", reglages)
}

function activer() {
  const permission = Notification.requestPermission() // tout de suite : iOS l'exige pendant le toucher
  agir(async () => {
    if (await permission !== "granted") throw new Error("Notifications refusées. Autorisez-les dans Réglages › Notifications › Score Course.")
    await abonner()
    await envoyerPosition().catch(() => { etat.erreurAlertes = "Alertes activées. Il manque votre position : touchez « Envoyer ma position »." })
  })
}

async function envoyerPosition() {
  const { coords } = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok,
    () => ko(new Error("Position refusée ou introuvable.")), { timeout: 10000, maximumAge: 60000 }))
  await serveur("POST", "/position", { lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) })
  etat.alertes = await serveur("GET", "/etat")
}

async function arreter() {
  const enregistrement = await navigator.serviceWorker.getRegistration()
  await serveur("DELETE", "/abonnement")
  await (await enregistrement?.pushManager.getSubscription())?.unsubscribe()
  reglages.alertes = false
  etat.alertes = null
  garder("reglages", reglages)
}

async function suivreAlertes() {
  if (!SERVEUR || !reglages.alertes || !reglages.clePrim || etat.alertesOccupees) return
  try {
    etat.alertes = await serveur("GET", "/etat")
  } catch (e) {
    if (e.statut !== 403) return
    reglages.alertes = false // abonnement périmé : à réactiver d'un geste
    garder("reglages", reglages)
    etat.erreurAlertes = "Les alertes se sont arrêtées. Activez-les de nouveau."
  }
  rafraichir("trafic")
}

// ---------- Gestes ----------

const ouvrir = (page) => {
  if (!PAGES[page]) return
  etat.onglet = page
  afficher()
  scrollTo(0, 0)
}
navigator.serviceWorker?.addEventListener("message", (e) => ouvrir(e.data?.page))

document.addEventListener("touchstart", () => {}, { passive: true }) // sans cela, iOS n'applique pas :active

document.addEventListener("click", (e) => {
  const b = e.target.closest("button")
  if (!b) return
  if (b.dataset.page) {
    etat.onglet = b.dataset.page
    if (etat.onglet === "agenda") {
      etat.filtre = b.dataset.filtre || "tout"
      etat.jour = ""
    }
    afficher()
    scrollTo(0, 0)
    if (etat.onglet === "carburant" && !etat.stations) chargerCarburant()
  } else if (b.dataset.jour) {
    etat.jour = b.dataset.jour
    afficher()
  } else if (b.dataset.filtre) {
    etat.filtre = b.dataset.filtre
    afficher()
  } else if (b.dataset.carburant) {
    reglages.carburant = b.dataset.carburant
    garder("reglages", reglages)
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
    reglages.rayonKm = +b.dataset.rayon
    garder("reglages", reglages)
    agir(abonner)
  } else if (b.id === "copier") {
    const script = fetch("ScoreCourse.js").then((r) => r.text()).then((t) => new Blob([t], { type: "text/plain" }))
    navigator.clipboard.write([new ClipboardItem({ "text/plain": script })]) // iOS exige la copie pendant le toucher
      .then(() => { b.textContent = "Copié ✓ Collez-le dans Scriptable" }, () => { b.textContent = "Copie impossible. Réessayez." })
  } else if (b.id === "arreter") {
    agir(arreter)
  } else if (b.id === "oublier") {
    const oublier = () => {
      reglages.clePrim = ""
      reglages.alertes = false
      garder("reglages", reglages)
      etat.lignes = null
      afficher()
    }
    if (reglages.alertes) arreter().catch(() => {}).then(oublier) // le serveur efface aussi sa copie du jeton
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
  garder("reglages", reglages)
  etat.erreurTrafic = ""
  afficher()
  chargerTrafic()
})

document.addEventListener("input", (e) => {
  const formulaire = e.target.form?.id
  if (formulaire === "course") {
    etat.course[e.target.name] = e.target.value
    $("resultat").innerHTML = resultat()
  } else if (formulaire === "reglages") {
    const n = parseFloat(e.target.value.replace(",", "."))
    if (n >= 0 && n <= 200) {
      reglages[e.target.name] = n
      garder("reglages", reglages)
    }
  }
})

let dernierAgenda = Date.now()
function actualiser() {
  if (document.hidden) return
  chargerTrafic()
  suivreAlertes()
  if (etat.erreurCarburant) chargerCarburant()
  if (Date.now() - dernierAgenda > 30 * 60000 || etat.erreurEvenements) {
    dernierAgenda = Date.now()
    chargerEvenements()
  } else {
    rafraichir("accueil", "agenda")
  }
}
document.addEventListener("visibilitychange", actualiser)
setInterval(actualiser, 120000)

const demandee = new URLSearchParams(location.search).get("page")
if (PAGES[demandee]) etat.onglet = demandee
afficher()
chargerEvenements()
chargerTrafic()
suivreAlertes()
