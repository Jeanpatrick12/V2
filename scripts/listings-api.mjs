// listings-api.mjs — accès à l'API publique de Supabase et règles d'URL,
// partagés par generate-sitemap.mjs et generate-listing-pages.mjs.
// Les slugs doivent rester identiques à SA.listingSlug dans sa-shared.js.

import { readFileSync } from "fs";

const CONFIG_TEXT = readFileSync(new URL("../sa-config.js", import.meta.url), "utf8");
const SUPABASE_URL = CONFIG_TEXT.match(/url:\s*"([^"]+)"/)?.[1];
const ANON_KEY = CONFIG_TEXT.match(/anonKey:\s*"([^"]+)"/)?.[1];
if (!SUPABASE_URL || !ANON_KEY) {
  console.error("Impossible de lire url/anonKey depuis sa-config.js");
  process.exit(1);
}

export const SITE = "https://sansagents.fr";

export function slugPart(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/gi, "-")
    .toLowerCase();
}

export function listingSlug(l) {
  const parts = [];
  if (l.transaction) parts.push(l.transaction === "vente" ? "vente" : "location");
  if (l.type) parts.push(slugPart(String(l.type).replace(/\s*\/.*/, "")));
  if (l.ville) parts.push(slugPart(l.ville));
  if (l.postal) parts.push(String(l.postal).replace(/[^0-9A-Za-z]/g, ""));
  parts.push(String(l.id).substring(0, 8));
  return parts.join("-");
}

export async function fetchTable(table, params) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?${params}`;
  const res = await fetch(url, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` }
  });
  if (!res.ok) {
    throw new Error(`Requête ${table} échouée : ${res.status} ${await res.text()}`);
  }
  return res.json();
}
