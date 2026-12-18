// Card games engine (9 Dec 2026): Texas Hold'em (no limit) and Blackjack, for the live card tables.
// Pure functions only (no database), so the rules can be tested on their own. lib/cards.js stores the state.
// A card is a 2-letter string: rank (2-9, T, J, Q, K, A) + suit (s, h, d, c).

export const RANKS = "23456789TJQKA";
export const SUITS = "shdc";

export function freshDeck(decks = 1, rnd = Math.random) {
  const d = [];
  for (let k = 0; k < decks; k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// ---------- Hand ranking (best 5 of 7) ----------
export const HAND_NAMES = ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];
const rv = c => RANKS.indexOf(c[0]) + 2;

function score5(cards) {
  const v = cards.map(rv).sort((a, b) => b - a);
  const flush = cards.every(c => c[1] === cards[0][1]);
  const uniq = [...new Set(v)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (v[0] - v[4] === 4) straightHigh = v[0];
    else if (v[0] === 14 && v[1] === 5) straightHigh = 5; // A-2-3-4-5
  }
  const counts = {};
  v.forEach(x => (counts[x] = (counts[x] || 0) + 1));
  const groups = Object.entries(counts).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const order = groups.map(g => g[1]);
  let cat;
  if (straightHigh && flush) cat = 8;
  else if (groups[0][0] === 4) cat = 7;
  else if (groups[0][0] === 3 && groups[1][0] === 2) cat = 6;
  else if (flush) cat = 5;
  else if (straightHigh) cat = 4;
  else if (groups[0][0] === 3) cat = 3;
  else if (groups[0][0] === 2 && groups[1][0] === 2) cat = 2;
  else if (groups[0][0] === 2) cat = 1;
  else cat = 0;
  const kick = straightHigh ? [straightHigh] : order;
  return [cat, ...kick];
}
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };

export function bestHand(cards) {
  let best = null, bestCards = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    const five = [cards[a], cards[b], cards[c], cards[d], cards[e]];
    const s = score5(five);
    if (!best || cmp(s, best) > 0) { best = s; bestCards = five; }
  }
  return { score: best, cards: bestCards, name: HAND_NAMES[best[0]] };
}
export const compareScores = cmp;

// ---------- Texas Hold'em ----------
// state: { game, n, deck, button, sb, bb, players:[{id, stack, hole, bet, total, folded, allin, acted, out}], board, street,
//          toAct, currentBet, minRaise, lastAggressor, done, winners, log }
const live = s => s.players.filter(p => !p.folded && !p.out);
const canAct = p => !p.folded && !p.allin && !p.out;
const nextIdx = (s, from, pred) => { const L = s.players.length; for (let k = 1; k <= L; k++) { const i = (from + k) % L; if (pred(s.players[i])) return i; } return -1; };

export function holdemNew({ seats, button, sb, bb, n }, rnd) {
  // seats: [{id, stack}] in seat order; only players with chips are dealt in.
  const players = seats.filter(x => x.stack > 0).map(x => ({ id: x.id, stack: x.stack, hole: [], bet: 0, total: 0, folded: false, allin: false, acted: false, out: false }));
  if (players.length < 2) return { error: "At least 2 players with chips are needed to deal." };
  const s = { game: "holdem", n, deck: freshDeck(1, rnd), button: 0, sb, bb, players, board: [], street: "preflop", toAct: -1, currentBet: 0, minRaise: bb, lastRaiseSize: bb, done: false, winners: [], log: [], showdown: false };
  // button: the id of the player who has the dealer button this hand (lib/cards.js moves it round each hand).
  const bi = players.findIndex(p => p.id === button);
  s.button = bi >= 0 ? bi : 0;
  for (let r = 0; r < 2; r++) for (let k = 1; k <= players.length; k++) players[(s.button + k) % players.length].hole.push(s.deck.pop());
  const heads = players.length === 2;
  const sbi = heads ? s.button : (s.button + 1) % players.length;
  const bbi = (sbi + 1) % players.length;
  post(s, sbi, sb, "small blind"); post(s, bbi, bb, "big blind");
  s.currentBet = Math.max(players[sbi].bet, players[bbi].bet);
  s.minRaise = bb;
  s.toAct = nextIdx(s, bbi, canAct);
  s.sbi = sbi; s.bbi = bbi;
  if (s.toAct === -1 || live(s).filter(canAct).length === 0) return runOut(s);
  // Everyone but one is all-in from the blinds and the last has matched: run it out.
  if (live(s).filter(canAct).length === 1 && s.players[s.toAct].bet >= s.currentBet) return runOut(s);
  return s;
}
function post(s, i, amt, what) {
  const p = s.players[i];
  const a = Math.min(amt, p.stack);
  p.stack -= a; p.bet += a; p.total += a;
  if (p.stack === 0) p.allin = true;
  s.log.push({ id: p.id, a: what, amt: a });
}

