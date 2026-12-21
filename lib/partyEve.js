// Christmas Eve games (22 Dec 2026, Judah: "build all the games you suggested… add them to live games"). Nine games on
// the party engine (lib/partyEngine.js hands these over), so they get sessions, hosts, private per-phone views, the TV
// watch view and notifications for free. Pure functions: no database here.
//  swap       Gift Swap: open a new gift or steal an opened one; gifts freeze after N steals; optional final swap.
//  oddone     Odd One Out: everyone has the same word except one, who has a close one and doesn't know it.
//  forehead   Forehead Guess: phone on the forehead, the room gives clues; tilt to score or pass.
//  missions   Secret Missions: secret silly missions through the evening; others can catch you.
//  telephone  Sketch Telephone: write → draw → guess → draw… along a chain, then the reveal.
//  parcel     Pass the Parcel: music on one phone, stops at random; the holder does a forfeit.
//  babyphoto  Baby Photo Guess: everyone adds a childhood photo; guess whose it is.
//  race       Reindeer Race: tap to race across the screen.
//  carol      Hum the Carol: hum the song on your phone; first to name it scores with you.
import { cleanText } from "./partyContent";
import { EVE_GAMES, ODD_PAIRS, FOREHEAD_WORDS, MISSIONS, PHRASES, FORFEITS, CAROLS, KID_SONGS } from "./partyEveContent";

export const EVE = new Set(Object.keys(EVE_GAMES));
export const EVE_DEFAULTS = {
  swap: { steals: 3, final: true }, oddone: { rounds: 3 }, forehead: { rounds: 2, secs: 60, custom: [] }, missions: { minutes: 90 },
  telephone: { steps: 0 }, parcel: { rounds: 8 }, babyphoto: {}, race: { rounds: 3 }, carol: { rounds: 2, secs: 60, pack: "both" }
};

