import { sql, firstName } from "./db";
import { randomInt } from "./secure";
import { localNow, addDays, validTz } from "./games/engine";
import { occasionsOf } from "./daily";

// Daily Spin: a slot machine for a group. One free pull a day each; about 3 in 10 pulls win points.
// Every evening one person who pulled that day is drawn as the lucky one; at the end, 1 to 3 winners are drawn,
// weighted by tickets (one per day pulled, plus bonus tickets for wins). Results are decided on the server before
// the reels move and every pull and draw is kept. No money anywhere: pulls can't be bought and points can't be bet.
// Everything lives in new tables; nothing existing changes.

export const ODDS = { jackpot: 3, pair: 27 };        // out of 100 pulls
export const POINTS = { jackpot: 50, pair: 10, none: 0, daily: 25, face: 10 };
export const TICKETS = { pull: 1, pair: 1, jackpot: 3 };
const MAX_DAYS = 62;

let ready;
export function ensureSpinTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS spin_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      tz text NOT NULL,
      start_date date NOT NULL,
      end_date date NOT NULL,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      ended_at timestamptz,
      ended_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS spin_pulls (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL REFERENCES spin_games(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day date NOT NULL,
      reels jsonb NOT NULL,
      result text NOT NULL,
      points int NOT NULL DEFAULT 0,
      tickets int NOT NULL DEFAULT 1,
      golden boolean NOT NULL DEFAULT false,
      lucky_for uuid,
      at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (game_id, user_id, day)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS spin_daily (
      game_id uuid NOT NULL REFERENCES spin_games(id) ON DELETE CASCADE,
      day date NOT NULL,
      winner_id uuid,
      players int NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (game_id, day)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS spin_grand (
      game_id uuid NOT NULL REFERENCES spin_games(id) ON DELETE CASCADE,
      place int NOT NULL,
      winner_id uuid,
      tickets int NOT NULL,
      total_tickets int NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (game_id, place)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS spin_log (
      id bigserial PRIMARY KEY,
      game_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const slog = (gameId, userId, action, detail = {}) =>
  sql`INSERT INTO spin_log (game_id, user_id, action, detail) VALUES (${gameId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

// ---------- Reels: symbols change with the season, the group's occasions and where most members live ----------
const SETS = {
  christmas: { name: "Christmas", s: ["🎄", "🎁", "⭐", "🔔", "🧦", "🍪"] },
  newyear: { name: "New Year", s: ["🎆", "🥂", "🎉", "⏰", "✨", "🎊"] },
  winter: { name: "Winter", s: ["❄️", "⛄", "🧤", "☕", "🧣", "🌨️"] },
  spring: { name: "Spring", s: ["🌷", "🌸", "🐣", "🦋", "🌈", "🌱"] },
  summer: { name: "Summer", s: ["☀️", "🍉", "🍦", "🏖️", "🕶️", "🌻"] },
  autumn: { name: "Autumn", s: ["🍂", "🍁", "🍄", "🌰", "🍎", "🧺"] },
  diwali: { name: "Diwali", s: ["🪔", "✨", "🎆", "🍬", "🌼", "🎇"] },
  lunar: { name: "Lunar New Year", s: ["🧧", "🏮", "🐉", "🍊", "🎆", "🥟"] },
  eid: { name: "Eid", s: ["🌙", "⭐", "🍬", "🎁", "🏮", "🤲"] },
  hanukkah: { name: "Hanukkah", s: ["🕎", "✨", "🍩", "🎁", "⭐", "🪙"] },
  holi: { name: "Holi", s: ["🎨", "💜", "💛", "💚", "🌸", "🎉"] },
  easter: { name: "Easter", s: ["🐣", "🥚", "🌷", "🐰", "🌸", "🍫"] },
  hearts: { name: "Hearts", s: ["💖", "💌", "🌹", "🍫", "💐", "💝"] }
};
// Which group occasion (key) brings which reels, in the week up to it.
const OCC_SET = { diwali: "diwali", lunar_new_year: "lunar", eid_fitr: "eid", eid_adha: "eid", hanukkah: "hanukkah", holi: "holi", easter: "easter",
  valentines: "hearts", mothers_day: "hearts", mothering_sunday: "hearts", fathers_day: "hearts", new_year: "newyear", christmas: "christmas", christmas_july: "christmas" };
const SOUTH = new Set(["AU", "NZ", "ZA", "AR", "CL", "UY", "PY", "BR", "PE", "BO", "NA", "BW", "ZW", "MZ", "MG", "MU", "FJ", "LS", "SZ"]);

export async function reelSet(g, today) {
  const m = +today.slice(5, 7), d = +today.slice(8, 10);
  try {
    const occ = (await occasionsOf(g, today)).find(o => o.next && o.next.days <= 6 && OCC_SET[o.key]);
    if (occ) return { key: OCC_SET[occ.key], ...SETS[OCC_SET[occ.key]] };
  } catch {}
  if (m === 12 && d <= 30) return { key: "christmas", ...SETS.christmas };
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return { key: "newyear", ...SETS.newyear };
  const cs = await sql`SELECT u.country FROM group_members gm JOIN users u ON u.id = gm.user_id WHERE gm.group_id = ${g.id} AND gm.left_at IS NULL`.catch(() => []);
  const south = cs.filter(r => SOUTH.has(String(r.country || "").toUpperCase())).length > cs.length / 2;
  const season = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][m - 1];
  const flip = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" };
  const key = south ? flip[season] : season;
  return { key, ...SETS[key] };
}

// ---------- One pull ----------
// The result is decided here, before anything is sent to the phone. About 3 in 100 pulls are three of a kind,
// 27 in 100 a pair; the rest show three different symbols. On a jackpot, one time in three the reels show a family
// member's face instead, and that person gets bonus points too.
export function decide(symbols, faces = []) {
  const r = randomInt(100);
  const pick = (not = []) => { const c = symbols.filter(s => !not.includes(s)); return c[randomInt(c.length)]; };
  if (r < ODDS.jackpot) {
    if (faces.length && randomInt(3) === 0) { const f = faces[randomInt(faces.length)]; return { result: "jackpot", reels: [`@${f}`, `@${f}`, `@${f}`], luckyFor: f }; }
    const s = pick(); return { result: "jackpot", reels: [s, s, s] };
  }
  if (r < ODDS.jackpot + ODDS.pair) {
    const s = pick(), o = pick([s]), at = randomInt(3);
    const reels = [s, s, s]; reels[at] = o;
    return { result: "pair", reels };
  }
  const a = pick(), b = pick([a]), c = pick([a, b]);
  return { result: "none", reels: [a, b, c] };
}

// The group's current Daily Spin, or the latest one (finished games stay on show so everyone sees the winners).
export async function gameOf(groupId) {
  return (await sql`SELECT * FROM spin_games WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isRunning = game => !!game && !game.ended_at && localNow(game.tz).date <= iso(game.end_date);
const iso = d => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

// Days in a row this person pulled, ending on "upTo" (inclusive).
function streakOf(days, upTo) {
  const set = new Set(days);
  let n = 0, d = upTo;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export async function pull(g, game, me) {
  const today = localNow(game.tz).date, start = iso(game.start_date), end = iso(game.end_date);
  if (game.ended_at) return { error: "This Daily Spin has ended." };
  if (today < start) return { error: "It hasn’t started yet." };
  if (today > end) return { error: "This Daily Spin has finished." };
  const had = (await sql`SELECT * FROM spin_pulls WHERE game_id = ${game.id} AND user_id = ${me.id} AND day = ${today}`)[0];
  if (had) return { error: "You’ve pulled today. Come back tomorrow!", pull: had };
  const mine = (await sql`SELECT day FROM spin_pulls WHERE game_id = ${game.id} AND user_id = ${me.id}`).map(r => iso(r.day));
  const before = streakOf(mine, addDays(today, -1));
  const golden = before > 0 && before % 7 === 0;   // 7, 14, 21 days in a row: today's pull counts double
  const set = await reelSet(g, today);
  const faces = (await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL AND user_id <> ${me.id}`).map(r => String(r.user_id));
  const out = decide(set.s, faces);
  const pts = POINTS[out.result] * (golden ? 2 : 1);
  const tickets = TICKETS.pull + (out.result === "jackpot" ? TICKETS.jackpot : out.result === "pair" ? TICKETS.pair : 0);
  const row = (await sql`INSERT INTO spin_pulls (game_id, user_id, day, reels, result, points, tickets, golden, lucky_for)
    VALUES (${game.id}, ${me.id}, ${today}, ${JSON.stringify(out.reels)}::jsonb, ${out.result}, ${pts}, ${tickets}, ${golden}, ${out.luckyFor || null})
    ON CONFLICT (game_id, user_id, day) DO NOTHING RETURNING *`)[0];
  if (!row) return { error: "You’ve pulled today. Come back tomorrow!" };
  await slog(game.id, me.id, "pull", { day: today, result: out.result, points: pts, golden, set: set.key });
  return { pull: row };
}

// ---------- Draws ----------
// Each finished day with pulls gets one lucky one, drawn at random from the people who pulled that day.
// Run whenever anyone opens the game, and hourly. Two runs at once can't draw twice (one row per day).
export async function settle(game) {
  const today = localNow(game.tz).date, end = iso(game.end_date);
  const last = game.ended_at ? addDays(today, 1) : today;   // ended early: today counts too
  const days = (await sql`SELECT p.day, array_agg(p.user_id::text) AS who FROM spin_pulls p
    WHERE p.game_id = ${game.id} AND p.day < ${last} AND NOT EXISTS (SELECT 1 FROM spin_daily d WHERE d.game_id = p.game_id AND d.day = p.day)
    GROUP BY p.day ORDER BY p.day`).map(r => ({ day: iso(r.day), who: r.who }));
  for (const d of days) {
    const w = d.who[randomInt(d.who.length)];
    const ins = await sql`INSERT INTO spin_daily (game_id, day, winner_id, players) VALUES (${game.id}, ${d.day}, ${w}, ${d.who.length}) ON CONFLICT DO NOTHING RETURNING day`;
    if (ins.length) await slog(game.id, w, "daily-winner", { day: d.day, players: d.who.length });
  }
  // The grand draw, once the last day is over (or the game was ended early).
  if ((today > end || game.ended_at) && !(await sql`SELECT 1 FROM spin_grand WHERE game_id = ${game.id} LIMIT 1`).length) await grandDraw(game);
}

export async function grandDraw(game) {
  const lock = await sql`INSERT INTO notify_log (key, at) VALUES (${"spin-grand-" + game.id}, now()) ON CONFLICT (key) DO NOTHING RETURNING key`;
  if (!lock.length) return;
  const rows = (await sql`SELECT user_id::text AS id, sum(tickets)::int AS t FROM spin_pulls WHERE game_id = ${game.id} GROUP BY user_id`).filter(r => r.t > 0);
  const total = rows.reduce((a, r) => a + r.t, 0);
  const places = rows.length >= 12 ? 3 : rows.length >= 6 ? 2 : rows.length ? 1 : 0;
  let pool = rows.slice();
  for (let place = 1; place <= places && pool.length; place++) {
    const sum = pool.reduce((a, r) => a + r.t, 0);
    let n = randomInt(sum), w = pool[0];
    for (const r of pool) { if (n < r.t) { w = r; break; } n -= r.t; }
    await sql`INSERT INTO spin_grand (game_id, place, winner_id, tickets, total_tickets) VALUES (${game.id}, ${place}, ${w.id}, ${w.t}, ${total}) ON CONFLICT DO NOTHING`;
    await slog(game.id, w.id, "grand-winner", { place, tickets: w.t, total });
    pool = pool.filter(r => r.id !== w.id);
  }
  if (!places) await sql`INSERT INTO spin_grand (game_id, place, winner_id, tickets, total_tickets) VALUES (${game.id}, 0, NULL, 0, 0) ON CONFLICT DO NOTHING`;
}

// ---------- What a member sees ----------
export async function spinView(g, me, game) {
  await settle(game);
  const tz = game.tz, today = localNow(tz).date, start = iso(game.start_date), end = iso(game.end_date);
  const finished = !!game.ended_at || today > end;
  const status = finished ? "over" : today < start ? "upcoming" : "live";
  const people = Object.fromEntries((await sql`SELECT u.id::text AS id, u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${g.id}`)
    .map(r => [r.id, r.name || "Someone"]));
  const pulls = await sql`SELECT user_id::text AS uid, day, reels, result, points, tickets, golden, lucky_for::text AS lucky FROM spin_pulls WHERE game_id = ${game.id} ORDER BY at`;
  const daily = await sql`SELECT day, winner_id::text AS w, players FROM spin_daily WHERE game_id = ${game.id} ORDER BY day DESC`;
  const grand = await sql`SELECT place, winner_id::text AS w, tickets, total_tickets FROM spin_grand WHERE game_id = ${game.id} AND place > 0 ORDER BY place`;
  const board = {};
  const add = (id, k, n) => { if (!id) return; const b = board[id] || (board[id] = { id, name: people[id] || "Someone", points: 0, tickets: 0, days: 0, jackpots: 0, lucky: 0 }); b[k] += n; };
  for (const p of pulls) {
    add(p.uid, "points", p.points); add(p.uid, "tickets", p.tickets); add(p.uid, "days", 1);
    if (p.result === "jackpot") add(p.uid, "jackpots", 1);
    if (p.lucky) add(p.lucky, "points", POINTS.face);
  }
  for (const d of daily) { add(d.w, "points", POINTS.daily); add(d.w, "lucky", 1); }
  const list = Object.values(board).sort((a, b) => b.points - a.points || b.tickets - a.tickets || a.name.localeCompare(b.name));
  const myDays = pulls.filter(p => p.uid === String(me.id)).map(p => iso(p.day));
  const mineToday = pulls.find(p => p.uid === String(me.id) && iso(p.day) === today);
  const before = streakOf(myDays, addDays(today, -1));
  const set = await reelSet(g, today);
  const faceName = id => firstName(people[id] || "") || "Someone";
  const shape = p => p && { day: iso(p.day), reels: p.reels.map(r => (r.startsWith("@") ? { face: faceName(r.slice(1)), initials: initialsOf(people[r.slice(1)]) } : r)),
    result: p.result, points: p.points, tickets: p.tickets, golden: p.golden, luckyFor: p.lucky ? faceName(p.lucky) : null };
  const totalTickets = list.reduce((a, b) => a + b.tickets, 0);
  const me2 = board[String(me.id)] || { points: 0, tickets: 0, days: 0, jackpots: 0, lucky: 0 };
  return {
    id: game.id, name: game.name, tz, status, startDate: start, endDate: end, day: today, daysLeft: Math.max(0, Math.round((Date.parse(end) - Date.parse(today)) / 864e5)),
    reels: { key: set.key, name: set.name, symbols: set.s },
    odds: { ...ODDS, points: POINTS, tickets: TICKETS },
    me: { ...me2, rank: list.findIndex(x => x.id === String(me.id)) + 1 || null, streak: mineToday ? before + 1 : before,
      goldenNext: !mineToday && before > 0 && before % 7 === 0, chance: totalTickets ? Math.round((me2.tickets / totalTickets) * 1000) / 10 : 0 },
    today: { pulled: !!mineToday, pull: shape(mineToday), players: new Set(pulls.filter(p => iso(p.day) === today).map(p => p.uid)).size },
    lastLucky: daily[0] ? { day: iso(daily[0].day), name: people[daily[0].w] || "Someone", isMe: daily[0].w === String(me.id), players: daily[0].players } : null,
    luckyDays: daily.slice(0, 14).map(d => ({ day: iso(d.day), name: people[d.w] || "Someone", isMe: d.w === String(me.id), players: d.players })),
    winners: grand.map(w => ({ place: w.place, name: people[w.w] || "Someone", isMe: w.w === String(me.id), tickets: w.tickets, total: w.total_tickets })),
    board: list.slice(0, 50).map(b => ({ ...b, isMe: b.id === String(me.id) })), totalTickets,
    recent: pulls.filter(p => p.result !== "none").slice(-8).reverse().map(p => ({ name: people[p.uid] || "Someone", isMe: p.uid === String(me.id), ...shape(p) })),
    canEnd: String(game.created_by) === String(me.id)
  };
}
const initialsOf = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

// Default length: to the end of this calendar month (or next month's end when fewer than 7 days are left).
export function defaultEnd(today) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7);
  const endOf = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  let e = endOf(y, m);
  if ((Date.parse(e) - Date.parse(today)) / 864e5 < 6) e = endOf(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1);
  return e;
}
export async function startGame(g, me, { name, tz, days }) {
  const zone = validTz(tz) ? tz : "Asia/Kolkata";
  const today = localNow(zone).date;
  const n = Number(days);
  const end = Number.isInteger(n) && n >= 3 && n <= MAX_DAYS ? addDays(today, n - 1) : defaultEnd(today);
  const game = (await sql`INSERT INTO spin_games (group_id, name, tz, start_date, end_date, created_by)
    VALUES (${g.id}, ${name}, ${zone}, ${today}, ${end}, ${me.id}) RETURNING *`)[0];
  await slog(game.id, me.id, "started", { name, tz: zone, start: today, end });
  return game;
}

// Hourly: lucky ones and grand draws for every group, even when nobody opens the page.
export async function settleAll() {
  await ensureSpinTables();
  const games = await sql`SELECT * FROM spin_games WHERE created_at > now() - interval '90 days'
    AND NOT EXISTS (SELECT 1 FROM spin_grand x WHERE x.game_id = spin_games.id)`;
  let n = 0;
  for (const game of games) { try { await settle(game); n++; } catch (e) { console.error("spin settle", game.id, e); } }
  return n;
}