export function holdemLegal(s, id) {
  if (s.done || s.toAct < 0) return null;
  const p = s.players[s.toAct];
  if (p.id !== id) return null;
  const toCall = Math.max(0, s.currentBet - p.bet);
  const minTo = s.currentBet === 0 ? Math.min(s.bb, p.stack + p.bet) : s.currentBet + s.minRaise;
  return {
    fold: true, check: toCall === 0, call: toCall > 0 ? Math.min(toCall, p.stack) : 0,
    canRaise: p.stack > toCall, minTo: Math.min(minTo, p.stack + p.bet), maxTo: p.stack + p.bet, toCall
  };
}

// action: { type: fold|check|call|raise|allin, to }  ("raise" covers the first bet of a round too)
export function holdemAct(s, id, action) {
  const L = holdemLegal(s, id);
  if (!L) return { error: "It isn’t your turn." };
  const i = s.toAct, p = s.players[i];
  const t = action.type;
  if (t === "fold") { p.folded = true; s.log.push({ id, a: "fold", st: s.street }); }
  else if (t === "check") { if (!L.check) return { error: "You can’t check: there’s a bet to call." }; s.log.push({ id, a: "check", st: s.street }); }
  else if (t === "call") {
    if (!L.call) return { error: "There’s nothing to call." };
    const a = L.call; p.stack -= a; p.bet += a; p.total += a; if (!p.stack) p.allin = true;
    s.log.push({ id, a: p.allin ? "call (all in)" : "call", amt: a, st: s.street });
  } else if (t === "raise" || t === "allin") {
    let to = t === "allin" ? L.maxTo : Math.floor(Number(action.to) || 0);
    if (!L.canRaise) return { error: "You can only call or fold." };
    if (to > L.maxTo) to = L.maxTo;
    if (to < L.minTo && to < L.maxTo) return { error: `The smallest ${s.currentBet ? "raise" : "bet"} is to ${L.minTo}.` };
    const add = to - p.bet;
    if (add <= 0) return { error: "Raise to more than the current bet." };
    const raiseSize = to - s.currentBet;
    p.stack -= add; p.bet = to; p.total += add; if (!p.stack) p.allin = true;
    const full = raiseSize >= s.minRaise;
    if (to > s.currentBet) {
      if (full) { s.minRaise = raiseSize; s.players.forEach(q => { if (q !== p) q.acted = false; }); }
      else s.players.forEach(q => { if (q !== p && q.bet < to) q.acted = false; }); // short all-in: others may still call
      s.currentBet = to;
    }
    s.log.push({ id, a: p.allin ? "all in" : s.currentBet === to && raiseSize === to ? "bet" : "raise", to, st: s.street });
  } else return { error: "Unknown move." };
  p.acted = true;
  return advance(s);
}

