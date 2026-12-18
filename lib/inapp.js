import { sql } from "./db";
import { addInbox } from "./inbox";
import { ensureDailyTables } from "./daily";
import { localNow, roundDate, roundState, TYPES } from "./games/engine";
import { ensureSpinTables, isRunning } from "./spin";
import { ensureGroupTables } from "./groups";
import { userLang } from "./langstore";

// In-app-only reminders (8 Dec 2026). These go to the bell, never to email, so people are reminded without more mail.
// Run every hour. Each one has a `ref`, so it shows at most once per person. Times are each person's own local time.
//  • Today's game: 1 hour left (11 pm where you are) and you haven't finished it.
//  • Daily Spin: 1 hour left in the game's day and you haven't pulled.
//  • Secret Santa: names are drawn within 24 hours and you haven't joined; you joined but your wishlist is empty;
//    names were drawn over a day ago and you haven't looked; the exchange is tomorrow.
const L = {
  en: {
    gameT: "⏰ 1 hour left: {door} {day}", gameB: "{group}: today’s {type} in {game} closes at midnight.",
    spinT: "⏰ 1 hour left to spin", spinB: "{group}: your free pull in {game} resets at midnight.",
    drawT: "🎁 {contest}: names are drawn soon", drawB: "{left}. You haven’t joined yet. Join in one tap.",
    wishT: "🎁 Add a few wishes", wishB: "Names in {contest} are drawn {left}. Your wishlist is empty.",
    unseenT: "🤫 Your person is waiting", unseenB: "Names in {contest} are drawn. Tap to see who you’re buying for.",
    exT: "🎄 The gift exchange is tomorrow", exB: "{contest}: is your gift wrapped?",
    soon: h => h <= 1 ? "within the hour" : `in about ${h} hours`, Soon: h => h <= 1 ? "Within the hour" : `In about ${h} hours`
  },
  nb: {
    gameT: "⏰ 1 time igjen: {door} {day}", gameB: "{group}: dagens {type} i {game} stenger ved midnatt.",
    spinT: "⏰ 1 time igjen å spinne", spinB: "{group}: det gratis trekket ditt i {game} nullstilles ved midnatt.",
    drawT: "🎁 {contest}: navnene trekkes snart", drawB: "{left}. Du er ikke med ennå. Bli med med ett trykk.",
    wishT: "🎁 Legg til noen ønsker", wishB: "Navnene i {contest} trekkes {left}. Ønskelisten din er tom.",
    unseenT: "🤫 Personen din venter", unseenB: "Navnene i {contest} er trukket. Trykk for å se hvem du kjøper til.",
    exT: "🎄 Gaveutvekslingen er i morgen", exB: "{contest}: er gaven pakket inn?",
    soon: h => h <= 1 ? "innen en time" : `om omtrent ${h} timer`, Soon: h => h <= 1 ? "Innen en time" : `Om omtrent ${h} timer`
  }
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] == null ? "" : String(v[k])));
const words = lang => L[lang] || L.en;
const DOOR = { advent: "Door", weekly: "Week" };

async function tzMap(ids) {
  if (!ids.length) return {};
  const rows = await sql`SELECT user_id, tz FROM user_tz WHERE user_id = ANY(${ids})`;
  return Object.fromEntries(rows.map(r => [String(r.user_id), r.tz]));
}
const langCache = new Map();
const langOf = async id => { if (!langCache.has(id)) langCache.set(id, await userLang(id).catch(() => "en")); return langCache.get(id); };

export async function hourlyInApp(origin, now = new Date()) {
  langCache.clear();
  const out = { game: 0, spin: 0, draw: 0, wish: 0, unseen: 0, exchange: 0 };
  try { out.game = await gameLastHour(now); } catch (e) { console.error("inapp game", e); out.game = "failed"; }
  try { out.spin = await spinLastHour(now); } catch (e) { console.error("inapp spin", e); out.spin = "failed"; }
  try { Object.assign(out, await santaReminders(now)); } catch (e) { console.error("inapp santa", e); out.draw = "failed"; }
  return out;
}

async function gameLastHour(now) {
  await ensureDailyTables();
  const series = await sql`SELECT s.*, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = s.group_id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug, g.name AS gname
                           FROM game_series s JOIN groups g ON g.id = s.group_id AND g.deleted_at IS NULL WHERE s.cancelled_at IS NULL`;
  let n = 0;
  for (const s of series) {
    const members = await sql`SELECT m.user_id FROM group_members m WHERE m.group_id = ${s.group_id} AND m.left_at IS NULL`;
    if (!members.length) continue;
    const ids = members.map(m => String(m.user_id));
    const tzs = await tzMap(ids);
    const plays = await sql`SELECT user_id, day, finished_at, tz FROM game_plays WHERE series_id = ${s.id}`;
    for (const uid of ids) {
      const mine = plays.filter(p => String(p.user_id) === uid);
      const tz = (mine[0] && mine[0].tz) || tzs[uid];
      if (!tz) continue;
      const l = localNow(tz, now);
      if (l.hour !== 23) continue;
      const day = Math.round((Date.parse(l.date) - Date.parse(s.start_date)) / 864e5 / s.interval_days) + 1;
      if (day < 1 || day > s.rounds || roundDate(s, day) !== l.date || roundState(s, day, tz, now) !== "open") continue;
      if (mine.some(p => p.day === day && p.finished_at)) continue;
      const t = TYPES[s.lineup[day - 1]] || {};
      const w = words(await langOf(uid));
      const v = { door: DOOR[s.kind] || "Day", day, type: t.name || "puzzle", game: s.name, group: s.gname || "" };
      if (await addInbox(uid, { kind: "last_hour_game", title: fill(w.gameT, v), body: fill(w.gameB, v), icon: "clock", url: `/g/${s.gslug}/game/${s.id}`, ref: `lasthour:${s.id}:${day}` })) n++;
    }
  }
  return n;
}