function shuffle(a, rnd = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pickFresh = (s, key, n, rnd) => {
  s.used = s.used || {}; const used = s.used[key] = s.used[key] || [];
  if (used.length >= n) used.length = 0;
  const free = []; for (let i = 0; i < n; i++) if (!used.includes(i)) free.push(i);
  const i = free[Math.floor(rnd() * free.length)]; used.push(i); return i;
};
const add = (s, id, n = 1) => { if (id && s.order.includes(id)) s.scores[id] = (s.scores[id] || 0) + n; };
const err = m => ({ error: m });
const norm = t => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const finish = s => { s.over = true; s.phase = "over"; return s; };
const others = (s, id) => s.order.filter(x => x !== id);
const uid = rnd => Math.floor(rnd() * 1e9).toString(36);

// ---------- Start ----------
export function eveStart(s, rnd = Math.random, now = Date.now()) {
  const d = s.data = {};
  s.round = 0; s.turn = 0; s.turns = 0;
  switch (s.game) {
    case "swap":
      d.queue = shuffle(s.order, rnd); d.i = 0; d.actor = d.queue[0]; d.gifts = []; d.blocked = null; d.total = d.queue.length; d.feed = [];
      s.phase = "turn"; return s;
    case "oddone": return oddRound(s, rnd);
    case "forehead": case "carol": return wordTurn(s, rnd);
    case "missions":
      d.endsAt = now + (s.settings.minutes || 90) * 60000; d.mission = {}; d.swaps = {}; d.feed = []; d.claims = [];
      s.order.forEach(id => assign(s, id, rnd)); s.phase = "live"; return s;
    case "telephone": {
      const n = s.order.length;
      d.players = [...s.order]; d.steps = s.settings.steps > 0 ? Math.min(n, s.settings.steps) : n; d.step = 0;
      d.chains = d.players.map(id => ({ by: id, items: [] })); d.sugg = {}; d.likes = {};
      d.players.forEach(id => { d.sugg[id] = PHRASES[pickFresh(s, "ph", PHRASES.length, rnd)]; });
      s.phase = "write"; return s;
    }
    case "parcel": s.phase = "ready"; d.holder = null; d.forfeit = null; return s;
    case "babyphoto": s.phase = "collect"; d.photos = {}; d.queue = null; d.cur = null; d.picks = {}; d.result = null; d.seen = []; return s;
    case "race": s.phase = "ready"; d.pos = {}; d.finish = []; return s;
  }
  return s;
}

// ---------- Moves ----------
// ctx: { host, rnd, now }. The engine has already checked the game isn't over.
export function eveAct(s, me, move, data = {}, ctx = {}) {
  const rnd = ctx.rnd || Math.random, now = ctx.now || Date.now(), host = !!ctx.host;
  const d = s.data, inGame = s.order.includes(me);
  if (move === "award") { if (!host) return err("Only the host can give points."); if (!s.order.includes(data.target)) return err("Pick a player."); add(s, data.target, 1); return s; }
  if (s.phase === "lobby") return err("The game hasn’t started yet.");
  switch (s.game) {
    case "swap": {
      if (me !== d.actor && !host) return err("It isn’t your turn yet.");
      if (move === "open") {
        if (s.phase !== "turn") return err("Every gift is open.");
        if (d.gifts.length >= d.total) return err("There are no wrapped gifts left.");
        const c = String(data.desc || "").trim() ? cleanText(data.desc, 50) : { text: "" }; if (c.error) return c;
        d.gifts.push({ id: "g" + (d.gifts.length + 1), desc: c.text || "A mystery gift", holder: d.actor, steals: 0, by: d.actor });
        d.feed.push({ a: "open", who: d.actor, gift: "g" + d.gifts.length });
        d.blocked = null; d.i++;
        while (d.i < d.queue.length && d.gifts.some(g => g.holder === d.queue[d.i])) d.i++;
        if (d.i >= d.queue.length || d.gifts.length >= d.total) {
          if (s.settings.final && d.queue.length > 1 && s.order.includes(d.queue[0])) { s.phase = "final"; d.actor = d.queue[0]; }
          else return finish(s);
        } else d.actor = d.queue[d.i];
        return s;
      }
      if (move === "steal") {
        const g = d.gifts.find(x => x.id === data.gift);
        if (!g) return err("Pick a gift that’s been opened.");
        if (g.holder === d.actor) return err("That one’s already yours.");
        if (g.steals >= (s.settings.steals || 3)) return err("That gift is frozen: it’s been stolen too many times.");
        if (s.phase === "turn" && g.id === d.blocked) return err("You can’t steal straight back the gift that was just taken from you.");
        const victim = g.holder;
        if (s.phase === "final") {
          const mine = d.gifts.find(x => x.holder === d.actor);
          g.holder = d.actor; if (mine) mine.holder = victim; g.steals++;
          d.feed.push({ a: "final", who: d.actor, from: victim, gift: g.id }); return finish(s);
        }
        g.holder = d.actor; g.steals++; d.blocked = g.id;
        d.feed.push({ a: "steal", who: d.actor, from: victim, gift: g.id });
        d.actor = victim; return s;
      }
      if (move === "keep") { if (s.phase !== "final") return err("Not now."); d.feed.push({ a: "keep", who: d.actor }); return finish(s); }
      break;
    }
    case "oddone": {
      if (move === "vote") { if (!host) return err("Only the host starts the vote."); if (s.phase !== "clue") return err("Voting has started."); s.phase = "vote"; return s; }
      if (move === "accuse") {
        if (!inGame) return err("Join the game first.");
        if (s.phase !== "vote") return err("Not time to vote yet.");
        if (!s.order.includes(data.target) || data.target === me) return err("Pick someone else.");
        d.votes[me] = data.target; if (s.order.every(id => d.votes[id])) oddReveal(s); return s;
      }
      if (move === "reveal") { if (!host || s.phase !== "vote") return err("Not now."); oddReveal(s); return s; }
      if (move === "guess") {
        if (s.phase !== "oddguess" || me !== d.odd) return err("Only the odd one out guesses now.");
        const c = cleanText(data.text, 40); if (c.error) return c;
        d.guess = c.text; d.result.guessRight = norm(c.text) === norm(d.word);
        if (d.result.guessRight) add(s, d.odd, 2);
        s.phase = "reveal"; return s;
      }
      if (move === "next") {
        if (!host) return err("Only the host moves on.");
        if (s.phase === "oddguess") { s.phase = "reveal"; return s; }
        if (s.phase !== "reveal") return err("Not yet.");
        return oddRound(s, rnd);
      }
      break;
    }
    case "forehead": case "carol": {
      const actor = d.actor, mine = me === actor || host;
      const late = d.endsAt && now > d.endsAt + 1500;
      if (move === "begin") { if (!mine || s.phase !== "ready") return err("Wait for your turn."); s.phase = "acting"; d.endsAt = now + (s.settings.secs || 60) * 1000; nextWord(s, rnd); return s; }
      if (move === "got") {
        if (!mine || s.phase !== "acting") return err("Only the player whose turn it is taps this.");
        if (late) return err("Time’s up!");
        if (data.by && (!s.order.includes(data.by) || data.by === actor)) return err("Pick who guessed it.");
        add(s, actor, 1); if (s.game === "carol" && data.by) add(s, data.by, 1);
        d.got.push({ word: d.word, by: data.by || null }); nextWord(s, rnd); return s;
      }
      if (move === "pass") {
        if (!mine || s.phase !== "acting") return err("Only the player whose turn it is can pass.");
        if (late) return err("Time’s up!");
        if (s.game === "carol" && d.skips <= 0) return err("No skips left this turn.");
        if (s.game === "carol") d.skips--;
        d.got.push({ word: d.word, skipped: true }); nextWord(s, rnd); return s;
      }
      if (move === "next") {
        if (!mine) return err("Only the player whose turn it is, or the host, moves on.");
        if (s.phase === "acting" && now < d.endsAt) return err("The clock is still running.");
        s.turns++; s.turn = (s.turn + 1) % Math.max(1, s.order.length); return wordTurn(s, rnd);
      }
      break;
    }
    case "missions": {
      const up = now > d.endsAt;
      if (move === "next" || move === "stop") { if (!host) return err("Only the host can end it."); return finish(s); }
      if (!inGame) return err("Join the game first.");
      if (up) return err("Time’s up! The host can show the results.");
      if (move === "complete") {
        const m = d.mission[me]; if (!m) return err("You don’t have a mission right now.");
        add(s, me, 2); d.feed.push({ a: "done", who: me, t: m.t, target: m.target, at: now }); assign(s, me, rnd); return s;
      }
      if (move === "swap") {
        if ((d.swaps[me] || 0) >= 1) return err("You’ve already swapped your mission once.");
        d.swaps[me] = (d.swaps[me] || 0) + 1; assign(s, me, rnd); return s;
      }
      if (move === "accuse") {
        if (!s.order.includes(data.target) || data.target === me) return err("Pick someone else.");
        if (d.claims.some(c => c.by === me && c.target === data.target)) return err("You’ve already called them out. Wait for their answer.");
        if (d.claims.filter(c => c.by === me).length >= 2) return err("Wait for your other call-outs to be answered first.");
        d.claims.push({ id: uid(rnd), by: me, target: data.target, at: now }); return s;
      }
      if (move === "answer") {
        const c = d.claims.find(x => x.id === data.claim);
        if (!c || c.target !== me) return err("That isn’t for you.");
        d.claims = d.claims.filter(x => x !== c);
        if (data.yes) {
          const m = d.mission[me];
          add(s, c.by, 1); d.feed.push({ a: "caught", who: c.by, target: me, t: m ? m.t : null, mt: m ? m.target : null, at: now });
          assign(s, me, rnd);
        } else d.feed.push({ a: "missed", who: c.by, target: me, at: now });
        return s;
      }
      break;
    }
    case "telephone": {
      if (move === "submit") {
        if (!d.players.includes(me)) return err("You joined after the chains were made. Watch this one!");
        if (s.phase === "reveal") return err("Everything’s in.");
        const c = chainOf(s, me), ch = d.chains[c];
        if (ch.items.length !== d.step) return err("You’ve already done this step. Waiting for the others.");
        const draw = d.step % 2 === 1;
        if (draw) {
          const st = cleanStrokes(data.strokes); if (st.error) return st;
          ch.items.push({ kind: "draw", by: me, strokes: st.strokes });
        } else {
          const t = cleanText(data.text || (d.step === 0 ? d.sugg[me] : ""), 60); if (t.error) return t;
          if (!t.text) return err(d.step === 0 ? "Write a phrase first." : "Write your guess first.");
          ch.items.push({ kind: "text", by: me, text: t.text });
        }
        if (d.chains.every(x => x.items.length > d.step)) teleNext(s);
        return s;
      }
      if (move === "skip") {
        if (!host) return err("Only the host can move on.");
        if (s.phase === "reveal") return err("Use Next.");
        const draw = d.step % 2 === 1;
        d.chains.forEach((ch, c) => { if (ch.items.length === d.step) ch.items.push(draw ? { kind: "draw", by: handler(s, c), strokes: [], skipped: true } : { kind: "text", by: handler(s, c), text: "(skipped)", skipped: true }); });
        teleNext(s); return s;
      }
      if (move === "like") {
        if (s.phase !== "reveal") return err("Not yet.");
        const ch = d.chains[d.show], it = ch && ch.items[data.step];
        if (!it || it.skipped) return err("Pick something to like.");
        if (it.by === me) return err("You can’t like your own!");
        const k = `${d.show}:${data.step}`; d.likes[k] = d.likes[k] || [];
        if (d.likes[k].includes(me)) return err("You already liked that one.");
        d.likes[k].push(me); add(s, it.by, 1); return s;
      }
      if (move === "next") {
        if (!host) return err("Only the host moves on.");
        if (s.phase !== "reveal") return err("Not yet.");
        d.show++; if (d.show >= d.chains.length) return finish(s); return s;
      }
      break;
    }
    case "parcel": {
      if (move === "play") { if (s.phase !== "ready") return err("Finish this forfeit first."); s.phase = "music"; d.stopAt = now + Math.round((8 + rnd() * 17) * 1000); d.holder = null; d.forfeit = null; return s; }
      if (move === "holder") {
        if (s.phase !== "music") return err("The music isn’t playing.");
        if (now < d.stopAt - 500) return err("The music hasn’t stopped yet!");
        if (data.target !== "other" && !s.order.includes(data.target)) return err("Who’s holding it?");
        s.round++; d.holder = data.target; d.prize = s.round >= (s.settings.rounds || 8);
        d.forfeit = d.prize ? null : FORFEITS[pickFresh(s, "ff", FORFEITS.length, rnd)];
        s.phase = "forfeit"; return s;
      }
      if (move === "done") {
        if (s.phase !== "forfeit") return err("Not now.");
        add(s, d.holder, d.prize ? 3 : 1);
        if (d.prize) return finish(s);
        s.phase = "ready"; return s;
      }
      break;
    }
    case "babyphoto": {
      if (move === "photo") {
        if (!inGame) return err("Join the game first.");
        if (s.phase !== "collect") return err("Photos are closed.");
        if (!/^[0-9a-f-]{36}$/i.test(String(data.media || ""))) return err("That photo didn’t upload.");
        d.photos[me] = data.media; return s;
      }
      if (move === "begin") {
        if (!host) return err("Only the host starts the guessing.");
        if (s.phase !== "collect") return err("Already started.");
        const ids = Object.keys(d.photos).filter(id => s.order.includes(id));
        if (ids.length < 2) return err("Wait for at least two photos.");
        d.queue = shuffle(ids, rnd); return babyNext(s);
      }
      if (move === "pick") {
        if (!inGame) return err("Join the game first.");
        if (s.phase !== "guess") return err("Not time to guess.");
        if (me === d.cur) return err("That’s you! Keep a straight face.");
        if (!s.order.includes(data.target)) return err("Pick someone.");
        d.picks[me] = data.target;
        if (others(s, d.cur).every(id => d.picks[id])) babyReveal(s);
        return s;
      }
      if (move === "reveal") { if (!host || s.phase !== "guess") return err("Not now."); babyReveal(s); return s; }
      if (move === "next") { if (!host || s.phase !== "reveal") return err("Not yet."); return babyNext(s); }
      break;
    }
    case "race": {
      if (move === "go") {
        if (!host) return err("Only the host starts the race.");
        if (s.phase !== "ready") return err("A race is on.");
        s.round++; s.phase = "race"; d.startAt = now + 3500; d.pos = {}; d.lastAt = {}; d.finish = []; d.goal = 100; d.result = null;
        s.order.forEach(id => { d.pos[id] = 0; }); return s;
      }
      if (move === "tap") {
        if (!inGame) return err("Join the game first.");
        if (s.phase !== "race") return err("The race isn’t on.");
        if (now < d.startAt - 300) return err("Wait for GO!");
        if (now > d.startAt + 40000) { raceEnd(s); return s; }
        const since = Math.max(0.2, (now - (d.lastAt[me] || d.startAt)) / 1000);
        const n = Math.max(0, Math.min(Math.floor(Number(data.n) || 0), Math.ceil(since * 16) + 3, 60));
        d.lastAt[me] = now; d.pos[me] = Math.min(d.goal, (d.pos[me] || 0) + n);
        if (d.pos[me] >= d.goal && !d.finish.includes(me)) d.finish.push(me);
        if (s.order.every(id => d.finish.includes(id))) raceEnd(s);
        return s;
      }
      if (move === "stop") { if (!host || s.phase !== "race") return err("Not now."); raceEnd(s); return s; }
      if (move === "next") {
        if (!host || s.phase !== "result") return err("Not yet.");
        if (s.round >= (s.settings.rounds || 3)) return finish(s);
        s.phase = "ready"; return s;
      }
      break;
    }
  }
  return err(host ? "That move isn’t available right now." : "Only the host can do that, or it isn’t time yet.");
}

// ---------- Helpers per game ----------
function oddRound(s, rnd) {
  const d = s.data;
  if (s.round >= (s.settings.rounds || 3)) return finish(s);
  s.round++;
  const pair = ODD_PAIRS[pickFresh(s, "od", ODD_PAIRS.length, rnd)], flip = rnd() < 0.5;
  d.word = flip ? pair[1] : pair[0]; d.oddWord = flip ? pair[0] : pair[1];
  d.odd = s.order[Math.floor(rnd() * s.order.length)];
  d.speakers = shuffle(s.order, rnd); d.votes = {}; d.guess = null; d.result = null; s.phase = "clue";
  return s;
}
function oddReveal(s) {
  const d = s.data, tally = {};
  Object.values(d.votes).forEach(t => (tally[t] = (tally[t] || 0) + 1));
  const top = Math.max(0, ...Object.values(tally)), leaders = Object.keys(tally).filter(k => tally[k] === top);
  const caught = top > 0 && leaders.length === 1 && leaders[0] === d.odd;
  Object.entries(d.votes).forEach(([v, t]) => { if (t === d.odd && v !== d.odd) add(s, v, 1); });
  if (!caught) add(s, d.odd, 3);
  d.result = { caught, tally, guessRight: false };
  s.phase = caught ? "oddguess" : "reveal";
}

function wordTurn(s, rnd) {
  const d = s.data, n = s.order.length;
  if (!n || s.turns >= n * (s.settings.rounds || 2)) return finish(s);
  s.round = Math.floor(s.turns / n) + 1;
  d.actor = s.order[s.turn % n]; d.word = null; d.got = []; d.endsAt = null; d.skips = 3; s.phase = "ready";
  return s;
}
function wordPool(s) {
  if (s.game === "carol") return s.settings.pack === "carols" ? CAROLS : s.settings.pack === "kids" ? KID_SONGS : [...CAROLS, ...KID_SONGS];
  return [...FOREHEAD_WORDS, ...(s.settings.custom || [])];
}
function nextWord(s, rnd) { const pool = wordPool(s); s.data.word = pool[pickFresh(s, "w", pool.length, rnd)]; }

function assign(s, id, rnd) {
  const pool = others(s, id);
  const t = pickFresh(s, "ms", MISSIONS.length, rnd);
  s.data.mission[id] = { t, target: MISSIONS[t].includes("{name}") && pool.length ? pool[Math.floor(rnd() * pool.length)] : null };
}

const handler = (s, c) => { const d = s.data, n = d.players.length; return d.players[(c + d.step) % n]; };
function chainOf(s, me) { const d = s.data, n = d.players.length; return ((d.players.indexOf(me) - d.step) % n + n) % n; }
function teleNext(s) {
  const d = s.data;
  d.step++;
  if (d.step >= d.steps) { s.phase = "reveal"; d.show = 0; return; }
  s.phase = d.step % 2 === 1 ? "draw" : "guess";
}
// Drawings arrive as strokes: [{ c: "#hex", w: 1–3, p: [x, y, x, y, …] }] with x and y from 0 to 1000.
const COLORS = ["#1c2b25", "#c0283c", "#1f5a44", "#e3b95a", "#2f6fb0", "#8a5a2b", "#ffffff"];
function cleanStrokes(raw) {
  if (!Array.isArray(raw)) return err("Draw something first.");
  let total = 0; const out = [];
  for (const st of raw.slice(0, 300)) {
    if (!st || !Array.isArray(st.p)) continue;
    const p = st.p.slice(0, 1200).map(v => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))));
    if (p.length < 2) continue;
    total += p.length; if (total > 9000) break;
    out.push({ c: COLORS.includes(st.c) ? st.c : COLORS[0], w: [1, 2, 3].includes(st.w) ? st.w : 2, p: p.length % 2 ? p.slice(0, -1) : p });
  }
  if (!out.length) return err("Draw something first.");
  return { strokes: out };
}

