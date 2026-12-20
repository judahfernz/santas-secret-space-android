import { sql, firstName } from "./db";
import { holdemNew, holdemAct, holdemLegal, bjNew, bjAct, bjLegal, bjValue, skipTurn, sidePots, bestHand } from "./cardsEngine";
import { rouletteNew, rouletteBet, rouletteUndo, rouletteClear, rouletteSpin, rouletteRefund, colorOf, spotOf } from "./rouletteEngine";
import { randomInt } from "./secure";

// Live card tables (9 Dec 2026): Texas Hold'em and Blackjack for a group, on everyone's phones.
// The person who opens a table is the dealer: they start it, deal every hand, can skip someone who's away, give
// chips, and end the game. They can also play (ticked by default). Everyone starts with the same number of chips,
// chosen when the table is opened. Chips are for fun only: they can't be bought or cashed in.
// Rules are in lib/cardsEngine.js. New tables only; every hand, move and chip change is kept.

export const GAMES = {
  holdem: { name: "Texas Hold’em", emoji: "♠️", path: "poker" },
  blackjack: { name: "Blackjack", emoji: "🃏", path: "blackjack" },
  // 15 Dec 2026: Roulette (one zero) at the same tables: the dealer opens the betting and spins; everyone bets from their phone.
  roulette: { name: "Roulette", emoji: "🎡", path: "roulette" }
};
const usesBets = game => game === "blackjack" || game === "roulette";
export const START_CHIPS = [500, 1000, 2500, 5000, 10000];
// Chip values, each with its own Christmas decoration (drawn in app/g/games/cards/Chip.js).
export const CHIP_VALUES = [1, 5, 25, 100, 500, 1000, 5000];

