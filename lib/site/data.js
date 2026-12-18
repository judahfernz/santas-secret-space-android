// The v1 website's page text, styles, scripts and translations (v1z, gzipped) and pictures (av1, AVIF) live on the
// site-art branch of the app repo (17 Dec 2026). Pages ask for pictures by their original names (/art/v1/scene/x.webp);
// app/art/v1 serves the matching AVIF with the right type, cached at the edge for a week.
import { gunzipSync } from "node:zlib";
const base = () => (process.env.SITE_ASSETS || "https://raw.githubusercontent.com/judahfernz/santas-secret-space-android/site-art/").replace(/\/?$/, "/");
let cache = null, at = 0;
export async function loadV1() {
  if (cache && Date.now() - at < 10 * 60e3) return cache;   // 18 Dec 2026: 10 minutes, so art-branch edits show quickly
  const buf = await v1file("pages.json");
  if (!buf) { if (cache) return cache; throw new Error("v1 pages missing"); }
  cache = JSON.parse(buf.toString("utf8")); at = Date.now();
  return cache;
}
export const v1 = () => { if (!cache) throw new Error("v1 pages not loaded"); return cache; };

const TEXT = { css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8" };
async function v1file(name) {
  const r = await fetch(base() + "v1z/" + name + ".gz", { next: { revalidate: 600 } }).catch(() => null);
  if (!r || !r.ok) return null;
  return gunzipSync(Buffer.from(await r.arrayBuffer()));
}
// /v1/<name> and /v1/i18n/<lang>.js (the language switch's dictionaries).
export async function v1text(parts) {
  const name = (parts || []).join("/");
  const ext = (name.match(/^(?:i18n\/)?[a-z0-9-]+\.(css|js|json)$/) || [])[1];
  const buf = ext && await v1file(name);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(buf, { headers: { "content-type": TEXT[ext], "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" } });
}

// One picture: /art/v1/<folder>/<name>.webp is served from av1/<folder>/<name>.avif.
export async function art(parts) {
  const path = (parts || []).map(s => decodeURIComponent(s)).join("/");
  if (!/^[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(path)) return new Response("Not found", { status: 404 });
  const r = await fetch(base() + "av1/" + path.replace(/\.webp$/, ".avif"), { next: { revalidate: 604800 } }).catch(() => null);
  if (!r || !r.ok) return new Response("Not found", { status: 404, headers: { "cache-control": "public, max-age=60" } });
  return new Response(r.body, { headers: { "content-type": "image/avif", "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000", "x-content-type-options": "nosniff" } });
}

// Link preview pictures: /og/site/<name>.jpg|png|gif from og/ on the art branch (18 Dec 2026).
const PIC = { jpg: "image/jpeg", png: "image/png", gif: "image/gif" };
export async function ogPicture(name) {
  const ext = (String(name || "").match(/^[a-z0-9-]+\.(jpg|png|gif)$/) || [])[1];
  if (!ext) return new Response("Not found", { status: 404 });
  const r = await fetch(base() + "og/" + name, { next: { revalidate: 3600 } }).catch(() => null);
  if (!r || !r.ok) return new Response("Not found", { status: 404, headers: { "cache-control": "public, max-age=60" } });
  return new Response(r.body, { headers: { "content-type": PIC[ext], "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" } });
}
