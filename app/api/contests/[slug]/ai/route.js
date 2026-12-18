import { sql, contestBySlug, ensureUser, wishlistFor, publicProfile } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { ensureElfTables, CATEGORIES, PRESET_KEYWORDS, savedSearches, suggestedKeywords, runSearch } from "@/lib/elf";
import { ensureCountry, countryOf, rangesFor, rangeAnywhere, rangeForBudgetIn, DEFAULT_COUNTRY } from "@/lib/country";
import { route, json, fail } from "@/lib/util";

export const maxDuration = 90;

// Only the Secret Santa of a person can use the elf for them.
async function myMatch(slug, email) {
  await ensureElfTables();
  await ensureCountry();
  const c = await contestBySlug(slug);
  if (!c || c.status !== "locked") return { error: "The gift elf opens once names are drawn." };
  const u = await ensureUser(email);
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${c.id} AND user_id = ${u.id} AND in_draw = true`)[0];
  if (!e || !e.match_cipher) return { error: "You’re not in this draw." };
  const r = (await sql`SELECT * FROM users WHERE id = ${openMatch(e.match_cipher)}`)[0];
  if (!r) return { error: "That person has left the exchange." };
  return { c, u, r };
}

// Prices and shops follow where the recipient lives; if they haven't said, where the Santa lives; otherwise India.
function marketOf(u, r) {
  const code = countryOf(r.country) ? r.country : countryOf(u.country) ? u.country : DEFAULT_COUNTRY;
  const whose = countryOf(r.country) ? "theirs" : countryOf(u.country) ? "yours" : "default";
  const k = countryOf(code);
  return { code, name: k.place, currency: k.currency, whose };
}

async function state(c, r, u) {
  const rows = await savedSearches(r.id);
  const market = marketOf(u, r);
  const labels = Object.fromEntries([...new Set(rows.map(s => s.price_range))].map(id => [id, (rangeAnywhere(id) || {}).label || id]));
  return {
    market, labels,
    ranges: rangesFor(market.code).map(({ id, label }) => ({ id, label })),
    categories: CATEGORIES.map(({ id, label }) => ({ id, label })),
    presetKeywords: PRESET_KEYWORDS,
    suggestedKeywords: await suggestedKeywords(r.id),
    budgetRange: rangeForBudgetIn(c.budget, market.code),
    searches: rows.map(s => ({ id: s.id, range: s.price_range, category: s.category, keywords: s.keywords, page: s.page, ideas: s.ideas, at: s.created_at }))
  };
}

export const GET = route(async (request, { email, params }) => {
  const m = await myMatch(params.slug, email);
  if (m.error) return fail(m.error);
  return json(await state(m.c, m.r, m.u));
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const m = await myMatch(params.slug, email);
  if (m.error) return fail(m.error);
  const b = await request.json().catch(() => ({}));
  const { c, u, r } = m;
  const p = publicProfile(r);
  const wishlist = await wishlistFor(r.id);
  const facts = {
    age: p.age || "not given", about: p.about || "", likes: p.likes || "", dislikes: p.dislikes || "", interests: p.interests || [],
    wishlist: wishlist.filter(w => !w.surprise).map(w => ({ item: w.title, price: w.price || "unknown", howMuchTheyWantIt: `${w.priority}/5` })),
    ...(wishlist.some(w => w.surprise) ? { happyToBeSurprised: { hints: wishlist.find(w => w.surprise).description || "", budget: wishlist.find(w => w.surprise).price || "" } } : {}),
    exchangeDate: c.exchange_on || c.exchange_date || "Christmas"
  };
  const out = await runSearch({ contestId: c.id, giverId: u.id, receiverId: r.id, facts, rangeId: b.range, categoryIds: b.categories, keywords: b.keywords, more: !!b.more });
  return json({ ...(await state(c, r, u)), ...out });
}, { auth: true });
