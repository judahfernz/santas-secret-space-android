import { sql, firstName } from "./db";
import { randomInt } from "./secure";
import { N, RACK, checkPlay, fullBag, shuffle, rackValue } from "./wordtilesRules";

// Word Tiles (20 Dec 2026, Judah): the classic crossword tile game as a live game for a group, 2 to 4 players.
// The person who opens a table is the host: people sit down, the host starts, and late joiners ask the host to let
// them in (like the card tables). The server keeps the bag and everyone's tiles: a phone only ever gets its own rack.
// Every word is checked against the ENABLE word list (public domain, lib/data/wordlist.js). New tables only; every
// move is kept in wt_moves and every other change in wt_log.
export const MAX_PLAYERS = 4;
export const TIMERS = [0, 2, 3, 5, 10];   // minutes a turn may take (0 = no limit); over it, the turn passes

let words;
async function isWordFn() {
  if (!words) words = import("./data/wordlist.js").then(m => new Set(m.default.split("\n")));
  const s = await words;
  return w => s.has(w);
}

let ready;
export function ensureWordTiles() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS wt_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      host_id uuid REFERENCES users(id) ON DELETE SET NULL,
      status text NOT NULL DEFAULT 'open',
      timer int NOT NULL DEFAULT 0,
      state jsonb,
      v int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid,
      end_reason text
    )`;
    await sql`CREATE INDEX IF NOT EXISTS wt_games_group ON wt_games (group_id, created_at DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS wt_seats (
      game_id uuid NOT NULL REFERENCES wt_games(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seat int NOT NULL,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (game_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS wt_requests (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      user_id uuid NOT NULL,
      status text NOT NULL DEFAULT 'waiting',
      at timestamptz NOT NULL DEFAULT now(),
      decided_by uuid,
      decided_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS wt_moves (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      n int NOT NULL,
      user_id uuid,
      kind text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      score int NOT NULL DEFAULT 0,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS wt_log (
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
export const wlog = (gameId, userId, action, detail = {}) =>
  sql`INSERT INTO wt_log (game_id, user_id, action, detail) VALUES (${gameId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export async function currentGame(groupId) {
  return (await sql`SELECT * FROM wt_games WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isOpen = g => !!g && g.status !== "over";
const nameOf = r => firstName(r.name) || String(r.email).split("@")[0];
async function seated(game) {
  return (await sql`SELECT s.*, u.name, u.email FROM wt_seats s JOIN users u ON u.id = s.user_id WHERE s.game_id = ${game.id} AND s.left_at IS NULL ORDER BY s.seat`)
    .map(r => ({ id: String(r.user_id), name: nameOf(r) }));
}

export async function createGame(group, me, o = {}) {
  const timer = TIMERS.includes(Number(o.timer)) ? Number(o.timer) : 0;
  const g = (await sql`INSERT INTO wt_games (group_id, name, host_id, timer) VALUES (${group.id}, ${String(o.name || "Word Tiles").slice(0, 60)}, ${me.id}, ${timer}) RETURNING *`)[0];
  await wlog(g.id, me.id, "created", { timer, hostPlays: o.hostPlays !== false });
  if (o.hostPlays !== false) await seatUser(g, me.id, me.id);
  return g;
}

async function seatUser(game, userId, byId) {
  const had = (await sql`SELECT * FROM wt_seats WHERE game_id = ${game.id} AND user_id = ${userId}`)[0];
  if (had && !had.left_at) return { ok: true };
  const n = (await sql`SELECT count(*)::int AS n FROM wt_seats WHERE game_id = ${game.id} AND left_at IS NULL`)[0].n;
  if (n >= MAX_PLAYERS) return { error: `Word Tiles is for 2 to ${MAX_PLAYERS} players, and the table is full.` };
  if (had) await sql`UPDATE wt_seats SET left_at = NULL WHERE game_id = ${game.id} AND user_id = ${userId}`;
  else {
    const seat = (await sql`SELECT COALESCE(max(seat), 0) + 1 AS s FROM wt_seats WHERE game_id = ${game.id}`)[0].s;
    await sql`INSERT INTO wt_seats (game_id, user_id, seat) VALUES (${game.id}, ${userId}, ${seat})`;
  }
  await wlog(game.id, userId, had ? "rejoined" : "joined", { by: byId });
  return { ok: true };
}

// Before the start anyone sits straight down; after it, the host lets late joiners in (they get 7 tiles and go last).
export async function join(game, me) {
  const had = (await sql`SELECT left_at FROM wt_seats WHERE game_id = ${game.id} AND user_id = ${me.id}`)[0];
  if (had && !had.left_at) return { ok: true };
  if (game.status === "open") return seatUser(game, me.id, me.id);
  const w = (await sql`SELECT id FROM wt_requests WHERE game_id = ${game.id} AND user_id = ${me.id} AND status = 'waiting'`)[0];
  if (!w) { await sql`INSERT INTO wt_requests (game_id, user_id) VALUES (${game.id}, ${me.id})`; await wlog(game.id, me.id, "asked-to-join", {}); }
  return { ok: true, waiting: true, fresh: !w };
}
export async function cancelAsk(game, me) {
  await sql`UPDATE wt_requests SET status = 'cancelled', decided_at = now() WHERE game_id = ${game.id} AND user_id = ${me.id} AND status = 'waiting'`;
  return { ok: true };
}
export async function answerAsk(game, me, userId, yes) {
  const w = (await sql`SELECT id FROM wt_requests WHERE game_id = ${game.id} AND user_id = ${userId} AND status = 'waiting'`)[0];
  if (!w) return { error: "They’re not waiting any more." };
  if (yes) {
    if (game.status === "live") {
      const s = game.state;
      if (s.order.length >= MAX_PLAYERS) return { error: `There are already ${MAX_PLAYERS} players.` };
      if (s.bag.length < RACK) return { error: "There aren’t enough tiles left in the bag for a new player." };
      const r = await mutate(game, x => { x.order.push(String(userId)); x.racks[userId] = x.bag.splice(-RACK); x.scores[userId] = 0; return x; });
      if (r.error) return r;
    }
    const r = await seatUser(game, userId, me.id); if (r.error) return r;
  }
  await sql`UPDATE wt_requests SET status = ${yes ? "accepted" : "declined"}, decided_by = ${me.id}, decided_at = now() WHERE id = ${w.id}`;
  await wlog(game.id, me.id, yes ? "let-in" : "turned-down", { user: String(userId) });
  return { ok: true };
}

// Change the game's state, only if nobody else has moved in the meantime.
async function mutate(game, fn) {
  const fresh = (await sql`SELECT * FROM wt_games WHERE id = ${game.id}`)[0];
  if (!fresh || fresh.status !== "live") return { error: "The game isn’t on." };
  const s = fn(structuredClone(fresh.state));
  if (!s || s.error) return s || { error: "That didn’t work." };
  const r = await sql`UPDATE wt_games SET state = ${JSON.stringify(s)}::jsonb, v = v + 1 WHERE id = ${game.id} AND v = ${fresh.v} RETURNING *`;
  if (!r.length) return { error: "Someone moved at the same moment. Try again." };
  Object.assign(game, r[0]);
  return { ok: true, state: s };
}

export async function start(game, me) {
  if (game.status !== "open") return { error: "The game has already started." };
  const ps = await seated(game);
  if (ps.length < 2) return { error: "Word Tiles needs at least 2 players." };
  const rand = n => randomInt(n);
  const bag = shuffle(fullBag(), rand);
  const order = shuffle(ps.map(p => p.id), rand);   // who goes first is picked at random
  const racks = {}, scores = {};
  for (const id of order) { racks[id] = bag.splice(-RACK); scores[id] = 0; }
  const state = { board: Array(N * N).fill(""), bag, racks, scores, order, gone: [], turn: 0, n: 0, scoreless: 0, turnAt: Date.now(), last: null, done: false };
  const r = await sql`UPDATE wt_games SET status = 'live', state = ${JSON.stringify(state)}::jsonb, started_at = now(), v = v + 1 WHERE id = ${game.id} AND status = 'open' RETURNING *`;
  if (!r.length) return { error: "The game has already started." };
  Object.assign(game, r[0]);
  await wlog(game.id, me.id, "started", { players: order });
  return { ok: true };
}

const active = s => s.order.filter(id => !s.gone.includes(id));
function nextTurn(s) {
  const n = s.order.length;
  for (let k = 1; k <= n; k++) { const j = (s.turn + k) % n; if (!s.gone.includes(s.order[j])) { s.turn = j; break; } }
  s.turnAt = Date.now();
  return s;
}
// End of the game. "out": someone used their last tile with the bag empty, so they get everyone else's leftover
// tiles and the others lose them. "stalled" (six scoreless turns in a row): everyone loses their own leftovers.
function finishState(s, reason, outId = null) {
  s.done = true; s.endReason = reason; s.final = {};
  if (reason === "out" || reason === "stalled") {
    let got = 0;
    for (const id of active(s)) {
      if (id === outId) continue;
      const v = rackValue(s.racks[id] || []);
      s.scores[id] -= v; s.final[id] = -v; got += v;
    }
    if (outId) { s.scores[outId] += got; s.final[outId] = got; }
  }
  return s;
}
async function closeIfDone(game, by) {
  if (!game.state || !game.state.done) return;
  await sql`UPDATE wt_games SET status = 'over', ended_at = now(), ended_by = ${by}, end_reason = ${game.state.endReason} WHERE id = ${game.id} AND status = 'live'`;
  game.status = "over";
  await wlog(game.id, by, "ended", { reason: game.state.endReason, scores: game.state.scores, final: game.state.final });
}
async function record(game, s, userId, kind, detail, score) {
  await sql`INSERT INTO wt_moves (game_id, n, user_id, kind, detail, score) VALUES (${game.id}, ${s.n}, ${userId}, ${kind}, ${JSON.stringify(detail)}::jsonb, ${score})`.catch(() => {});
}
const isTurn = (s, id) => !s.done && s.order[s.turn] === String(id);

export async function play(game, me, tiles) {
  const isWord = await isWordFn();
  let out = null;
  const r = await mutate(game, s => {
    if (!isTurn(s, me.id)) return { error: "It’s not your turn." };
    const id = String(me.id);
    const c = checkPlay(s.board, s.racks[id], tiles, isWord);
    if (c.error) return { error: c.error };
    s.board = c.board;
    s.racks[id] = c.rest;
    const draw = Math.min(RACK - c.rest.length, s.bag.length);
    if (draw) s.racks[id] = [...c.rest, ...s.bag.splice(-draw)];
    s.scores[id] += c.score;
    s.n += 1;
    s.scoreless = c.score > 0 ? 0 : s.scoreless + 1;
    s.last = { by: id, kind: "play", score: c.score, bingo: c.bingo, words: c.words.map(w => ({ w: w.w, score: w.score })), cells: tiles.map(t => Number(t.i)), n: s.n };
    out = s.last;
    if (!s.racks[id].length && !s.bag.length) return finishState(s, "out", id);
    if (s.scoreless >= 6) return finishState(s, "stalled");
    return nextTurn(s);
  });
  if (r.error) return r;
  await record(game, r.state, me.id, "play", { tiles, words: out.words, bingo: out.bingo }, out.score);
  await closeIfDone(game, me.id);
  return { ok: true, last: out };
}

export async function exchange(game, me, letters) {
  const give = (Array.isArray(letters) ? letters : []).map(l => String(l).toUpperCase()).filter(l => /^[A-Z?]$/.test(l));
  const r = await mutate(game, s => {
    if (!isTurn(s, me.id)) return { error: "It’s not your turn." };
    if (!give.length) return { error: "Pick the tiles you want to swap." };
    if (s.bag.length < RACK) return { error: "You can only swap tiles while there are at least 7 in the bag." };
    const id = String(me.id), rack = [...s.racks[id]];
    for (const l of give) { const k = rack.indexOf(l); if (k < 0) return { error: "You don’t have those tiles." }; rack.splice(k, 1); }
    const drawn = s.bag.splice(-give.length);   // draw first, then put yours back, as the rules say
    s.bag = shuffle([...s.bag, ...give], n => randomInt(n));
    s.racks[id] = [...rack, ...drawn];
    s.n += 1; s.scoreless += 1;
    s.last = { by: id, kind: "exchange", count: give.length, score: 0, n: s.n };
    if (s.scoreless >= 6) return finishState(s, "stalled");
    return nextTurn(s);
  });
  if (r.error) return r;
  await record(game, r.state, me.id, "exchange", { count: give.length }, 0);
  await closeIfDone(game, me.id);
  return { ok: true };
}

// A pass: by the player, by the host for someone who's away ("skip"), or by the turn timer.
export async function pass(game, me, why = "pass") {
  let who = null;
  const r = await mutate(game, s => {
    who = s.order[s.turn];
    if (why === "pass" && !isTurn(s, me && me.id)) return { error: "It’s not your turn." };
    if (s.done) return { error: "The game is over." };
    s.n += 1; s.scoreless += 1;
    s.last = { by: who, kind: why, score: 0, n: s.n };
    if (s.scoreless >= 6) return finishState(s, "stalled");
    return nextTurn(s);
  });
  if (r.error) return r;
  await record(game, r.state, who, why, { by: me ? String(me.id) : null }, 0);
  await closeIfDone(game, me ? me.id : null);
  return { ok: true };
}
export async function checkTimer(game) {
  if (game.status !== "live" || !game.timer || !game.state || game.state.done) return;
  if (Date.now() - Number(game.state.turnAt || 0) < game.timer * 60e3) return;
  const r = await pass(game, null, "timed-out");
  if (r.ok) await wlog(game.id, null, "timed-out", { minutes: game.timer });
}

// Leaving (or being removed by the host): your tiles go back in the bag and your score stays on the results.
export async function leave(game, me, userId = me.id, by = me.id) {
  userId = String(userId);
  if (game.status === "live") {
    const r = await mutate(game, s => {
      if (!s.order.includes(userId) || s.gone.includes(userId)) return s;
      const wasTurn = s.order[s.turn] === userId;
      s.bag = shuffle([...s.bag, ...(s.racks[userId] || [])], n => randomInt(n));
      s.racks[userId] = []; s.gone.push(userId);
      if (active(s).length < 2) { s.done = true; s.endReason = "left"; s.final = {}; return s; }
      return wasTurn ? nextTurn(s) : s;
    });
    if (r.error) return r;
  }
  await sql`UPDATE wt_seats SET left_at = now() WHERE game_id = ${game.id} AND user_id = ${userId}`;
  await wlog(game.id, by, userId === String(by) ? "left" : "removed", { user: userId });
  await closeIfDone(game, by);
  return { ok: true };
}

export async function finish(game, me) {
  if (game.status === "open") {
    await sql`UPDATE wt_games SET status = 'over', ended_at = now(), ended_by = ${me.id}, end_reason = 'cancelled' WHERE id = ${game.id}`;
    await wlog(game.id, me.id, "cancelled", {});
    return { ok: true };
  }
  const r = await mutate(game, s => { s.done = true; s.endReason = "ended"; s.final = {}; return s; });
  if (r.error) return r;
  await closeIfDone(game, me.id);
  return { ok: true };
}

// What one person sees. Only their own rack; the bag is a count. A watcher (or anyone not playing) sees no rack.
export async function gameView(group, me, game) {
  await checkTimer(game);
  const myId = String(me.id);
  const people = await seated(game);
  const s = game.state;
  const names = Object.fromEntries(people.map(p => [p.id, p.name]));
  const missing = s ? s.order.filter(id => !names[id]) : [];
  if (missing.length) for (const u of await sql`SELECT id, name, email FROM users WHERE id = ANY(${missing})`) names[String(u.id)] = nameOf(u);
  const isHost = String(game.host_id) === myId;
  const hostRow = (await sql`SELECT name, email FROM users WHERE id = ${game.host_id}`)[0];
  const requests = isHost ? (await sql`SELECT r.user_id, u.name, u.email FROM wt_requests r JOIN users u ON u.id = r.user_id WHERE r.game_id = ${game.id} AND r.status = 'waiting' ORDER BY r.at`).map(r => ({ id: String(r.user_id), name: nameOf(r) })) : [];
  const myAsk = !!(await sql`SELECT 1 FROM wt_requests WHERE game_id = ${game.id} AND user_id = ${me.id} AND status = 'waiting'`)[0];
  const moves = s ? (await sql`SELECT n, user_id, kind, detail, score, at FROM wt_moves WHERE game_id = ${game.id} ORDER BY n DESC LIMIT 40`).map(m => ({
    n: m.n, by: String(m.user_id || ""), name: names[String(m.user_id)] || "Someone", kind: m.kind, score: m.score,
    words: (m.detail && m.detail.words) || [], bingo: !!(m.detail && m.detail.bingo), count: (m.detail && m.detail.count) || 0 })) : [];
  const over = game.status === "over";
  const view = {
    id: String(game.id), name: game.name, status: game.status, timer: game.timer, isHost, hostName: hostRow ? nameOf(hostRow) : "The host",
    seated: people.some(p => p.id === myId), waiting: people.map(p => ({ ...p, me: p.id === myId })), requests, myAsk, max: MAX_PLAYERS,
    endReason: game.end_reason || (s && s.endReason) || null, moves
  };
  if (s) {
    const playing = s.order.includes(myId) && !s.gone.includes(myId);
    view.board = s.board;
    view.bag = s.bag.length;
    view.turn = s.done ? null : s.order[s.turn];
    view.turnAt = s.turnAt;
    view.myTurn = !s.done && s.order[s.turn] === myId;
    view.rack = playing ? s.racks[myId] : null;
    view.last = s.last ? { ...s.last, name: names[s.last.by] || "Someone" } : null;
    view.scoreless = s.scoreless;
    view.players = s.order.map(id => ({ id, name: names[id] || "Someone", score: s.scores[id] || 0, tiles: (s.racks[id] || []).length, me: id === myId, gone: s.gone.includes(id),
      final: s.final ? s.final[id] || 0 : 0, left: over ? s.racks[id] || [] : undefined }));
    if (over) view.standings = [...view.players].sort((a, b) => b.score - a.score);
  }
  return view;
}
