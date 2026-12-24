import {
  affluence, CARBURANTS, libelleAffluence, lireEvenements, lireFootball, lirePerturbations, lireStations,
  URL_PERTURBATIONS, urlCarburant, urlEvenements, urlFootball,
} from "./donnees.js"

const JOURS = 7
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
const reglages = { ...REGLAGES, coutParKm: 0.12, carburant: "e10", clePrim: "", ...lire("reglages", {}) }

// ---------- État ----------

const etat = {
  onglet: "accueil", filtre: "tout",
  evenements: null, erreurEvenements: false, footballAbsent: false,
  lignes: null, erreurTrafic: "",
  stations: null, erreurCarburant: "", position: null,
  course: { prix: "", approcheMin: "", approcheKm: "", km: "", depart: "", arrivee: "", arrets: "" },
}

const $ = (id) => document.getElementById(id)
const h = (texte) => String(texte).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Les messages officiels contiennent du HTML : on n'en garde que le texte. */
const sansHtml = (html) => new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li)[^>]*>/gi, " "), "text/html").body.textContent.replace(/\s+/g, " ").trim()
const heure = (d) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "\u00a0h\u00a0")
const memeJour = (a, b) => a.toDateString() === b.toDateString()
function nomDuJour(d) {
  const maintenant = new Date()
  if (d < maintenant || memeJour(d, maintenant)) return "Aujourd'hui"
  if (memeJour(d, new Date(+maintenant + 864e5))) return "Demain"
  const nom = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
  return nom[0].toUpperCase() + nom.slice(1)
}
const itineraire = (o) => `https://waze.com/ul?ll=${o.lat},${o.lon}&navigate=yes`
const euros = (n, d = 2) => n.toFixed(d).replace(".", ",")