function babyNext(s) {
  const d = s.data;
  if (!d.queue.length) return finish(s);
  d.cur = d.queue.shift(); d.picks = {}; d.result = null; s.round++; s.phase = "guess"; return s;
}
function babyReveal(s) {
  const d = s.data, right = [], fooled = [];
  Object.entries(d.picks).forEach(([v, t]) => (t === d.cur ? right : fooled).push(v));
  right.forEach(v => add(s, v, 1)); add(s, d.cur, fooled.length);
  d.result = { owner: d.cur, right, fooled }; d.seen.push({ owner: d.cur, media: d.photos[d.cur] }); s.phase = "reveal";
}

function raceEnd(s) {
  const d = s.data;
  const rest = s.order.filter(id => !d.finish.includes(id)).sort((a, b) => (d.pos[b] || 0) - (d.pos[a] || 0));
  const placing = [...d.finish, ...rest];
  placing.slice(0, 3).forEach((id, i) => { if ((d.pos[id] || 0) > 0) add(s, id, 3 - i); });
  d.result = { placing }; s.phase = "result";
}

// When someone leaves mid-game.
export function eveLeave(s, id) {
  const d = s.data || {};
  if (s.phase === "lobby" || s.over) return;
  if (s.game === "swap" && d.queue) {
    const qi = d.queue.indexOf(id);
    if (qi >= 0 && !d.gifts.some(g => g.holder === id)) { d.queue.splice(qi, 1); if (qi < d.i) d.i--; d.total = Math.min(d.total, d.queue.length + d.gifts.filter(g => !d.queue.includes(g.holder)).length); }
    if (d.actor === id) { d.actor = d.queue[d.i]; d.blocked = null; if (!d.actor) finish(s); }
  }
  if ((s.game === "forehead" || s.game === "carol") && d.actor === id) { s.phase = "ready"; d.word = null; d.endsAt = null; }
  if (s.game === "missions" && d.claims) d.claims = d.claims.filter(c => c.by !== id && c.target !== id);
}
// After a player is removed: make sure turn-based games point at someone still here.
export function eveAfterLeave(s) {
  const d = s.data || {};
  if ((s.game === "forehead" || s.game === "carol") && !s.over && s.phase !== "lobby" && !s.order.includes(d.actor)) {
    if (!s.order.length) return finish(s);
    s.turn = s.turn % s.order.length; d.actor = s.order[s.turn];
  }
  return s;
}

