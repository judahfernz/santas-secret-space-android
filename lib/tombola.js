import { sql, firstName } from "./db";
import { randomInt } from "./secure";

// Live Tombola (Housie): a caller rolls the cage, one ball at a time from 1 to 90, and everyone in the group sees
// the same ball pop out at the same moment. Each player takes 1 to 6 tickets; 6 tickets are a full sheet holding
// every number from 1 to 90 exactly once. Prizes are checked by the server against the balls called, so nobody
// needs to shout first and nobody can claim wrongly. No money: tickets are free and can't be bought.
// Everything lives in new tables; nothing existing changes.

// The prizes the caller can pick from. "rows" lists, for each of the 3 rows, which of its 5 numbers count
// (by position, left to right); "count" means any N numbers on the ticket; "cols" means every number in those columns.
export const PRIZES = [
  { key: "early5", name: "Early 5", alt: "Jaldi 5", how: "The first ticket with any 5 numbers called.", count: 5 },
  { key: "early6", name: "Early 6", alt: "Jaldi 6", how: "The first ticket with any 6 numbers called.", count: 6 },
  { key: "early7", name: "Early 7", alt: "Jaldi 7", how: "The first ticket with any 7 numbers called.", count: 7 },
  { key: "top", name: "Top line", how: "All 5 numbers of the top row.", rows: [[0, 1, 2, 3, 4], [], []] },
  { key: "middle", name: "Middle line", how: "All 5 numbers of the middle row.", rows: [[], [0, 1, 2, 3, 4], []] },
  { key: "bottom", name: "Bottom line", how: "All 5 numbers of the bottom row.", rows: [[], [], [0, 1, 2, 3, 4]] },
  { key: "corners", name: "Four corners", how: "The first and last numbers of the top and bottom rows.", rows: [[0, 4], [], [0, 4]] },
  { key: "king", name: "King’s corner", how: "The top-left corner: the top row’s first two numbers and the middle row’s first.", rows: [[0, 1], [0], []] },
  { key: "queen", name: "Queen’s corner", how: "The top-right corner: the top row’s last two numbers and the middle row’s last.", rows: [[3, 4], [4], []] },
  { key: "star", name: "Star", how: "The four corners and the centre number (the middle row’s third).", rows: [[0, 4], [2], [0, 4]] },
  { key: "pyramid", name: "Pyramid", how: "Top row’s 3rd; middle row’s 2nd and 4th; bottom row’s 1st, 3rd and 5th.", rows: [[2], [1, 3], [0, 2, 4]] },
  { key: "sandwich", name: "Sandwich", how: "The top line and the bottom line, both complete (the bread round the middle).", rows: [[0, 1, 2, 3, 4], [], [0, 1, 2, 3, 4]] },
  { key: "breakfast", name: "Breakfast", how: "Every number in the first 3 columns (1 to 29).", cols: [0, 1, 2] },
  { key: "lunch", name: "Lunch", how: "Every number in the middle 3 columns (30 to 59).", cols: [3, 4, 5] },
  { key: "dinner", name: "Dinner", how: "Every number in the last 3 columns (60 to 90).", cols: [6, 7, 8] },
  { key: "fullhouse", name: "Full house", how: "All 15 numbers on the ticket.", rows: [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]] }
];
export const prizeOf = k => PRIZES.find(p => p.key === k);
export const DEFAULT_PRIZES = ["early5", "top", "middle", "bottom", "corners"];
export const REVEAL_MS = 3500;     // how long the cage turns before the ball pops out, for everyone at once

// A few classic calls, said with the number.
export const CALLS = { 1: "Kelly’s eye", 2: "One little duck", 7: "Lucky seven", 8: "One fat lady", 9: "Doctor’s orders", 10: "A big fat hen", 11: "Legs eleven", 12: "One dozen", 13: "Unlucky for some", 16: "Sweet sixteen", 21: "Key of the door", 22: "Two little ducks", 25: "Christmas day", 33: "All the threes", 44: "All the fours", 45: "Halfway there", 50: "Half a century", 55: "All the fives", 66: "Clickety click", 77: "Two little crutches", 88: "Two fat ladies", 89: "Nearly there", 90: "Top of the shop" };

