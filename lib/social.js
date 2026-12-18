import { sql } from "./db";

// Social analytics (16 Dec 2026): Instagram numbers for Organizer panel → Social analytics (super organizer only).
// New tables only. social_daily: one row per day of account numbers. social_posts: one row per reel. social_log: every save.
// Numbers are entered by hand (or by the daily Instagram task through the same form); the site's own visit log adds
// how many visits came from Instagram. Nothing about players is ever shared with Instagram.
let ready;
export function ensureSocial() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS social_daily (
      id bigserial PRIMARY KEY, platform text NOT NULL DEFAULT 'instagram', day date NOT NULL,
      followers int, following int, posts int, reach_7d int, profile_visits int, link_taps int, notes text NOT NULL DEFAULT '',
      entered_by text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (platform, day))`;
    await sql`CREATE TABLE IF NOT EXISTS social_posts (
      id bigserial PRIMARY KEY, platform text NOT NULL DEFAULT 'instagram', key text NOT NULL, url text, posted_on date, title text NOT NULL DEFAULT '',
      pillar text NOT NULL DEFAULT '', hook text NOT NULL DEFAULT '', plays int, likes int, comments int, shares int, saves int, reach int, follows int,
      verdict text NOT NULL DEFAULT 'too early', learned text NOT NULL DEFAULT '', checked_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (platform, key))`;
    await sql`CREATE TABLE IF NOT EXISTS social_log (
      id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), who text, what text NOT NULL, detail jsonb NOT NULL DEFAULT '{}')`;
    const n = (await sql`SELECT count(*)::int AS n FROM social_posts`)[0].n;
    if (!n) await seed();
  })().catch(e => { ready = null; throw e; });
  return ready;
}

const IG = id => `https://www.instagram.com/reel/${id}/`;
// Backfill (16 Dec 2026) from the earlier analytics Sheet and the Instagram log, so the page isn't empty on day one.
// The latest numbers for each reel are the last ones written down; update them from the page.
const SEED_DAILY = [
  ["2026-12-05", 2, 16, 7, "Launch day."], ["2026-12-06", 5, 21, 8, ""], ["2026-12-07", 5, 29, 9, "Account became professional."],
  ["2026-12-08", 6, 57, 11, "fk500 v5 posted 18:05."], ["2026-12-09", 6, 100, 11, "First SANTA comment."], ["2026-12-10", 7, 108, 11, ""],
  ["2026-12-11", 12, 123, 13, "Instagram added a restriction ~23:05; engagement slowed."], ["2026-12-16", 31, 187, 20, "Giveaway reels posted."]
];
const SEED_POSTS = [
  ["start-2min", null, "2026-12-05", "Start yours in 2 minutes", "2-minute demo", "Start yours in 2 minutes.", 3, null, null, null, null, null, null, "flop", "Cover shows the title only."],
  ["elf", null, "2026-12-05", "Ask Santa's elf", "Gift help", "Stuck on a gift? Ask Santa's elf.", 11, null, null, null, null, null, null, "average", ""],
  ["wishlists", null, "2026-12-05", "Wishlists that fill themselves", "2-minute demo", "Wishlists that fill themselves.", 10, null, null, null, null, null, null, "average", ""],
  ["peek", null, "2026-12-05", "Even the organizer can't peek", "Rules and fixes", "Even the organizer can't peek.", 16, null, null, null, null, null, null, "average", ""],
  ["hat", null, "2026-12-05", "No more names in a hat", "Relatable chaos", "No more names in a hat.", 211, null, null, null, null, null, null, "winner", "Names a pain everyone knows, then reveals a name on a gift tag."],
  ["brand", null, "2026-12-05", "Secret Santa, sorted (brand intro)", "Brand", "Secret Santa, sorted.", 10, null, null, null, null, null, null, "average", ""],
  ["twelve", null, "2026-12-05", "Buying for 12 people", "Relatable chaos", "Buying for 12 people this Christmas?", 95, 0, 0, 0, 0, 68, 0, "average", "Money hook beat time hook but drew no follows."],
  ["hours", null, "2026-12-06", "Searching for a gift for 3 hours", "Gift help", "Searching for a gift for 3 hours?", 19, 1, 0, 0, 0, 11, 0, "flop", "Time-pain hooks don't travel."],
  ["day1", null, "2026-12-07", "Day 1: ₹500 Flipkart gift guide", "Gift list", "Secret Santa budget ₹500? 5 gifts that don't look cheap", 210, 1, 0, 0, 0, 122, 0, "winner", "Found through Instagram search; reach but no follows."],
  ["Dgp5yNBunhA", IG("Dgp5yNBunhA"), "2026-12-07", "Santa's picks under ₹1,000 from 4 shops", "Gift list", "Santa's picks under ₹1,000", 22, 1, 0, 0, 0, 7, 0, "flop", "Posted 22:30: late posts get little reach."],
  ["Dgr_G-IyL0j", IG("Dgr_G-IyL0j"), "2026-12-08", "5 gifts nobody's heard of, under ₹500", "Gift list", "5 GIFTS NOBODY'S HEARD OF · under ₹500", 3029, 4, 12, 4, 17, null, 1, "winner", "Our best format: talking Santa, big price, Comment SANTA."],
  ["DgyeRMaBw_K", IG("DgyeRMaBw_K"), "2026-12-11", "₹500 limit… someone brings ₹2,000", "Office humour", "₹500 limit… someone brings ₹2,000", 315, 2, null, 4, null, null, 0, "average", "Gets shares but no follows."],
  ["DgyzLRGNdnz", IG("DgyzLRGNdnz"), "2026-12-11", "Drew a colleague you barely know? Desk gifts under ₹500", "Gift list", "Drew a colleague you barely know?", 51, 1, null, null, null, null, 1, "too early", ""],
  ["Dg1bClRtq9X", IG("Dg1bClRtq9X"), "2026-12-12", "Family Christmas games", "Games", "", null, null, null, null, null, null, null, "too early", ""],
  ["Dg10f_aNE-F", IG("Dg10f_aNE-F"), "2026-12-12", "5 gifts nobody's heard of, under ₹1,000", "Gift list", "5 GIFTS NOBODY'S HEARD OF · under ₹1,000", 678, null, null, null, null, null, null, "average", ""],
  ["Dg4L6hPuWP5", IG("Dg4L6hPuWP5"), "2026-12-13", "5 MORE gifts nobody's heard of, under ₹500 (Part 2)", "Gift list", "", null, null, null, null, null, null, null, "too early", ""],
  ["Dg5Hx8CgoLL", IG("Dg5Hx8CgoLL"), "2026-12-13", "5 gifts nobody's heard of, under ₹300", "Gift list", "", null, null, null, null, null, null, null, "too early", ""],
  ["Dg-QI_sB8Rl", IG("Dg-QI_sB8Rl"), "2026-12-15", "5 MORE gifts nobody's heard of, under ₹1,000 (Part 2)", "Gift list", "", null, null, null, null, null, null, null, "too early", ""],
  ["Dg_-_HmtW5k", IG("Dg_-_HmtW5k"), "2026-12-16", "When the Secret Santa chit says… (giveaway)", "Office humour", "When the Secret Santa chit says…", null, null, null, null, null, null, null, "too early", "Turned into the giveaway reel."],
  ["DhANSnZNpwQ", IG("DhANSnZNpwQ"), "2026-12-16", "POV: Santa drew YOUR name (giveaway)", "Giveaway", "POV: Santa drew YOUR name", null, null, null, null, null, null, null, "too early", "Shows the real prize."]
];
async function seed() {
  for (const [day, followers, following, posts, notes] of SEED_DAILY)
    await sql`INSERT INTO social_daily (day, followers, following, posts, notes, entered_by) VALUES (${day}, ${followers}, ${following}, ${posts}, ${notes}, 'backfill') ON CONFLICT DO NOTHING`;
  for (const p of SEED_POSTS)
    await sql`INSERT INTO social_posts (key, url, posted_on, title, pillar, hook, plays, likes, comments, shares, saves, reach, follows, verdict, learned)
      VALUES (${p[0]}, ${p[1]}, ${p[2]}, ${p[3]}, ${p[4]}, ${p[5]}, ${p[6]}, ${p[7]}, ${p[8]}, ${p[9]}, ${p[10]}, ${p[11]}, ${p[12]}, ${p[13]}, ${p[14]}) ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO social_log (who, what, detail) VALUES ('backfill', 'seeded', ${JSON.stringify({ days: SEED_DAILY.length, posts: SEED_POSTS.length })}::jsonb)`;
}

