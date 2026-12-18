// Pictures for gift ideas. Claude's ideas come with a short "photo search" phrase (e.g. "filter coffee maker");
// we look it up on Wikimedia Commons (free, openly licensed photos) and keep up to two pictures per phrase.
// They show what kind of thing the idea is, not the exact product in the shop, and the page says so.
// Every phrase is looked up once and saved (idea_images), so the same picture comes back instantly next time.
import { sql } from "./db";

let ready;
function ensure() {
  if (!ready) ready = sql`CREATE TABLE IF NOT EXISTS idea_images (
      term text PRIMARY KEY,
      images jsonb NOT NULL DEFAULT '[]',
      at timestamptz NOT NULL DEFAULT now()
    )`.catch(e => { ready = null; throw e; });
  return ready;
}

const clean = s => String(s || "").toLowerCase().replace(/[^\p{L}\p{N} &'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const UA = "SantasSecretSpace/1.0 (https://santassecret.space; gift idea pictures)";

async function commons(term) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  Object.entries({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "6",
    gsrsearch: `${term} filetype:bitmap -logo -icon -diagram -map`, prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: "640", origin: "*" })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) return [];
  const d = await r.json().catch(() => ({}));
  const pages = Object.values((d.query && d.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0];
    if (!ii || !ii.thumburl || (ii.width && ii.width < 300) || /\.(svg|gif|tiff?)$/i.test(ii.url || "")) continue;
    const m = ii.extmetadata || {};
    const who = String((m.Artist && m.Artist.value) || "").replace(/<[^>]+>/g, "").trim().slice(0, 60);
    const lic = String((m.LicenseShortName && m.LicenseShortName.value) || "").slice(0, 30);
    out.push({ src: ii.thumburl, page: ii.descriptionurl, credit: [who, lic].filter(Boolean).join(", ") || "Wikimedia Commons" });
    if (out.length >= 2) break;
  }
  return out;
}

// Pictures for one phrase: saved ones if we have them, otherwise looked up (and saved, even when nothing was found).
export async function imagesFor(term) {
  const t = clean(term);
  if (!t) return [];
  try {
    await ensure();
    const have = (await sql`SELECT images FROM idea_images WHERE term = ${t}`)[0];
    if (have) return have.images;
    let imgs = await commons(t).catch(() => []);
    // Nothing for the full phrase: try its last two words ("stainless steel french press" → "french press").
    const short = t.split(" ").slice(-2).join(" ");
    if (!imgs.length && short !== t) imgs = await commons(short).catch(() => []);
    await sql`INSERT INTO idea_images (term, images) VALUES (${t}, ${JSON.stringify(imgs)}::jsonb) ON CONFLICT (term) DO NOTHING`;
    return imgs;
  } catch { return []; }
}

// Adds pictures to ideas that don't have them yet (at most "limit" lookups, all at once).
export async function withImages(ideas, limit = 8) {
  let n = 0;
  return Promise.all((ideas || []).map(async i => {
    if (Array.isArray(i.images) || n >= limit) return i;
    n++;
    const images = await imagesFor(i.photo || i.search || i.title);
    return { ...i, images };
  }));
}
