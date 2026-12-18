import { sql } from "./db";
import { SKINS } from "./skins";

// The landing page's look (11 Dec 2026). Empty = automatic (the season or festival where each visitor is, see
// lib/seasons.js); otherwise the super organizer's fixed choice. Stored in site_prefs; every change is logged.
let ready;
function ensure() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS site_prefs (key text PRIMARY KEY, value text NOT NULL, by_email text, at timestamptz NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS site_prefs_log (id bigserial PRIMARY KEY, key text NOT NULL, value text, by_email text, at timestamptz NOT NULL DEFAULT now())`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const LANDING_CHOICES = SKINS.map(s => ({ id: s.id, name: s.name }));
export async function landingLook() {
  try { await ensure(); const r = await sql`SELECT value FROM site_prefs WHERE key = 'landing_look'`; const v = r.length ? r[0].value : ""; return SKINS.some(s => s.id === v) ? v : ""; }
  catch { return ""; }
}
export async function setLandingLook(value, email) {
  await ensure();
  const v = SKINS.some(s => s.id === value) ? value : "";
  await sql`INSERT INTO site_prefs (key, value, by_email, at) VALUES ('landing_look', ${v}, ${email}, now())
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, by_email = EXCLUDED.by_email, at = now()`;
  await sql`INSERT INTO site_prefs_log (key, value, by_email) VALUES ('landing_look', ${v}, ${email})`;
  return v;
}