function roundDone(s) {
  return live(s).every(p => p.allin || (p.acted && p.bet === s.currentBet));
}
function advance(s) {
  if (live(s).length === 1) return finishFold(s);
  if (!roundDone(s)) { s.toAct = nextIdx(s, s.toAct, q => canAct(q) && !(q.acted && q.bet === s.currentBet)); if (s.toAct === -1) return nextStreet(s); return s; }
  return nextStreet(s);
}
function nextStreet(s) {
  s.players.forEach(p => { p.bet = 0; p.acted = false; });
  s.currentBet = 0; s.minRaise = s.bb;
  if (s.street === "river") return showdown(s);
  s.deck.pop(); // burn
  if (s.street === "preflop") { s.board.push(s.deck.pop(), s.deck.pop(), s.deck.pop()); s.street = "flop"; }
  else if (s.street === "flop") { s.board.push(s.deck.pop()); s.street = "turn"; }
  else if (s.street === "turn") { s.board.push(s.deck.pop()); s.street = "river"; }
  if (live(s).filter(canAct).length < 2) return runOut(s);
  s.toAct = nextIdx(s, s.button, canAct);
  return s;
}
function runOut(s) {
  s.players.forEach(p => { p.bet = 0; });
  while (s.board.length < 5) { s.deck.pop(); if (s.board.length === 0) s.board.push(s.deck.pop(), s.deck.pop(), s.deck.pop()); else s.board.push(s.deck.pop()); }
  s.street = "river";
  return showdown(s);
}
function finishFold(s) {
  const w = live(s)[0];
  const pot = s.players.reduce((n, p) => n + p.total, 0);
  w.stack += pot;
  s.winners = [{ id: w.id, amount: pot, hand: null }];
  s.pots = [{ amount: pot, winners: [w.id], hand: null }];
  s.done = true; s.toAct = -1; s.street = "done"; s.showdown = false;
  s.log.push({ id: w.id, a: "wins", amt: pot });
  return s;
}
export function sidePots(players) {
  const levels = [...new Set(players.filter(p => p.total > 0 && !p.folded).map(p => p.total))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const lv of levels) {
    let amount = 0;
    for (const p of players) amount += Math.max(0, Math.min(p.total, lv) - prev);
    const eligible = players.filter(p => !p.folded && p.total >= lv).map(p => p.id);
    if (amount > 0) pots.push({ amount, eligible });
    prev = lv;
  }
  // Chips from folded players above the top live level go to the last pot.
  const counted = pots.reduce((n, x) => n + x.amount, 0);
  const all = players.reduce((n, p) => n + p.total, 0);
  if (all > counted && pots.length) pots[pots.length - 1].amount += all - counted;
  return pots;
}
function showdown(s) {
  s.street = "showdown"; s.showdown = true; s.toAct = -1;
  const hands = {};
  for (const p of live(s)) hands[p.id] = bestHand([...p.hole, ...s.board]);
  const pots = sidePots(s.players);
  const won = {};
  s.pots = pots.map(pt => {
    let best = null, ws = [];
    for (const id of pt.eligible) { const h = hands[id]; if (!best || cmp(h.score, best) > 0) { best = h.score; ws = [id]; } else if (cmp(h.score, best) === 0) ws.push(id); }
    // Split evenly; odd chips go to the first winner left of the button.
    const share = Math.floor(pt.amount / ws.length); let odd = pt.amount - share * ws.length;
    const order = [...ws].sort((a, b) => ((s.players.findIndex(p => p.id === a) - s.button + s.players.length) % s.players.length) - ((s.players.findIndex(p => p.id === b) - s.button + s.players.length) % s.players.length));
    order.forEach(id => { const amt = share + (odd > 0 ? 1 : 0); odd--; won[id] = (won[id] || 0) + amt; });
    return { amount: pt.amount, winners: ws, hand: hands[ws[0]].name };
  });
  for (const [id, amt] of Object.entries(won)) s.players.find(p => p.id === id).stack += amt;
  s.hands = Object.fromEntries(Object.entries(hands).map(([id, h]) => [id, { name: h.name, cards: h.cards }]));
  s.winners = Object.entries(won).map(([id, amount]) => ({ id, amount, hand: hands[id].name }));
  s.done = true; s.street = "done";
  s.winners.forEach(w => s.log.push({ id: w.id, a: "wins", amt: w.amount, hand: w.hand }));
  return s;
}

