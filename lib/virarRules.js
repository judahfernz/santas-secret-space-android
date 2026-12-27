// Virar (27 Dec 2026, Judah): the rules, with nothing about the database or the screen, so the server and the phones share them.
// A bidding card game: everyone gets the same number of cards and calls how many hands they'll make. Hit your call
// exactly to score. Cards are written "Ah", "Td", "2c" (rank, then suit), like the card tables.
//
// The house rules most likely to change are the settings just below.
export const MIN_PLAYERS = 3, MAX_PLAYERS = 10;
export const RANKS = "23456789TJQKA";
// Cards out, lowest rank first. When only some of a rank go, suits go in this order.
export const REMOVE_SUITS = ["c", "d", "h", "s"];
// Bonus for calling and making nearly every hand: 25 for all but one, 50 for all of them (7 and 8 with six players).
export const BONUS_ALL_BUT_ONE = 25, BONUS_ALL = 50;
export const ROUND_CHOICES = [0, 5, 10, 15];   // 0 = play until the host ends it
export const SUITS = "shcd";   // black, red, black, red

export const rankOf = c => RANKS.indexOf(c[0]);
export const suitOf = c => c[1];

// Which cards come out so everyone gets the same number: 52 divided by the players, and the remainder goes, lowest first.
export function deckFor(players) {
  const all = [];
  for (const r of RANKS) for (const s of REMOVE_SUITS) all.push(r + s);
  const out = 52 % players;
  return { cards: Math.floor(52 / players), removed: all.slice(0, out), deck: all.slice(out) };
}

// Whoever calls the most hands picks trumps, or decides to play without. If two people tie for the most, it's the one who called it first.
export const trumpPicker = (calls, order) => order.reduce((best, id) => calls[id] > calls[best] ? id : best);

// Exactly your call: double it, plus any bonus. Over or under: minus the call, minus the difference.
export function scoreFor(call, made, cards) {
  if (call !== made) return -call - Math.abs(call - made);
  return call * 2 + (call === cards ? BONUS_ALL : call === cards - 1 ? BONUS_ALL_BUT_ONE : 0);
}

// The calls can never add up to the number of hands, so the last person to call has one number they can't say.
export function blockedCall(calls, players, cards) {
  const said = Object.values(calls);
  if (said.length !== players - 1) return null;
  const left = cards - said.reduce((a, b) => a + b, 0);
  return left >= 0 && left <= cards ? left : null;
}

// Follow the suit that was led if you can; otherwise play anything.
export function legalCards(hand, trick) {
  if (!trick.length) return [...hand];
  const same = hand.filter(c => suitOf(c) === suitOf(trick[0].c));
  return same.length ? same : [...hand];
}
// The highest trump wins; with no trump played, the highest card of the suit that was led.
export function winnerOf(trick, trump) {
  const power = c => (trump && suitOf(c) === trump ? 200 : suitOf(c) === suitOf(trick[0].c) ? 100 : 0) + rankOf(c);
  return trick.reduce((best, t) => power(t.c) > power(best.c) ? t : best).by;
}

export function sortHand(hand) {
  return [...hand].sort((a, b) => SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || rankOf(b) - rankOf(a));
}

// ---------- A round ----------
// order: everyone's id round the table; dealer: the one dealing. deck must already be shuffled.
export function newRound({ order, dealer, round, deck, cards, removed }) {
  const n = order.length, at = order.indexOf(dealer);
  const seats = Array.from({ length: n }, (_, i) => order[(at + 1 + i) % n]);   // the dealer calls last
  const hands = Object.fromEntries(seats.map((id, i) => [id, sortHand(deck.slice(i * cards, (i + 1) * cards))]));
  return { round, order: seats, dealer, cards, removed, trump: null, picker: null, hands, calls: {}, made: Object.fromEntries(seats.map(id => [id, 0])),
    phase: "call", turn: seats[0], trick: [], last: null, tricks: 0, gone: [], points: null };
}
const after = (s, id) => s.order[(s.order.indexOf(id) + 1) % s.order.length];

export function makeCall(s, id, n) {
  if (s.phase !== "call") return { error: "The calls are already in." };
  if (s.turn !== id) return { error: "It’s not your turn to call." };
  if (!Number.isInteger(n) || n < 0 || n > s.cards) return { error: `Call a number from 0 to ${s.cards}.` };
  if (blockedCall(s.calls, s.order.length, s.cards) === n) return { error: `The calls can’t add up to ${s.cards}, so you can’t call ${n}.` };
  s.calls[id] = n;
  s.turn = after(s, id);
  if (Object.keys(s.calls).length === s.order.length) { s.phase = "trump"; s.turn = s.picker = trumpPicker(s.calls, s.order); }
  return s;
}

export function pickTrump(s, id, suit) {
  if (s.phase !== "trump") return { error: "Trumps can’t be picked now." };
  if (s.turn !== id) return { error: "The highest caller picks trumps." };
  if (![...SUITS, "none"].includes(suit)) return { error: "Pick one of the four suits, or no trumps." };
  s.trump = suit === "none" ? null : suit; s.phase = "play"; s.turn = s.order[0];   // the player after the dealer leads
  return s;
}

export function playCard(s, id, c) {
  if (s.phase !== "play") return { error: s.phase === "call" ? "Everyone has to call first." : s.phase === "trump" ? "Trumps haven’t been picked yet." : "This round is over." };
  if (s.turn !== id) return { error: "It’s not your turn." };
  const hand = s.hands[id];
  if (!hand.includes(c)) return { error: "You don’t have that card." };
  if (!legalCards(hand, s.trick).includes(c)) return { error: "You have a card of the suit that was led, so you have to play one." };
  s.hands[id] = hand.filter(x => x !== c);
  s.trick.push({ by: id, c });
  if (s.trick.length < s.order.length) { s.turn = after(s, id); return s; }
  const w = winnerOf(s.trick, s.trump);
  s.made[w] += 1; s.tricks += 1;
  s.last = { cards: s.trick, by: w };
  s.trick = []; s.turn = w;
  if (s.tricks === s.cards) {
    s.phase = "scored"; s.turn = null;
    s.points = Object.fromEntries(s.order.map(p => [p, scoreFor(s.calls[p], s.made[p], s.cards)]));
  }
  return s;
}

// For someone who's away or has left: the smallest call allowed, their longest suit as trumps, or their lowest card (keeping trumps when they can).
export function autoMove(s) {
  const id = s.turn;
  if (s.phase === "call") return makeCall(s, id, blockedCall(s.calls, s.order.length, s.cards) === 0 ? 1 : 0);
  if (s.phase === "trump") {
    const count = x => s.hands[id].filter(c => suitOf(c) === x).length;
    return pickTrump(s, id, [...SUITS].reduce((a, b) => count(b) > count(a) ? b : a));
  }
  const ok = legalCards(s.hands[id], s.trick);
  const weight = c => (suitOf(c) === s.trump ? 100 : 0) + rankOf(c);
  return playCard(s, id, ok.reduce((a, b) => weight(b) < weight(a) ? b : a));
}