// ---------- What each phone sees ----------
export function eveView(s, me, now = Date.now()) {
  const d = s.data || {}, rev = s.phase === "reveal" || s.over, inGame = s.order.includes(me);
  const base = { game: s.game, settings: { ...s.settings, custom: undefined }, order: s.order, scores: s.scores, round: s.round, phase: s.phase, over: s.over, turn: null, now };
  switch (s.game) {
    case "swap": return { ...base, turn: d.actor || null, actor: d.actor, queue: d.queue || [], i: d.i, gifts: d.gifts || [], blocked: d.blocked, total: d.total, maxSteals: s.settings.steals || 3, feed: (d.feed || []).slice(-8) };
    case "oddone": {
      const show = s.phase === "reveal" || s.phase === "oddguess" || s.over;
      return { ...base, myWord: inGame && d.word ? (me === d.odd ? d.oddWord : d.word) : null, speakers: d.speakers || [], voted: Object.keys(d.votes || {}),
        myVote: d.votes && d.votes[me] || null, amOddGuessing: s.phase === "oddguess" && me === d.odd,
        odd: show ? d.odd : null, word: show && s.phase !== "oddguess" ? d.word : null, oddWord: show ? d.oddWord : null, guess: rev ? d.guess : null, result: show ? d.result : null, votes: show ? d.votes : null };
    }
    case "forehead": case "carol": {
      const timeUp = s.phase === "acting" && d.endsAt && now > d.endsAt;
      const actor = me === d.actor;
      // Forehead: the word faces the room, so everyone sees it (the player holds it up without looking).
      // Hum the Carol: only the person humming sees the song.
      const word = s.phase === "acting" && !timeUp ? (s.game === "forehead" || actor ? d.word : null) : null;
      return { ...base, turn: d.actor, actor: d.actor, endsAt: d.endsAt, timeUp, word, got: d.got || [], skips: d.skips,
        turnsLeft: Math.max(0, s.order.length * (s.settings.rounds || 2) - s.turns) };
    }
    case "missions": {
      const m = d.mission && d.mission[me];
      return { ...base, endsAt: d.endsAt, timeUp: now > d.endsAt,
        myMission: m ? { text: MISSIONS[m.t], target: m.target } : null, canSwap: (d.swaps && d.swaps[me] || 0) < 1,
        feed: (d.feed || []).slice(-12).map(f => ({ ...f, text: f.t != null ? MISSIONS[f.t] : null, target: f.a === "caught" ? f.mt : f.target, who: f.who, of: f.a === "caught" || f.a === "missed" ? f.target : null })),
        claimsOnMe: (d.claims || []).filter(c => c.target === me).map(c => ({ id: c.id, by: c.by })),
        myClaims: (d.claims || []).filter(c => c.by === me).map(c => ({ id: c.id, target: c.target })),
        all: s.over ? Object.fromEntries(Object.entries(d.mission || {}).map(([id, x]) => [id, { text: MISSIONS[x.t], target: x.target }])) : null };
    }
    case "telephone": {
      const players = d.players || [];
      const inChain = players.includes(me);
      const c = inChain ? chainOf(s, me) : -1, ch = c >= 0 ? d.chains[c] : null;
      const mineDone = ch ? ch.items.length > d.step : true;
      const prev = ch && d.step > 0 && !mineDone ? ch.items[d.step - 1] : null;
      const done = (d.chains || []).map((x, i) => x.items.length > d.step ? handler(s, i) : null).filter(Boolean);
      const out = { ...base, players, step: d.step, steps: d.steps, inChain, mineDone, task: d.step === 0 ? "write" : d.step % 2 ? "draw" : "guess",
        prev, sugg: d.step === 0 && inChain ? d.sugg[me] : null, done };
      if (s.phase === "reveal") out.show = { index: d.show, of: d.chains.length, chain: d.chains[d.show], likes: Object.fromEntries(Object.entries(d.likes).filter(([k]) => k.startsWith(d.show + ":")).map(([k, v]) => [k.split(":")[1], { n: v.length, mine: v.includes(me) }])) };
      if (s.over) out.chains = d.chains;
      return out;
    }
    case "parcel": return { ...base, stopAt: d.stopAt, holder: d.holder, forfeit: d.forfeit, prize: !!d.prize, layers: s.settings.rounds || 8 };
    case "babyphoto": {
      const show = s.phase === "reveal" || s.over;
      return { ...base, myPhoto: d.photos ? d.photos[me] || null : null, uploaded: Object.keys(d.photos || {}), photo: d.cur ? d.photos[d.cur] : null,
        amOwner: me === d.cur, picked: Object.keys(d.picks || {}), myPick: d.picks && d.picks[me] || null, left: d.queue ? d.queue.length : null,
        owner: show ? d.cur : null, picks: show ? d.picks : null, result: show ? d.result : null, seen: s.over ? d.seen : null };
    }
    case "race": return { ...base, startAt: d.startAt, pos: d.pos || {}, goal: d.goal || 100, finish: d.finish || [], result: d.result || null, rounds: s.settings.rounds || 3 };
  }
  return base;
}
