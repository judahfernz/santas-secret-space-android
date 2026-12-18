// Roulette for the live card tables (15 Dec 2026). Pure functions only (no database), like lib/cardsEngine.js.
// The European wheel with one zero (37 pockets), so the house edge is the smallest and the same everywhere.
// Chips only: they can't be bought or cashed in.
//
// A spin goes through two phases:
//   betting: everyone at the table puts chips on the layout from their phone (chips leave their stack straight away);
//   spun:    the dealer spins, the number is drawn on the server, winning bets are paid, and the hand is done.
// Phones show the wheel turning for SPIN_MS before the number and the payouts appear.

export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = n => (n === 0 ? "green" : REDS.has(n) ? "red" : "black");
export const SPIN_MS = 7000;
export const MAX_BETS = 40; // separate spots one player can cover in a spin

// Every spot on the layout: what it pays (to 1) and which numbers win it.
// "n17" is a single number; the rest are the outside bets. A zero loses every outside bet.
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const OUTSIDE = {
  red: { name: "Red", pays: 1, wins: n => REDS.has(n) },
  black: { name: "Black", pays: 1, wins: n => n > 0 && !REDS.has(n) },
  odd: { name: "Odd", pays: 1, wins: n => n > 0 && n % 2 === 1 },
  even: { name: "Even", pays: 1, wins: n => n > 0 && n % 2 === 0 },
  low: { name: "1 to 18", pays: 1, wins: n => n >= 1 && n <= 18 },
  high: { name: "19 to 36", pays: 1, wins: n => n >= 19 },
  d1: { name: "1st 12", pays: 2, wins: n => n >= 1 && n <= 12 },
  d2: { name: "2nd 12", pays: 2, wins: n => n >= 13 && n <= 24 },
  d3: { name: "3rd 12", pays: 2, wins: n => n >= 25 },
  c1: { name: "Column 1", pays: 2, wins: n => n > 0 && n % 3 === 1 },
  c2: { name: "Column 2", pays: 2, wins: n => n > 0 && n % 3 === 2 },
  c3: { name: "Column 3", pays: 2, wins: n => n > 0 && n % 3 === 0 }
};
export function spotOf(k) {
  const m = /^n(\d{1,2})$/.exec(String(k || ""));
  if (m) { const n = Number(m[1]); return n >= 0 && n <= 36 ? { name: String(n), pays: 35, wins: x => x === n } : null; }
  return OUTSIDE[k] || null;
}
export const NUMBERS = range(0, 36);

const total = p => p.bets.reduce((n, b) => n + b.a, 0);
const find = (s, id) => s.players.find(p => p.id === id);
const err = e => ({ error: e });

// A new spin: everyone at the table can bet.
export function rouletteNew({ players, n }) {
  return { game: "roulette", n, phase: "betting", done: false, players: players.map(p => ({ id: p.id, stack: p.stack, bets: [] })), log: [] };
}

// Place a bet. opts: { chips (their chips now, for someone who sat down after betting opened), minBet, maxBet }.
// maxBet is the most one player can have on the layout in one spin.
export function rouletteBet(s, id, spot, amount, opts = {}) {
  if (s.phase !== "betting") return err("No more bets: the wheel is spinning.");
  const sp = spotOf(spot);
  if (!sp) return err("That isn't a spot on the table.");
  const a = Math.floor(Number(amount) || 0);
  if (a < 1) return err("Pick a chip first.");
  let p = find(s, id);
  if (!p) { if (!(opts.chips >= 0)) return err("Take a seat first."); p = { id, stack: opts.chips, bets: [] }; s.players.push(p); }
  if (a > p.stack) return err("You don't have that many chips left.");
  if (opts.maxBet && total(p) + a > opts.maxBet) return err(`The most you can bet on one spin is ${opts.maxBet}.`);
  const have = p.bets.find(b => b.k === spot);
  if (!have && new Set(p.bets.map(b => b.k)).size >= MAX_BETS) return err("That's as many spots as you can cover in one spin.");
  if (have) have.a += a; else p.bets.push({ k: spot, a });
  if (opts.minBet && (have ? have.a : a) < opts.minBet) { if (have) have.a -= a; else p.bets.pop(); return err(`The smallest bet on a spot is ${opts.minBet}.`); }
  p.stack -= a;
  p.order = (p.order || []).concat([{ k: spot, a }]);
  return s;
}
// Take back the last chip you put down.
export function rouletteUndo(s, id) {
  if (s.phase !== "betting") return err("No more bets: the wheel is spinning.");
  const p = find(s, id);
  const last = p && (p.order || []).pop();
  if (!last) return err("Nothing to take back.");
  const b = p.bets.find(x => x.k === last.k);
  if (b) { b.a -= last.a; if (b.a <= 0) p.bets = p.bets.filter(x => x !== b); }
  p.stack += last.a;
  return s;
}
// Take all your chips back off the layout.
export function rouletteClear(s, id) {
  if (s.phase !== "betting") return err("No more bets: the wheel is spinning.");
  const p = find(s, id);
  if (!p || !p.bets.length) return err("You have no chips on the table.");
  p.stack += total(p); p.bets = []; p.order = [];
  return s;
}
// The dealer spins. result is drawn by the caller (lib/cards.js uses a secure random number).
export function rouletteSpin(s, result, now = Date.now()) {
  if (s.phase !== "betting") return err("The wheel is already spinning.");
  if (!(result >= 0 && result <= 36)) return err("Bad number.");
  s.phase = "spun"; s.done = true;
  s.spin = { result, color: colorOf(result), at: now, showAt: now + SPIN_MS };
  for (const p of s.players) {
    let back = 0;
    for (const b of p.bets) { const sp = spotOf(b.k); b.won = sp.wins(result) ? b.a * (sp.pays + 1) : 0; back += b.won; }
    p.staked = total(p); p.won = back; p.stack += back;
  }
  return s;
}
// Ending mid-spin: everyone gets their chips back off the layout.
export const rouletteRefund = p => p.stack + (p.bets || []).reduce((n, b) => n + b.a, 0);
