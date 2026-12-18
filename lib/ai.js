import { sql } from "./db";

// The elf is shown only when it can answer: a key is set and the last call didn’t fail for billing or access reasons.
export async function aiReady() {
  if (!process.env.ANTHROPIC_API_KEY) return false;
  const r = await sql`SELECT 1 FROM notify_log WHERE key = 'ai-down' AND at > now() - interval '30 minutes'`;
  return r.length === 0;
}
const markDown = () => sql`INSERT INTO notify_log (key, at) VALUES ('ai-down', now()) ON CONFLICT (key) DO UPDATE SET at = now()`.catch(() => {});
const markUp = () => sql`DELETE FROM notify_log WHERE key = 'ai-down'`.catch(() => {});
export const markAi = ok => (ok ? markUp() : markDown());


// ---------- Claude usage tracking (11 Dec 2026) ----------
// Every call to Claude goes through claudeFetch, which records the tokens it used and what they cost in ai_usage
// (one row per call; rows are only ever added). Organizer panel → AI usage reads it.
// Prices are US dollars per million tokens, from Anthropic's pricing page (checked 11 Dec 2026).
export const PRICES = {
  "claude-sonnet-5-5": { in: 2, out: 10, cacheRead: 0.10, cacheWrite: 2.5 },
  "claude-haiku-5-5": { in: 0.10, out: 0.50, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-opus-5-5": { in: 4, out: 20, cacheRead: 0.40, cacheWrite: 5 }
};
export const priceOf = model => PRICES[model] || PRICES[Object.keys(PRICES).find(k => String(model || "").startsWith(k.replace(/-\d+-\d+$/, ""))) || "claude-sonnet-5-5"];
export const costOf = (model, u = {}) => {
  const p = priceOf(model);
  return ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_read_input_tokens || 0) * p.cacheRead + (u.cache_creation_input_tokens || 0) * p.cacheWrite) / 1e6;
};

// What each feature uses. Gift ideas, the question of the day and translations moved to Haiku on 11 Dec 2026
// (20 times cheaper than Sonnet); blog guides and trivia stay on Sonnet. An env var can still override each.
export const MODELS = {
  elf: () => process.env.ELF_MODEL || "claude-haiku-5-5",
  wishideas: () => process.env.ELF_MODEL || "claude-haiku-5-5",
  daily: () => process.env.DAILY_MODEL || "claude-haiku-5-5",
  i18n: () => process.env.I18N_MODEL || "claude-haiku-5-5",
  santa: () => process.env.SANTA_MODEL || "claude-haiku-5-5",
  blog: () => process.env.AI_MODEL || "claude-sonnet-5-5",
  trivia: () => process.env.AI_MODEL || "claude-sonnet-5-5"
};

export const FEATURES = {
  elf: "Gift elf (ideas for your person)",
  wishideas: "Help me build my list",
  blog: "Daily blog guides",
  i18n: "Translations (11 languages)",
  daily: "Question of the day",
  trivia: "Daily trivia questions",
  santa: "Talking Santa"
};

let usageReady = null;
export function ensureUsageTable() {
  if (!usageReady) usageReady = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS ai_usage (
      id bigserial PRIMARY KEY,
      at timestamptz NOT NULL DEFAULT now(),
      feature text NOT NULL,
      model text NOT NULL,
      user_id uuid,
      ok boolean NOT NULL DEFAULT true,
      status int,
      stop_reason text,
      input_tokens int NOT NULL DEFAULT 0,
      output_tokens int NOT NULL DEFAULT 0,
      cache_read int NOT NULL DEFAULT 0,
      cache_write int NOT NULL DEFAULT 0,
      cost_usd numeric(12,6) NOT NULL DEFAULT 0,
      ms int
    )`;
    await sql`CREATE INDEX IF NOT EXISTS ai_usage_at ON ai_usage (at)`;
    await sql`CREATE INDEX IF NOT EXISTS ai_usage_feature_at ON ai_usage (feature, at)`;
    await sql`CREATE TABLE IF NOT EXISTS ai_settings (key text PRIMARY KEY, value text NOT NULL, by_email text, at timestamptz NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS ai_settings_log (id bigserial PRIMARY KEY, key text NOT NULL, value text, by_email text, at timestamptz NOT NULL DEFAULT now())`;
  })().catch(e => { usageReady = null; throw e; });
  return usageReady;
}

// The monthly spending cap (super organizer, Organizer panel → AI usage). When this month's spend reaches it,
// the gift idea features rest until the 1st (saved ideas still show). (No other feature uses Claude; see AI_ALLOWED.)
export async function monthSpend() {
  await ensureUsageTable();
  return Number((await sql`SELECT COALESCE(sum(cost_usd), 0) AS c FROM ai_usage WHERE at >= date_trunc('month', now())`)[0].c);
}
export async function monthCap() {
  await ensureUsageTable();
  const r = await sql`SELECT value FROM ai_settings WHERE key = 'month_cap_usd'`.catch(() => []);
  const v = r.length ? Number(r[0].value) : 0;
  return v > 0 ? v : 0;
}
export async function overCap() {
  const cap = await monthCap();
  return cap > 0 && (await monthSpend()) >= cap;
}

// 11 Dec 2026 (Judah): the Anthropic key is ONLY for the gift elf (Ask the elf) and Help me build my list.
// Every other feature (translations, blog guides, question of the day, trivia, Talking Santa) uses its built-in
// fallback instead and never calls Claude. claudeFetch refuses anything else without contacting Anthropic, so nothing
// is spent even if a feature forgets to check. To allow another feature, Judah must ask for it to be added here.
// 18 Dec 2026 (Judah): Talking Santa may use Claude too ("Turn Claude on for Santa").
export const AI_ALLOWED = ["elf", "wishideas", "santa"];
export const aiAllowed = feature => AI_ALLOWED.includes(feature);
const refused = feature => ({ ok: false, status: 423, refused: true,
  json: async () => ({ error: { type: "feature_off", message: `Claude is not used for ${FEATURES[feature] || feature}.` } }) });

// A drop-in for fetch("https://api.anthropic.com/v1/messages", init): same answer (ok, status, json()), plus a usage row.
export async function claudeFetch(feature, init, { userId = null } = {}) {
  if (!aiAllowed(feature)) return refused(feature); // no request is sent, no tokens are used
  const t0 = Date.now();
  let model = "unknown";
  try { model = JSON.parse(init.body).model || model; } catch {}
  const res = await fetch("https://api.anthropic.com/v1/messages", init);
  const data = await res.json().catch(() => ({}));
  const u = data.usage || {};
  ensureUsageTable().then(() => sql`INSERT INTO ai_usage (feature, model, user_id, ok, status, stop_reason, input_tokens, output_tokens, cache_read, cache_write, cost_usd, ms)
    VALUES (${feature}, ${data.model || model}, ${userId}, ${res.ok}, ${res.status}, ${data.stop_reason || null}, ${u.input_tokens || 0}, ${u.output_tokens || 0},
            ${u.cache_read_input_tokens || 0}, ${u.cache_creation_input_tokens || 0}, ${costOf(data.model || model, u)}, ${Date.now() - t0})`).catch(() => {});
  return { ok: res.ok, status: res.status, json: async () => data };
}
