// Refait src/gares.js depuis les données ouvertes d'Île-de-France Mobilités : node gares.mjs
import { writeFileSync } from "node:fs"

const url = "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/emplacement-des-gares-idf/exports/json"
const lignes = {}
for (const g of await (await fetch(url)).json()) {
  if (!["RER", "TRAIN", "METRO", "TRAMWAY"].includes(g.mode)) continue
  const { lat, lon } = g.geo_point_2d
  ;(lignes[g.idrefligc] ??= []).push([g.nom_gares, +lat.toFixed(3), +lon.toFixed(3)])
}
const texte = Object.keys(lignes).sort().map((id) => `  ${id}: ${JSON.stringify(lignes[id])},`).join("\n")
writeFileSync(new URL("src/gares.js", import.meta.url),
  `// Fichier produit par gares.mjs. Gares par ligne : [nom, latitude, longitude]. Source : Île-de-France Mobilités.\nexport const GARES = {\n${texte}\n}\n`)