// ---------- Blackjack ----------
// Dealer hits to 16 and stands on all 17s. Blackjack pays 3 to 2. Double on any first two cards. One split (no re-split;
// split aces get one card each). No insurance or surrender. Played with 4 decks, shuffled fresh every hand.
export function bjValue(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { const r = c[0]; if (r === "A") { aces++; t += 11; } else if ("TJQK".includes(r)) t += 10; else t += +r; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}
const isBJ = cards => cards.length === 2 && bjValue(cards).total === 21;
const tenVal = c => ("TJQK".includes(c[0]) ? 10 : c[0] === "A" ? 11 : +c[0]);

export function bjNew({ bets, n }, rnd) {
  // bets: [{id, stack, bet}] in seat order, bet > 0 only.
  const players = bets.filter(b => b.bet > 0).map(b => ({ id: b.id, stack: b.stack - b.bet, hands: [{ cards: [], bet: b.bet, done: false, doubled: false, split: false, result: null, payout: 0 }] }));
  if (!players.length) return { error: "Nobody has placed a bet yet." };
  const s = { game: "blackjack", n, deck: freshDeck(4, rnd), players, dealer: { cards: [] }, phase: "playing", turn: null, done: false, log: [] };
  for (let r = 0; r < 2; r++) { players.forEach(p => p.hands[0].cards.push(s.deck.pop())); s.dealer.cards.push(s.deck.pop()); }
  // Dealer peeks for blackjack when showing an ace or a ten.
  if (isBJ(s.dealer.cards)) return bjSettle(s);
  players.forEach(p => { if (isBJ(p.hands[0].cards)) p.hands[0].done = true; });
  s.turn = bjNext(s, { p: 0, h: -1 });
  if (!s.turn) return bjDealer(s);
  return s;
}
function bjNext(s, from) {
  for (let p = from.p; p < s.players.length; p++) {
    const hs = s.players[p].hands;
    for (let h = p === from.p ? from.h + 1 : 0; h < hs.length; h++) if (!hs[h].done) return { p, h };
  }
  return null;
}
export function bjLegal(s, id) {
  if (s.done || !s.turn) return null;
  const pl = s.players[s.turn.p];
  if (pl.id !== id) return null;
  const hand = pl.hands[s.turn.h];
  const first2 = hand.cards.length === 2;
  return {
    hit: true, stand: true,
    double: first2 && pl.stack >= hand.bet && !(hand.split && hand.cards[0][0] === "A"),
    split: first2 && pl.hands.length === 1 && tenVal(hand.cards[0]) === tenVal(hand.cards[1]) && pl.stack >= hand.bet
  };
}
export function bjAct(s, id, type) {
  const L = bjLegal(s, id);
  if (!L) return { error: "It isn’t your turn." };
  if (!L[type]) return { error: "You can’t do that with this hand." };
  const pl = s.players[s.turn.p], hand = pl.hands[s.turn.h];
  if (type === "hit") {
    hand.cards.push(s.deck.pop());
    const v = bjValue(hand.cards).total;
    if (v >= 21) hand.done = true;
  } else if (type === "stand") hand.done = true;
  else if (type === "double") {
    pl.stack -= hand.bet; hand.bet *= 2; hand.doubled = true;
    hand.cards.push(s.deck.pop()); hand.done = true;
  } else if (type === "split") {
    pl.stack -= hand.bet;
    const second = { cards: [hand.cards.pop()], bet: hand.bet, done: false, doubled: false, split: true, result: null, payout: 0 };
    hand.split = true;
    hand.cards.push(s.deck.pop()); second.cards.push(s.deck.pop());
    pl.hands.push(second);
    if (hand.cards[0][0] === "A") { hand.done = true; second.done = true; } // split aces: one card each
    else { if (bjValue(hand.cards).total === 21) hand.done = true; if (bjValue(second.cards).total === 21) second.done = true; }
  }
  s.log.push({ id, a: type });
  if (!hand.done) return s;
  s.turn = bjNext(s, s.turn);
  if (!s.turn) return bjDealer(s);
  return s;
}
function bjDealer(s) {
  s.phase = "dealer";
  const anyLive = s.players.some(p => p.hands.some(h => bjValue(h.cards).total <= 21 && !(isBJ(h.cards) && !h.split)));
  if (anyLive) while (bjValue(s.dealer.cards).total < 17) s.dealer.cards.push(s.deck.pop());
  return bjSettle(s);
}
function bjSettle(s) {
  const d = bjValue(s.dealer.cards).total, dBJ = isBJ(s.dealer.cards);
  for (const p of s.players) for (const h of p.hands) {
    const v = bjValue(h.cards).total, bj = isBJ(h.cards) && !h.split;
    let res, pay;
    if (bj && dBJ) { res = "push"; pay = h.bet; }
    else if (bj) { res = "blackjack"; pay = h.bet + Math.floor(h.bet * 1.5); }
    else if (dBJ) { res = "lose"; pay = 0; }
    else if (v > 21) { res = "bust"; pay = 0; }
    else if (d > 21 || v > d) { res = "win"; pay = h.bet * 2; }
    else if (v === d) { res = "push"; pay = h.bet; }
    else { res = "lose"; pay = 0; }
    h.result = res; h.payout = pay; h.done = true;
    p.stack += pay;
  }
  s.phase = "done"; s.done = true; s.turn = null;
  return s;
}
// Skip someone who's away: stand (blackjack) or check/fold (hold'em).
export function skipTurn(s) {
  if (s.game === "holdem") { const p = s.players[s.toAct]; if (!p) return { error: "Nobody to skip." }; const L = holdemLegal(s, p.id); return holdemAct(s, p.id, { type: L.check ? "check" : "fold" }); }
  if (!s.turn) return { error: "Nobody to skip." };
  return bjAct(s, s.players[s.turn.p].id, "stand");
}
