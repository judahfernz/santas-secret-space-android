// The site in other languages, translated by Claude from the site's English wording (the same wording the Norwegian
// dictionary covers, see lib/i18n/index.js SOURCE). Each translation is saved once in i18n_dict and served to pages by
// /api/i18n. Nothing is ever overwritten or deleted; every Claude batch is logged in i18n_runs.
// The job runs from /api/cron/i18n (every few minutes until every language is complete, then it does nothing).
import { sql, ensureSchema } from "@/lib/db";
import { markAi, claudeFetch, MODELS, aiAllowed } from "@/lib/ai";
import { LANGS, langName } from "@/lib/lang";
import { SOURCE } from "./index";
import { prepare, tr } from "./core";

// Languages Claude translates (English is the source; Norwegian has its own hand-checked dictionary).
export const AUTO_LANGS = LANGS.map(l => l.id).filter(l => l !== "en" && l !== "nb");

// Words that must stay the same across every batch of one language.
const GLOSSARY = {
  es: "Secret Santa = amigo invisible (the game: «el amigo invisible»; the giver: «tu amigo invisible»); draw = sorteo; wishlist = lista de deseos; elf = elfo; group = grupo. Use «tú».",
  fr: "Secret Santa = Père Noël secret; draw = tirage au sort; wishlist = liste de souhaits; elf = lutin; group = groupe. Use «tu».",
  de: "Secret Santa = Wichteln (the game) / Wichtel (the giver); draw = Auslosung; wishlist = Wunschliste; elf = Weihnachtself; group = Gruppe. Use «du».",
  pt: "Secret Santa = amigo secreto; draw = sorteio; wishlist = lista de desejos; elf = elfo; group = grupo. Brazilian Portuguese, use «você».",
  ru: "Secret Santa = Тайный Санта; draw = жеребьёвка; wishlist = список желаний; elf = эльф; group = группа. Use «ты».",
  ar: "Secret Santa = سانتا السري; draw = القرعة; wishlist = قائمة الأمنيات; elf = القزم; group = المجموعة. Modern Standard Arabic, warm and simple.",
  hi: "Secret Santa = सीक्रेट सांता; draw = ड्रॉ; wishlist = विशलिस्ट; elf = एल्फ़; group = ग्रुप. Everyday Hindi in Devanagari as people really speak it (common English loanwords are fine). Use «आप».",
  id: "Secret Santa = Secret Santa; draw = undian; wishlist = daftar keinginan; elf = peri Natal; group = grup. Use «kamu».",
  zh: "Secret Santa = 神秘圣诞老人; draw = 抽签; wishlist = 心愿单; elf = 小精灵; group = 群组. Simplified Chinese.",
  ja: "Secret Santa = シークレットサンタ; draw = 抽選; wishlist = ほしい物リスト; elf = エルフ; group = グループ. Friendly です/ます style; short buttons may be plain."
};