let ready;
export function ensureCardTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS card_tables (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      game text NOT NULL,
      name text NOT NULL,
      dealer_id uuid REFERENCES users(id) ON DELETE SET NULL,
      dealer_plays boolean NOT NULL DEFAULT true,
      start_chips int NOT NULL,
      sb int NOT NULL DEFAULT 0,
      bb int NOT NULL DEFAULT 0,
      min_bet int NOT NULL DEFAULT 0,
      max_bet int NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'open',
      hand_n int NOT NULL DEFAULT 0,
      button text,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid
    )`;
    await sql`CREATE INDEX IF NOT EXISTS card_tables_group ON card_tables (group_id, game, created_at DESC)`;
    await sql`CREATE TABLE IF NOT EXISTS card_seats (
      table_id uuid NOT NULL REFERENCES card_tables(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seat int NOT NULL,
      chips int NOT NULL,
      bet int NOT NULL DEFAULT 0,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (table_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS card_hands (
      id bigserial PRIMARY KEY,
      table_id uuid NOT NULL REFERENCES card_tables(id) ON DELETE CASCADE,
      n int NOT NULL,
      state jsonb NOT NULL,
      v int NOT NULL DEFAULT 0,
      started_at timestamptz NOT NULL DEFAULT now(),
      ended_at timestamptz,
      UNIQUE (table_id, n)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS card_actions (
      id bigserial PRIMARY KEY,
      hand_id bigint NOT NULL REFERENCES card_hands(id) ON DELETE CASCADE,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS card_chips (
      id bigserial PRIMARY KEY,
      table_id uuid NOT NULL REFERENCES card_tables(id) ON DELETE CASCADE,
      user_id uuid NOT NULL,
      delta int NOT NULL,
      reason text NOT NULL,
      by_user uuid,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS card_log (
      id bigserial PRIMARY KEY,
      table_id uuid,
      user_id uuid,
      action text NOT NULL,
      detail jsonb NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // 20 Dec 2026 (Judah): co-organizers (they get the organizer's tools) and sitting out (next hand, or until back).
    await sql`CREATE TABLE IF NOT EXISTS card_hosts (
      table_id uuid NOT NULL,
      user_id uuid NOT NULL,
      added_by uuid,
      at timestamptz NOT NULL DEFAULT now(),
      removed_at timestamptz,
      PRIMARY KEY (table_id, user_id)
    )`;
    await sql`ALTER TABLE card_seats ADD COLUMN IF NOT EXISTS sit_out text`;
    // 20 Dec 2026 (Judah): a player who runs out of chips can ask the dealer for a buy-in (the starting chips again).
    await sql`CREATE TABLE IF NOT EXISTS card_buyins (
      id bigserial PRIMARY KEY,
      table_id uuid NOT NULL,
      user_id uuid NOT NULL,
      amount int NOT NULL,
      status text NOT NULL DEFAULT 'waiting',
      at timestamptz NOT NULL DEFAULT now(),
      decided_by uuid,
      decided_at timestamptz
    )`;
    // 19 Dec 2026 (Judah): once the first hand is dealt, sitting down is a request the dealer lets in or turns down.
    await sql`CREATE TABLE IF NOT EXISTS card_seat_requests (
      id bigserial PRIMARY KEY,
      table_id uuid NOT NULL,
      user_id uuid NOT NULL,
      status text NOT NULL DEFAULT 'waiting',
      at timestamptz NOT NULL DEFAULT now(),
      decided_by uuid,
      decided_at timestamptz
    )`;
    // 19 Dec 2026 (Judah): after a Hold'em hand, anyone who folded or lost can choose to show their cards. One row per show.
    await sql`CREATE TABLE IF NOT EXISTS card_shows (
      id bigserial PRIMARY KEY,
      table_id uuid NOT NULL,
      hand_id bigint NOT NULL,
      user_id uuid NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (hand_id, user_id)
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export const clog = (tableId, userId, action, detail = {}) =>
  sql`INSERT INTO card_log (table_id, user_id, action, detail) VALUES (${tableId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export async function currentTable(groupId, game) {
  return (await sql`SELECT * FROM card_tables WHERE group_id = ${groupId} AND game = ${game} ORDER BY created_at DESC LIMIT 1`)[0] || null;
}
export const isOpen = t => !!t && t.status !== "over";
const lastHand = async t => (await sql`SELECT * FROM card_hands WHERE table_id = ${t.id} ORDER BY n DESC LIMIT 1`)[0] || null;
const inPlay = h => h && !h.state.done;

async function seats(t, all = false) {
  const rows = all
    ? await sql`SELECT s.*, u.name, u.email FROM card_seats s JOIN users u ON u.id = s.user_id WHERE s.table_id = ${t.id} ORDER BY s.seat`
    : await sql`SELECT s.*, u.name, u.email FROM card_seats s JOIN users u ON u.id = s.user_id WHERE s.table_id = ${t.id} AND s.left_at IS NULL ORDER BY s.seat`;
  return rows.map(r => ({ id: String(r.user_id), seat: r.seat, chips: r.chips, bet: r.bet, left: !!r.left_at, out: r.sit_out || null, name: firstName(r.name) || String(r.email).split("@")[0] }));
}

const clampInt = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export async function createTable(group, me, game, o) {
  const start = clampInt(o.startChips, 100, 100000, 1000);
  const bb = clampInt(o.bb, 2, Math.floor(start / 4), Math.max(2, Math.round(start / 100)));
  const sb = clampInt(o.sb, 1, bb, Math.max(1, Math.floor(bb / 2)));
  const minBet = clampInt(o.minBet, 1, start, Math.max(1, Math.round(start / 100)));
  const maxBet = clampInt(o.maxBet, minBet, start * 10, Math.max(minBet, Math.round(start / 4)));
  const plays = o.dealerPlays !== false;
  const t = (await sql`INSERT INTO card_tables (group_id, game, name, dealer_id, dealer_plays, start_chips, sb, bb, min_bet, max_bet)
    VALUES (${group.id}, ${game}, ${o.name || GAMES[game].name}, ${me.id}, ${plays}, ${start}, ${game === "holdem" ? sb : 0}, ${game === "holdem" ? bb : 0},
      ${usesBets(game) ? minBet : 0}, ${usesBets(game) ? maxBet : 0}) RETURNING *`)[0];
  await clog(t.id, me.id, "created", { game, start, sb, bb, minBet, maxBet, plays });
  if (plays) await join(t, me);
  return t;
}

export async function join(t, me) {
  const had = (await sql`SELECT * FROM card_seats WHERE table_id = ${t.id} AND user_id = ${me.id}`)[0];
  if (had && !had.left_at) return { ok: true };
  // 19 Dec 2026 (Judah): before the first hand anyone sits straight down; after it, the dealer says yes or no.
  if (t.hand_n > 0 && String(t.dealer_id) !== String(me.id)) {
    const w = (await sql`SELECT id FROM card_seat_requests WHERE table_id = ${t.id} AND user_id = ${me.id} AND status = 'waiting'`)[0];
    if (!w) { await sql`INSERT INTO card_seat_requests (table_id, user_id) VALUES (${t.id}, ${me.id})`; await clog(t.id, me.id, "asked-to-sit", {}); }
    return { ok: true, waiting: true, fresh: !w };
  }
  return seatUser(t, me.id, me.id, had);
}
async function seatUser(t, userId, byId, had) {
  if (had === undefined) had = (await sql`SELECT * FROM card_seats WHERE table_id = ${t.id} AND user_id = ${userId}`)[0];
  if (had && !had.left_at) return { ok: true };
  const n = (await sql`SELECT count(*)::int AS n FROM card_seats WHERE table_id = ${t.id} AND left_at IS NULL`)[0].n;
  const cap = t.game === "holdem" ? 9 : t.game === "roulette" ? 12 : 7;
  if (n >= cap) return { error: `This table is full (${cap} seats).` };
  if (had) { await sql`UPDATE card_seats SET left_at = NULL WHERE table_id = ${t.id} AND user_id = ${userId}`; await clog(t.id, userId, "rejoined", { chips: had.chips, by: byId }); return { ok: true }; }
  const seat = (await sql`SELECT COALESCE(max(seat), 0) + 1 AS s FROM card_seats WHERE table_id = ${t.id}`)[0].s;
  await sql`INSERT INTO card_seats (table_id, user_id, seat, chips, bet) VALUES (${t.id}, ${userId}, ${seat}, ${t.start_chips}, ${t.game === "blackjack" ? t.min_bet : 0})`;
  await sql`INSERT INTO card_chips (table_id, user_id, delta, reason, by_user) VALUES (${t.id}, ${userId}, ${t.start_chips}, 'starting chips', ${byId})`;
  await clog(t.id, userId, "joined", { seat, chips: t.start_chips, by: byId });
  return { ok: true };
}
// The dealer lets someone in, or not (19 Dec 2026).
export async function answerSeat(t, me, userId, yes) {
  const w = (await sql`SELECT id FROM card_seat_requests WHERE table_id = ${t.id} AND user_id = ${userId} AND status = 'waiting'`)[0];
  if (!w) return { error: "They’re not waiting any more." };
  if (yes) { const r = await seatUser(t, userId, me.id); if (r.error) return r; }
  await sql`UPDATE card_seat_requests SET status = ${yes ? "accepted" : "declined"}, decided_by = ${me.id}, decided_at = now() WHERE id = ${w.id}`;
  await clog(t.id, me.id, yes ? "let-in" : "turned-down", { user: userId });
  return { ok: true };
}
export async function cancelSeatAsk(t, me) {
  await sql`UPDATE card_seat_requests SET status = 'cancelled', decided_at = now() WHERE table_id = ${t.id} AND user_id = ${me.id} AND status = 'waiting'`;
  return { ok: true };
}

// Leaving during a hand folds (Hold'em) or stands (Blackjack). Chips are kept for coming back.
export async function leave(t, me) {
  const h = await lastHand(t);
  if (inPlay(h)) {
    await mutate(t, me, s => {
      if (s.game === "roulette") { const p = s.players.find(x => x.id === String(me.id)); if (p && p.bets.length) { p.stack = rouletteRefund(p); p.bets = []; p.order = []; } return s; }
      if (s.game === "holdem") {
        const p = s.players.find(x => x.id === String(me.id));
        if (!p || p.folded) return s;
        if (s.players[s.toAct] && s.players[s.toAct].id === p.id) return holdemAct(s, p.id, { type: "fold" });
        p.folded = true;
        const liveP = s.players.filter(x => !x.folded);
        if (liveP.length === 1) return foldWin(s);
        return s;
      }
      if (s.turn && s.players[s.turn.p].id === String(me.id)) {
        let x = s; while (!x.done && x.turn && x.players[x.turn.p].id === String(me.id)) { x = bjAct(x, String(me.id), "stand"); if (x.error) break; }
        return x;
      }
      const p = s.players.find(x => x.id === String(me.id)); if (p) p.hands.forEach(hh => { hh.done = true; });
      return s;
    }, "left");
  }
  await sql`UPDATE card_seats SET left_at = now() WHERE table_id = ${t.id} AND user_id = ${me.id}`;
  await clog(t.id, me.id, "left", {});
  return { ok: true };
}
// The last player in after someone walks away wins the pot.
function foldWin(s) {
  const w = s.players.find(x => !x.folded);
  const pot = s.players.reduce((n, p) => n + p.total, 0);
  w.stack += pot;
  s.winners = [{ id: w.id, amount: pot, hand: null }]; s.pots = [{ amount: pot, winners: [w.id], hand: null }];
  s.done = true; s.toAct = -1; s.street = "done"; s.showdown = false;
  return s;
}

export async function start(t, me) {
  await sql`UPDATE card_tables SET status = 'live', started_at = now() WHERE id = ${t.id} AND status = 'open'`;
  await clog(t.id, me.id, "started", {});
  return { ok: true };
}

// The dealer deals the next hand.
export async function deal(t, me) {
  const h = await lastHand(t);
  if (inPlay(h)) return { error: t.game === "roulette" ? "Spin the wheel first." : "Finish this hand first." };
  if (h && h.state.spin && Date.now() < h.state.spin.showAt) return { error: "The ball is still rolling." };
  if (t.status === "open") await start(t, me);
  const ss = await seats(t);
  const n = t.hand_n + 1;
  let state;
  if (t.game === "holdem") {
    const elig = ss.filter(x => x.chips > 0 && !x.out);
    if (elig.length < 2) return { error: "At least 2 players with chips are needed. Give chips to someone who has run out, or wait for more players." };
    // The button moves one seat round each hand.
    const prev = elig.findIndex(x => x.id === t.button);
    const button = elig[(prev + 1) % elig.length].id;
    state = holdemNew({ seats: elig.map(x => ({ id: x.id, stack: x.chips })), button, sb: t.sb, bb: t.bb, n });
    if (state.error) return state;
    await sql`UPDATE card_tables SET button = ${button} WHERE id = ${t.id}`;
  } else if (t.game === "roulette") {
    // Roulette: betting opens for everyone at the table; chips go down as they bet.
    state = rouletteNew({ players: ss.filter(x => !x.out).map(x => ({ id: x.id, stack: x.chips })), n });
  } else {
    const bets = ss.filter(x => !x.out && x.bet > 0 && x.chips >= x.bet && x.bet >= t.min_bet && x.bet <= t.max_bet).map(x => ({ id: x.id, stack: x.chips, bet: x.bet }));
    if (!bets.length) return { error: "Nobody has a bet down yet. Players set their bet, then you deal." };
    state = bjNew({ bets, n });
    if (state.error) return state;
    for (const b of bets) await sql`UPDATE card_seats SET chips = chips - ${b.bet} WHERE table_id = ${t.id} AND user_id = ${b.id}`;
  }
  const row = (await sql`INSERT INTO card_hands (table_id, n, state) VALUES (${t.id}, ${n}, ${JSON.stringify(state)}::jsonb) ON CONFLICT (table_id, n) DO NOTHING RETURNING id`)[0];
  if (!row) return { error: "That hand was just dealt." };
  await sql`UPDATE card_tables SET hand_n = ${n} WHERE id = ${t.id}`;
  await sql`INSERT INTO card_actions (hand_id, user_id, action, detail) VALUES (${row.id}, ${me.id}, 'deal', ${JSON.stringify({ n })}::jsonb)`;
  // "Sit out next hand" lasts one hand: they're back for the one after.
  await sql`UPDATE card_seats SET sit_out = NULL WHERE table_id = ${t.id} AND sit_out = 'next'`;
  if (state.done) await settle(t, row.id, state);
  return { ok: true };
}

// Apply a move to the current hand, safely when several phones act at once (the version number must still match).
async function mutate(t, me, fn, label, detail = {}) {
  for (let tries = 0; tries < 4; tries++) {
    const h = await lastHand(t);
    if (!inPlay(h)) return { error: "There’s no hand being played." };
    const before = JSON.stringify(h.state);
    const out = fn(JSON.parse(before));
    if (!out || out.error) return out || { error: "That move isn’t allowed." };
    const r = await sql`UPDATE card_hands SET state = ${JSON.stringify(out)}::jsonb, v = v + 1, ended_at = ${out.done ? new Date() : null}
      WHERE id = ${h.id} AND v = ${h.v} RETURNING id`;
    if (!r.length) continue;
    await sql`INSERT INTO card_actions (hand_id, user_id, action, detail) VALUES (${h.id}, ${me ? me.id : null}, ${label}, ${JSON.stringify(detail)}::jsonb)`;
    if (out.done) await settle(t, h.id, out);
    return { ok: true };
  }
  return { error: "Someone else moved at the same moment. Try again." };
}

// When a hand ends, everyone's chips at the table are updated from it.
async function settle(t, handId, s) {
  for (const p of s.players) {
    // The engine's stack already includes everything won and lost in the hand (bets were taken off when it was dealt).
    await sql`UPDATE card_seats SET chips = ${p.stack} WHERE table_id = ${t.id} AND user_id = ${p.id}`;
  }
  await clog(t.id, null, "hand-ended", { hand: handId, winners: s.game === "holdem" ? s.winners : s.game === "roulette" ? { result: s.spin && s.spin.result, players: s.players.map(p => ({ id: p.id, staked: p.staked, won: p.won })) } : s.players.map(p => ({ id: p.id, results: p.hands.map(hh => hh.result) })) });
}

export async function move(t, me, b) {
  const id = String(me.id);
  if (t.game === "roulette") {
    const seat = (await sql`SELECT chips FROM card_seats WHERE table_id = ${t.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
    if (!seat) return { error: "Take a seat first." };
    const opts = { chips: seat.chips, minBet: t.min_bet, maxBet: t.max_bet };
    const cur = await lastHand(t);
    if (!inPlay(cur)) return { error: cur && cur.state.spin && Date.now() < cur.state.spin.showAt ? "No more bets: the wheel is spinning." : "Betting opens when the dealer starts the next spin." };
    if (b.move === "undo") return mutate(t, me, s => rouletteUndo(s, id), "undo");
    if (b.move === "clear") return mutate(t, me, s => rouletteClear(s, id), "clear");
    if (b.move === "again") {
      // The same bets as your last spin, if you still have the chips.
      const prev = (await sql`SELECT state FROM card_hands WHERE table_id = ${t.id} AND ended_at IS NOT NULL ORDER BY n DESC LIMIT 1`)[0];
      const p = prev && (prev.state.players || []).find(x => x.id === id);
      const bets = p ? p.bets.map(x => ({ k: x.k, a: x.a })) : [];
      if (!bets.length) return { error: "You had no bets on the last spin." };
      return mutate(t, me, s => { let x = s; for (const bb of bets) { x = rouletteBet(x, id, bb.k, bb.a, opts); if (x.error) return x; } return x; }, "same again", { bets });
    }
    return mutate(t, me, s => rouletteBet(s, id, String(b.spot || ""), b.amount, opts), "bet", { spot: String(b.spot || ""), amount: Math.floor(Number(b.amount) || 0) });
  }
  if (t.game === "holdem") return mutate(t, me, s => holdemAct(s, id, { type: b.move, to: b.to }), b.move, { to: b.to || null });
  return mutate(t, me, s => bjAct(s, id, b.move), b.move);
}
export async function skip(t, me) { return mutate(t, me, s => skipTurn(s), "skipped by dealer"); }
// Roulette: the dealer spins. The number is drawn here, on the server, with a secure random number.
export async function spin(t, me) {
  if (t.game !== "roulette") return { error: "Only roulette has a wheel." };
  const n = randomInt(37);
  return mutate(t, me, s => rouletteSpin(s, n), "spin", { result: n });
}

export async function setBet(t, me, amount) {
  if (t.game !== "blackjack") return { error: "Bets are only set between hands in Blackjack." };
  const seat = (await sql`SELECT * FROM card_seats WHERE table_id = ${t.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
  if (!seat) return { error: "Take a seat first." };
  const a = Math.floor(Number(amount) || 0);
  if (a !== 0 && (a < t.min_bet || a > t.max_bet)) return { error: `Bets are between ${t.min_bet} and ${t.max_bet}.` };
  if (a > seat.chips) return { error: "You don’t have that many chips." };
  await sql`UPDATE card_seats SET bet = ${a} WHERE table_id = ${t.id} AND user_id = ${me.id}`;
  return { ok: true };
}

// The dealer can give chips to anyone (for example someone who has run out). Never during their hand.
export async function giveChips(t, me, userId, amount) {
  const a = clampInt(amount, 1, t.start_chips * 10, 0);
  if (!a) return { error: "Choose how many chips to give." };
  const h = await lastHand(t);
  if (inPlay(h) && (h.state.players || []).some(p => p.id === String(userId))) return { error: "Wait until this hand is over." };
  const r = await sql`UPDATE card_seats SET chips = chips + ${a} WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL RETURNING user_id`;
  if (!r.length) return { error: "That player isn’t at the table." };
  await sql`INSERT INTO card_chips (table_id, user_id, delta, reason, by_user) VALUES (${t.id}, ${userId}, ${a}, 'given by dealer', ${me.id})`;
  await clog(t.id, me.id, "gave-chips", { to: userId, amount: a });
  return { ok: true };
}

// Buy-ins (20 Dec 2026): out of chips (or too few for the smallest bet), a seated player asks; the dealer allows or not.
const tooFew = (t, chips) => chips <= 0 || (t.game !== "holdem" && chips < (t.min_bet || 1));
export async function askBuyin(t, me) {
  const seat = (await sql`SELECT chips FROM card_seats WHERE table_id = ${t.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
  if (!seat) return { error: "Sit down first." };
  if (!tooFew(t, seat.chips)) return { error: "You still have chips to play with." };
  const w = (await sql`SELECT id FROM card_buyins WHERE table_id = ${t.id} AND user_id = ${me.id} AND status = 'waiting'`)[0];
  if (w) return { ok: true };
  await sql`INSERT INTO card_buyins (table_id, user_id, amount) VALUES (${t.id}, ${me.id}, ${t.start_chips})`;
  await clog(t.id, me.id, "asked-buyin", { amount: t.start_chips });
  return { ok: true, fresh: true };
}
export async function answerBuyin(t, me, userId, yes) {
  const w = (await sql`SELECT id, amount FROM card_buyins WHERE table_id = ${t.id} AND user_id = ${userId} AND status = 'waiting'`)[0];
  if (!w) return { error: "They’re not asking any more." };
  if (yes) {
    const h = await lastHand(t);
    if (inPlay(h) && (h.state.players || []).some(p => p.id === String(userId))) return { error: "Wait until this hand is over." };
    const r = await sql`UPDATE card_seats SET chips = chips + ${w.amount} WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL RETURNING user_id`;
    if (!r.length) return { error: "That player isn’t at the table." };
    await sql`INSERT INTO card_chips (table_id, user_id, delta, reason, by_user) VALUES (${t.id}, ${userId}, ${w.amount}, 'buy-in', ${me.id})`;
  }
  await sql`UPDATE card_buyins SET status = ${yes ? "accepted" : "declined"}, decided_by = ${me.id}, decided_at = now() WHERE id = ${w.id}`;
  await clog(t.id, me.id, yes ? "buyin-allowed" : "buyin-refused", { user: userId, amount: w.amount });
  return { ok: true };
}
export async function cancelBuyin(t, me) {
  await sql`UPDATE card_buyins SET status = 'cancelled', decided_at = now() WHERE table_id = ${t.id} AND user_id = ${me.id} AND status = 'waiting'`;
  return { ok: true };
}

// Co-organizers (20 Dec 2026): the organizer can give their tools to more people; any of them can deal, give chips,
// let people in and end the game. Only the organizer adds or removes co-organizers.
export async function hostIds(t) {
  const rows = await sql`SELECT user_id FROM card_hosts WHERE table_id = ${t.id} AND removed_at IS NULL`.catch(() => []);
  return new Set([String(t.dealer_id), ...rows.map(r => String(r.user_id))]);
}
export async function setHost(t, me, userId, on) {
  if (String(userId) === String(t.dealer_id)) return { error: "They’re already the organizer." };
  if (on) {
    const seat = (await sql`SELECT 1 FROM card_seats WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL`)[0];
    if (!seat) return { error: "They need to be sitting at the table." };
    await sql`INSERT INTO card_hosts (table_id, user_id, added_by) VALUES (${t.id}, ${userId}, ${me.id}) ON CONFLICT (table_id, user_id) DO UPDATE SET removed_at = NULL, added_by = ${me.id}, at = now()`;
  } else await sql`UPDATE card_hosts SET removed_at = now() WHERE table_id = ${t.id} AND user_id = ${userId} AND removed_at IS NULL`;
  await clog(t.id, me.id, on ? "co-organizer-added" : "co-organizer-removed", { user: String(userId) });
  return { ok: true };
}
// Sitting out (20 Dec 2026): "next" skips the next hand only; "away" until they tap I'm back. A hand that's on carries on.
export async function sitOut(t, me, mode) {
  const m = mode === "next" ? "next" : mode === "away" ? "away" : null;
  const cur = (await sql`SELECT sit_out FROM card_seats WHERE table_id = ${t.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
  if (cur && cur.sit_out === "held") return { error: "The organizer has you sitting out for now. Ask them to let you back in." };
  const r = await sql`UPDATE card_seats SET sit_out = ${m} WHERE table_id = ${t.id} AND user_id = ${me.id} AND left_at IS NULL RETURNING user_id`;
  if (!r.length) return { error: "Sit down first." };
  await clog(t.id, me.id, m ? `sit-out-${m}` : "back-in", {});
  return { ok: true };
}
// 20 Dec 2026 (Judah): an organizer can sit someone out until the game ends (only an organizer lets them back in), or
// take them off the table altogether. A hand they're in carries on without them (they fold, Blackjack: stand).
export async function holdOut(t, me, userId, on) {
  if (String(userId) === String(t.dealer_id)) return { error: "The organizer can’t be sat out." };
  const r = await sql`UPDATE card_seats SET sit_out = ${on ? "held" : null} WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL RETURNING user_id`;
  if (!r.length) return { error: "They’re not at the table." };
  await clog(t.id, me.id, on ? "sat-out-by-organizer" : "let-back-in", { user: String(userId) });
  return { ok: true };
}
export async function removePlayer(t, me, userId) {
  if (String(userId) === String(t.dealer_id)) return { error: "The organizer can’t be removed." };
  if (String(userId) === String(me.id)) return { error: "Use Leave the table instead." };
  const seat = (await sql`SELECT 1 FROM card_seats WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL`)[0];
  if (!seat) return { error: "They’re not at the table." };
  const r = await leave(t, { id: userId });
  if (r.error) return r;
  await sql`UPDATE card_hosts SET removed_at = now() WHERE table_id = ${t.id} AND user_id = ${userId} AND removed_at IS NULL`;
  await clog(t.id, me.id, "removed-from-table", { user: String(userId) });
  return { ok: true };
}
// Away for 10 minutes on your turn (20 Dec 2026): checked whenever anyone looks at the table. Hold'em folds them (a
// Blackjack hand stands), and they sit out until they come back.
export const TURN_LIMIT_MS = 10 * 60 * 1000;
export async function timeOut(t) {
  if (t.game === "roulette") return;
  const h = await lastHand(t);
  if (!inPlay(h)) return;
  const s = h.state;
  const who = s.game === "holdem" ? (s.players[s.toAct] || {}).id : s.turn ? (s.players[s.turn.p] || {}).id : null;
  if (!who) return;
  const lastAt = (await sql`SELECT max(at) AS at FROM card_actions WHERE hand_id = ${h.id}`)[0].at;
  const since = lastAt ? Date.parse(lastAt) : Date.parse(h.started_at || h.created_at || 0);
  if (!since || Date.now() - since < TURN_LIMIT_MS) return;
  const r = await mutate(t, null, x => s.game === "holdem" ? holdemAct(x, who, { type: "fold" }) : skipTurn(x), "timed out", { user: who });
  if (r.ok) {
    await sql`UPDATE card_seats SET sit_out = 'away' WHERE table_id = ${t.id} AND user_id = ${who} AND left_at IS NULL`;
    await clog(t.id, null, "timed-out", { user: who, minutes: 10 });
  }
}

// Hand over the dealer role (20 Dec 2026, Judah): the dealer picks someone sitting at the table, between hands. They
// get the dealer tools (deal, give chips, let people in, end); the old dealer stays seated, as a player.
export async function handOver(t, me, userId) {
  const h = await lastHand(t);
  if (inPlay(h)) return { error: "Hand it over between hands." };
  if (String(userId) === String(me.id)) return { error: "Pick someone else." };
  const seat = (await sql`SELECT user_id FROM card_seats WHERE table_id = ${t.id} AND user_id = ${userId} AND left_at IS NULL`)[0];
  if (!seat) return { error: "They need to be sitting at the table." };
  await sql`UPDATE card_tables SET dealer_id = ${userId}, dealer_plays = true WHERE id = ${t.id} AND dealer_id = ${me.id}`;
  await clog(t.id, me.id, "handed-over-dealer", { to: String(userId) });
  return { ok: true };
}

export async function finish(t, me) {
  const h = await lastHand(t);
  if (inPlay(h)) {
    // Ending mid-hand: everyone gets back what they put into this hand.
    const s = h.state;
    for (const p of s.players) {
      const back = s.game === "holdem" ? p.stack + p.total : s.game === "roulette" ? rouletteRefund(p) : p.stack + p.hands.reduce((n, hh) => n + hh.bet, 0);
      await sql`UPDATE card_seats SET chips = ${back} WHERE table_id = ${t.id} AND user_id = ${p.id}`;
    }
    s.done = true; s.cancelled = true;
    await sql`UPDATE card_hands SET state = ${JSON.stringify(s)}::jsonb, v = v + 1, ended_at = now() WHERE id = ${h.id}`;
  }
  await sql`UPDATE card_tables SET status = 'over', ended_at = now(), ended_by = ${me ? me.id : null} WHERE id = ${t.id} AND status <> 'over'`;
  await clog(t.id, me ? me.id : null, "ended", {});
  return { over: true };
}

// ---------- What each phone sees ----------
// Nobody sees other players' hole cards (until a showdown) or the dealer's hidden card, and the deck is never sent.
// Show my cards after a Hold'em hand (19 Dec 2026). Only the last hand, only once it's over, only my own cards.
export async function showCards(t, me) {
  if (t.game !== "holdem") return { error: "Only at a Hold’em table." };
  const h = await lastHand(t);
  if (!h || !h.state.done || h.state.cancelled) return { error: "You can show your cards once the hand is over." };
  const p = h.state.players.find(x => x.id === String(me.id));
  if (!p) return { error: "You weren’t in that hand." };
  await sql`INSERT INTO card_shows (table_id, hand_id, user_id) VALUES (${t.id}, ${h.id}, ${me.id}) ON CONFLICT DO NOTHING`;
  await clog(t.id, me.id, "showed-cards", { n: h.state.n });
  return { ok: true };
}

export async function tableView(group, me, t) {
  await timeOut(t).catch(() => {});
  const hosts = await hostIds(t);
  const myId = String(me.id);
  const all = await seats(t, true);
  const sitting = all.filter(s => !s.left);
  const dealerRow = (await sql`SELECT name, email FROM users WHERE id = ${t.dealer_id}`)[0];
  const given = await sql`SELECT user_id, sum(delta)::int AS n FROM card_chips WHERE table_id = ${t.id} GROUP BY user_id`;
  const gave = Object.fromEntries(given.map(r => [String(r.user_id), r.n]));
  const h = await lastHand(t);
  const s = h ? h.state : null;
  const name = id => (all.find(x => x.id === id) || {}).name || "Player";
  const showRows = t.game === "holdem" ? await sql`SELECT hand_id, user_id FROM card_shows WHERE table_id = ${t.id}`.catch(() => []) : [];
  const shownIn = hid => new Set(showRows.filter(r => String(r.hand_id) === String(hid)).map(r => String(r.user_id)));
  const nowShown = h ? shownIn(h.id) : new Set();
  const handOf = (x, p) => x.board && x.board.length >= 3 ? (({ name, cards }) => ({ name, cards }))(bestHand([...p.hole, ...x.board])) : null;
  let hand = null;
  if (s && s.game === "holdem") {
    const show = s.showdown;
    const pot = s.players.reduce((n, p) => n + p.total, 0);
    const L = holdemLegal(s, myId);
    hand = {
      n: s.n, done: s.done, cancelled: !!s.cancelled, street: s.street, board: s.board, pot,
      // Side pots only exist once someone is all in for less than the others have put in (9 Dec 2026: was showing "1 side pot" before the flop).
      livePots: s.done ? null : (() => { const top = Math.max(0, ...s.players.filter(p => !p.folded).map(p => p.total)); const short = new Set(s.players.filter(p => p.allin && !p.folded && p.total < top).map(p => p.total)).size; return short ? sidePots(s.players).map(x => x.amount) : [s.players.reduce((a, p) => a + p.total, 0)]; })(),
      toAct: s.toAct >= 0 ? s.players[s.toAct].id : null,
      button: s.players[s.button] && s.players[s.button].id, sb: s.players[s.sbi] && s.players[s.sbi].id, bb: s.players[s.bbi] && s.players[s.bbi].id,
      currentBet: s.currentBet,
      // 20 Dec 2026 (Judah): each player's last move in this betting round, shown under their name; it clears when
      // the next card comes. A fold stays for the rest of the hand. Blinds count as the first round's moves.
      players: s.players.map(p => { const mine = s.log.filter(x => x.id === p.id && x.a !== "wins" && (x.st ? x.st === s.street : s.street === "preflop")); const lm = mine[mine.length - 1];
        return { lastMove: s.done ? null : p.folded ? { a: "fold" } : lm ? { a: lm.a, to: lm.to, amt: lm.amt } : null,
        id: p.id, name: name(p.id), stack: p.stack, bet: p.bet, total: p.total, folded: p.folded, allin: p.allin,
        cards: p.id === myId || (show && !p.folded) || (s.done && nowShown.has(p.id)) ? p.hole : p.hole.map(() => null),
        shown: s.done && ((show && !p.folded) || nowShown.has(p.id)),
        best: show && s.hands && s.hands[p.id] ? s.hands[p.id] : s.done && nowShown.has(p.id) ? handOf(s, p) : null }; }),
      legal: L, winners: s.winners, pots: s.pots || null,
      log: s.log.slice(-10).map(x => ({ ...x, name: name(x.id) }))
    };
  } else if (s && s.game === "blackjack") {
    const reveal = s.done;
    const L = bjLegal(s, myId);
    hand = {
      n: s.n, done: s.done, cancelled: !!s.cancelled, phase: s.phase,
      dealer: { cards: reveal ? s.dealer.cards : [s.dealer.cards[0], null], total: reveal ? bjValue(s.dealer.cards).total : null },
      turn: s.turn ? { id: s.players[s.turn.p].id, h: s.turn.h } : null,
      players: s.players.map(p => ({ id: p.id, name: name(p.id), stack: p.stack,
        hands: p.hands.map(hh => ({ cards: hh.cards, bet: hh.bet, total: bjValue(hh.cards).total, soft: bjValue(hh.cards).soft, doubled: hh.doubled, result: hh.result, payout: hh.payout })) })),
      legal: L
    };
  }
  else if (s && s.game === "roulette") {
    // While the wheel turns (SPIN_MS), the number and the payouts are kept back so every phone sees them together.
    const now = Date.now();
    const turning = !!(s.spin && now < s.spin.showAt);
    const shown = !!(s.spin && !turning);
    const spots = {};
    for (const p of s.players) for (const b of p.bets) (spots[b.k] = spots[b.k] || { total: 0, names: [] }, spots[b.k].total += b.a, spots[b.k].names.push(name(p.id)));
    hand = {
      n: s.n, done: s.done && !turning, cancelled: !!s.cancelled, phase: s.spin ? (turning ? "spinning" : "result") : "betting",
      spin: s.spin ? { result: s.spin.result, color: s.spin.color, left: Math.max(0, s.spin.showAt - now), ms: s.spin.showAt - s.spin.at } : null,
      players: s.players.map(p => ({ id: p.id, name: name(p.id), stack: turning ? p.stack - (p.won || 0) : p.stack, bets: p.bets.map(b => ({ k: b.k, a: b.a, won: shown ? b.won || 0 : null })),
        staked: p.bets.reduce((n, b) => n + b.a, 0), won: shown ? p.won || 0 : null })),
      spots
    };
  }
  const history = (await sql`SELECT id, n, state FROM card_hands WHERE table_id = ${t.id} AND ended_at IS NOT NULL ORDER BY n DESC LIMIT 13`)
    .filter(r => !(r.state.spin && Date.now() < r.state.spin.showAt)).slice(0, t.game === "roulette" ? 12 : t.game === "holdem" ? 12 : 8).map(r => {
    const x = r.state;
    if (x.cancelled) return { n: r.n, text: "Stopped when the game ended" };
    if (x.game === "roulette") { if (!x.spin) return { n: r.n, text: "No spin" }; const ws = x.players.filter(p => p.won > 0); return { n: r.n, num: x.spin.result, color: x.spin.color, text: `${x.spin.result} ${x.spin.color}${ws.length ? ": " + ws.map(p => `${name(p.id)} won ${p.won}`).join(", ") : ": the house keeps the chips"}` }; }
    if (x.game === "holdem") {
      // 19 Dec 2026: the history drawer shows the board, the winners and every hand that was shown (at the showdown, or by choice).
      const vol = shownIn(r.id);
      const shown = x.players.filter(p => (x.showdown && !p.folded) || vol.has(p.id)).map(p => {
        const b = x.hands && x.hands[p.id] ? x.hands[p.id] : handOf(x, p);
        return { id: p.id, name: name(p.id), cards: p.hole, hand: b ? b.name : null, folded: p.folded, chose: !(x.showdown && !p.folded), won: (x.winners || []).filter(w => w.id === p.id).reduce((n, w) => n + w.amount, 0) };
      });
      return { n: r.n, text: (x.winners || []).map(w => `${name(w.id)} won ${w.amount}${w.hand ? ` with ${w.hand.toLowerCase()}` : ""}`).join(", "),
        board: x.board || [], pot: x.players.reduce((n, p) => n + p.total, 0), showdown: !!x.showdown,
        winners: (x.winners || []).map(w => ({ name: name(w.id), amount: w.amount, hand: w.hand || null })), shown };
    }
    return { n: r.n, text: x.players.map(p => `${name(p.id)}: ${p.hands.map(hh => hh.result).join(" + ")}`).join(", ") };
  });
  // Whoever has the dealer button next may deal the next hand too (20 Dec 2026).
  const nextElig = sitting.filter(x => x.chips > 0 && !x.out);
  const nextBtn = t.game === "holdem" && nextElig.length ? nextElig[(nextElig.findIndex(x => x.id === String(t.button)) + 1) % nextElig.length].id : null;
  const players = sitting.map(x => {
    const inHand = hand && !hand.done && hand.players.find(p => p.id === x.id);
    const chips = inHand ? inHand.stack : x.chips;
    return { id: x.id, name: x.name, seat: x.seat, chips, bet: x.bet, me: x.id === myId, dealer: x.id === String(t.dealer_id), host: hosts.has(x.id), out: x.out, net: chips - (gave[x.id] || 0) + (hand && !hand.done && inHand ? (t.game === "blackjack" ? inHand.hands.reduce((n, hh) => n + hh.bet, 0) : t.game === "roulette" ? inHand.staked : 0) : 0) };
  });
  const reqs = await sql`SELECT r.user_id, r.status, r.at, r.decided_at, u.name, u.email FROM card_seat_requests r JOIN users u ON u.id = r.user_id WHERE r.table_id = ${t.id} AND (r.status = 'waiting' OR r.decided_at > now() - interval '2 minutes') ORDER BY r.at`.catch(() => []);
  const isDealer = hosts.has(myId);
  const requests = isDealer ? reqs.filter(r => r.status === "waiting").map(r => ({ id: String(r.user_id), name: firstName(r.name) || String(r.email).split("@")[0] })) : [];
  const mine = reqs.filter(r => String(r.user_id) === myId).pop();
  const myRequest = mine && !sitting.some(x => x.id === myId) ? mine.status : null;
  const buys = await sql`SELECT b.user_id, b.status, b.amount, b.decided_at, u.name, u.email FROM card_buyins b JOIN users u ON u.id = b.user_id WHERE b.table_id = ${t.id} AND (b.status = 'waiting' OR b.decided_at > now() - interval '2 minutes') ORDER BY b.at`.catch(() => []);
  const buyins = isDealer ? buys.filter(r => r.status === "waiting").map(r => ({ id: String(r.user_id), amount: r.amount, name: firstName(r.name) || String(r.email).split("@")[0] })) : [];
  const myBuy = buys.filter(r => String(r.user_id) === myId).pop();
  const mySeat = sitting.find(x => x.id === myId);
  const myBuyin = mySeat && tooFew(t, mySeat.chips) ? (myBuy ? myBuy.status : "can") : null;
  const standings = all.map(x => ({ id: x.id, name: x.name, chips: x.chips, net: x.chips - (gave[x.id] || 0), left: x.left })).sort((a, b) => b.chips - a.chips);
  return {
    id: t.id, game: t.game, name: t.name, status: t.status, startChips: t.start_chips, sb: t.sb, bb: t.bb, minBet: t.min_bet, maxBet: t.max_bet,
    isDealer: hosts.has(myId), isOrganizer: String(t.dealer_id) === myId, coHosts: [...hosts].filter(x => x !== String(t.dealer_id)),
    myOut: (sitting.find(x => x.id === myId) || {}).out || null, nextButton: nextBtn, canDeal: hosts.has(myId) || (nextBtn && nextBtn === myId), dealerName: dealerRow ? firstName(dealerRow.name) || String(dealerRow.email).split("@")[0] : "The dealer",
    dealerPlays: t.dealer_plays, seated: sitting.some(x => x.id === myId), players, standings, hand, history, handN: t.hand_n,
    buyins, myBuyin, requests, myRequest, waitingCount: reqs.filter(r => r.status === "waiting").length,
    seatCap: t.game === "holdem" ? 9 : t.game === "roulette" ? 12 : 7
  };
}