async function spinLastHour(now) {
  await ensureSpinTables();
  const games = await sql`SELECT s.*, COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = s.group_id ORDER BY l.created_at LIMIT 1), g.slug) AS gslug, g.name AS gname
                          FROM spin_games s JOIN groups g ON g.id = s.group_id AND g.deleted_at IS NULL WHERE s.ended_at IS NULL`;
  let n = 0;
  for (const game of games) {
    if (!isRunning(game)) continue;
    const l = localNow(game.tz, now);
    if (l.hour !== 23) continue;
    const pulled = new Set((await sql`SELECT DISTINCT user_id FROM spin_pulls WHERE game_id = ${game.id} AND day = ${l.date}`).map(r => String(r.user_id)));
    const members = await sql`SELECT user_id FROM group_members WHERE group_id = ${game.group_id} AND left_at IS NULL`;
    for (const m of members) {
      const uid = String(m.user_id);
      if (pulled.has(uid)) continue;
      const w = words(await langOf(uid));
      if (await addInbox(uid, { kind: "last_hour_spin", title: w.spinT, body: fill(w.spinB, { game: game.name, group: game.gname || "" }), icon: "spin", url: `/g/${game.gslug}?tab=games`, ref: `lastspin:${game.id}:${l.date}` })) n++;
    }
  }
  return n;
}

async function santaReminders(now) {
  await ensureGroupTables();
  const out = { draw: 0, wish: 0, unseen: 0, exchange: 0 };
  // Sign-ups open, names drawn within 24 hours.
  const soon = await sql`SELECT id, slug, name, close_at FROM contests WHERE status = 'open' AND deleted_at IS NULL AND ended_at IS NULL
                         AND close_at > ${now} AND close_at <= ${new Date(now.getTime() + 24 * 3600e3)}`;
  for (const c of soon) {
    const hours = Math.max(1, Math.round((new Date(c.close_at).getTime() - now.getTime()) / 3600e3));
    const bucket = hours <= 2 ? "2h" : "24h";
    const people = await sql`SELECT DISTINCT m.user_id FROM group_events ge JOIN group_members m ON m.group_id = ge.group_id AND m.left_at IS NULL
                             WHERE ge.contest_id = ${c.id} AND ge.removed_at IS NULL`;
    const entries = await sql`SELECT e.user_id, e.opt_out, (SELECT count(*)::int FROM wishlist w WHERE w.user_id = e.user_id) AS wishes FROM entries e WHERE e.contest_id = ${c.id}`;
    const byUser = Object.fromEntries(entries.map(e => [String(e.user_id), e]));
    for (const p of people) {
      const uid = String(p.user_id), e = byUser[uid];
      const w = words(await langOf(uid));
      if (!e) {
        if (await addInbox(uid, { kind: "draw_soon", title: fill(w.drawT, { contest: c.name }), body: fill(w.drawB, { left: w.Soon(hours) }), icon: "gift", url: `/c/${c.slug}`, ref: `drawsoon:${c.id}:${bucket}` })) out.draw++;
      }
    }
    for (const e of entries) {
      if (e.opt_out || e.wishes > 0) continue;
      const uid = String(e.user_id), w = words(await langOf(uid));
      if (await addInbox(uid, { kind: "wish_empty", title: w.wishT, body: fill(w.wishB, { contest: c.name, left: w.soon(hours) }), icon: "gift", url: "/profile#wishlist", ref: `wishempty:${c.id}` })) out.wish++;
    }
  }
  // Names drawn more than a day ago and not looked at yet.
  const unseen = await sql`SELECT e.user_id, c.id, c.slug, c.name FROM entries e JOIN contests c ON c.id = e.contest_id
                           WHERE c.status = 'locked' AND c.deleted_at IS NULL AND c.ended_at IS NULL AND e.in_draw = true AND e.seen_at IS NULL
                           AND c.locked_at < ${new Date(now.getTime() - 24 * 3600e3)} AND c.locked_at > ${new Date(now.getTime() - 30 * 864e5)}`;
  for (const r of unseen) {
    const uid = String(r.user_id), w = words(await langOf(uid));
    if (await addInbox(uid, { kind: "unseen_match", title: w.unseenT, body: fill(w.unseenB, { contest: r.name }), icon: "santa", url: `/c/${r.slug}`, ref: `unseen:${r.id}` })) out.unseen++;
  }
  // Exchange tomorrow (only when the date was entered as a real date, e.g. 2026-12-24).
  const ex = await sql`SELECT id, slug, name, exchange_date FROM contests WHERE status = 'locked' AND deleted_at IS NULL AND ended_at IS NULL AND exchange_date ~ '^\\d{4}-\\d{2}-\\d{2}'`;
  for (const c of ex) {
    const d = c.exchange_date.slice(0, 10);
    const people = await sql`SELECT user_id FROM entries WHERE contest_id = ${c.id} AND in_draw = true`;
    const tzs = await tzMap(people.map(p => String(p.user_id)));
    for (const p of people) {
      const uid = String(p.user_id);
      const l = localNow(tzs[uid] || "UTC", now);
      const tomorrow = new Date(Date.parse(l.date + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
      if (tomorrow !== d || l.hour < 9) continue;
      const w = words(await langOf(uid));
      if (await addInbox(uid, { kind: "exchange_soon", title: w.exT, body: fill(w.exB, { contest: c.name }), icon: "tree", url: `/c/${c.slug}`, ref: `exchange:${c.id}` })) out.exchange++;
    }
  }
  return out;
}
