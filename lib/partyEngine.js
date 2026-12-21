// Party games engine (9 Dec 2026). Pure functions (no database), so every game can be tested on its own.
// lib/party.js keeps one state object per party and saves it after every move.
// state: { game, settings, order: [player ids in joining order], scores: {id: n}, round, phase, turn, turns, data, over, log }
import { PARTY_GAMES, MOST_LIKELY, NEVER, HOT_SEAT, FIBS, ELF_PLACES, CARD_RULES, DARES, cleanText } from "./partyContent";
import { wordPool, matches } from "./sketchwords";
import { EVE, EVE_DEFAULTS, eveStart, eveAct, eveView, eveLeave, eveAfterLeave } from "./partyEve";

const RANKS = "23456789TJQKA", SUITS = "shdc";
const deck = rnd => { const d = []; for (const s of SUITS) for (const r of RANKS) d.push(r + s); return shuffle(d, rnd); };
function shuffle(a, rnd = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const rankOf = c => RANKS.indexOf(c[0]);
const pickFresh = (s, key, n, rnd) => {           // a random index in 0..n-1 not used yet in this party
  s.used = s.used || {}; const used = s.used[key] = s.used[key] || [];
  if (used.length >= n) used.length = 0;
  const free = []; for (let i = 0; i < n; i++) if (!used.includes(i)) free.push(i);
  const i = free[Math.floor(rnd() * free.length)]; used.push(i); return i;
};
const add = (s, id, n = 1) => { s.scores[id] = (s.scores[id] || 0) + n; };
const err = m => ({ error: m });
const norm = t => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const TURN_GAMES = new Set(["hotseat", "cards", "higherlower", "charades", "dares"]);
export const isTurnGame = g => TURN_GAMES.has(g);
const current = s => s.order.length ? s.order[s.turn % s.order.length] : null;

export const DEFAULTS = {
  mostlikely: { rounds: 10 }, never: { rounds: 15 }, hotseat: { rounds: 2 }, fib: { rounds: 6 }, elf: { rounds: 3, minutes: 5 },
  cards: {}, higherlower: { rounds: 3 }, charades: { rounds: 2, secs: 60 }, twotruths: {}, dares: { rounds: 3, packs: ["silly", "talent", "kind", "festive"] },
  ...EVE_DEFAULTS
};

export function newParty(game, settings = {}) {
  const st = { ...DEFAULTS[game], ...settings };
  return { game, settings: st, order: [], scores: {}, round: 0, phase: "lobby", turn: 0, turns: 0, data: {}, over: false, log: [] };
}
export function addPlayer(s, id) {
  if (!s.order.includes(id)) { s.order.push(id); if (!(id in s.scores)) s.scores[id] = 0; if (s.game === "never" && s.data.fingers && !(id in s.data.fingers)) s.data.fingers[id] = 5; }
  return s;
}
export function removePlayer(s, id) {
  const i = s.order.indexOf(id);
  if (i < 0) return s;
  if (EVE.has(s.game)) { eveLeave(s, id); s.order.splice(i, 1); if (s.order.length && s.turn >= s.order.length) s.turn = 0; return eveAfterLeave(s); }
  const cur = s.order.length ? s.turn % s.order.length : 0;
  const wasTurn = isTurnGame(s.game) && cur === i && s.phase !== "lobby" && !s.over;
  s.order.splice(i, 1);
  if (!s.order.length) { s.turn = 0; return s; }
  if (wasTurn) { s.turns++; s.turn = i % s.order.length; if (s.game === "higherlower") s.data.streak = 0; return nextRound(s); }
  s.turn = i < cur ? cur - 1 : cur;
  return s;
}

export function start(s, rnd = Math.random, now = Date.now()) {
  if (s.phase !== "lobby") return err("The game has already started.");
  const min = PARTY_GAMES[s.game].min;
  if (s.order.length < min) return err(`You need at least ${min} players for ${PARTY_GAMES[s.game].name}.`);
  s.turn = 0; s.turns = 0; s.round = 0;
  if (EVE.has(s.game)) return eveStart(s, rnd, now);
  if (s.game === "never") { s.data.fingers = {}; s.order.forEach(id => { s.data.fingers[id] = 5; s.scores[id] = 5; }); }
  if (s.game === "cards") s.data.deck = deck(rnd);
  if (s.game === "higherlower") { s.data.deck = deck(rnd); s.data.card = s.data.deck.pop(); s.data.streak = 0; }
  if (s.game === "twotruths") { s.phase = "write"; s.data.entries = {}; return s; }
  return nextRound(s, rnd, now);
}

// Total turns for turn games: everyone gets "rounds" goes.
const turnLimit = s => s.game === "cards" ? Infinity : s.order.length * (s.settings.rounds || 1);

function nextRound(s, rnd = Math.random, now = Date.now()) {
  const g = s.game, d = s.data;
  if (!isTurnGame(g) && g !== "twotruths" && s.round >= s.settings.rounds) return finish(s);
  if (isTurnGame(g) && s.turns >= turnLimit(s)) return finish(s);
  s.round++;
  switch (g) {
    case "mostlikely": s.phase = "vote"; d.prompt = MOST_LIKELY[pickFresh(s, "ml", MOST_LIKELY.length, rnd)]; d.votes = {}; d.result = null; break;
    case "never": s.phase = "answer"; d.prompt = NEVER[pickFresh(s, "nv", NEVER.length, rnd)]; d.answers = {}; d.result = null; break;
    case "hotseat": s.phase = "answer"; d.hot = current(s); d.question = HOT_SEAT[pickFresh(s, "hs", HOT_SEAT.length, rnd)]; d.claim = null; d.votes = {}; d.result = null; break;
    case "fib": { s.phase = "write"; const i = pickFresh(s, "fb", FIBS.length, rnd); d.fact = i; d.fibs = {}; d.hidden = []; d.options = null; d.picks = {}; d.result = null; break; }
    case "elf": {
      s.phase = "talk"; d.place = ELF_PLACES[pickFresh(s, "el", ELF_PLACES.length, rnd)];
      d.elf = s.order[Math.floor(rnd() * s.order.length)];
      d.endsAt = now + (s.settings.minutes || 5) * 60000; d.accuse = {}; d.guess = null; d.result = null;
      d.choices = shuffle([d.place, ...shuffle(ELF_PLACES.filter(p => p !== d.place), rnd).slice(0, 9)], rnd);
      break;
    }
    case "cards": s.phase = "flip"; d.card = null; d.by = null; break;
    case "higherlower": s.phase = "guess"; d.last = null; break;
    case "charades": s.phase = "ready"; d.actor = current(s); d.word = null; d.endsAt = null; d.got = []; d.skips = 3; break;
    case "dares": s.phase = "spin"; d.player = current(s); d.dare = null; break;
  }
  return s;
}
function endTurn(s, rnd, now) {
  s.turns++; s.turn = s.order.length ? (s.turn + 1) % s.order.length : 0;
  if (s.game === "higherlower") s.data.streak = 0;
  return nextRound(s, rnd, now);
}
function finish(s) { s.over = true; s.phase = "over"; return s; }

// ---------- Moves ----------
// ctx: { host: boolean, now, rnd }. Returns the new state or { error }.
export function act(s, me, move, data = {}, ctx = {}) {
  const rnd = ctx.rnd || Math.random, now = ctx.now || Date.now(), host = !!ctx.host;
  if (s.over) return err("This game has finished.");
  if (EVE.has(s.game)) return eveAct(s, me, move, data, { host, rnd, now });
  if (!s.order.includes(me) && !(host && ["next", "reveal", "award", "hide", "begin", "vote", "skipturn"].includes(move))) return err("Join the game first.");
  const d = s.data, players = s.order;
  if (move === "award") { if (!host) return err("Only the host can give points."); if (!players.includes(data.target)) return err("Pick a player."); add(s, data.target, 1); s.log.push({ a: "award", to: data.target }); return s; }
  if (move === "skipturn") { if (!host || !isTurnGame(s.game)) return err("Only the host can skip a turn."); return endTurn(s, rnd, now); }
  switch (s.game) {
    case "mostlikely": {
      if (move === "vote") { if (s.phase !== "vote") return err("Voting has closed."); if (!players.includes(data.target)) return err("Pick someone in the game."); d.votes[me] = data.target; if (players.every(id => d.votes[id])) reveal(s); return s; }
      if (move === "reveal" && host && s.phase === "vote") { reveal(s); return s; }
      if (move === "next" && host && s.phase === "reveal") return nextRound(s, rnd, now);
      break;
    }
    case "never": {
      if (move === "answer") { if (s.phase !== "answer") return err("Answers are closed."); if ((d.fingers[me] || 0) <= 0) return err("You’re out of fingers! Watch the others."); d.answers[me] = !!data.have; if (players.filter(id => d.fingers[id] > 0).every(id => id in d.answers)) reveal(s); return s; }
      if (move === "reveal" && host && s.phase === "answer") { reveal(s); return s; }
      if (move === "next" && host && s.phase === "reveal") { if (players.length > 1 && players.filter(id => d.fingers[id] > 0).length <= 1) return finish(s); return nextRound(s, rnd, now); }
      break;
    }
    case "hotseat": {
      if (move === "claim") { if (me !== d.hot || s.phase !== "answer") return err("Only the person in the hot seat does this."); d.claim = data.truth ? "truth" : "bluff"; checkHot(s); return s; }
      if (move === "vote") { if (me === d.hot || s.phase !== "answer") return err("You can’t vote on this one."); d.votes[me] = data.truth ? "truth" : "bluff"; checkHot(s); return s; }
      if (move === "reveal" && host && s.phase === "answer") { if (!d.claim) return err("Waiting for the hot seat to say truth or bluff."); reveal(s); return s; }
      if (move === "next" && (host || me === d.hot) && s.phase === "reveal") return endTurn(s, rnd, now);
      break;
    }
    case "fib": {
      const f = FIBS[d.fact];
      if (move === "write") {
        if (s.phase !== "write") return err("Writing time is over.");
        const c = cleanText(data.text, 40); if (c.error) return c;
        if ([f.a, ...(f.alt || [])].some(a => norm(a) === norm(c.text))) return err("That’s actually the real answer! Write a fake one.");
        if (Object.entries(d.fibs).some(([id, t]) => id !== me && norm(t) === norm(c.text))) return err("Someone already wrote that. Try another.");
        d.fibs[me] = c.text; if (players.every(id => d.fibs[id])) toVote(s, rnd); return s;
      }
      if (move === "hide" && host) { if (!d.fibs[data.target]) return err("Nothing to hide."); if (!d.hidden.includes(data.target)) d.hidden.push(data.target); if (d.options) d.options = d.options.filter(o => o.id !== data.target); return s; }
      if (move === "vote" && host && s.phase === "write") { if (!Object.keys(d.fibs).length) return err("Nobody has written a fib yet."); toVote(s, rnd); return s; }
      if (move === "pick") {
        if (s.phase !== "vote") return err("Not time to pick yet.");
        if (!d.options.some(o => o.id === data.opt)) return err("Pick one of the answers.");
        if (data.opt === me) return err("You can’t pick your own fib!");
        d.picks[me] = data.opt; if (players.every(id => d.picks[id] || !canPick(s, id))) reveal(s); return s;
      }
      if (move === "reveal" && host && s.phase === "vote") { reveal(s); return s; }
      if (move === "next" && host && s.phase === "reveal") return nextRound(s, rnd, now);
      break;
    }
    case "elf": {
      if (move === "vote") { if (s.phase !== "talk") return err("Voting has already started."); if (!host && now < d.endsAt) return err("Keep talking until the time is up (or the host starts the vote)."); s.phase = "vote"; return s; }
      if (move === "accuse") { if (s.phase !== "vote") return err("Not time to vote yet."); if (me === d.elf) return err("You’re the elf: guess the place instead!"); if (!players.includes(data.target) || data.target === me) return err("Pick someone else."); d.accuse[me] = data.target; checkElf(s); return s; }
      if (move === "guess") { if (s.phase !== "vote" && s.phase !== "talk") return err("Too late to guess."); if (me !== d.elf) return err("Only the elf guesses the place."); if (!d.choices.includes(data.place)) return err("Pick one of the places."); d.guess = data.place; if (s.phase === "talk") s.phase = "vote"; checkElf(s); return s; }
      if (move === "reveal" && host && s.phase === "vote") { reveal(s); return s; }
      if (move === "next" && host && s.phase === "reveal") return nextRound(s, rnd, now);
      break;
    }
    case "cards": {
      if (move === "flip") {
        if (me !== current(s) && !host) return err("It’s not your turn to flip.");
        if (!d.deck.length) return finish(s);
        const c = d.deck.pop(); const r = c[0] === "T" ? "10" : c[0];
        d.card = c; d.by = current(s); d.rule = r;
        d.question = r === "2" || r === "3" ? HOT_SEAT[pickFresh(s, "hs", HOT_SEAT.length, rnd)] : null;
        d.dare = ["4", "6", "7", "9", "Q"].includes(r) ? allDares()[pickFresh(s, "dr", allDares().length, rnd)] : null;
        d.left = d.deck.length;
        s.turns++; s.turn = (s.turn + 1) % players.length;
        if (!d.deck.length) d.last = true;
        return s;
      }
      if (move === "next" && host && d.last) return finish(s);
      break;
    }
    case "higherlower": {
      if (move === "guess") {
        if (me !== current(s)) return err("It’s not your turn.");
        if (!["higher", "lower"].includes(data.dir)) return err("Higher or lower?");
        if (!d.deck.length) d.deck = deck(rnd);
        const next = d.deck.pop(), a = rankOf(d.card), b = rankOf(next);
        const res = b === a ? "same" : (b > a) === (data.dir === "higher") ? "right" : "wrong";
        d.last = { from: d.card, to: next, dir: data.dir, res, by: me }; d.card = next;
        if (res === "right") { d.streak++; add(s, me, 1); }
        if (res === "wrong") { d.streak = 0; return endTurn(s, rnd, now); }
        return s;
      }
      if (move === "pass") { if (me !== current(s)) return err("It’s not your turn."); return endTurn(s, rnd, now); }
      break;
    }
    case "charades": {
      const late = d.endsAt && now > d.endsAt + 1500;
      if (move === "begin") { if (me !== d.actor || s.phase !== "ready") return err("Wait for your turn."); s.phase = "acting"; d.endsAt = now + (s.settings.secs || 60) * 1000; newWord(s, rnd); return s; }
      if (move === "got") {
        if (me !== d.actor || s.phase !== "acting") return err("Only the actor taps this.");
        if (late) { s.phase = "done"; return err("Time’s up!"); }
        if (data.by && (!players.includes(data.by) || data.by === me)) return err("Pick who guessed it.");
        add(s, me, 1); if (data.by) add(s, data.by, 1);
        d.got.push({ word: d.word.word, by: data.by || null }); newWord(s, rnd); return s;
      }
      if (move === "skip") { if (me !== d.actor || s.phase !== "acting") return err("Only the actor can skip."); if (d.skips <= 0) return err("No skips left this turn."); d.skips--; d.got.push({ word: d.word.word, skipped: true }); newWord(s, rnd); return s; }
      if (move === "next" && (host || me === d.actor)) { if (s.phase === "acting" && now < d.endsAt) return err("The clock is still running."); return endTurn(s, rnd, now); }
      break;
    }
    case "twotruths": {
      if (move === "write") {
        if (s.phase !== "write") return err("Writing time is over.");
        const st = (data.s || []).slice(0, 3); if (st.length !== 3) return err("Write three statements.");
        const out = [];
        for (const x of st) { const c = cleanText(x, 90); if (c.error) return c; out.push(c.text); }
        if (![0, 1, 2].includes(data.lie)) return err("Tap which one is the lie.");
        d.entries[me] = { s: out, lie: data.lie }; return s;
      }
      if (move === "hide" && host) { if (d.entries[data.target]) d.entries[data.target].hidden = true; if (d.queue) d.queue = d.queue.filter(id => id !== data.target || id === d.queue[0]); return s; }
      if (move === "begin" && host && s.phase === "write") {
        const ids = Object.keys(d.entries).filter(id => !d.entries[id].hidden);
        if (ids.length < 1) return err("Nobody has written theirs yet.");
        d.queue = shuffle(ids, rnd); return voteNext(s);
      }
      if (move === "pick") { if (s.phase !== "vote") return err("Not time to vote."); if (me === d.author) return err("You can’t vote on your own!"); if (![0, 1, 2].includes(data.idx)) return err("Pick one."); d.picks[me] = data.idx; if (players.filter(id => id !== d.author).every(id => id in d.picks)) reveal(s); return s; }
      if (move === "reveal" && host && s.phase === "vote") { reveal(s); return s; }
      if (move === "next" && host && s.phase === "reveal") return voteNext(s);
      break;
    }
    case "dares": {
      if (move === "spin") { if (me !== d.player && !host) return err("It’s not your turn to spin."); if (s.phase !== "spin") return err("Do the dare first!"); const list = allDares(s.settings.packs); d.dare = list[pickFresh(s, "dr" + (s.settings.packs || []).join(), list.length, rnd)]; d.spin = (d.spin || 0) + 1; s.phase = "dare"; return s; }
      if (move === "done") { if (s.phase !== "dare" || (me !== d.player && !host)) return err("Not yet."); add(s, d.player, 1); s.log.push({ a: "dare", by: d.player }); return endTurn(s, rnd, now); }
      if (move === "pass") { if (s.phase !== "dare" || (me !== d.player && !host)) return err("Not yet."); return endTurn(s, rnd, now); }
      break;
    }
  }
  return err(host ? "That move isn’t available right now." : "Only the host can do that, or it isn’t time yet.");
}
const allDares = packs => (packs && packs.length ? packs : Object.keys(DARES)).flatMap(k => DARES[k] || []);
function newWord(s, rnd) {
  const pool = wordPool(null, s.settings.level === "advanced" ? "advanced" : "beginner");
  s.data.word = pool[pickFresh(s, "wd" + (s.settings.level || ""), pool.length, rnd)];
}
const canPick = (s, id) => s.data.options && s.data.options.some(o => o.id !== id);
function toVote(s, rnd) {
  const d = s.data, f = FIBS[d.fact];
  d.salt = Math.floor(rnd() * 1e9).toString(36);
  d.options = shuffle([{ id: "real", text: f.a }, ...Object.entries(d.fibs).filter(([id]) => !d.hidden.includes(id)).map(([id, text]) => ({ id, text }))], rnd);
  s.phase = "vote";
}
function checkHot(s) { const d = s.data; if (d.claim && s.order.filter(id => id !== d.hot).every(id => d.votes[id])) reveal(s); }
function checkElf(s) { const d = s.data; if (d.guess && s.order.filter(id => id !== d.elf).every(id => d.accuse[id])) reveal(s); }
function voteNext(s) {
  const d = s.data;
  if (!d.queue.length) return finish(s);
  d.author = d.queue.shift(); d.picks = {}; d.result = null; s.round++; s.phase = "vote"; return s;
}

// Show the answers and give out points.
function reveal(s) {
  const d = s.data;
  switch (s.game) {
    case "mostlikely": {
      const tally = {}; Object.values(d.votes).forEach(t => (tally[t] = (tally[t] || 0) + 1));
      const top = Math.max(0, ...Object.values(tally)); const winners = Object.keys(tally).filter(k => tally[k] === top && top > 0);
      winners.forEach(w => add(s, w, 1));
      Object.entries(d.votes).forEach(([v, t]) => { if (winners.includes(t)) add(s, v, 1); });
      d.result = { tally, winners }; break;
    }
    case "never": {
      const have = Object.keys(d.answers).filter(id => d.answers[id]);
      have.forEach(id => { d.fingers[id] = Math.max(0, (d.fingers[id] || 0) - 1); s.scores[id] = d.fingers[id]; });
      d.result = { have, havent: Object.keys(d.answers).filter(id => !d.answers[id]) }; break;
    }
    case "hotseat": {
      const right = [], wrong = [];
      Object.entries(d.votes).forEach(([v, x]) => (x === d.claim ? right : wrong).push(v));
      right.forEach(v => add(s, v, 1)); add(s, d.hot, wrong.length);
      d.result = { claim: d.claim, right, wrong }; break;
    }
    case "fib": {
      const gained = {};
      Object.entries(d.picks).forEach(([p, o]) => { if (o === "real") { add(s, p, 2); gained[p] = (gained[p] || 0) + 2; } else if (s.order.includes(o)) { add(s, o, 1); gained[o] = (gained[o] || 0) + 1; } });
      d.result = { real: FIBS[d.fact].a, picks: d.picks, gained }; break;
    }
    case "elf": {
      const tally = {}; Object.values(d.accuse).forEach(t => (tally[t] = (tally[t] || 0) + 1));
      const top = Math.max(0, ...Object.values(tally)); const leaders = Object.keys(tally).filter(k => tally[k] === top);
      const caught = leaders.length === 1 && leaders[0] === d.elf;
      Object.entries(d.accuse).forEach(([v, t]) => { if (t === d.elf) add(s, v, 1); });
      if (!caught) add(s, d.elf, 2);
      const placeRight = d.guess === d.place; if (placeRight) add(s, d.elf, 2);
      d.result = { caught, tally, placeRight }; break;
    }
    case "twotruths": {
      const e = d.entries[d.author]; const right = [], fooled = [];
      Object.entries(d.picks).forEach(([v, i]) => (i === e.lie ? right : fooled).push(v));
      right.forEach(v => add(s, v, 1)); add(s, d.author, fooled.length);
      d.result = { lie: e.lie, right, fooled }; break;
    }
  }
  s.phase = "reveal";
}

// ---------- What each phone sees ----------
// Hidden until the reveal: other people's votes and answers, who wrote which fib, the elf and the place (for the elf), the lie.
export function viewFor(s, me, now = Date.now()) {
  if (EVE.has(s.game)) return eveView(s, me, now);
  const d = s.data, rev = s.phase === "reveal" || s.over;
  const base = { game: s.game, settings: s.settings, order: s.order, scores: s.scores, round: s.round, phase: s.phase, over: s.over, turn: isTurnGame(s.game) ? current(s) : null, turnsLeft: isTurnGame(s.game) && s.game !== "cards" ? Math.max(0, turnLimit(s) - s.turns) : null, now };
  const done = obj => Object.keys(obj || {});
  switch (s.game) {
    case "mostlikely": return { ...base, prompt: d.prompt, voted: done(d.votes), myVote: d.votes && d.votes[me] || null, result: rev ? d.result : null };
    case "never": return { ...base, prompt: d.prompt, fingers: d.fingers || {}, answered: done(d.answers), myAnswer: d.answers ? d.answers[me] : undefined, result: rev ? d.result : null };
    case "hotseat": return { ...base, hot: d.hot, question: d.question, claimed: !!d.claim, myClaim: me === d.hot ? d.claim : null, voted: done(d.votes), myVote: d.votes && d.votes[me] || null, result: rev ? d.result : null, votes: rev ? d.votes : null };
    case "fib": {
      const f = FIBS[d.fact] || {};
      return { ...base, question: f.q, wrote: done(d.fibs), myFib: d.fibs && d.fibs[me] || null, hidden: d.hidden || [],
        options: d.options ? d.options.map(o => ({ id: o.id === me ? "mine" : o.id === "real" ? (rev ? "real" : "opt-" + hashId("real" + d.salt)) : "opt-" + hashId(o.id + d.salt), text: o.text, mine: o.id === me, real: rev && o.id === "real", author: rev && o.id !== "real" ? o.id : null })) : null,
        picked: done(d.picks), myPick: d.picks && d.picks[me] ? "opt-" + hashId(d.picks[me] + d.salt) : null,
        result: rev ? d.result : null, picks: rev ? d.picks : null };
    }
    case "elf": {
      const amElf = me === d.elf;
      return { ...base, amElf, place: amElf && !rev ? null : d.place, choices: amElf ? d.choices : null, endsAt: d.endsAt, accused: done(d.accuse), myAccuse: d.accuse && d.accuse[me] || null,
        guessed: !!d.guess, myGuess: amElf ? d.guess : null, elf: rev ? d.elf : null, guess: rev ? d.guess : null, result: rev ? d.result : null, accuse: rev ? d.accuse : null };
    }
    case "cards": return { ...base, card: d.card, by: d.by, rule: d.rule ? { rank: d.rule, title: CARD_RULES[d.rule][0], text: CARD_RULES[d.rule][1] } : null, question: d.question, dare: d.dare, left: d.deck ? d.deck.length : 52, last: !!d.last };
    case "higherlower": return { ...base, card: d.card, last: d.last, streak: d.streak, left: d.deck ? d.deck.length : 0 };
    case "charades": {
      const timeUp = s.phase === "acting" && d.endsAt && now > d.endsAt;
      return { ...base, actor: d.actor, endsAt: d.endsAt, timeUp, word: me === d.actor && s.phase === "acting" && !timeUp ? d.word && d.word.word : null, theme: d.word && d.word.theme, got: d.got, skips: d.skips };
    }
    case "twotruths": {
      const e = d.author ? d.entries[d.author] : null;
      return { ...base, written: done(d.entries).filter(id => !d.entries[id].hidden), mine: d.entries && d.entries[me] || null, author: d.author || null, statements: e ? e.s : null,
        queueLeft: d.queue ? d.queue.length : null, picked: done(d.picks), myPick: d.picks ? d.picks[me] : undefined, result: rev ? d.result : null, picks: rev ? d.picks : null };
    }
    case "dares": return { ...base, player: d.player, dare: d.dare, spin: d.spin || 0, packs: s.settings.packs };
  }
  return base;
}
// Short stable label so other players can't tell whose fib is whose before the reveal.
function hashId(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); }
export function resolveOpt(s, label) {
  const o = (s.data.options || []).find(x => "opt-" + hashId(x.id + s.data.salt) === label);
  return o ? o.id : null;
}
