// Compare le calcul de sa-dpe.js aux étiquettes officielles de DPE réels (ADEME).
// Usage : node scripts/test-dpe.mjs [fichiers.json]   (sans fichier : 2000 DPE tirés au hasard)
import { readFileSync } from "node:fs";
await import("../sa-dpe.js");
const files = process.argv.slice(2);
const rows = files.length ? files.flatMap((f) => JSON.parse(readFileSync(f)).results)
  : (await (await fetch("https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?size=2000&sort=-_rand")).json()).results;
let ok = 0, bad = 0, skip = 0, gain = 0; const ex = {};
for (const r of rows) {
  const c = SADPE.depuisAdeme(r);
  if (c.erreur) { skip++; continue; }
  if (c.gagne) gain++;
  // La base a déjà été convertie en 1,9 (2026) puis le sera en 1,7 (2027).
  if (c.avant.classe === r.etiquette_dpe || c.apres.classe === r.etiquette_dpe && Math.abs(r.conso_5_usages_par_m2_ep - c.ep2027) < 1) ok++;
  else { bad++; const k = r.etiquette_dpe + "→" + c.avant.classe; (ex[k] ||= []).push([r.numero_dpe, r.surface_habitable_logement, r.conso_5_usages_par_m2_ep, +c.ep2026.toFixed(1), c.eges, r.date_etablissement_dpe, r.classe_altitude]); }
}
console.log({ total: rows.length, comparables: ok + bad, ok, bad, exactitude: (100 * ok / (ok + bad)).toFixed(2) + " %", ignores: skip, gagnent_une_classe: gain });
for (const k in ex) console.log(k, ex[k].length, JSON.stringify(ex[k][0]));