let ready;
export function ensureTombolaTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS tombola_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      prizes jsonb NOT NULL,
      full_houses int NOT NULL DEFAULT 1,
      max_tickets int NOT NULL DEFAULT 6,
      status text NOT NULL DEFAULT 'open',
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS tombola_tickets (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL REFERENCES tombola_games(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      n int NOT NULL,
      cells jsonb NOT NULL,
      taken_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (game_id, user_id, n)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS tombola_calls (
      game_id uuid NOT NULL REFERENCES tombola_games(id) ON DELETE CASCADE,
      seq int NOT NULL,
      num int NOT NULL,
      rolled_by uuid,
      rolled_at timestamptz NOT NULL DEFAULT now(),
      shown_at timestamptz NOT NULL,
      PRIMARY KEY (game_id, seq),
      UNIQUE (game_id, num)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS tombola_wins (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL REFERENCES tombola_games(id) ON DELETE CASCADE,
      prize text NOT NULL,
      place int NOT NULL DEFAULT 1,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      ticket_id bigint,
      seq int NOT NULL,
      shown_at timestamptz NOT NULL,
      UNIQUE (game_id, prize, place, ticket_id)
    )`;
    // Physical (in the room) games, added 7 Dec 2026. New fields and a new table only:
    // mode 'room' (empty = online, as before); a rolled ball stays "held" (only the caller sees it, to read it out)
    // until the next roll or Show now; prizes are only given after someone calls out and the caller checks the claim.
    await sql`ALTER TABLE tombola_games ADD COLUMN IF NOT EXISTS mode text`;
    await sql`ALTER TABLE tombola_calls ADD COLUMN IF NOT EXISTS held boolean`;
    // When the caller closed entries (Close entries and start, or the first ball). New field.
    await sql`ALTER TABLE tombola_games ADD COLUMN IF NOT EXISTS closed_at timestamptz`;
    await sql`ALTER TABLE tombola_calls ADD COLUMN IF NOT EXISTS released_at timestamptz`;
    await sql`CREATE TABLE IF NOT EXISTS tombola_claims (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL REFERENCES tombola_games(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      prize text NOT NULL,
      place int NOT NULL DEFAULT 1,
      ticket_id bigint,
      valid boolean NOT NULL,
      completed_seq int,
      at_seq int NOT NULL,
      missing jsonb,
      checked_by uuid,
      at timestamptz NOT NULL DEFAULT now(),
      decision text,
      decided_at timestamptz
    )`;
    // 19 Dec 2026 (Judah): a false call can cost the ticket. A cancelled ticket stays visible to its owner but can't win.
    await sql`CREATE TABLE IF NOT EXISTS tombola_cancelled (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      ticket_id bigint NOT NULL UNIQUE,
      user_id uuid,
      claim_id bigint,
      cancelled_by uuid,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // 24 Dec 2026 (Judah): the lucky draw (bucket prize). Every ticket in the game goes into the bucket and one is drawn.
    // A new table only; each draw is a new row, the latest one counts (the caller can draw again if the winner isn't there).
    await sql`CREATE TABLE IF NOT EXISTS tombola_draws (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      ticket_id bigint,
      user_id uuid,
      entries int NOT NULL DEFAULT 0,
      drawn_by uuid,
      shown_at timestamptz NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS tombola_log (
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
export const tlog = (gameId, userId, action, detail = {}) =>
  sql`INSERT INTO tombola_log (game_id, user_id, action, detail) VALUES (${gameId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

// ---------- Tickets ----------
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const colOf = n => (n === 90 ? 8 : Math.floor(n / 10));

// A full sheet of 6 tickets: 3 rows × 9 columns each, 5 numbers in every row, 15 per ticket, column c holding the
// numbers of its ten (1–9, 10–19 … 80–90), and every number 1–90 on exactly one of the six.
export function makeStrip() {
  for (let attempt = 0; attempt < 200; attempt++) {
    const s = tryStrip();
    if (s) return s;
  }
  throw new Error("Couldn’t make tickets. Try again.");
}
function tryStrip() {
  const cols = Array.from({ length: 9 }, (_, c) => shuffle(Array.from({ length: 90 }, (_, i) => i + 1).filter(n => colOf(n) === c)));
  const t = Array.from({ length: 6 }, () => Array.from({ length: 9 }, () => []));
  // One number per column on every ticket first.
  for (let c = 0; c < 9; c++) for (let k = 0; k < 6; k++) t[k][c].push(cols[c].pop());
  // The rest (36 numbers), biggest columns first, to the tickets that still need the most.
  const order = shuffle([...Array(9).keys()]).sort((a, b) => cols[b].length - cols[a].length);
  for (const c of order) {
    while (cols[c].length) {
      const size = k => t[k].reduce((s, x) => s + x.length, 0);
      const ok = shuffle([0, 1, 2, 3, 4, 5]).filter(k => size(k) < 15 && t[k][c].length < 3).sort((a, b) => size(a) - size(b));
      if (!ok.length) return null;
      t[ok[0]][c].push(cols[c].pop());
    }
  }
  const out = [];
  for (const tk of t) {
    if (tk.reduce((s, x) => s + x.length, 0) !== 15) return null;
    const grid = layRows(tk.map(x => x.length));
    if (!grid) return null;
    const cells = [[], [], []].map(() => Array(9).fill(0));
    for (let c = 0; c < 9; c++) {
      const nums = tk[c].sort((a, b) => a - b), rows = [0, 1, 2].filter(r => grid[r][c]);
      rows.forEach((r, i) => { cells[r][c] = nums[i]; });
    }
    out.push(cells);
  }
  return out;
}
// Which rows each column's numbers sit in, so every row has exactly 5.
function layRows(counts) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const need = [5, 5, 5], grid = [[], [], []].map(() => Array(9).fill(false));
    let ok = true;
    const order = shuffle([...Array(9).keys()]).sort((a, b) => counts[b] - counts[a]);
    for (const c of order) {
      const rows = shuffle([0, 1, 2]).sort((a, b) => need[b] - need[a]).slice(0, counts[c]);
      for (const r of rows) { if (need[r] <= 0) { ok = false; break; } grid[r][c] = true; need[r]--; }
      if (!ok) break;
    }
    if (ok && need.every(x => x === 0)) return grid;
  }
  return null;
}

// The numbers a prize needs on one ticket (or { count } for Early N).
function needed(prize, cells) {
  if (prize.count) return { count: prize.count };
  const nums = [];
  if (prize.cols) { for (const r of cells) for (const c of prize.cols) if (r[c]) nums.push(r[c]); return { nums }; }
  prize.rows.forEach((pos, r) => { const row = cells[r].filter(Boolean); for (const p of pos) nums.push(row[p]); });
  return { nums };
}
export function complete(prizeKey, cells, called) {
  const p = prizeOf(prizeKey), n = needed(p, cells);
  if (n.count) return cells.flat().filter(x => x && called.has(x)).length >= n.count;
  return n.nums.every(x => called.has(x));
}

// ---------- Games ----------
const cancelledIds = async gameId => new Set((await sql`SELECT ticket_id FROM tombola_cancelled WHERE game_id = ${gameId}`.catch(() => [])).map(r => String(r.ticket_id)));
export async function currentGame(groupId) {
  return (await sql`SELECT * FROM tombola_games WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isOpen = g => !!g && (g.status === "open" || g.status === "live");
export const isRoom = g => !!g && g.mode === "room";

// The list of prizes to award, in order: chosen prizes, then full house (once or twice).
export function prizeList(g) {
  const keys = (g.prizes || []).filter(k => prizeOf(k) && k !== "fullhouse");
  const out = keys.map(k => ({ key: k, place: 1 }));
  for (let i = 1; i <= Math.max(1, Math.min(2, g.full_houses || 1)); i++) out.push({ key: "fullhouse", place: i });
  return out;
}

export async function createGame(group, me, { name, prizes, fullHouses, maxTickets, mode }) {
  const keys = [...new Set((Array.isArray(prizes) ? prizes : []).filter(k => prizeOf(k) && k !== "fullhouse"))];
  const m = mode === "room" ? "room" : null;
  const g = (await sql`INSERT INTO tombola_games (group_id, name, prizes, full_houses, max_tickets, created_by, mode)
    VALUES (${group.id}, ${name}, ${JSON.stringify(keys)}::jsonb, ${fullHouses === 2 ? 2 : 1}, ${Math.max(1, Math.min(6, Number(maxTickets) || 6))}, ${me.id}, ${m}) RETURNING *`)[0];
  await tlog(g.id, me.id, "created", { prizes: keys, fullHouses: g.full_houses, maxTickets: g.max_tickets, mode: m || "online" });
  return g;
}

// Take tickets: the first time, a full sheet of 6 is made for this person and the first N are theirs. Later they can
// take more, up to the caller's limit, until the first ball is rolled. Tickets are never taken away.
export async function takeTickets(g, me, want) {
  const n = Math.max(1, Math.min(g.max_tickets, Number(want) || 1));
  let mine = await sql`SELECT id, n, taken_at FROM tombola_tickets WHERE game_id = ${g.id} AND user_id = ${me.id} ORDER BY n`;
  if (!mine.length) {
    const strip = makeStrip();
    for (let i = 0; i < 6; i++) await sql`INSERT INTO tombola_tickets (game_id, user_id, n, cells) VALUES (${g.id}, ${me.id}, ${i + 1}, ${JSON.stringify(strip[i])}::jsonb) ON CONFLICT DO NOTHING`;
    mine = await sql`SELECT id, n, taken_at FROM tombola_tickets WHERE game_id = ${g.id} AND user_id = ${me.id} ORDER BY n`;
  }
  const have = mine.filter(t => t.taken_at).length;
  if (n <= have) return have;
  await sql`UPDATE tombola_tickets SET taken_at = now() WHERE game_id = ${g.id} AND user_id = ${me.id} AND n <= ${n} AND taken_at IS NULL`;
  await tlog(g.id, me.id, "tickets", { from: have, to: n });
  return n;
}

// Roll: the caller turns the cage. The ball is chosen now and stored, but shown to everyone (and its prizes awarded)
// only once the cage has turned for REVEAL_MS, so every phone sees it pop out together.
export async function roll(g, me) {
  const last = (await sql`SELECT seq, shown_at FROM tombola_calls WHERE game_id = ${g.id} ORDER BY seq DESC LIMIT 1`)[0];
  if (last && Date.parse(last.shown_at) > Date.now()) return { error: "The cage is still turning." };
  const used = new Set((await sql`SELECT num FROM tombola_calls WHERE game_id = ${g.id}`).map(r => r.num));
  const left = Array.from({ length: 90 }, (_, i) => i + 1).filter(n => !used.has(n));
  if (!left.length) return { error: "All 90 balls are out." };
  const num = left[randomInt(left.length)], seq = (last ? last.seq : 0) + 1;
  const shownAt = new Date(Date.now() + REVEAL_MS);
  const room = isRoom(g);
  // In the room: rolling the next ball shows the one the caller has just read out to everyone.
  if (room) await release(g, me, "next roll");
  const ins = await sql`INSERT INTO tombola_calls (game_id, seq, num, rolled_by, shown_at, held) VALUES (${g.id}, ${seq}, ${num}, ${me.id}, ${shownAt}, ${room ? true : null})
    ON CONFLICT DO NOTHING RETURNING seq`;
  if (!ins.length) return { error: "Someone else just rolled." };
  if (g.status === "open") await sql`UPDATE tombola_games SET status = 'live', started_at = now() WHERE id = ${g.id} AND status = 'open'`;
  await sql`UPDATE tombola_games SET closed_at = now() WHERE id = ${g.id} AND closed_at IS NULL`;
  await tlog(g.id, me.id, "roll", { seq, num, held: room });
  // In the room nothing is given automatically: players call out, and the caller checks each claim.
  if (room) return { seq, shownAt };
  const done = await award(g, seq, shownAt);
  if (done || seq >= 90) {
    await sql`UPDATE tombola_games SET status = 'over', ended_at = ${shownAt} WHERE id = ${g.id} AND status <> 'over'`;
    await tlog(g.id, null, "finished", { seq, reason: done ? "all prizes won" : "all balls out" });
  }
  return { seq, shownAt };
}

// Prizes completed by ball "seq": every ticket that completes an open prize on that ball wins it (shared).
// The second full house goes to the next ticket(s) to finish after the first. Returns true when all prizes are won.
async function award(g, seq, shownAt) {
  const called = new Set((await sql`SELECT num FROM tombola_calls WHERE game_id = ${g.id} AND seq <= ${seq}`).map(r => r.num));
  const gone = await cancelledIds(g.id);
  const tickets = (await sql`SELECT t.id, t.user_id, t.cells FROM tombola_tickets t WHERE t.game_id = ${g.id} AND t.taken_at IS NOT NULL`).filter(t => !gone.has(String(t.id)));
  const won = await sql`SELECT prize, place, ticket_id FROM tombola_wins WHERE game_id = ${g.id}`;
  const list = prizeList(g);
  const has = (k, pl) => won.some(w => w.prize === k && w.place === pl);
  let fhWinnerTickets = new Set(won.filter(w => w.prize === "fullhouse").map(w => String(w.ticket_id)));
  for (const p of list) {
    if (has(p.key, p.place)) continue;
    // Full house 2 waits until full house 1 is won (on an earlier ball, or this one by other tickets).
    if (p.key === "fullhouse" && p.place === 2 && !has("fullhouse", 1)) break;
    const hits = tickets.filter(t => !(p.key === "fullhouse" && fhWinnerTickets.has(String(t.id))) && complete(p.key, t.cells, called));
    if (!hits.length) { if (p.key === "fullhouse") break; continue; }
    for (const t of hits) {
      await sql`INSERT INTO tombola_wins (game_id, prize, place, user_id, ticket_id, seq, shown_at) VALUES (${g.id}, ${p.key}, ${p.place}, ${t.user_id}, ${t.id}, ${seq}, ${shownAt}) ON CONFLICT DO NOTHING`;
      won.push({ prize: p.key, place: p.place, ticket_id: t.id });
      if (p.key === "fullhouse") fhWinnerTickets.add(String(t.id));
    }
    await tlog(g.id, null, "won", { prize: p.key, place: p.place, seq, tickets: hits.map(t => t.id) });
  }
  return list.every(p => won.some(w => w.prize === p.key && w.place === p.place));
}

// Shows the held ball (in the room) to everyone now. Called by the next roll, Show now, and the end of the game.
export async function release(g, me, why) {
  const r = await sql`UPDATE tombola_calls SET held = false, shown_at = LEAST(shown_at, now()), released_at = now() WHERE game_id = ${g.id} AND held = true RETURNING seq, num`;
  for (const c of r) await tlog(g.id, me ? me.id : null, "shown", { seq: c.seq, num: c.num, why });
  return r.length;
}

// A claim in the room: someone called out a prize; the caller picks who and which prize, and the server checks that
// person's tickets against every ball rolled so far (including the one just read out). Nothing is given yet: the caller
// then taps Give the prize (or Not this time). Every check and decision is kept in tombola_claims and the log.
export async function checkClaim(g, me, { userId, prize }) {
  const def = prizeOf(prize);
  if (!def) return { error: "Pick a prize." };
  const calls = await sql`SELECT seq, num FROM tombola_calls WHERE game_id = ${g.id} ORDER BY seq`;
  if (!calls.length) return { error: "No balls have been rolled yet." };
  const latest = calls[calls.length - 1].seq;
  const won = await sql`SELECT prize, place, user_id, ticket_id, seq FROM tombola_wins WHERE game_id = ${g.id}`;
  const list = prizeList(g).filter(p => p.key === prize);
  if (!list.length) return { error: "That prize isn't in this game." };
  // Which place is being claimed: the first one not won yet; or a share of the last one won, if no ball has been
  // rolled since it was given (two people calling out on the same ball share it).
  let place = list.find(p => !won.some(w => w.prize === prize && w.place === p.place));
  let sharing = false;
  if (!place) {
    const lastWin = won.filter(w => w.prize === prize).sort((a, b) => b.seq - a.seq)[0];
    if (lastWin && lastWin.seq === latest) { place = { key: prize, place: lastWin.place }; sharing = true; }
    else return { error: `${def.name} has already been won.` };
  } else if (prize === "fullhouse" && place.place === 2 && !won.some(w => w.prize === "fullhouse" && w.place === 1)) return { error: "The first full house hasn't been given yet." };
  const exclude = new Set(prize === "fullhouse" ? won.filter(w => w.prize === "fullhouse" && w.place !== place.place).map(w => String(w.ticket_id)) : []);
  const tickets = (await sql`SELECT id, n, cells FROM tombola_tickets WHERE game_id = ${g.id} AND user_id = ${userId} AND taken_at IS NOT NULL ORDER BY n`)
    .filter(t => !exclude.has(String(t.id)));
  const gone = await cancelledIds(g.id);
  const live = tickets.filter(t => !gone.has(String(t.id)));
  const user = (await sql`SELECT name, email FROM users WHERE id = ${userId}`)[0];
  if (!user) return { error: "Pick who called out." };
  if (!tickets.length) return { error: `${firstName(user.name) || "They"} ha${user.name ? "s" : "ve"} no tickets in this game.` };
  if (!live.length) return { error: `${firstName(user.name) || "Their"}’s tickets have all been cancelled.` };
  // For each ticket: the ball on which it completed the prize (if it has), or the numbers it still needs.
  const results = live.map(t => {
    const set = new Set();
    let at = null;
    for (const c of calls) { set.add(c.num); if (complete(prize, t.cells, set)) { at = c.seq; break; } }
    const all = new Set(calls.map(c => c.num));
    const n = needed(def, t.cells);
    const short = at ? 0 : n.count ? n.count - t.cells.flat().filter(x => x && all.has(x)).length : n.nums.filter(x => !all.has(x)).length;
    const missing = at ? [] : n.count ? [`${short} more ${short === 1 ? "number" : "numbers"}`] : n.nums.filter(x => !all.has(x));
    return { ticket: t, at, missing, short };
  });
  const best = results.filter(r => r.at).sort((a, b) => a.at - b.at)[0];
  const r = best || results.sort((a, b) => a.short - b.short)[0];
  const row = (await sql`INSERT INTO tombola_claims (game_id, user_id, prize, place, ticket_id, valid, completed_seq, at_seq, missing, checked_by)
    VALUES (${g.id}, ${userId}, ${prize}, ${place.place}, ${r.ticket.id}, ${!!best}, ${best ? best.at : null}, ${latest}, ${JSON.stringify(r.missing)}::jsonb, ${me.id}) RETURNING id`)[0];
  await tlog(g.id, me.id, "claim", { claim: String(row.id), user: String(userId), prize, place: place.place, valid: !!best, completed: best ? best.at : null, at: latest });
  return { id: String(row.id), valid: !!best, sharing, ticket: r.ticket.n, completedSeq: best ? best.at : null, atSeq: latest, missing: r.missing };
}

// The caller's decision on a checked claim. Give: the prize is won (and the game ends once every prize is given).
export async function decideClaim(g, me, { id, give, cancel }) {
  const c = (await sql`SELECT * FROM tombola_claims WHERE id = ${Number(id) || 0} AND game_id = ${g.id}`)[0];
  if (!c) return { error: "That claim isn't here." };
  if (c.decision) return { ok: true };
  if (give && !c.valid) return { error: "That ticket doesn't have the prize, so it can't be given." };
  if (give) {
    const latest = (await sql`SELECT max(seq)::int AS s FROM tombola_calls WHERE game_id = ${g.id}`)[0].s || 0;
    const taken = await sql`SELECT seq FROM tombola_wins WHERE game_id = ${g.id} AND prize = ${c.prize} AND place = ${c.place}`;
    if (taken.length && !taken.some(w => w.seq === latest)) return { error: "Someone else was given that prize first." };
    await sql`INSERT INTO tombola_wins (game_id, prize, place, user_id, ticket_id, seq, shown_at) VALUES (${g.id}, ${c.prize}, ${c.place}, ${c.user_id}, ${c.ticket_id}, ${latest}, now()) ON CONFLICT DO NOTHING`;
  }
  // A false call (19 Dec 2026): the caller may cancel the ticket that was checked. It can't win anything after this.
  const kill = !give && cancel && !c.valid && c.ticket_id;
  if (kill) await sql`INSERT INTO tombola_cancelled (game_id, ticket_id, user_id, claim_id, cancelled_by) VALUES (${g.id}, ${c.ticket_id}, ${c.user_id}, ${c.id}, ${me.id}) ON CONFLICT DO NOTHING`;
  await sql`UPDATE tombola_claims SET decision = ${give ? "given" : kill ? "cancelled" : "refused"}, decided_at = now() WHERE id = ${c.id}`;
  await tlog(g.id, me.id, give ? "claim-given" : kill ? "ticket-cancelled" : "claim-refused", { claim: String(c.id), prize: c.prize, place: c.place, user: String(c.user_id), ticket: kill ? String(c.ticket_id) : undefined });
  if (give) {
    const won = await sql`SELECT prize, place FROM tombola_wins WHERE game_id = ${g.id}`;
    if (prizeList(g).every(p => won.some(w => w.prize === p.key && w.place === p.place))) {
      await release(g, me, "game over");
      await sql`UPDATE tombola_games SET status = 'over', ended_at = now() WHERE id = ${g.id} AND status <> 'over'`;
      await tlog(g.id, null, "finished", { reason: "all prizes given" });
    }
  }
  return { ok: true };
}

// The lucky draw: every ticket taken (and not cancelled for a false call) goes into the bucket, so more tickets mean
// more chances. The winner is picked here on the server, then the bucket spins for DRAW_MS on every screen at once.
export const DRAW_MS = 7000;
export async function luckyDraw(g, me) {
  const gone = await cancelledIds(g.id);
  const all = (await sql`SELECT id, user_id, n FROM tombola_tickets WHERE game_id = ${g.id} AND taken_at IS NOT NULL ORDER BY id`)
    .filter(t => !gone.has(String(t.id)));
  if (!all.length) return { error: "There are no tickets in the bucket." };
  const busy = (await sql`SELECT 1 FROM tombola_draws WHERE game_id = ${g.id} AND shown_at > now()`)[0];
  if (busy) return { error: "The bucket is already spinning." };
  const pick = all[randomInt(all.length)];
  const shownAt = new Date(Date.now() + DRAW_MS).toISOString();
  await sql`INSERT INTO tombola_draws (game_id, ticket_id, user_id, entries, drawn_by, shown_at) VALUES (${g.id}, ${pick.id}, ${pick.user_id}, ${all.length}, ${me.id}, ${shownAt})`;
  await tlog(g.id, me.id, "lucky-draw", { ticket: String(pick.id), user: String(pick.user_id), entries: all.length });
  return { ok: true };
}

export async function endGame(g, me) {
  await release(g, me, "game ended");
  await sql`UPDATE tombola_games SET status = 'over', ended_at = now(), ended_by = ${me.id} WHERE id = ${g.id} AND status <> 'over'`;
  await tlog(g.id, me.id, "ended", {});
}

// What one member sees. Balls (and prizes) still inside the turning cage are left out; "turning" says one is coming.
export async function tombolaView(group, me, g) {
  const now = Date.now();
  const isCaller = String(g.created_by) === String(me.id), room = isRoom(g);
  // In the room, a held ball is only for the caller (to read it out); everyone else sees it after the next roll.
  const all = await sql`SELECT seq, num, shown_at, held FROM tombola_calls WHERE game_id = ${g.id} ORDER BY seq`;
  const calls = all.filter(c => isCaller || !c.held);
  const shown = calls.filter(c => Date.parse(c.shown_at) <= now);
  // Everyone sees the cage turn, players in the room too (only the number stays with the caller until it's shown).
  const pending = all.find(c => Date.parse(c.shown_at) > now);
  const rolled = all.filter(c => Date.parse(c.shown_at) <= now).length;
  const players = await sql`SELECT u.id, u.name, u.email, count(t.id)::int AS n FROM tombola_tickets t JOIN users u ON u.id = t.user_id
    WHERE t.game_id = ${g.id} AND t.taken_at IS NOT NULL GROUP BY u.id, u.name, u.email ORDER BY min(t.taken_at)`;
  const nameOf = id => { const p = players.find(x => String(x.id) === String(id)); return p ? (firstName(p.name) || p.email.split("@")[0]) : "Someone"; };
  const wins = (await sql`SELECT prize, place, user_id, ticket_id, seq, shown_at FROM tombola_wins WHERE game_id = ${g.id} ORDER BY seq, id`)
    .filter(w => Date.parse(w.shown_at) <= now);
  const mine = await sql`SELECT id, n, cells FROM tombola_tickets WHERE game_id = ${g.id} AND user_id = ${me.id} AND taken_at IS NOT NULL ORDER BY n`;
  const gone = await cancelledIds(g.id);
  // The claim on the big screen (19 Dec 2026): from the moment the caller checks a ticket until a little after the
  // decision, everyone (and the watch screen) sees that ticket: "checking" first, then given (the line lit) or not.
  const lc = room ? (await sql`SELECT c.*, t.n, t.cells FROM tombola_claims c LEFT JOIN tombola_tickets t ON t.id = c.ticket_id WHERE c.game_id = ${g.id} ORDER BY c.id DESC LIMIT 1`.catch(() => []))[0] : null;
  const fresh = lc && lc.cells && (!lc.decision ? now - Date.parse(lc.at) < 5 * 60e3 : now - Date.parse(lc.decided_at) < 25e3);
  const spotlight = fresh ? (() => {
    const def = prizeOf(lc.prize), nd = needed(def, lc.cells);
    return { id: String(lc.id), name: nameOf(lc.user_id), prize: lc.prize === "fullhouse" && g.full_houses === 2 ? `${lc.place === 1 ? "1st" : "2nd"} full house` : def.name,
      ticket: { n: lc.n, cells: lc.cells }, state: lc.decision || "checking",
      // The line to light: the prize's numbers; for Early 5/6/7, the first numbers on the ticket that were called.
      line: lc.decision !== "given" ? [] : nd.nums ? nd.nums : (() => { const order = all.filter(c => c.seq <= (lc.completed_seq || 0)).map(c => c.num); const mine = new Set(lc.cells.flat().filter(Boolean)); return order.filter(n => mine.has(n)).slice(0, nd.count); })() };
  })() : null;
  const over = g.status === "over" && (!g.ended_at || Date.parse(g.ended_at) <= now);
  const dr = (await sql`SELECT d.*, t.n FROM tombola_draws d LEFT JOIN tombola_tickets t ON t.id = d.ticket_id WHERE d.game_id = ${g.id} ORDER BY d.id DESC LIMIT 1`.catch(() => []))[0];
  const drawCount = dr ? Number((await sql`SELECT count(*)::int AS n FROM tombola_draws WHERE game_id = ${g.id}`)[0].n) : 0;
  const draw = dr ? (Date.parse(dr.shown_at) > now
      ? { round: drawCount, entries: dr.entries, spinning: true, inMs: Date.parse(dr.shown_at) - now, pool: players.map(p => firstName(p.name) || p.email.split("@")[0]) }
      : { round: drawCount, entries: dr.entries, spinning: false, at: dr.shown_at, winner: { name: nameOf(dr.user_id), ticket: dr.n, isMe: String(dr.user_id) === String(me.id) } })
    : null;
  const held = room && isCaller ? calls.find(c => c.held) : null;
  const claims = room && isCaller ? (await sql`SELECT c.id, c.user_id, c.prize, c.place, c.valid, c.completed_seq, c.at_seq, c.missing, c.decision, c.at, t.n
      FROM tombola_claims c LEFT JOIN tombola_tickets t ON t.id = c.ticket_id WHERE c.game_id = ${g.id} ORDER BY c.id DESC LIMIT 30`)
    .map(c => ({ id: String(c.id), name: nameOf(c.user_id), cancelled: c.decision === "cancelled", prize: c.prize, place: c.place, valid: c.valid, completedSeq: c.completed_seq, atSeq: c.at_seq, missing: c.missing || [], decision: c.decision, ticket: c.n })) : null;
  return {
    id: g.id, name: g.name, status: over ? "over" : g.status === "over" ? "live" : g.status,
    mode: room ? "room" : "online", held: held ? { seq: held.seq, num: held.num } : null, claims,
    isCaller, caller: nameOf(g.created_by) === "Someone" ? await callerName(g.created_by) : nameOf(g.created_by),
    maxTickets: g.max_tickets, fullHouses: g.full_houses, canJoin: !g.closed_at && (g.status === "open" || (g.status === "live" && !calls.length)), closed: !!g.closed_at,
    totalTickets: players.reduce((a, p) => a + p.n, 0),
    prizes: prizeList(g).map(p => {
      const def = prizeOf(p.key);
      const w = wins.filter(x => x.prize === p.key && x.place === p.place);
      return { key: p.key, place: p.place, name: p.key === "fullhouse" && g.full_houses === 2 ? `${p.place === 1 ? "1st" : "2nd"} full house` : def.name, alt: def.alt || null, how: def.how, rows: def.rows || null, cols: def.cols || null, count: def.count || null,
        winners: w.map(x => ({ name: nameOf(x.user_id), isMe: String(x.user_id) === String(me.id), ticket: x.ticket_id, ball: x.seq })) };
    }),
    calls: shown.map(c => ({ seq: c.seq, num: c.num })), last: shown.length ? shown[shown.length - 1].num : null,
    turning: pending ? { seq: pending.seq, inMs: Math.max(0, Date.parse(pending.shown_at) - now) } : null,
    // How many balls have come out of the cage (the call number), and whether one is being read out in the room.
    rolled, readingOut: room && !isCaller && all.some(c => c.held && Date.parse(c.shown_at) <= now),
    players: players.map(p => ({ ...(room && isCaller ? { id: String(p.id) } : {}), name: firstName(p.name) || p.email.split("@")[0], tickets: p.n, isMe: String(p.id) === String(me.id) })),
    tickets: mine.map(t => ({ id: t.id, n: t.n, cells: t.cells, cancelled: gone.has(String(t.id)) })), spotlight,
    draw, drawMs: DRAW_MS, entries: players.reduce((a, p) => a + p.n, 0) - gone.size,
    endedAt: over ? g.ended_at : null, serverNow: now
  };
}
async function callerName(id) {
  const u = (await sql`SELECT name, email FROM users WHERE id = ${id}`)[0];
  return u ? (firstName(u.name) || u.email.split("@")[0]) : "The caller";
}