const INT = v => (v === "" || v == null || !Number.isFinite(Number(String(v).replace(/,/g, "")))) ? null : Math.round(Number(String(v).replace(/,/g, "")));
const TXT = (v, n) => String(v ?? "").trim().slice(0, n);
export const VERDICTS = ["too early", "winner", "average", "flop"];
export const reelKey = url => { const m = /instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]+)/.exec(url || ""); return m ? m[1] : null; };

export async function saveDay(b, who) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || "") ? b.day : null;
  if (!day) return { error: "Pick a date." };
  const row = { followers: INT(b.followers), following: INT(b.following), posts: INT(b.posts), reach_7d: INT(b.reach_7d), profile_visits: INT(b.profile_visits), link_taps: INT(b.link_taps), notes: TXT(b.notes, 2000) };
  const old = (await sql`SELECT * FROM social_daily WHERE platform = 'instagram' AND day = ${day}`)[0] || null;
  await sql`INSERT INTO social_daily (day, followers, following, posts, reach_7d, profile_visits, link_taps, notes, entered_by)
    VALUES (${day}, ${row.followers}, ${row.following}, ${row.posts}, ${row.reach_7d}, ${row.profile_visits}, ${row.link_taps}, ${row.notes}, ${who})
    ON CONFLICT (platform, day) DO UPDATE SET followers = EXCLUDED.followers, following = EXCLUDED.following, posts = EXCLUDED.posts, reach_7d = EXCLUDED.reach_7d,
      profile_visits = EXCLUDED.profile_visits, link_taps = EXCLUDED.link_taps, notes = EXCLUDED.notes, entered_by = EXCLUDED.entered_by, updated_at = now()`;
  await sql`INSERT INTO social_log (who, what, detail) VALUES (${who}, 'day', ${JSON.stringify({ day, new: row, old })}::jsonb)`;
  return { ok: true };
}

