import { sql, wishlistFor } from "./db";
import { rangeAnywhere, marketFor, storeLink, spreadStores, storeAdvice } from "./country";
import { markAi, claudeFetch, MODELS, overCap } from "./ai";
import { userLang } from "./langstore";
import { withImages } from "./ideaimages";
import { writeIn, langName } from "./lang";

// "Help me build my list": the gift elf in reverse. Someone picks a budget and a few interests,
// and Claude suggests things they might want, which they add to their own wishlist with one tap.
// Every result is saved and reused, and every call is logged. Also keeps the log of "Ask for a hint".
let ready;
export function ensureWishIdeaTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS wish_ideas (
      id bigserial PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      price_range text NOT NULL,
      kw_key text NOT NULL,
      interests jsonb NOT NULL DEFAULT '[]',
      page int NOT NULL DEFAULT 1,
      ideas jsonb NOT NULL DEFAULT '[]',
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (user_id, price_range, kw_key, page)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS wish_ideas_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      price_range text, kw_key text, page int,
      outcome text NOT NULL,
      detail text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS hint_requests (
      id bigserial PRIMARY KEY,
      contest_id uuid REFERENCES contests(id) ON DELETE CASCADE,
      giver_id uuid REFERENCES users(id) ON DELETE SET NULL,
      receiver_id uuid REFERENCES users(id) ON DELETE SET NULL,
      outcome text NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// For children: shown instead when the list is for a child someone looks after.
export const KID_INTERESTS = ["Lego & building", "Dinosaurs", "Art & craft", "Books", "Science kits", "Puzzles", "Dolls & figures", "Cars & trains", "Outdoor play", "Animals", "Space", "Music", "Sports", "Board games", "Dress-up", "Gaming"];
export const IDEA_INTERESTS = ["Books", "Coffee", "Tea", "Chocolate", "Cooking", "Gaming", "Music", "Tech gadgets", "Fitness", "Plants", "Art & craft", "Fashion", "Skincare", "Travel", "Board games", "Cricket", "Movies", "Home decor", "Jewellery", "Stationery", "Photography", "Pets"];
const DAILY_LIMIT = 15;
const MAX_PAGES = 5;

const clean = w => String(w || "").replace(/[^\p{L}\p{N} &'’-]/gu, "").trim().slice(0, 30);
export const normInterests = list => [...new Set((Array.isArray(list) ? list : []).map(clean).filter(Boolean))].slice(0, 4);
const keyOf = list => list.map(w => w.toLowerCase()).sort().join("|");
const log = (userId, range, kw, page, outcome, detail = null) =>
  sql`INSERT INTO wish_ideas_log (user_id, price_range, kw_key, page, outcome, detail) VALUES (${userId}, ${range}, ${kw}, ${page}, ${outcome}, ${detail})`.catch(() => {});

async function askClaude(prompt) {
  const key = process.env.ANTHROPIC_API_KEY;
  // Monthly spending cap (Organizer panel → AI usage), 11 Dec 2026.
  if (await overCap()) throw new Error("The elf has used this month’s ideas. Your saved ones are still here, and you can add wishes by hand.");
  if (!key) throw new Error("The elf isn’t set up yet. Add a few wishes by hand for now.");
  const res = await claudeFetch("wishideas", {
    method: "POST",
    signal: AbortSignal.timeout(70000),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.wishideas(), max_tokens: 1400, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = String(data?.error?.message || res.status);
    if ([401, 403].includes(res.status) || /credit|billing|balance/i.test(m)) await markAi(false);
    throw new Error("The elf is resting right now. Try again later, or add a wish by hand.");
  }
  await markAi(true);
  const text = (data.content || []).filter(p => p.type === "text").map(p => p.text).join("");
  try { return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); }
  catch { throw new Error("The elf’s answer came out garbled. Try again."); }
}

// Everything this person has asked for before, newest first, so it reappears without a new call.
// Ideas for a relative without an account are kept apart: their key starts with "p:<person>|".
const personPrefix = person => person ? `p:${person.root}|` : "";
export async function savedIdeas(userId, person = null) {
  await ensureWishIdeaTables();
  const rows = person
    ? await sql`SELECT price_range, interests, page, ideas FROM wish_ideas WHERE user_id = ${userId} AND kw_key LIKE ${personPrefix(person) + "%"} ORDER BY created_at DESC LIMIT 20`
    : await sql`SELECT price_range, interests, page, ideas FROM wish_ideas WHERE user_id = ${userId} AND kw_key NOT LIKE 'p:%' ORDER BY created_at DESC LIMIT 20`;
  return rows
    .map(r => ({ range: r.price_range, interests: r.interests, page: r.page, ideas: r.ideas }));
}

export async function usedToday(userId) {
  await ensureWishIdeaTables();
  return (await sql`SELECT count(*)::int AS n FROM wish_ideas_log WHERE user_id = ${userId} AND outcome = 'fresh' AND at > now() - interval '1 day'`)[0].n;
}

// Returns { ideas, page, reused }. "more" asks for a new page of ideas instead of the saved one.
// "person" (optional): a child or relative without an account that this user looks after:
// { root, name, age, about, kid, wishes: [titles] }. Their ideas are saved and reused separately.
export async function buildIdeas(user, { rangeId, interests, more, person = null }) {
  await ensureWishIdeaTables();
  const range = rangeAnywhere(rangeId);
  if (!range) throw new Error("Pick a budget first.");
  const market = marketFor(range.country);
  const words = normInterests(interests);
  if (!words.length) throw new Error(person ? `Pick at least one thing ${person.name} is into.` : "Pick at least one thing you’re into.");
  // Ideas in the reader's language; Norwegian ones are saved apart ("nb|" after the person part).
  const lang = await userLang(user.id);
  const kw = personPrefix(person) + (lang !== "en" ? lang + "|" : "") + keyOf(words);
  const pages = await sql`SELECT page, ideas FROM wish_ideas WHERE user_id = ${user.id} AND price_range = ${range.id} AND kw_key = ${kw} ORDER BY page`;
  if (pages.length && !more) {
    await log(user.id, range.id, kw, pages[pages.length - 1].page, "reused");
    return { ideas: await withImages(pages.flatMap(p => p.ideas), 12), page: pages.length, reused: true };
  }
  if (pages.length >= MAX_PAGES) return { ideas: await withImages(pages.flatMap(p => p.ideas), 12), page: pages.length, reused: true, last: true };
  if ((await usedToday(user.id)) >= DAILY_LIMIT) throw new Error("That’s plenty of ideas for today! Your saved ones are still here, and you can add wishes by hand.");

  const wish = person ? person.wishes.map(title => ({ title })) : await wishlistFor(user.id);
  const shown = pages.flatMap(p => p.ideas.map(i => i.title));
  const prompt = (person ? personPrompt(person, words, range, market, wish, shown) : selfPrompt(user, words, range, market, wish, shown))
    + (writeIn(lang) ? `\nThe reader reads ${langName(lang)}: write title and why in ${writeIn(lang)}. Write the search phrase in the language the shop uses.` : "");
  let p;
  try { p = await askClaude(prompt); }
  catch (e) { await log(user.id, range.id, kw, pages.length + 1, "error", String(e.message).slice(0, 200)); throw e; }
  return await finish(user, range, market, kw, words, pages, p);
}

function selfPrompt(user, words, range, market, wish, shown) {
  const facts = { age: user.age || undefined, about: user.about || undefined, likes: user.likes || undefined, avoid: user.dislikes || undefined,
    interests: user.interests && user.interests.length ? user.interests : undefined };
  const prompt = `You help someone in ${market.place} write their own Secret Santa wishlist, so their Santa knows what to buy.
What they have shared about themselves (JSON): ${JSON.stringify(facts)}
They are into: ${words.join(", ")}.
Price range: ${range.label}. Every idea must usually cost within this range (${market.currency}) on shopping sites in ${market.place}.
${wish.length ? `Already on their wishlist, don't repeat: ${wish.map(w => w.title).join("; ")}.` : ""}
${shown.length ? `Already suggested, don't repeat or closely copy: ${shown.join("; ")}.` : ""}

Suggest 6 specific things they would genuinely enjoy receiving, spread across their interests, easy to buy online in ${market.place}, and avoiding anything they asked to avoid.
${answerFormat(market)}`;
  return prompt;
}

const answerFormat = market => `${storeAdvice(market)}
Respond with JSON only, exactly: {"ideas":[{"title":"specific product","why":"one short friendly sentence","price":"approx price in ${market.currency} written like ${market.example}","store":"${market.stores.join(" | ")}","search":"short shopping search phrase","photo":"2 to 4 plain English words naming the kind of item, for finding a generic photo of it (e.g. french press, wool scarf)"}]}`;

function personPrompt(person, words, range, market, wish, shown) {
  const who = person.age != null ? `${person.name}, aged ${person.age}` : person.kid ? `${person.name}, a child` : person.name;
  return `You help a family member in ${market.place} write a gift wishlist for ${who}, who doesn't have an account and is looked after by them. The family buys presents from this list.
What the family says about ${person.name}: ${person.about ? JSON.stringify(person.about) : "nothing yet"}.
${person.name} is into: ${words.join(", ")}.
Price range: ${range.label}. Every idea must usually cost within this range (${market.currency}) on shopping sites in ${market.place}.
${wish.length ? `Already on the wishlist, don't repeat: ${wish.map(w => w.title).join("; ")}.` : ""}
${shown.length ? `Already suggested, don't repeat or closely copy: ${shown.join("; ")}.` : ""}

Suggest 6 specific things ${person.name} would genuinely enjoy, spread across those interests and easy to buy online in ${market.place}.${person.kid || (person.age != null && person.age < 14) ? " They must suit the child's age and be safe for it (follow the maker's age guidance; no small parts for under-3s)." : ""}${person.age != null && person.age >= 65 ? " Think about comfort and ease of use." : ""}
${answerFormat(market)}`;
}

async function finish(user, range, market, kw, words, pages, p) {
  const s = (v, n) => String(v || "").trim().slice(0, n);
  let ideas = (p.ideas || []).filter(i => i && i.title).slice(0, 6).map(i => {
    const { store, link } = storeLink(market, i.store, s(i.search || i.title, 80));
    return { title: s(i.title, 100), why: s(i.why, 200), price: s(i.price, 40), store, link, search: s(i.search || i.title, 80), photo: s(i.photo, 60) };
  });
  // Several shops, not all the same one, and a picture or two for each idea.
  ideas = await withImages(spreadStores(market, ideas, i => i.search || i.title), 6);
  if (!ideas.length) throw new Error("The elf came back empty-handed. Try different interests.");
  const page = pages.length + 1;
  await sql`INSERT INTO wish_ideas (user_id, price_range, kw_key, interests, page, ideas) VALUES (${user.id}, ${range.id}, ${kw}, ${JSON.stringify(words)}::jsonb, ${page}, ${JSON.stringify(ideas)}::jsonb)
            ON CONFLICT (user_id, price_range, kw_key, page) DO NOTHING`;
  await log(user.id, range.id, kw, page, "fresh");
  return { ideas: await withImages([...pages.flatMap(x => x.ideas), ...ideas], 12), page, reused: false };
}
