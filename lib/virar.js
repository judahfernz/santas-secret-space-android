import { sql, firstName } from "./db";
import { randomInt } from "./secure";
import { MIN_PLAYERS, MAX_PLAYERS, ROUND_CHOICES, deckFor, newRound, makeCall, pickTrump, playCard, autoMove, legalCards, blockedCall } from "./virarRules";

// Virar (27 Dec 2026, Judah): the family's calling card game as a live game for a group, 3 to 10 players. The rules
// are in lib/virarRules.js. The person who opens a table is the host: people sit down, the host starts, and late
// joiners ask the host to let them in (they're dealt in from the next round). The server keeps every hand: a phone
// only ever gets its own cards. New tables only; every call and card is kept in vr_moves, other changes in vr_log.
let ready;
export function ensureVirar() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS vr_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      host_id uuid REFERENCES users(id) ON DELETE SET NULL,
      status text NOT NULL DEFAULT 'open',
      rounds int NOT NULL DEFAULT 0,
      state jsonb,
      v int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid,
      end_reason text
    )`;
    await sql`CREATE INDEX IF NOT EXISTS vr_games_group ON vr_games (group_id, created_at DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS vr_seats (
      game_id uuid NOT NULL REFERENCES vr_games(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seat int NOT NULL,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (game_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS vr_requests (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      user_id uuid NOT NULL,
      status text NOT NULL DEFAULT 'waiting',
      at timestamptz NOT NULL DEFAULT now(),
      decided_by uuid,
      decided_at timestamptz
    )`;
    await sql`CREATE TABLE IF NOT EXISTS vr_moves (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL,
      round int NOT NULL,
      user_id uuid,
      kind text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS vr_log (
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
export const vlog = (gameId, userId, action, detail = {}) =>
  sql`INSERT INTO vr_log (game_id, user_id, action, detail) VALUES (${gameId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export async function currentGame(groupId) {
  return (await sql`SELECT * FROM vr_games WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isOpen = g => !!g && g.status !== "over";
const nameOf = r => firstName(r.name) || String(r.email).split("@")[0];
async function seated(game) {
  return (await sql`SELECT s.seat, s.user_id, u.name, u.email FROM vr_seats s JOIN users u ON u.id = s.user_id WHERE s.game_id = ${game.id} AND s.left_at IS NULL ORDER BY s.seat`)
    .map(r => ({ id: String(r.user_id), seat: r.seat, name: nameOf(r) }));
}

export async function createGame(group, me, o = {}) {
  const rounds = ROUND_CHOICES.includes(Number(o.rounds)) ? Number(o.rounds) : 0;
  const g = (await sql`INSERT INTO vr_games (group_id, name, host_id, rounds) VALUES (${group.id}, ${String(o.name || "Virar Fast").slice(0, 60)}, ${me.id}, ${rounds}) RETURNING *`)[0];
  await vlog(g.id, me.id, "created", { rounds, hostPlays: o.hostPlays !== false });
  if (o.hostPlays !== false) await seatUser(g, me.id, me.id);
  return g;
}

async function seatUser(game, userId, byId) {
  const had = (await sql`SELECT * FROM vr_seats WHERE game_id = ${game.id} AND user_id = ${userId}`)[0];
  if (had && !had.left_at) return { ok: true };
  const n = (await sql`SELECT count(*)::int AS n FROM vr_seats WHERE game_id = ${game.id} AND left_at IS NULL`)[0].n;
  if (n >= MAX_PLAYERS) return { error: `Virar is for ${MIN_PLAYERS} to ${MAX_PLAYERS} players, and the table is full.` };
  if (had) await sql`UPDATE vr_seats SET left_at = NULL WHERE game_id = ${game.id} AND user_id = ${userId}`;
  else {
    const seat = (await sql`SELECT COALESCE(max(seat), 0) + 1 AS s FROM vr_seats WHERE game_id = ${game.id}`)[0].s;
    await sql`INSERT INTO vr_seats (game_id, user_id, seat) VALUES (${game.id}, ${userId}, ${seat})`;
  }
  await vlog(game.id, userId, had ? "rejoined" : "joined", { by: byId });
  return { ok: true };
}

// Before the start anyone sits straight down; after it, the host lets people in and they play from the next round.
export async function join(game, me) {
  const had = (await sql`SELECT left_at FROM vr_seats WHERE game_id = ${game.id} AND user_id = ${me.id}`)[0];
  if (had && !had.left_at) return { ok: true };
  if (game.status === "open" || String(game.host_id) === String(me.id)) return seatUser(game, me.id, me.id);
  const w = (await sql`SELECT id FROM vr_requests WHERE game_id = ${game.id} AND user_id = ${me.id} AND status = 'waiting'`)[0];
  if (!w) { await sql`INSERT INTO vr_requests (game_id, user_id) VALUES (${game.id}, ${me.id})`; await vlog(game.id, me.id, "asked-to-join", {}); }
  return { ok: true, fresh: !w };
}
export async function cancelAsk(game, me) {
  await sql`UPDATE vr_requests SET status = 'cancelled', decided_at = now() WHERE game_id = ${game.id} AND user_id = ${me.id} AND status = 'waiting'`;
  return { ok: true };
}
export async function answerAsk(game, me, userId, yes) {
  const w = (await sql`SELECT id FROM vr_requests WHERE game_id = ${game.id} AND user_id::text = ${userId} AND status = 'waiting'`)[0];
  if (!w) return { error: "They’re not waiting any more." };
  if (yes) { const r = await seatUser(game, userId, me.id); if (r.error) return r; }
  await sql`UPDATE vr_requests SET status = ${yes ? "accepted" : "declined"}, decided_by = ${me.id}, decided_at = now() WHERE id = ${w.id}`;
  await vlog(game.id, me.id, yes ? "let-in" : "turned-down", { user: userId });
  return { ok: true };
}

// ---------- Playing ----------
// Change the game's state, only if nobody else has moved in the meantime. fn may add to moves, which are then kept.
async function mutate(game, fn) {
  const fresh = (await sql`SELECT * FROM vr_games WHERE id = ${game.id}`)[0];
  if (!fresh || fresh.status !== "live") return { error: "The game isn’t on." };
  const moves = [], before = fresh.state.cur;
  const s = fn(structuredClone(fresh.state), moves);
  if (!s || s.error) return s || { error: "That didn’t work." };
  // Anyone who has left is played for, so the round can finish for everyone else.
  while (s.cur && s.cur.turn && s.cur.gone.includes(s.cur.turn)) auto(s.cur, moves, "left");
  const scored = s.cur && s.cur.phase === "scored" && !(before && before.round === s.cur.round && before.phase === "scored");
  if (scored) bank(s);
  const r = await sql`UPDATE vr_games SET state = ${JSON.stringify(s)}::jsonb, v = v + 1 WHERE id = ${game.id} AND v = ${fresh.v} AND status = 'live' RETURNING *`;
  if (!r.length) return { error: "Someone moved at the same moment. Try again." };
  Object.assign(game, r[0]);
  for (const m of moves) await sql`INSERT INTO vr_moves (game_id, round, user_id, kind, detail) VALUES (${game.id}, ${s.cur.round}, ${m.by}, ${m.kind}, ${JSON.stringify(m.detail)}::jsonb)`.catch(() => {});
  if (scored && game.rounds && s.history.length >= game.rounds) await close(game, null, "finished");
  return { ok: true };
}
function auto(cur, moves, why) {
  const by = cur.turn, phase = cur.phase, was = cur.hands[by];
  autoMove(cur);
  moves.push({ by, kind: phase, detail: { why, ...(phase === "call" ? { n: cur.calls[by] } : phase === "trump" ? { suit: cur.trump || "none" } : { c: was.find(c => !cur.hands[by].includes(c)) }) } });
}
// Add a finished round to the scorecard.
function bank(s) {
  const c = s.cur;
  for (const id of c.order) s.totals[id] = (s.totals[id] || 0) + c.points[id];
  s.history.push({ n: c.round, cards: c.cards, trump: c.trump, rows: Object.fromEntries(c.order.map(id => [id, { call: c.calls[id], made: c.made[id], pts: c.points[id] }])) });
}

function shuffled(deck) {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) { const j = randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
// Deal a round to everyone sitting down now. The deal moves one seat round each time.
function dealRound(game, s, people) {
  const order = people.map(p => p.id);
  const next = s.dealerSeat == null ? people[randomInt(people.length)] : people.find(p => p.seat > s.dealerSeat) || people[0];
  const { cards, removed, deck } = deckFor(order.length);
  s.dealerSeat = next.seat;
  s.cur = newRound({ order, dealer: next.id, round: s.history.length + 1, deck: shuffled(deck), cards, removed });
  for (const id of order) if (s.totals[id] == null) s.totals[id] = 0;
  return s;
}
const enough = people => people.length < MIN_PLAYERS ? { error: `Virar needs at least ${MIN_PLAYERS} players.` } : null;

export async function start(game, me) {
  if (game.status !== "open") return { error: "The game has already started." };
  const people = await seated(game), few = enough(people);
  if (few) return few;
  const s = dealRound(game, { totals: {}, history: [], dealerSeat: null, cur: null }, people);
  const r = await sql`UPDATE vr_games SET status = 'live', state = ${JSON.stringify(s)}::jsonb, started_at = now(), v = v + 1 WHERE id = ${game.id} AND status = 'open' RETURNING *`;
  if (!r.length) return { error: "The game has already started." };
  Object.assign(game, r[0]);
  await vlog(game.id, me.id, "started", { players: s.cur.order });
  return { ok: true };
}
export async function deal(game, me) {
  const people = await seated(game), few = enough(people);
  if (few) return few;
  const r = await mutate(game, s => s.cur.phase !== "scored" ? { error: "Finish this round first." } : dealRound(game, s, people));
  if (r.ok) await vlog(game.id, me.id, "dealt", { round: game.state.cur.round, players: game.state.cur.order });
  return r;
}
const step = (s, r) => r.error ? r : s;
export const call = (game, me, n) => mutate(game, (s, moves) => {
  moves.push({ by: String(me.id), kind: "call", detail: { n } });
  return step(s, makeCall(s.cur, String(me.id), n));
});
export const trump = (game, me, suit) => mutate(game, (s, moves) => {
  moves.push({ by: String(me.id), kind: "trump", detail: { suit } });
  return step(s, pickTrump(s.cur, String(me.id), suit));
});
export const play = (game, me, c) => mutate(game, (s, moves) => {
  moves.push({ by: String(me.id), kind: "play", detail: { c } });
  return step(s, playCard(s.cur, String(me.id), c));
});
// The host moves for someone who's away. userId is who the host saw, so a slow tap never plays for the next person.
export const playFor = (game, me, userId) => mutate(game, (s, moves) => {
  if (!s.cur.turn || s.cur.turn !== userId) return { error: "They’ve already had their turn." };
  auto(s.cur, moves, "host");
  return s;
});

// Leaving (or being removed by the host): the rest of this round is played for them and their score stays on the card.
// If the host leaves, the next person round the table takes over.
export async function leave(game, me, userId = String(me.id)) {
  const people = await seated(game);
  if (!people.some(p => p.id === userId)) return { error: "They’re not at the table." };
  if (game.status === "live") {
    const r = await mutate(game, s => { if (s.cur.order.includes(userId) && !s.cur.gone.includes(userId)) s.cur.gone.push(userId); return s; });
    if (r.error) return r;
  }
  await sql`UPDATE vr_seats SET left_at = now() WHERE game_id = ${game.id} AND user_id = ${userId}`;
  await vlog(game.id, me.id, userId === String(me.id) ? "left" : "removed", { user: userId });
  const rest = people.filter(p => p.id !== userId);
  if (game.status === "live" && rest.length < 2) return close(game, me.id, "left");
  if (userId === String(game.host_id) && rest.length && game.status !== "over") {
    await sql`UPDATE vr_games SET host_id = ${rest[0].id} WHERE id = ${game.id}`;
    await vlog(game.id, me.id, "host-changed", { to: rest[0].id });
  }
  return { ok: true };
}

async function close(game, by, reason) {
  const r = await sql`UPDATE vr_games SET status = 'over', ended_at = now(), ended_by = ${by}, end_reason = ${reason} WHERE id = ${game.id} AND status <> 'over' RETURNING *`;
  if (r.length) { Object.assign(game, r[0]); await vlog(game.id, by, "ended", { reason, totals: game.state ? game.state.totals : null }); }
  return { ok: true };
}
// Ending part-way through a round: that round doesn't count.
export const finish = (game, me) => close(game, me.id, game.status === "open" ? "cancelled" : "ended");

// What one person sees. Only their own cards; a watcher (or anyone not playing) sees no hand.
export async function gameView(me, game) {
  const myId = String(me.id), s = game.state, cur = s && s.cur;
  const people = await seated(game);
  const names = Object.fromEntries(people.map(p => [p.id, p.name]));
  const missing = [...new Set([...Object.keys((s && s.totals) || {}), String(game.host_id || "")])].filter(id => id && !names[id]);
  if (missing.length) for (const u of await sql`SELECT id, name, email FROM users WHERE id = ANY(${missing})`) names[String(u.id)] = nameOf(u);
  const isHost = String(game.host_id) === myId;
  const asks = await sql`SELECT r.user_id, u.name, u.email FROM vr_requests r JOIN users u ON u.id = r.user_id WHERE r.game_id = ${game.id} AND r.status = 'waiting' ORDER BY r.at`;
  const name = id => names[id] || "Someone";
  const view = {
    id: String(game.id), name: game.name, status: game.status, rounds: game.rounds, isHost, hostName: game.host_id ? name(String(game.host_id)) : "The host",
    seated: people.some(p => p.id === myId), people: people.map(p => ({ id: p.id, name: p.name, me: p.id === myId })), min: MIN_PLAYERS, max: MAX_PLAYERS,
    requests: isHost ? asks.map(r => ({ id: String(r.user_id), name: nameOf(r) })) : [], myAsk: asks.some(r => String(r.user_id) === myId), endReason: game.end_reason || null
  };
  if (!s) return view;
  view.players = Object.keys(s.totals).map(id => ({ id, name: name(id), total: s.totals[id], me: id === myId, here: people.some(p => p.id === id) }));
  view.history = s.history;
  const mine = cur.order.includes(myId) && !cur.gone.includes(myId);
  const myTurn = mine && cur.turn === myId && game.status === "live";
  view.cur = {
    round: cur.round, cards: cur.cards, removed: cur.removed, trump: cur.trump, picker: cur.picker, phase: cur.phase, dealer: cur.dealer, turn: game.status === "live" ? cur.turn : null,
    seats: cur.order.map(id => ({ id, name: name(id), me: id === myId, call: cur.calls[id] ?? null, made: cur.made[id], left: cur.hands[id].length, gone: cur.gone.includes(id), total: s.totals[id] || 0, pts: cur.points ? cur.points[id] : null })),
    trick: cur.trick, last: cur.last, tricks: cur.tricks, called: Object.values(cur.calls).reduce((a, b) => a + b, 0),
    hand: mine ? cur.hands[myId] : null, myTurn,
    legal: myTurn && cur.phase === "play" ? legalCards(cur.hands[myId], cur.trick) : [],
    blocked: myTurn && cur.phase === "call" ? blockedCall(cur.calls, cur.order.length, cur.cards) : null
  };
  // Between rounds, the host or the person whose deal it is next can deal.
  if (cur.phase === "scored" && game.status === "live" && people.length) {
    const next = people.find(p => p.seat > s.dealerSeat) || people[0];
    view.nextDealer = { id: next.id, name: next.name, me: next.id === myId };
    view.canDeal = isHost || next.id === myId;
  }
  return view;
}
