import { sql } from "../db";
import { markAi, claudeFetch, MODELS, aiAllowed } from "../ai";
import { TYPES, TYPE_IDS, makePuzzle, triviaPuzzle, rngFor, roundDate, roundState, seriesOver, localNow, validTz, isRevealed } from "./engine";
import { groupLang } from "../langstore";

// Family games: storage and the views everyone sees. New tables only; nothing existing is touched.
// Every admin change is logged in game_log, and every play is kept.
let ready;
export function ensureGameTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS game_series (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      kind text NOT NULL,
      start_date text NOT NULL,
      rounds int NOT NULL,
      interval_days int NOT NULL DEFAULT 1,
      open_hour int NOT NULL DEFAULT 7,
      lineup jsonb NOT NULL DEFAULT '[]',
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      cancelled_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS game_organizers (
      series_id uuid NOT NULL REFERENCES game_series(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      added_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (series_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS game_rounds (
      series_id uuid NOT NULL REFERENCES game_series(id) ON DELETE CASCADE,
      day int NOT NULL,
      type text NOT NULL,
      public jsonb NOT NULL,
      answer jsonb NOT NULL,
      source text NOT NULL DEFAULT 'bank',
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (series_id, day)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS game_plays (
      id bigserial PRIMARY KEY,
      series_id uuid NOT NULL REFERENCES game_series(id) ON DELETE CASCADE,
      day int NOT NULL,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tz text NOT NULL,
      started_at timestamptz NOT NULL DEFAULT now(),
      finished_at timestamptz,
      state jsonb NOT NULL DEFAULT '{}',
      given jsonb,
      base int, bonus int, total int,
      detail jsonb,
      UNIQUE (series_id, day, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS game_prizes (
      id bigserial PRIMARY KEY,
      series_id uuid NOT NULL REFERENCES game_series(id) ON DELETE CASCADE,
      place int,
      title text NOT NULL,
      url text, image text, price text,
      added_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz
    )`;
    // Organizers can hide a prize's price and shop link from players (added 6 Dec 2026).
    await sql`ALTER TABLE game_prizes ADD COLUMN IF NOT EXISTS hide_price boolean NOT NULL DEFAULT false`;
    await sql`ALTER TABLE game_prizes ADD COLUMN IF NOT EXISTS hide_link boolean NOT NULL DEFAULT false`;
    await sql`CREATE TABLE IF NOT EXISTS game_log (
      id bigserial PRIMARY KEY,
      series_id uuid REFERENCES game_series(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // Anagram level (added 7 Dec 2026): games made before today keep the original anagrams ("classic");
    // new games get the gentler ones ("easy": words of 5 to 7 letters, first letter shown). New field only.
    await sql`ALTER TABLE game_series ADD COLUMN IF NOT EXISTS anagram_level text`;
    await sql`UPDATE game_series SET anagram_level = 'classic' WHERE anagram_level IS NULL`;
    await sql`ALTER TABLE game_series ALTER COLUMN anagram_level SET DEFAULT 'easy'`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const glog = (seriesId, userId, action, detail = {}) =>
  sql`INSERT INTO game_log (series_id, user_id, action, detail) VALUES (${seriesId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export const tzOr = tz => (tz && validTz(tz) ? tz : "Asia/Kolkata");

export async function organizersOf(s) {
  const rows = await sql`SELECT user_id FROM game_organizers WHERE series_id = ${s.id}`;
  return new Set([String(s.created_by), ...rows.map(r => String(r.user_id))]);
}

// The puzzle for a day, made the first time anyone opens it and then shared by everyone.
// Trivia questions are written fresh by Claude when it's available; otherwise they come from the built-in bank.
export async function roundFor(s, day) {
  const have = (await sql`SELECT * FROM game_rounds WHERE series_id = ${s.id} AND day = ${day}`)[0];
  if (have) return have;
  const type = s.lineup[day - 1];
  const seed = `${s.id}:${day}`;
  // In the group's language: Norwegian groups get Norwegian words and questions.
  const lang = await groupLang(s.group_id);
  // Trivia questions this group has already had, in any of its games, oldest first: the new round skips them.
  let used = [];
  if (type === "trivia") {
    const past = await sql`SELECT r.public FROM game_rounds r JOIN game_series gs ON gs.id = r.series_id
      WHERE gs.group_id = ${s.group_id} AND r.type = 'trivia' ORDER BY r.created_at ASC`;
    used = past.flatMap(x => { const pub = typeof x.public === "string" ? JSON.parse(x.public) : x.public; return ((pub && pub.questions) || []).map(q => q.q); });
  }
  let p = makePuzzle(type, seed, lang, { easy: s.anagram_level === "easy", used }), source = "bank";
  if (type === "trivia") {
    const fresh = await claudeTrivia(seed, lang).catch(() => null);
    if (fresh) { p = fresh; source = "claude"; }
  }
  await sql`INSERT INTO game_rounds (series_id, day, type, public, answer, source) VALUES (${s.id}, ${day}, ${type}, ${JSON.stringify(p.public)}::jsonb, ${JSON.stringify(p.answer)}::jsonb, ${source})
            ON CONFLICT (series_id, day) DO NOTHING`;
  return (await sql`SELECT * FROM game_rounds WHERE series_id = ${s.id} AND day = ${day}`)[0];
}

async function claudeTrivia(seed, lang = "en") {
  if (!aiAllowed("trivia")) return null; // 11 Dec 2026: built-in trivia bank only, no Claude
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const r = rngFor(seed, "topics");
  const topics = ["Christmas around the world", "world cultures", "films and music", "science and nature", "sport", "food", "geography", "history", "animals", "books"];
  const pickT = [...topics].sort(() => r() - 0.5).slice(0, 3).join(", ");
  const prompt = `Write 5 multiple-choice trivia questions for a quick game played on phones by a group of people who may live anywhere in the world (ages 10 and up). Avoid questions that only people from one country would know. Topics: ${pickT}. Mix easy and medium. Each question must have exactly one clearly correct answer that is well established, and 4 short options.
${lang === "nb" ? "Write the questions and options in natural Norwegian Bokmål (the JSON keys stay in English).\n" : ""}Respond with JSON only: {"questions":[{"q":"question","options":["option 1","option 2","option 3","option 4"],"answer":"the correct option, copied exactly from options"}]}`;
  const res = await claudeFetch("trivia", {
    method: "POST", signal: AbortSignal.timeout(25000),
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELS.trivia(), max_tokens: 1200, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if ([401, 403].includes(res.status)) await markAi(false).catch(() => {}); return null; }
  const text = (data.content || []).filter(x => x.type === "text").map(x => x.text).join("");
  const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  // The right answer comes back as text, never as a position, and is matched to exactly one option here.
  // A question whose answer doesn't match exactly one option is dropped. Options are then shuffled, so the
  // right one isn't always in the same place. (Until 6 Dec 2026 Claude gave the position, which could be wrong.)
  const norm = x => String(x || "").trim().toLowerCase().replace(/\s+/g, " ");
  const mix = rngFor(seed, "options");
  const qs = (j.questions || []).filter(q => q && q.q && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options.map(norm)).size === 4
      && q.options.filter(o => norm(o) === norm(q.answer)).length === 1)
    .slice(0, 5).map(q => {
      const opts = q.options.map(o => String(o).slice(0, 80));
      const right = q.options.findIndex(o => norm(o) === norm(q.answer));
      const order = [0, 1, 2, 3].sort(() => mix() - 0.5);
      return { q: String(q.q).slice(0, 200), options: order.map(i => opts[i]), a: order.indexOf(right) };
    });
  if (qs.length < 5) return null;
  return triviaPuzzle(qs);
}

// Everything about a series for one viewer: their days, the leaderboard, streaks, badges, prizes and organizers.
export async function seriesView(s, me, tz, now = new Date()) {
  const plays = await sql`SELECT p.day, p.user_id, p.total, p.base, p.finished_at, p.started_at, p.tz, u.name FROM game_plays p JOIN users u ON u.id = p.user_id WHERE p.series_id = ${s.id}`;
  const orgs = await organizersOf(s);
  const orgRows = await sql`SELECT id, name FROM users WHERE id::text = ANY(${[...orgs]})`;
  // Players never receive a hidden price or link; organizers see them, marked as hidden.
  const seeAll = orgs.has(String(me.id));
  const prizes = (await sql`SELECT id, place, title, url, image, price, hide_price, hide_link FROM game_prizes WHERE series_id = ${s.id} AND removed_at IS NULL ORDER BY place NULLS LAST, created_at`)
    .map(p => ({ id: p.id, place: p.place, title: p.title, image: p.image,
      price: p.hide_price && !seeAll ? null : p.price, url: p.hide_link && !seeAll ? null : p.url,
      hidePrice: !!p.hide_price, hideLink: !!p.hide_link }));
  const today = localNow(tz, now).date;
  const over = seriesOver(s, now);
  const mine = Object.fromEntries(plays.filter(p => String(p.user_id) === String(me.id)).map(p => [p.day, p]));
  const days = Array.from({ length: s.rounds }, (_, i) => {
    const day = i + 1, p = mine[day];
    let state = roundState(s, day, tz, now);
    const revealed = isRevealed(s, day, plays, now);
    if (p && p.finished_at) state = "played";
    else if (p && now - new Date(p.started_at) < 2 * 3600e3) state = "playing";
    else if (revealed && state !== "missed") state = "missed"; // answers are out, so the day can't be played any more
    return { day, date: roundDate(s, day), type: s.lineup[i], state, revealed, score: p && p.finished_at ? p.total : null };
  });
  // Days that have finished for this viewer: used for daily winners and streaks.
  const doneDay = d => days[d - 1].revealed || roundDate(s, d) < today || over;
  const people = {};
  for (const p of plays) {
    if (!p.finished_at) continue;
    const k = String(p.user_id);
    (people[k] = people[k] || { id: k, name: p.name || "Someone", total: 0, played: new Set(), crowns: 0, perfect: false }).total += p.total || 0;
    people[k].played.add(p.day);
    if ((p.base || 0) >= 100) people[k].perfect = true;
  }
  for (let d = 1; d <= s.rounds; d++) {
    if (!doneDay(d)) continue;
    const top = plays.filter(p => p.day === d && p.finished_at).sort((a, b) => b.total - a.total)[0];
    if (top && top.total > 0) people[String(top.user_id)].crowns++;
  }
  const lastDay = days.filter(x => x.date <= today).length; // the latest day that has started for this viewer
  // Streaks with a little slack: everyone holds up to 2 streak freezes. A missed day inside a streak uses one
  // automatically instead of breaking it, and every 7 days played earns one back (never more than 2 held).
  const FREEZES = 2;
  const streakOf = set => {
    let run = 0, best = 0, bank = FREEZES, playedN = 0;
    const frozen = [];
    for (let d = 1; d <= lastDay; d++) {
      if (set.has(d)) { run++; playedN++; best = Math.max(best, run); if (playedN % 7 === 0) bank = Math.min(FREEZES, bank + 1); }
      else if (d === lastDay && !doneDay(d)) continue;          // today is still open: it doesn't break anything yet
      else if (run > 0 && bank > 0) { bank--; frozen.push(d); }  // saved by a freeze
      else run = 0;
    }
    for (let d = lastDay + 1; d <= s.rounds; d++) if (set.has(d)) { run++; best = Math.max(best, run); }
    return { cur: run, best, freezes: bank, frozen };
  };
  // Family streak: days in a row on which at least half of the people playing this game played.
  const regulars = Object.keys(people).length;
  const need = Math.max(2, Math.ceil(regulars / 2));
  const countOn = d => plays.filter(p => p.day === d && p.finished_at).length;
  let famStreak = 0;
  if (regulars >= 2) for (let d = lastDay; d >= 1; d--) { if (countOn(d) >= need) famStreak++; else if (d === lastDay && !doneDay(d)) continue; else break; }
  const todayDay = days.find(x => x.date === today);
  const playedToday = new Set(todayDay ? plays.filter(p => p.day === todayDay.day && p.finished_at).map(p => String(p.user_id)) : []);
  const board = Object.values(people).map(p => {
    const st = streakOf(p.played);
    const badges = [];
    if (p.crowns) badges.push({ k: "crown", label: `${p.crowns}× day winner`, icon: "👑" });
    if (st.best >= 3) badges.push({ k: "streak", label: `${st.best}-day streak`, icon: "🔥" });
    if (p.perfect) badges.push({ k: "perfect", label: "Perfect score", icon: "🧠" });
    if (over && p.played.size === s.rounds) badges.push({ k: "finisher", label: "Played every day", icon: "🎄" });
    return { id: p.id, name: p.name, total: p.total, played: p.played.size, streak: st.cur, best: st.best, freezes: st.freezes, frozen: st.frozen, badges, isMe: p.id === String(me.id), playedToday: playedToday.has(p.id) };
  }).sort((a, b) => b.total - a.total || b.played - a.played);
  board.forEach((b, i) => { b.rank = i + 1; });
  const meRow = board.find(b => b.isMe);
  return {
    id: s.id, name: s.name, kind: s.kind, startDate: s.start_date, rounds: s.rounds, interval: s.interval_days, openHour: s.open_hour,
    cancelled: !!s.cancelled_at, over, status: s.cancelled_at ? "cancelled" : over ? "over" : today < s.start_date ? "upcoming" : "live",
    days, board, prizes, tz,
    organizers: orgRows.map(o => ({ id: o.id, name: o.name, lead: String(o.id) === String(s.created_by) })),
    amOrganizer: orgs.has(String(me.id)),
    me: { total: meRow ? meRow.total : 0, rank: meRow ? meRow.rank : null, streak: meRow ? meRow.streak : 0, best: meRow ? meRow.best : 0,
      freezes: meRow ? meRow.freezes : FREEZES, frozen: meRow ? meRow.frozen : [] },
    family: { streak: famStreak, need, regulars, today: todayDay ? playedToday.size : 0 },
    winner: over && board[0] ? { name: board[0].name, total: board[0].total, isMe: board[0].isMe } : null,
    today: days.find(x => x.date === today) || null
  };
}

export { TYPES, TYPE_IDS };
