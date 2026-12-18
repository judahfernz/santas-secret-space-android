import { sql } from "./db";
import { markAi, claudeFetch, MODELS, overCap } from "./ai";
import { rangeAnywhere, marketFor, storeLink, spreadStores, storeAdvice } from "./country";
import { userLang } from "./langstore";
import { withImages } from "./ideaimages";
import { writeIn, langName } from "./lang";

// Tables for the elf's saved searches and a log of every ask. Kept for good so the same search is never paid for twice.
let ready;
export function ensureElfTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS elf_searches (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      receiver_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contest_id uuid REFERENCES contests(id) ON DELETE SET NULL,
      giver_id uuid REFERENCES users(id) ON DELETE SET NULL,
      price_range text NOT NULL,
      category text NOT NULL,
      kw_key text NOT NULL DEFAULT '',
      keywords jsonb NOT NULL DEFAULT '[]',
      page int NOT NULL DEFAULT 1,
      ideas jsonb NOT NULL,
      suggested jsonb NOT NULL DEFAULT '[]',
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (receiver_id, price_range, category, kw_key, page)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS elf_log (
      id bigserial PRIMARY KEY,
      contest_id uuid REFERENCES contests(id) ON DELETE SET NULL,
      giver_id uuid REFERENCES users(id) ON DELETE SET NULL,
      receiver_id uuid REFERENCES users(id) ON DELETE SET NULL,
      price_range text, categories jsonb, keywords jsonb, more boolean,
      fresh int NOT NULL DEFAULT 0, reused int NOT NULL DEFAULT 0, error text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// The gift elf: pick a price range and up to 3 kinds of gift, get 5 ideas per kind.
// Every answer is saved for good and reused, so the same search never asks Claude twice.

export const RANGES = [
  { id: "u500", label: "Under ₹500", min: 0, max: 500 },
  { id: "500-1k", label: "₹500–1,000", min: 500, max: 1000 },
  { id: "1k-5k", label: "₹1,000–5,000", min: 1000, max: 5000 },
  { id: "5k-10k", label: "₹5,000–10,000", min: 5000, max: 10000 },
  { id: "10k-20k", label: "₹10,000–20,000", min: 10000, max: 20000 },
  { id: "20k+", label: "₹20,000 and up", min: 20000, max: null }
];

export const CATEGORIES = [
  { id: "elf", label: "Elf’s pick", hint: "anything that suits them best, based on their profile" },
  { id: "tech", label: "Tech & gadgets" },
  { id: "home", label: "Home & kitchen" },
  { id: "fashion", label: "Fashion & accessories" },
  { id: "beauty", label: "Beauty & self-care" },
  { id: "books", label: "Books & stationery" },
  { id: "food", label: "Food & treats" },
  { id: "hobby", label: "Hobbies & DIY" },
  { id: "fitness", label: "Fitness & outdoors" },
  { id: "games", label: "Toys & games" },
  { id: "personal", label: "Personalised gifts" },
  { id: "experience", label: "Experiences" }
];

export const PRESET_KEYWORDS = ["Funny", "Cozy", "Practical", "Handmade", "Eco-friendly", "Luxe", "Nostalgic", "Personalised", "Desk-friendly", "For travel"];

// Ranges for any country (India's are the RANGES above); see lib/country.js.
export const rangeById = id => rangeAnywhere(id);
export const catById = id => CATEGORIES.find(c => c.id === id);
const cleanWord = w => String(w || "").replace(/[^\p{L}\p{N} &'’-]/gu, "").trim().slice(0, 30);
export const normKeywords = list => [...new Set((Array.isArray(list) ? list : []).map(cleanWord).filter(Boolean).map(w => w.toLowerCase()))].sort().slice(0, 3);

// The range that holds the contest's budget, e.g. "₹1,000" → ₹500–1,000.
export function rangeForBudget(budget) {
  const nums = String(budget || "").replace(/,/g, "").match(/\d+(\.\d+)?\s*k?/gi);
  if (!nums) return null;
  const toNum = s => parseFloat(s) * (/k/i.test(s) ? 1000 : 1);
  const top = Math.max(...nums.map(toNum));
  if (!top) return null;
  return (RANGES.find(r => top > r.min && (r.max == null || top <= r.max)) || RANGES[0]).id;
}

async function askClaude(prompt) {
  const key = process.env.ANTHROPIC_API_KEY;
  // Monthly spending cap (Organizer panel → AI usage), 11 Dec 2026.
  if (await overCap()) throw new Error("The gift elf has used this month’s ideas. Saved ideas are still here, and the elf is back on the 1st.");
  if (!key) throw new Error("The gift elf isn’t set up yet. Ask the site owner to add an Anthropic API key.");
  const res = await claudeFetch("elf", {
    method: "POST",
    signal: AbortSignal.timeout(70000),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.elf(), max_tokens: 1400, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(data?.error?.message || res.status);
    if ([401, 403].includes(res.status) || /credit|billing|balance/i.test(m)) await markAi(false);
    throw new Error("The gift elf is resting right now. Try again later.");
  }
  await markAi(true);
  const text = (data.content || []).filter(p => p.type === "text").map(p => p.text).join("");
  try { return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); }
  catch { throw new Error("The elf’s answer came out garbled. Try again."); }
}

// One Claude call: 5 ideas for one kind of gift in one price range, avoiding ideas already shown.
async function freshIdeas({ facts, range, cat, keywords, avoid, market, lang = "en" }) {
  const prompt = `You help a Secret Santa in ${market.place} choose a gift. Everything the recipient shared about themselves (JSON):
${JSON.stringify(facts, null, 1)}

Kind of gift: ${cat.label}${cat.hint ? ` (${cat.hint})` : ""}
Price range: ${range.label}. Every idea must usually cost within this range (${market.currency}) on shopping sites in ${market.place}.
${keywords.length ? `The giver wants ideas that are: ${keywords.join(", ")}.` : ""}
${avoid.length ? `Already suggested, do not repeat or closely copy: ${avoid.join("; ")}.` : ""}

Use only this information plus reasonable inferences. Respond with JSON only, in exactly this shape:
{"ideas":[{"title":"specific product","why":"one short sentence linking it to them","price":"approx price in ${market.currency} written like ${market.example}","store":"${market.stores.join(" | ")}","search":"short shopping search phrase","photo":"2 to 4 plain English words naming the kind of item, for a generic photo"}],
 "keywords":["6 short one- or two-word themes from their profile that could inspire more searches, e.g. Coffee, Retro, Trekking"]}
Give exactly 5 ideas, all different, easy to buy online in ${market.place}, suited to their age, and not already on their wishlist. ${storeAdvice(market)}${writeIn(lang) ? `\nThe giver reads ${langName(lang)}: write title, why and keywords in ${writeIn(lang)}. Write the search phrase in the language the shop uses.` : ""}`;
  const p = await askClaude(prompt);
  const s = (v, n) => String(v || "").trim().slice(0, n);
  return {
    // Several shops, not all the same one, and a picture or two for each idea.
    ideas: await withImages(spreadStores(market, (p.ideas || []).slice(0, 5).filter(i => i && i.title).map(i => {
      const { store, link } = storeLink(market, i.store, s(i.search || i.title, 80));
      return { title: s(i.title, 100), why: s(i.why, 200), price: s(i.price, 40), store, link, search: s(i.search || i.title, 80), photo: s(i.photo, 60) };
    }), i => i.search || i.title), 5),
    keywords: (p.keywords || []).map(cleanWord).filter(Boolean).slice(0, 6)
  };
}

// All saved searches for this recipient, oldest first. Shared by everyone who has ever been their Santa.
export async function savedSearches(receiverId) {
  return await sql`SELECT id, price_range, category, keywords, page, ideas, created_at FROM elf_searches
                   WHERE receiver_id = ${receiverId} ORDER BY created_at, page`;
}

export async function suggestedKeywords(receiverId) {
  const rows = await sql`SELECT suggested FROM elf_searches WHERE receiver_id = ${receiverId} AND jsonb_array_length(suggested) > 0
                         ORDER BY created_at DESC LIMIT 3`;
  return [...new Set(rows.flatMap(r => r.suggested))].slice(0, 8);
}

const DAILY_LIMIT = 40;

// Runs a search. Saved pages are returned as they are; Claude is asked only for pages nobody has asked for yet.
export async function runSearch({ contestId, giverId, receiverId, facts, rangeId, categoryIds, keywords, more }) {
  const range = rangeById(rangeId);
  const market = marketFor(range?.country);
  if (!range) throw new Error("Pick a price range first.");
  const cats = [...new Set(categoryIds || [])].map(catById).filter(Boolean).slice(0, 3);
  if (!cats.length) throw new Error("Pick at least one kind of gift.");
  const kw = normKeywords(keywords);
  // Ideas in the giver's language. Norwegian ideas are saved apart from English ones ("nb|" in front).
  const lang = await userLang(giverId);
  const kwKey = (lang !== "en" ? lang + "|" : "") + kw.join(",");

  const used = (await sql`SELECT count(*)::int AS n FROM elf_log WHERE giver_id = ${giverId} AND fresh > 0 AND at > now() - interval '1 day'`)[0].n;
  const jobs = [];
  for (const cat of cats) {
    const pages = await sql`SELECT id, page, ideas FROM elf_searches WHERE receiver_id = ${receiverId} AND price_range = ${range.id}
                            AND category = ${cat.id} AND kw_key = ${kwKey} ORDER BY page`;
    if (pages.length && !more) continue;
    if (pages.length >= 6) throw new Error(`That’s plenty of ${cat.label.toLowerCase()} ideas. Try a different kind of gift or add a keyword.`);
    jobs.push({ cat, page: pages.length + 1 });
  }
  if (jobs.length && used + jobs.length > DAILY_LIMIT)
    throw new Error("The elf has done a lot of searching for you today. Your saved ideas are all still here; try new searches tomorrow.");

  // Ideas already shown to anyone for this person, so new pages bring new things.
  const shown = (await sql`SELECT ideas FROM elf_searches WHERE receiver_id = ${receiverId} AND price_range = ${range.id}`)
    .flatMap(r => r.ideas.map(i => i.title)).slice(-40);

  const results = await Promise.allSettled(jobs.map(j => freshIdeas({ facts, range, cat: j.cat, keywords: kw, avoid: shown, market, lang })));
  let fresh = 0, firstError = null;
  for (let i = 0; i < jobs.length; i++) {
    const r = results[i];
    if (r.status !== "fulfilled" || !r.value.ideas.length) { firstError = firstError || r.reason?.message || "The elf came back empty-handed. Try again."; continue; }
    fresh++;
    await sql`INSERT INTO elf_searches (receiver_id, contest_id, giver_id, price_range, category, kw_key, keywords, page, ideas, suggested)
              VALUES (${receiverId}, ${contestId}, ${giverId}, ${range.id}, ${jobs[i].cat.id}, ${kwKey}, ${JSON.stringify(kw)}::jsonb,
                      ${jobs[i].page}, ${JSON.stringify(r.value.ideas)}::jsonb, ${JSON.stringify(r.value.keywords)}::jsonb)
              ON CONFLICT (receiver_id, price_range, category, kw_key, page) DO NOTHING`;
  }
  await sql`INSERT INTO elf_log (contest_id, giver_id, receiver_id, price_range, categories, keywords, more, fresh, reused, error)
            VALUES (${contestId}, ${giverId}, ${receiverId}, ${range.id}, ${JSON.stringify(cats.map(c => c.id))}::jsonb, ${JSON.stringify(kw)}::jsonb,
                    ${!!more}, ${fresh}, ${cats.length - jobs.length}, ${firstError})`;
  if (jobs.length && !fresh) throw new Error(firstError);
  return { fresh, reused: cats.length - jobs.length, error: firstError };
}