let ready;
export function ensureI18n() {
  if (!ready) ready = (async () => {
    await ensureSchema();
    await sql`CREATE TABLE IF NOT EXISTS i18n_dict (
      lang text NOT NULL,
      kind text NOT NULL DEFAULT 'ui',
      src text NOT NULL,
      out text NOT NULL,
      model text,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (lang, kind, src)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS i18n_runs (
      id bigserial PRIMARY KEY,
      lang text NOT NULL,
      kind text NOT NULL DEFAULT 'ui',
      asked int NOT NULL DEFAULT 0,
      saved int NOT NULL DEFAULT 0,
      error text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // 11 Dec 2026: strings that came back unusable (e.g. a placeholder missing). Each is tried at most 3 times;
    // before this, such a string was asked for again every 5 minutes, in every run, for good.
    await sql`CREATE TABLE IF NOT EXISTS i18n_misses (
      lang text NOT NULL, kind text NOT NULL DEFAULT 'ui', src text NOT NULL,
      tries int NOT NULL DEFAULT 0, last_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (lang, kind, src)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const isTpl = new Set(SOURCE.tpl);
const ALL = [...new Set([...SOURCE.exact, ...SOURCE.tpl])];
const holes = s => (String(s).match(/\{\{\s*\w+\s*\}\}|\{\d+\}/g) || []).map(x => x.replace(/\s/g, "")).sort().join(",");

// One Claude call: up to ~50 strings → their translations. Returns [[src, out], ...] for those that came back whole.
async function translateBatch(lang, list, kind = "ui") {
  if (!aiAllowed("i18n")) throw new Error("Claude is not used for translations.");
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("no key");
  const input = Object.fromEntries(list.map((s, i) => [String(i + 1), s]));
  const prompt = `You translate the interface of "Santa’s Secret Space", a warm, playful Christmas website where families, friends and workplaces run a Secret Santa draw, keep wishlists, chat anonymously with their Santa and play daily Christmas games. It is used all over the world.

${kind === "text" ? `Translate each English email or phone-notification text below into ${langName(lang)}. They may contain line breaks, **bold**, [link text](url) and fill-ins like {{name}}.` : `Translate each English interface string below into ${langName(lang)}.`}
Glossary and tone: ${GLOSSARY[lang] || ""}
Rules:
- Natural, friendly wording a native speaker would write for an app, not word-for-word. Keep it about as short as the English (many are buttons).
- Keep every placeholder like {0}, {1} or {{name}} exactly as written (in English), once each.
- Keep emoji, symbols, numbers, leading/trailing punctuation (such as "+ ", "…", ":", " ·") and line breaks.
- Keep the site name "Santa’s Secret Space" in English. Keep e-mail addresses, URLs and code words as they are.
- Strings may be fragments of a longer sentence; translate them so they still read naturally.

Strings (JSON, id → English):
${JSON.stringify(input, null, 0)}

Reply with JSON only, the same ids → ${langName(lang)}: {"1":"…","2":"…"}`;
  const res = await claudeFetch("i18n", {
    method: "POST",
    signal: AbortSignal.timeout(150000),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.i18n(), max_tokens: 8000, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(data?.error?.message || res.status);
    if ([401, 403].includes(res.status) || /credit|billing|balance/i.test(m)) await markAi(false);
    throw new Error("claude " + res.status);
  }
  await markAi(true);
  const text = (data.content || []).filter(p => p.type === "text").map(p => p.text).join("");
  const obj = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  const out = [];
  list.forEach((s, i) => {
    const v = obj[String(i + 1)];
    if (typeof v !== "string" || !v.trim()) return;
    if (holes(v) !== holes(s)) return;   // a placeholder went missing: leave it for the next run
    out.push([s, v]);
  });
  return out;
}

async function missing(lang, kind = "ui", all = ALL) {
  const have = new Set((await sql`SELECT src FROM i18n_dict WHERE lang = ${lang} AND kind = ${kind}`).map(r => r.src));
  const given = new Set((await sql`SELECT src FROM i18n_misses WHERE lang = ${lang} AND kind = ${kind} AND tries >= 3`).map(r => r.src));
  return all.filter(s => !have.has(s) && !given.has(s));
}

// Strings asked for but not saved: count the try (after 3 they are left in English).
async function countMisses(lang, list, pairs, kind) {
  const got = new Set(pairs.map(p => p[0]));
  const left = list.filter(s => !got.has(s));
  if (!left.length) return;
  await sql`INSERT INTO i18n_misses (lang, kind, src, tries) SELECT ${lang}, ${kind}, s, 1 FROM unnest(${left}::text[]) AS t(s)
            ON CONFLICT (lang, kind, src) DO UPDATE SET tries = i18n_misses.tries + 1, last_at = now()`.catch(() => {});
}

async function save(lang, pairs, kind = "ui") {
  let n = 0;
  for (let i = 0; i < pairs.length; i += 100) {
    const chunk = pairs.slice(i, i + 100);
    const r = await sql`INSERT INTO i18n_dict (lang, kind, src, out, model)
      SELECT ${lang}, ${kind}, s, o, ${MODELS.i18n()} FROM unnest(${chunk.map(p => p[0])}::text[], ${chunk.map(p => p[1])}::text[]) AS t(s, o)
      ON CONFLICT DO NOTHING RETURNING src`;
    n += r.length;
  }
  return n;
}

// The job: fills in what's missing for every language, several Claude calls at a time, within the time it has.
// Only one run at a time (a lock in notify_log that frees itself after 6 minutes).
export async function translateMissing({ budgetMs = 280000, parallel = 10, size = 50 } = {}) {
  await ensureI18n();
  if (!aiAllowed("i18n")) return { skipped: "Claude is not used for translations (11 Dec 2026)" };
  if (!process.env.ANTHROPIC_API_KEY) return { skipped: "no key" };
  const lock = await sql`INSERT INTO notify_log (key, at) VALUES ('i18n-run', now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - interval '6 minutes' RETURNING key`;
  if (!lock.length) return { skipped: "already running" };
  const start = Date.now(), report = {};
  try {
    const jobs = [], texts = await textSources().catch(e => { console.error("i18n texts", e); return []; });
    for (const lang of AUTO_LANGS) {
      const m = await missing(lang);
      report[lang] = { missing: m.length, saved: 0 };
      for (let i = 0; i < m.length; i += size) jobs.push({ lang, list: m.slice(i, i + size), kind: "ui" });
      // Emails and phone notifications: longer texts, smaller batches.
      const mt = await missing(lang, "text", texts);
      report[lang].texts = mt.length;
      for (let i = 0; i < mt.length; i += 12) jobs.push({ lang, list: mt.slice(i, i + 12), kind: "text" });
    }
    // Take turns between languages so every language moves forward in each run.
    const byLang = AUTO_LANGS.map(l => jobs.filter(j => j.lang === l));
    const queue = [];
    for (let k = 0; byLang.some(q => q[k]); k++) for (const q of byLang) if (q[k]) queue.push(q[k]);
    const worker = async () => {
      while (queue.length && Date.now() - start < budgetMs - 155000) {
        const j = queue.shift();
        try {
          const pairs = await translateBatch(j.lang, j.list, j.kind);
          const n = await save(j.lang, pairs, j.kind);
          await countMisses(j.lang, j.list, pairs, j.kind);
          report[j.lang].saved += n;
          await sql`INSERT INTO i18n_runs (lang, kind, asked, saved) VALUES (${j.lang}, ${j.kind}, ${j.list.length}, ${n})`;
        } catch (e) {
          await sql`INSERT INTO i18n_runs (lang, kind, asked, saved, error) VALUES (${j.lang}, ${j.kind}, ${j.list.length}, 0, ${String(e.message || e).slice(0, 300)})`.catch(() => {});
          if (!/no key|claude 40[13]|claude 429|claude 5\d\d/.test(String(e.message))) await countMisses(j.lang, j.list, [], j.kind);
          if (/no key|claude 40[13]/.test(String(e.message))) { queue.length = 0; }
        }
      }
    };
    await Promise.all(Array.from({ length: parallel }, worker));
    report.left = queue.length;
    return report;
  } finally {
    await sql`UPDATE notify_log SET at = now() - interval '1 hour' WHERE key = 'i18n-run'`.catch(() => {});
  }
}

// How far each language has come (for the super organizer).
export async function progress() {
  await ensureI18n();
  const rows = await sql`SELECT lang, count(*)::int AS n FROM i18n_dict WHERE kind = 'ui' GROUP BY lang`;
  const by = Object.fromEntries(rows.map(r => [r.lang, r.n]));
  return AUTO_LANGS.map(l => ({ lang: l, done: Math.min(by[l] || 0, ALL.length), total: ALL.length }));
}

// The dictionary for one language, in the same shape as the Norwegian one: { exact: {en: xx}, tpl: [[en, xx]] }.
const cache = new Map();
export async function dictionary(lang) {
  const hit = cache.get(lang);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.d;
  await ensureI18n();
  const rows = await sql`SELECT src, out FROM i18n_dict WHERE lang = ${lang} AND kind = 'ui'`;
  const d = { exact: {}, tpl: [] };
  for (const r of rows) { if (isTpl.has(r.src)) d.tpl.push([r.src, r.out]); else d.exact[r.src] = r.out; }
  cache.set(lang, { d, at: Date.now(), prepared: null });
  return d;
}

// Server side, for text built on the server: its translation in that language when there is one.
export async function tAuto(text, lang) {
  if (!AUTO_LANGS.includes(lang) || text == null) return text;
  try {
    await dictionary(lang);
    const c = cache.get(lang);
    if (!c.prepared) c.prepared = prepare(c.d);
    return tr(String(text), c.prepared) || text;
  } catch { return text; }
}

// ---- Emails and phone notifications ----
// The texts to translate: every email's wording in use (as the super organizer last saved it), every notification's,
// and the small fixed parts. When the wording is changed, the new wording is translated on the next run; until then
// that email goes out in English.
const LABELS = { budget: "Budget", exchange: "Gift exchange", rules: "House rules", santa: "Santa", boughtFor: "Bought for", code: "Your code is", open: "Open Santa’s Secret Space" };
const FOOTER = "Made with love, tinsel and a little elf magic";
async function textSources() {
  const T = await import("@/lib/templates");
  const P = await import("@/lib/push");
  const o = await T.overrides().catch(() => ({}));
  const po = await P.pushOverrides().catch(() => ({}));
  const out = new Set([...Object.values(LABELS), FOOTER]);
  for (const key of Object.keys(T.TEMPLATES)) {
    const f = T.current(key, o).fields || {};
    for (const k of T.FIELDS) if (String(f[k] || "").trim()) out.add(String(f[k]));
  }
  for (const kind of Object.keys(P.PUSH)) {
    const c = P.currentPush(kind, po);
    if (String(c.title || "").trim()) out.add(String(c.title));
    if (String(c.body || "").trim()) out.add(String(c.body));
  }
  return [...out];
}

const texts = new Map();
// Loads the translated emails and notifications for one language (kept 5 minutes). Then textNow() answers at once.
export async function loadTexts(lang) {
  if (!AUTO_LANGS.includes(lang)) return null;
  const hit = texts.get(lang);
  if (hit && Date.now() - hit.at < (hit.m.size ? 5 * 60000 : 30000)) return hit.m;
  await ensureI18n();
  const rows = await sql`SELECT src, out FROM i18n_dict WHERE lang = ${lang} AND kind = 'text'`;
  const m = new Map(rows.map(r => [r.src, r.out]));
  texts.set(lang, { m, at: Date.now() });
  return m;
}
// The translation of one email or notification text, or null when it isn't translated yet.
export function textNow(lang, s) {
  const hit = texts.get(lang);
  return hit && s != null ? hit.m.get(String(s)) ?? null : null;
}

// An email from a template, in one of the Claude-translated languages, or null (then it goes in English).
export async function mailIn(lang, key, vars, url, extra) {
  if (!AUTO_LANGS.includes(lang)) return null;
  const T = await import("@/lib/templates");
  const m = await loadTexts(lang);
  const o = await T.overrides().catch(() => ({}));
  const f = T.current(key, o).fields || {}, f2 = {};
  for (const k of T.FIELDS) {
    const v = String(f[k] || "");
    if (!v.trim()) { f2[k] = v; continue; }
    if (!m.has(v)) return null;
    f2[k] = m.get(v);
  }
  let { subject, text, html } = T.build(key, f2, vars || {}, url, extra || {}, "en");
  // The fixed parts (labels such as "Budget", and the footer), swapped for their translations.
  const esc = x => String(x).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  for (const en of [...Object.values(LABELS), FOOTER]) {
    const x = m.get(en);
    if (!x) continue;
    html = html.split(">" + esc(en)).join(">" + esc(x));
    text = text.split("\n").map(l => (l.startsWith(en + ":") || l.startsWith(en + " ") ? x + l.slice(en.length) : l)).join("\n");
  }
  return { subject, text, html };
}
