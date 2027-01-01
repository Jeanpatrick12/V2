// generate-sitemap.mjs — régénère sitemap.xml avec les pages statiques du
// site PLUS toutes les annonces actives (hors démo) et tous les professionnels non
// suspendus, en interrogeant directement l'API REST publique de Supabase
// (même URL/clé anonyme que le site, déjà publiques dans sa-config.js).
//
// Lancé par .github/workflows/update-sitemap.yml (cron quotidien + à chaque
// push sur main). Ne fait rien d'autre que réécrire sitemap.xml à la racine
// du repo — le workflow commit/push le résultat s'il a changé.
//
// Reproduit exactement les mêmes règles de slug que SA.listingSlug /
// SA.proSlug dans sa-shared.js : si l'un des deux change, reporter le
// changement ici aussi pour que les URLs du sitemap restent valides.

import { writeFileSync } from "fs";
import { SITE, fetchTable, listingSlug, slugPart } from "./listings-api.mjs";

function proSlug(p) {
  const parts = [];
  if (p.name) parts.push(slugPart(p.name));
  if (p.job) parts.push(slugPart(p.job));
  if (p.city) parts.push(slugPart(p.city));
  parts.push(String(p.id).length > 8 ? String(p.id).substring(0, 8) : String(p.id));
  return parts.join("-");
}

function isoDate(v) {
  const d = v ? new Date(v) : new Date();
  return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

function urlEntry(loc, lastmod, changefreq, priority) {
  return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
}

const STATIC_PAGES = [
  ["/", "daily", "1.0"],
  ["/annonces", "hourly", "0.9"],
  ["/guides", "monthly", "0.8"],
  ["/guide-vendeur", "monthly", "0.8"],
  ["/guide-acheteur", "monthly", "0.7"],
  ["/guide-loueur", "monthly", "0.7"],
  ["/estimer-son-bien", "monthly", "0.7"],
  ["/dpe-2027", "monthly", "0.9"],
  ["/deposer", "monthly", "0.8"],
  ["/professionnels", "weekly", "0.7"],
  ["/a-propos", "monthly", "0.5"],
  ["/inscription-pro", "monthly", "0.6"],
  ["/accord", "monthly", "0.6"],
  ["/aide-documents", "monthly", "0.6"],
  ["/contact", "monthly", "0.5"],
  ["/aide-signaler", "monthly", "0.4"],
  ["/cgu", "yearly", "0.3"],
  ["/mentions-legales", "yearly", "0.3"],
  ["/confidentialite", "yearly", "0.3"],
  ["/cookies", "yearly", "0.3"]
];

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [`<?xml version="1.0" encoding="UTF-8"?>`, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`];

  for (const [path, freq, prio] of STATIC_PAGES) {
    lines.push(urlEntry(`${SITE}${path}`, today, freq, prio));
  }

  // Si la base ne répond pas, on échoue sans toucher au sitemap : mieux vaut
  // garder celui de la veille que d'en publier un sans aucune annonce.
  const listings = await fetchTable(
    "listings",
    "select=id,type,transaction,ville,postal,created_at&status=eq.active&is_demo=is.false"
  );
  for (const l of listings) {
    lines.push(urlEntry(`${SITE}/annonce/${listingSlug(l)}`, isoDate(l.created_at), "weekly", "0.6"));
  }

  let pros = [];
  try {
    pros = await fetchTable("pros", "select=id,name,job,city,created_at,suspended&suspended=is.false");
  } catch (err) {
    // La colonne "suspended" n'existe pas encore (avant migration) : on
    // retente sans le filtre pour ne pas casser le sitemap en attendant.
    try {
      pros = await fetchTable("pros", "select=id,name,job,city,created_at");
    } catch (err2) {
      console.error("Professionnels ignorés :", err2.message);
    }
  }
  for (const p of pros) {
    lines.push(urlEntry(`${SITE}/pro/${proSlug(p)}`, isoDate(p.created_at), "weekly", "0.5"));
  }

  lines.push(`</urlset>`);
  writeFileSync(new URL("../sitemap.xml", import.meta.url), lines.join("\n") + "\n");
  console.log(`sitemap.xml généré : ${STATIC_PAGES.length} pages statiques, ${listings.length} annonces, ${pros.length} professionnels.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