export async function savePost(b, who) {
  const url = TXT(b.url, 300);
  const key = reelKey(url) || TXT(b.key, 80);
  if (!key) return { error: "Paste the reel's Instagram link." };
  const verdict = VERDICTS.includes(b.verdict) ? b.verdict : "too early";
  const r = { url: url || null, posted_on: /^\d{4}-\d{2}-\d{2}$/.test(b.posted_on || "") ? b.posted_on : null, title: TXT(b.title, 200), pillar: TXT(b.pillar, 60), hook: TXT(b.hook, 200),
    plays: INT(b.plays), likes: INT(b.likes), comments: INT(b.comments), shares: INT(b.shares), saves: INT(b.saves), reach: INT(b.reach), follows: INT(b.follows), verdict, learned: TXT(b.learned, 2000) };
  const old = (await sql`SELECT * FROM social_posts WHERE platform = 'instagram' AND key = ${key}`)[0] || null;
  if (old) {
    // Blank fields keep what was there, so updating just the numbers doesn't wipe the title or notes.
    const k = (f) => (r[f] == null || r[f] === "") ? old[f] : r[f];
    await sql`UPDATE social_posts SET url = ${k("url")}, posted_on = ${k("posted_on")}, title = ${k("title")}, pillar = ${k("pillar")}, hook = ${k("hook")},
      plays = ${k("plays")}, likes = ${k("likes")}, comments = ${k("comments")}, shares = ${k("shares")}, saves = ${k("saves")}, reach = ${k("reach")}, follows = ${k("follows")},
      verdict = ${r.verdict}, learned = ${k("learned")}, checked_at = now(), updated_at = now() WHERE id = ${old.id}`;
  } else {
    await sql`INSERT INTO social_posts (key, url, posted_on, title, pillar, hook, plays, likes, comments, shares, saves, reach, follows, verdict, learned, checked_at)
      VALUES (${key}, ${r.url}, ${r.posted_on}, ${r.title || key}, ${r.pillar}, ${r.hook}, ${r.plays}, ${r.likes}, ${r.comments}, ${r.shares}, ${r.saves}, ${r.reach}, ${r.follows}, ${r.verdict}, ${r.learned}, now())`;
  }
  await sql`INSERT INTO social_log (who, what, detail) VALUES (${who}, 'post', ${JSON.stringify({ key, new: r, old })}::jsonb)`;
  return { ok: true };
}

// Everything the page shows, for the last `days` days (and the same span before, to compare).
export async function socialReport(days = 30) {
  await ensureSocial();
  const daily = await sql`SELECT day::text, followers, following, posts, reach_7d, profile_visits, link_taps, notes FROM social_daily WHERE platform = 'instagram' ORDER BY day`;
  const posts = await sql`SELECT key, url, posted_on::text, title, pillar, hook, plays, likes, comments, shares, saves, reach, follows, verdict, learned, checked_at FROM social_posts
    WHERE platform = 'instagram' ORDER BY posted_on DESC NULLS LAST, id DESC`;
  let visits = [], signups = { now: 0, before: 0 };
  try {
    visits = await sql`SELECT (at AT TIME ZONE 'Asia/Kolkata')::date::text AS day, count(DISTINCT visitor)::int AS visitors, count(DISTINCT session)::int AS visits
      FROM site_views WHERE (source = 'Instagram' OR utm_source ILIKE 'insta%' OR referrer ILIKE '%instagram.com%') AND at > now() - make_interval(days => ${days * 2}) GROUP BY 1 ORDER BY 1`;
    const s = (await sql`SELECT count(DISTINCT user_id) FILTER (WHERE at > now() - make_interval(days => ${days}))::int AS now,
        count(DISTINCT user_id) FILTER (WHERE at <= now() - make_interval(days => ${days}) AND at > now() - make_interval(days => ${days * 2}))::int AS before
      FROM site_views WHERE user_id IS NOT NULL AND (first_source = 'Instagram')`)[0];
    if (s) signups = s;
  } catch (e) { console.error("social visits", e); }
  return { daily, posts, visits, signups };
}
