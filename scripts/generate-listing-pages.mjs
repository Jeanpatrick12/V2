// generate-listing-pages.mjs — crée une vraie page annonce/<slug>.html pour
// chaque annonce active réelle, à partir de annonce.html.
//
// Pourquoi : GitHub Pages ne sait pas faire de réécriture d'URL. Sans fichier,
// /annonce/<slug> est servi par 404.html : la page s'affiche, mais avec un
// code 404 et "noindex", donc Google refuse toutes les annonces.
//
// Les pages ne contiennent que des informations générales (type, ville, prix,
// surface) car ce dépôt est public et son historique garde tout : prénom,
// description et adresse ne doivent jamais y être copiés. Le reste est chargé
// par la page elle-même, et disparaît donc dès que l'annonce est retirée.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { SITE, fetchTable, listingSlug } from "./listings-api.mjs";

const OUT = new URL("../annonce/", import.meta.url);
const TYPES = { maison: "Maison", appartement: "Appartement", studio: "Studio", loft: "Loft" };

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(">)`);
  if (!re.test(html)) throw new Error(`Balise ${key} absente de annonce.html`);
  return html.replace(re, (_, a, b) => a + esc(value) + b);
}

function page(template, l) {
  const url = `${SITE}/annonce/${listingSlug(l)}`;
  const vente = l.transaction === "vente";
  const nom = [TYPES[l.type] || "Bien", l.pieces ? `${l.pieces} pièce${l.pieces > 1 ? "s" : ""}` : "", l.surface ? `${Number(l.surface)} m²` : ""].filter(Boolean).join(" ");
  const lieu = l.ville + (l.postal ? ` (${l.postal})` : "");
  const prix = l.price ? Number(l.price).toLocaleString("fr-FR").replace(/\s/g, " ") + " €" + (vente ? "" : "/mois") : "";
  const title = `${nom} à ${vente ? "vendre" : "louer"} à ${lieu}${prix ? " — " + prix : ""} | SansAgents`;
  const desc = `${nom} à ${vente ? "vendre" : "louer"} à ${lieu}${prix ? ", " + prix : ""}. Annonce publiée directement par le propriétaire, sans agence, sur SansAgents.`;
  const photo = (Array.isArray(l.photos) ? l.photos : []).map((p) => (p && p.url) || p).find((u) => /^https:\/\/[^\s"'<>]+$/.test(String(u)));

  let html = template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${url}">`);
  html = setMeta(html, "name", "description", desc);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", desc);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", desc);
  if (photo) {
    html = setMeta(html, "property", "og:image", photo);
    html = setMeta(html, "name", "twitter:image", photo);
    html = setMeta(html, "name", "twitter:card", "summary_large_image");
  }
  return html;
}

async function main() {
  const template = readFileSync(new URL("../annonce.html", import.meta.url), "utf8");
  // En cas d'erreur de la base, on s'arrête ici sans toucher aux pages existantes.
  const listings = await fetchTable("listings", "select=id,type,transaction,ville,postal,price,surface,pieces,photos&status=eq.active&is_demo=is.false");
  const pages = listings.map((l) => [listingSlug(l), l])
    .filter(([slug]) => /^[a-z0-9-]+$/.test(slug))
    .map(([slug, l]) => [slug, page(template, l)]);

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  // Si /annonce?id=... est un jour dirigé vers ce dossier, on renvoie à la page.
  writeFileSync(new URL("index.html", OUT), `<!DOCTYPE html><meta charset="UTF-8"><meta name="robots" content="noindex"><title>SansAgents</title><script>location.replace(location.search ? "/annonce.html" + location.search : "/annonces");</script>\n`);
  for (const [slug, html] of pages) writeFileSync(new URL(`${slug}.html`, OUT), html);
  console.log(`${pages.length} page(s) d'annonce générée(s).`);
}

main().catch((err) => { console.error(err); process.exit(1); });