const TRACES = {
  accueil: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  trafic: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4M9 14h.01M15 14h.01"/>',
  carburant: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  calcul: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  concert: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  sport: '<circle cx="12" cy="12" r="9"/><path d="M12 3c-4 5-4 13 0 18M12 3c4 5 4 13 0 18M3 12h18"/>',
  salon: '<path d="M4 21V9l8-5 8 5v12M4 21h16M9 21v-6h6v6"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
}
const icone = (nom) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[nom]}</svg>`

// ---------- Pages ----------

const ONGLETS = [["accueil", "Accueil"], ["agenda", "Agenda"], ["trafic", "Trafic"], ["carburant", "Carburant"], ["calcul", "Calcul"]]
const TYPES = { concert: "Concerts et spectacles", sport: "Sport", salon: "Salons" }

const incidentsReels = () => (etat.lignes || []).filter((l) => l.incidents.some((i) => !i.travaux))

function pageAccueil() {
  const maintenant = new Date()
  const { heures, pic } = affluence(etat.evenements || [], maintenant)
  const duJour = (etat.evenements || []).filter((e) => e.debut < maintenant || memeJour(e.debut, maintenant))
  const nombre = (type) => (etat.evenements ? duJour.filter((e) => e.type === type).length : "–")
  const sorties = (etat.evenements || []).filter((e) => e.heureConnue !== false && e.fin - maintenant < 12 * 36e5 && e.capacite >= 1500)
    .sort((a, b) => a.fin - b.fin).slice(0, 6)
  const tuile = (page, ic, nom, valeur, detail, filtre = "") =>
    `<button class="tuile" data-page="${page}" data-filtre="${filtre}">${icone(ic)}<span><b>${valeur}</b>${nom}<br><span class="gris">${detail}</span></span></button>`
  return `
    <header><h1>Score Course</h1><button class="rond" data-page="reglages" aria-label="Réglages">${icone("reglages")}</button></header>
    <section class="carte affluence">
      <span class="gris">${h(maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</span>
      <strong>Pic vers ${pic.debut.getHours()} h</strong>${libelleAffluence(pic.niveau)}
      <div class="barres" role="img" aria-label="Affluence estimée sur 24 heures, pic vers ${pic.debut.getHours()} heures">
        ${heures.map((x) => `<i class="${x === pic ? "pic" : ""}" style="height:${Math.round((100 * x.niveau) / Math.max(10, pic.niveau))}%"></i>`).join("")}</div>
      <div class="heures">${[0, 6, 12, 18, 23].map((i) => `<span>${heures[i].debut.getHours()} h</span>`).join("")}</div>
      <p class="gris" style="margin-top:10px">Estimation : habitudes de la journée et sorties de salles.</p>
    </section>
    <h2>Opportunités du jour</h2>
    <div class="tuiles">
      ${tuile("agenda", "concert", "Concerts", nombre("concert"), "séances", "concert")}
      ${tuile("agenda", "sport", "Sport", nombre("sport"), "matchs", "sport")}
      ${tuile("agenda", "salon", "Salons", nombre("salon"), "ouverts", "salon")}
      ${tuile("trafic", "trafic", "Perturbations", etat.lignes ? incidentsReels().length : "–", reglages.clePrim ? "lignes touchées" : "à activer")}
    </div>
    <h2>Prochaines sorties</h2>
    ${sorties.length ? `<div class="liste">${sorties.map(ligneSortie).join("")}</div>` : `<p class="carte gris">${messageAgenda("Aucune grosse sortie dans les 12 heures.")}</p>`}`
}

function messageAgenda(vide) {
  if (etat.erreurEvenements) return "Agenda indisponible. Vérifiez votre connexion, puis rouvrez l'appli."
  return etat.evenements ? vide : "Chargement…"
}

const ligneSortie = (e) => `
  <a class="ligne" href="${itineraire(e)}">
    <div><b>${h(e.lieu)}</b><span class="gris">${h(e.titre)}</span></div>
    <div class="droite" style="flex:none"><b>≈ ${heure(e.fin)}</b><span class="gris">${places(e)}</span></div>
  </a>`
const places = (e) => (e.capacite >= 1500 ? `${(Math.round(e.capacite / 100) * 100).toLocaleString("fr-FR")} places` : "petite salle")

function pageAgenda() {
  const liste = (etat.evenements || []).filter((e) => etat.filtre === "tout" || e.type === etat.filtre)
  const groupes = new Map()
  for (const e of liste) {
    const nom = nomDuJour(e.debut)
    groupes.set(nom, [...(groupes.get(nom) || []), e])
  }
  return `
    <header><h1>Agenda</h1></header>
    <div class="choix">${[["tout", "Tout"], ...Object.entries(TYPES)].map(([cle, nom]) => `<button data-filtre="${cle}" aria-pressed="${etat.filtre === cle}">${nom}</button>`).join("")}</div>
    ${[...groupes].map(([nom, evenements]) => `<h2>${h(nom)}</h2><div class="liste">${evenements.map(ligneEvenement).join("")}</div>`).join("") ||
      `<p class="carte gris">${messageAgenda("Rien de prévu dans les 7 jours.")}</p>`}
    <p class="gris">Touchez une ligne pour y aller avec Waze. Les heures de sortie sont estimées. Les grandes salles suivies viennent d'OpenAgenda, le football d'openfootball : un événement peut manquer.${etat.footballAbsent ? " Football indisponible pour l'instant." : ""}</p>`
}

function ligneEvenement(e) {
  const horaire = e.heureConnue === false ? "heure à confirmer" : e.type === "salon"
    ? `${heure(e.debut)} à ${heure(e.fin)}` : `début ${heure(e.debut)}`
  const contenu = `
    <span class="bleu">${icone(e.type)}</span>
    <div><b>${h(e.titre)}</b><span class="gris">${h(e.lieu)} · ${horaire}</span></div>
    ${e.type === "salon" || e.heureConnue === false ? "" : `<div class="droite" style="flex:none"><span class="gris">sortie</span><b>≈ ${heure(e.fin)}</b></div>`}`
  return e.lat ? `<a class="ligne" href="${itineraire(e)}">${contenu}</a>` : `<div class="ligne">${contenu}</div>`
}

function pageTrafic() {
  const entete = "<header><h1>Trafic</h1></header>"
  if (!reglages.clePrim) {
    return `${entete}
      <section class="carte"><b>Activez les alertes RER, trains et métros</b>
        <p class="gris" style="margin:8px 0">Île-de-France Mobilités donne une clé gratuite :</p>
        <p>1. Créez un compte sur <a class="bleu" href="https://prim.iledefrance-mobilites.fr" target="_blank" rel="noopener">prim.iledefrance-mobilites.fr</a>.<br>
        2. Dans votre compte, générez un jeton d'API.<br>3. Collez-le ici. Il reste sur ce téléphone.</p>
        <form id="cle"><input class="long" name="cle" type="password" autocomplete="off" placeholder="Votre jeton" aria-label="Votre jeton"><button class="bouton">Activer</button></form>
        ${etat.erreurTrafic ? `<p class="rouge" style="margin-top:10px">${h(etat.erreurTrafic)}</p>` : ""}
      </section>`
  }
  const lignes = etat.lignes || []
  const bloc = (titre, travaux) => {
    const choisies = lignes.filter((l) => l.incidents.every((i) => i.travaux) === travaux)
    return choisies.length ? `<h2>${titre}</h2><div class="liste">${choisies.map(ligneTrafic).join("")}</div>` : ""
  }
  const vide = etat.erreurTrafic || (etat.lignes ? "Aucune perturbation sur les RER, trains, métros et trams." : "Chargement…")
  return `${entete}${bloc("Incidents en cours", false)}${bloc("Travaux en cours", true)}
    ${lignes.length && !etat.erreurTrafic ? "" : `<p class="carte gris">${h(vide)}</p>`}
    <p class="gris">Mis à jour toutes les 2 minutes quand l'appli est ouverte.</p>`
}

const ligneTrafic = (l) => `
  <details><summary><div style="flex:1"><b>${h(l.nom)}</b> <span class="gris">${h(sansHtml(l.incidents[0].titre))}</span></div>
    <span class="badge ${l.incidents[0].bloquant ? "rouge" : "orange"}">${l.incidents[0].bloquant ? "Interrompu" : "Perturbé"}</span></summary>
    ${l.incidents.map((i) => `<p class="gris">${h(sansHtml(i.message || i.titre))}</p>`).join("")}</details>`

function pageCarburant() {
  const stations = etat.stations || []
  return `
    <header><h1>Carburant</h1></header>
    <div class="choix">${Object.entries(CARBURANTS).map(([cle, nom]) => `<button data-carburant="${cle}" aria-pressed="${reglages.carburant === cle}">${nom}</button>`).join("")}</div>
    ${etat.position ? "" : `<button class="bouton" id="localiser" style="margin-bottom:12px">Trouver autour de moi</button>`}
    ${stations.length ? `<h2>Les moins chères ${etat.position ? "autour de vous" : "autour de Paris centre"}</h2><div class="liste">${stations.slice(0, 15).map((s, i) => `
      <a class="ligne" href="${itineraire(s)}">
        <div><b>${h(s.adresse)}</b><span class="gris">${h(s.ville)} · à ${euros(s.km, 1)} km</span></div>
        <div class="droite" style="flex:none"><b class="${i < 3 ? "vert" : ""}">${euros(s.prix, 3)} €</b><span class="gris">${memeJour(s.maj, new Date()) ? "aujourd'hui" : `le ${s.maj.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`}</span></div>
      </a>`).join("")}</div>` : `<p class="carte gris">${h(etat.erreurCarburant || (etat.stations ? "Aucune station trouvée à moins de 10 km." : "Chargement…"))}</p>`}
    <p class="gris">Prix officiels déclarés par les stations. Distance à vol d'oiseau, dans un rayon de 10 km.</p>`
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
    return `<p class="carte gris">Remplissez le prix, l'approche et la course.</p>`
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
    <p class="carte"><b>${verdict}</b>${r.message.includes("⭐️") ? " ⭐️ objectif atteint" : ""} · ${euros(r.memo.net)} € nets après ${euros(reglages.coutParKm)} €/km de voiture</p>`
}

function pageReglages() {
  const champ = (cle, nom) => `<label>${nom}<input name="${cle}" inputmode="decimal" value="${h(String(reglages[cle]).replace(".", ","))}"></label>`
  return `
    <header><h1>Réglages</h1></header>
    <form class="carte" id="reglages">
      ${champ("coutParKm", "Coût par km (€)")}${champ("cotisations", "Cotisations (%)")}${champ("attenteMinutes", "Attente entre 2 offres (min)")}
      ${champ("margeMinutes", "Montée et descente (min)")}${champ("objectifHeure", "Objectif ⭐️ (€/h)")}${champ("objectifMinute", "Objectif ⭐️ (€/min)")}
    </form>
    <p class="gris" style="margin-bottom:12px">Ces réglages servent au calcul de cette appli. Ceux du double tap se changent dans Scriptable.</p>
    ${reglages.clePrim ? `<button class="bouton" id="oublier" style="background:#c62828">Effacer mon jeton Île-de-France Mobilités</button>` : ""}`
}

const PAGES = { accueil: pageAccueil, agenda: pageAgenda, trafic: pageTrafic, carburant: pageCarburant, calcul: pageCalcul, reglages: pageReglages }

function afficher() {
  $("page").innerHTML = PAGES[etat.onglet]()
  const incidents = incidentsReels().length
  $("onglets").innerHTML = ONGLETS.map(([cle, nom]) => `<button data-page="${cle}" ${etat.onglet === cle ? 'aria-current="page"' : ""}>${icone(cle)}${nom}${cle === "trafic" && incidents ? `<em>${incidents}</em>` : ""}</button>`).join("")
}
/** Des données viennent d'arriver : on ne touche pas à un formulaire en cours de saisie. */
const rafraichir = (...pages) => {
  if (pages.includes(etat.onglet) && !["INPUT", "SELECT"].includes(document.activeElement?.tagName)) afficher()
}

// ---------- Chargements ----------

async function json(url, options) {
  const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) })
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
  const actuels = incidentsReels().flatMap((l) => l.incidents.filter((i) => !i.travaux).map((i) => ({ cle: `${l.id}|${i.id}`, nom: l.nom })))
  garder("incidents", actuels.map((i) => i.cle))
  if (!connus) return
  const noms = [...new Set(actuels.filter((i) => !connus.includes(i.cle)).map((i) => i.nom))]
  if (!noms.length) return
  $("annonce").textContent = `Nouvel incident : ${noms.slice(0, 4).join(", ")}${noms.length > 4 ? "…" : ""}`
  $("annonce").classList.add("visible")
  setTimeout(() => $("annonce").classList.remove("visible"), 8000)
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

function localiser() {
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      etat.position = { lat: +coords.latitude.toFixed(3), lon: +coords.longitude.toFixed(3) } // au quartier près
      etat.stations = null
      afficher()
      chargerCarburant()
    },
    () => {
      $("annonce").textContent = "Position refusée ou introuvable. Autorisez-la pour Safari dans les Réglages."
      $("annonce").classList.add("visible")
      setTimeout(() => $("annonce").classList.remove("visible"), 6000)
    },
    { timeout: 10000, maximumAge: 60000 },
  )
}

// ---------- Gestes ----------

document.addEventListener("click", (e) => {
  const b = e.target.closest("button")
  if (!b) return
  if (b.dataset.page) {
    etat.onglet = b.dataset.page
    if (etat.onglet === "agenda") etat.filtre = b.dataset.filtre || "tout"
    afficher()
    scrollTo(0, 0)
    if (etat.onglet === "carburant" && !etat.stations) chargerCarburant()
  } else if (b.dataset.filtre) {
    etat.filtre = b.dataset.filtre
    afficher()
  } else if (b.dataset.carburant) {
    reglages.carburant = b.dataset.carburant
    garder("reglages", reglages)
    etat.stations = null
    afficher()
    chargerCarburant()
  } else if (b.id === "localiser") {
    localiser()
  } else if (b.id === "oublier") {
    reglages.clePrim = ""
    garder("reglages", reglages)
    etat.lignes = null
    afficher()
  }
})

document.addEventListener("submit", (e) => {
  e.preventDefault()
  document.activeElement?.blur()
  if (e.target.id !== "cle") return
  const cle = new FormData(e.target).get("cle").trim()
  if (!cle) return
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
  if (Date.now() - dernierAgenda > 30 * 60000 || etat.erreurEvenements) {
    dernierAgenda = Date.now()
    chargerEvenements()
  } else {
    rafraichir("accueil")
  }
}
document.addEventListener("visibilitychange", actualiser)
setInterval(actualiser, 120000)

afficher()
chargerEvenements()
chargerTrafic()
