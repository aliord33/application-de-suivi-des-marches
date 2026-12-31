// node --test score-course/raccourci/Lancement.test.js
// Lance le script entier avec un faux Scriptable : ordre des étapes, pannes, textes abîmés.
const test = require("node:test")
const assert = require("node:assert/strict")
const vm = require("node:vm")
const { readFileSync } = require("node:fs")
const { join } = require("node:path")

const script = new vm.Script(readFileSync(join(__dirname, "ScoreCourse.js"), "utf8"))
const carte = require("../cas.json").find((c) => c.nom === "supplément inclus").texte
const LIAISON = "score-course-alertes"
const jamais = () => new Promise(() => {})
const attendre = (ms) => new Promise((fini) => setTimeout(fini, ms))

/** `texte` est ce que transmet le raccourci. `disque.contenu` vaut undefined si le fichier n'existe pas. */
function lancer(texte, { disque = {}, liaison = { serveur: "https://exemple.test", cle: "x" }, position = jamais, requete = jamais, runsInApp = false, textes = [] } = {}) {
  const journal = []
  const trousseau = { [LIAISON]: liaison && JSON.stringify(liaison) }
  const monde = {
    args: { shortcutParameter: texte, plainTexts: textes, queryParameters: {} },
    config: { runsInApp },
    Script: { setShortcutOutput: (m) => { monde.sortie = m; journal.push("sortie") }, complete: () => journal.push("fin") },
    FileManager: { local: () => ({
      documentsDirectory: () => "", joinPath: (a, b) => b,
      fileExists: () => disque.contenu !== undefined,
      readString: () => { if (disque.lectureKO) throw new Error("lecture"); return disque.contenu },
      writeString: (_, t) => { if (disque.ecritureKO) throw new Error("plein"); disque.contenu = t; journal.push("mémoire") },
    }) },
    Keychain: {
      contains: (c) => { journal.push("trousseau"); return Boolean(trousseau[c]) },
      get: (c) => trousseau[c], set: (c, v) => { trousseau[c] = v },
    },
    Location: { setAccuracyToKilometer() {}, current: () => { journal.push("position"); return position() } },
    Request: class { loadJSON() { journal.push("envoi"); monde.corps = this.body; return requete() } },
    // Délais 100 fois plus courts.
    Timer: { schedule: (ms, _, f) => { const t = setTimeout(f, ms / 100); return { invalidate: () => { clearTimeout(t); journal.push("minuterie arrêtée") } } } },
  }
  script.runInNewContext(monde)
  return { journal, monde, trousseau, disque }
}

test("le résultat part tout de suite, sans toucher à la position", () => {
  const { journal, monde } = lancer(carte)
  // Vérifié sans aucun await : tout est fini avant que lancer() ne rende la main.
  assert.deepEqual(journal, ["trousseau", "sortie", "mémoire", "fin"])
  assert.match(monde.sortie, /€\/km \| ≈ \d+ min \| \d+ €\/h$/)
})

test("paramètre « position » : envoi seul, arrondi, sans résultat ni mémoire", async () => {
  for (const parametre of ["position", " Position\n"]) {
    const { journal, monde, trousseau } = lancer(parametre, { position: async () => ({ latitude: 48.85661, longitude: 2.35222 }), requete: async () => ({ ok: true }) })
    await attendre(5)
    assert.deepEqual(journal, ["trousseau", "position", "envoi", "minuterie arrêtée", "fin"])
    assert.deepEqual(JSON.parse(monde.corps), { lat: 48.86, lon: 2.35 })
    assert.ok(JSON.parse(trousseau[LIAISON]).envoi)
  }
  const { journal } = lancer(null, { textes: ["position"], liaison: { envoi: Date.now() - 60000 } })
  await attendre(5)
  assert.deepEqual(journal, ["trousseau", "fin"], "déjà envoyée il y a une minute")
})

test("position ou réseau muets, refusés, ou double tap non relié : le script se termine quand même", async () => {
  const ici = async () => ({ latitude: 48.8, longitude: 2.3 })
  const refus = async () => { throw new Error("refusé") }
  for (const panne of [{}, { position: refus }, { position: ici }, { position: ici, requete: refus }, { liaison: null }]) {
    const { journal } = lancer("position", panne)
    await attendre(80) // 5 s de délai, 100 fois plus court
    assert.equal(journal.at(-1), "fin")
  }
})

test("mémoire abîmée : résultat donné, bonnes entrées gardées", () => {
  const bonne = { t: Date.now() - 1e6, prix: 12, km: 8, net: 10, min: 30, brut: 20 }
  for (const [contenu, restantes] of [["", 1], ["null", 1], ["{}", 1], ["5", 1], ['[{"t":17', 1], ['[null,{},{"t":"a"}]', 1], [JSON.stringify([null, bonne]), 2]]) {
    const { monde, disque } = lancer(carte, { disque: { contenu } })
    assert.match(monde.sortie, /€\/h$/, contenu)
    assert.equal(JSON.parse(disque.contenu).length, restantes, contenu)
  }
})

test("disque : lecture impossible sans rien écraser, écriture impossible sans perdre le résultat", () => {
  const lecture = lancer(carte, { disque: { contenu: "[1]", lectureKO: true } })
  assert.deepEqual(lecture.journal, ["trousseau", "sortie", "fin"])
  assert.equal(lecture.disque.contenu, "[1]")
  assert.deepEqual(lancer(carte, { disque: { ecritureKO: true } }).journal, ["trousseau", "sortie", "fin"])
})

test("textes vides, abîmés ou très longs : toujours une réponse, vite", () => {
  const debut = performance.now()
  const bruits = ["", "\n", "1", "9 min", "€", "+", "1,", "é\u0000😀", "Course de "].map((b) => b.repeat(20000))
  for (const bruit of bruits) {
    assert.match(lancer(bruit).monde.sortie, /^⚪️/)
    assert.match(lancer(bruit + "\n" + carte).monde.sortie, /€\/h$|^⚪️/)
  }
  // Carte coupée ou caractères remplacés, un par un.
  for (let i = 0; i < carte.length; i++) for (const t of [carte.slice(0, i), carte.slice(0, i) + "?" + carte.slice(i + 1)]) {
    const { monde, journal } = lancer(t)
    assert.match(monde.sortie, /€\/h$|^⚪️ (Offre|Lecture)/)
    assert.equal(journal.at(-1), "fin")
  }
  assert.ok(performance.now() - debut < 10000)
  for (const vide of [undefined, null, ""]) assert.match(lancer(vide).monde.sortie, /non lue/)
  assert.match(lancer(carte.split("\n")).monde.sortie, /€\/h$/, "liste de lignes")
})

test("double lancement : même offre comptée une fois, mémoire saine", () => {
  const disque = {}
  lancer(carte, { disque })
  lancer(carte, { disque })
  assert.equal(JSON.parse(disque.contenu).length, 1)
})

test("200 offres en mémoire : moins de 50 ms", () => {
  const offres = Array.from({ length: 200 }, (_, i) => ({ t: Date.now() - (i + 1) * 3e5, prix: 10 + i, km: 5, net: 9 + (i % 9), min: 20 + (i % 30), brut: 20 }))
  const disque = { contenu: JSON.stringify(offres) }
  lancer(carte, { disque }) // préchauffage
  const debut = performance.now()
  lancer(carte, { disque })
  assert.ok(performance.now() - debut < 50)
})
