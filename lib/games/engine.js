import crypto from "crypto";
import { WORDS, ANAGRAMS, ODD, TRIVIA } from "./banks";
import { WORDS_NB, ANAGRAMS_NB } from "./banks-nb";
import { t } from "../i18n";

// The family games engine: puzzles, checking answers and scoring. Puzzles come from a seed
// (series + day), so everyone in a group gets the same one. Answers never leave the server.

export const TYPES = {
  trivia: { name: "Daily trivia", icon: "🧠", blurb: "Five quick questions", par: 75 },
  word: { name: "Daily word", icon: "🔤", blurb: "Guess the 5-letter word in 6 tries", par: 180 },
  anagram: { name: "Anagram race", icon: "🔀", blurb: "Unscramble five festive words", par: 120 },
  sudoku: { name: "Mini Sudoku", icon: "🔢", blurb: "Fill the 6×6 grid", par: 300 },
  number: { name: "Make the number", icon: "➗", blurb: "Hit the target with four numbers", par: 150 },
  odd: { name: "Odd one out", icon: "🎯", blurb: "Spot what doesn’t belong, five times", par: 75 }
};
export const TYPE_IDS = Object.keys(TYPES);

// ---------- Seeded randomness ----------
export function rngFor(...parts) {
  let h = crypto.createHash("sha256").update(parts.join("|")).digest();
  let i = 0;
  return () => {
    if (i + 4 > h.length) { h = crypto.createHash("sha256").update(h).digest(); i = 0; }
    const v = h.readUInt32BE(i); i += 4;
    return v / 4294967296;
  };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const sample = (r, a, n) => shuffle(r, a).slice(0, n);

// A suggested line-up: every type appears, no type twice in a row, easier games early in the week.
export function suggestMix(count, seed = "mix") {
  const r = rngFor(seed);
  const out = [];
  while (out.length < count) {
    for (const t of shuffle(r, TYPE_IDS)) {
      if (out.length >= count) break;
      if (out[out.length - 1] === t) { out.push(pick(r, TYPE_IDS.filter(x => x !== t))); continue; }
      out.push(t);
    }
  }
  return out;
}

// ---------- Puzzles ----------
// Each returns { public: what the player sees, answer: kept on the server }.
// lang "nb" (the group's language is Norwegian): Norwegian words, and the questions and items in Norwegian.
// opts.easy: the gentler anagram race for games made from 7 Dec 2026 (shorter words, first letter shown).
// Games made before then keep the original puzzles.
export function makePuzzle(type, seed, lang = "en", opts = {}) {
  const r = rngFor(seed, type);
  const nb = lang === "nb";
  const L = x => (nb ? t(x, "nb") : x);
  if (type === "word") {
    return { public: { length: 5, tries: 6 }, answer: { word: pick(r, nb ? WORDS_NB : WORDS) } };
  }
  if (type === "anagram") {
    const bank = nb ? ANAGRAMS_NB : ANAGRAMS;
    const words = sample(r, opts.easy ? bank.filter(w => w.length <= 7) : bank, 5);
    const scramble = w => { let s = w; for (let k = 0; k < 10 && s === w; k++) s = shuffle(r, w.split("")).join(""); return s; };
    const pub = { scrambled: words.map(w => scramble(w).toUpperCase()) };
    if (opts.easy) pub.hints = words.map(w => w[0].toUpperCase());
    return { public: pub, answer: { words } };
  }
  if (type === "odd") {
    const sets = sample(r, ODD, 5).map(([items, odd, why]) => {
      const order = shuffle(r, items.map((_, i) => i));
      return { items: order.map(i => L(items[i])), odd: order.indexOf(odd), why: L(why) };
    });
    return { public: { sets: sets.map(s => s.items) }, answer: { odd: sets.map(s => s.odd), why: sets.map(s => s.why) } };
  }
  if (type === "trivia") {
    // 14 Dec 2026: questions the group has already had (opts.used: their texts, oldest first) are skipped, so none
    // repeats until the whole bank has been used; then the ones used longest ago come back first. Norwegian groups
    // draw only from questions that have a Norwegian translation.
    const used = opts.used || [];
    const seen = new Set(used);
    let bank = nb ? TRIVIA.filter(([q]) => L(q) !== q) : TRIVIA;
    if (!bank.length) bank = TRIVIA;
    const isUsed = ([q]) => seen.has(q) || seen.has(L(q));
    let chosen = sample(r, bank.filter(x => !isUsed(x)), 5);
    if (chosen.length < 5) {
      const age = new Map(used.map((q, i) => [q, i]));
      const ageOf = ([q]) => Math.min(age.has(q) ? age.get(q) : 1e9, age.has(L(q)) ? age.get(L(q)) : 1e9);
      const oldest = bank.filter(isUsed).sort((a, b) => ageOf(a) - ageOf(b));
      chosen = chosen.concat(oldest.slice(0, 5 - chosen.length));
    }
    const qs = chosen.map(([q, opts, a]) => {
      const order = shuffle(r, opts.map((_, i) => i));
      return { q: L(q), options: order.map(i => L(opts[i])), a: order.indexOf(a) };
    });
    return triviaPuzzle(qs);
  }
  if (type === "sudoku") return sudoku(r);
  if (type === "number") return makeNumber(r);
  throw new Error("Unknown game");
}
export const triviaPuzzle = qs => ({ public: { questions: qs.map(q => ({ q: q.q, options: q.options })) }, answer: { a: qs.map(q => q.a) } });

// 6×6 Sudoku (2×3 boxes): a valid grid from a base pattern, shuffled, with about half the cells shown.
function sudoku(r) {
  const base = (row, col) => ((row % 2) * 3 + Math.floor(row / 2) + col) % 6;
  const bands = shuffle(r, [0, 1, 2]), stacks = shuffle(r, [0, 1]);
  const rows = bands.flatMap(b => shuffle(r, [0, 1]).map(x => b * 2 + x));
  const cols = stacks.flatMap(s => shuffle(r, [0, 1, 2]).map(x => s * 3 + x));
  const nums = shuffle(r, [1, 2, 3, 4, 5, 6]);
  const sol = rows.map(rr => cols.map(cc => nums[base(rr, cc)]));
  const cells = shuffle(r, [...Array(36).keys()]).slice(0, 18);
  const givens = sol.map((row, i) => row.map((v, j) => (cells.includes(i * 6 + j) ? v : 0)));
  return { public: { givens }, answer: { sol } };
}
export function validSudoku(g) {
  if (!Array.isArray(g) || g.length !== 6) return false;
  const ok = list => list.length === 6 && [1, 2, 3, 4, 5, 6].every(n => list.includes(n));
  for (let i = 0; i < 6; i++) {
    if (!Array.isArray(g[i]) || !ok(g[i].map(Number))) return false;
    if (!ok(g.map(row => Number(row[i])))) return false;
  }
  for (let br = 0; br < 3; br++) for (let bc = 0; bc < 2; bc++) {
    const box = []; for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) box.push(Number(g[br * 2 + i][bc * 3 + j]));
    if (!ok(box)) return false;
  }
  return true;
}

// Make the number: four numbers and a target that some arrangement reaches exactly.
function makeNumber(r) {
  for (let tries = 0; tries < 200; tries++) {
    const nums = [0, 0, 0, 0].map(() => 1 + Math.floor(r() * 10));
    if (r() < 0.4) nums[Math.floor(r() * 4)] = pick(r, [25, 50, 75, 100]);
    const order = shuffle(r, nums);
    let v = order[0], expr = String(order[0]);
    for (let k = 1; k < 4; k++) {
      const n = order[k], op = pick(r, ["+", "-", "*", "/"]);
      if (op === "/" && (n === 0 || v % n !== 0)) { v += n; expr = `(${expr}+${n})`; continue; }
      v = op === "+" ? v + n : op === "-" ? v - n : op === "*" ? v * n : v / n;
      expr = `(${expr}${op}${n})`;
    }
    if (Number.isInteger(v) && v >= 12 && v <= 400 && !nums.includes(v)) return { public: { numbers: shuffle(r, nums), target: v }, answer: { target: v, example: expr } };
  }
  return { public: { numbers: [2, 3, 7, 10], target: 41 }, answer: { target: 41, example: "((7*3)*2)-1" } };
}

// A tiny, safe arithmetic parser: digits, + − × ÷ and brackets only. Returns { value, numbers } or null.
export function evaluate(text) {
  const s = String(text || "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
  if (!s || s.length > 60 || /[^0-9+\-*/()]/.test(s)) return null;
  let i = 0; const used = [];
  const peek = () => s[i];
  function num() {
    if (peek() === "(") { i++; const v = expr(); if (s[i++] !== ")") throw 0; return v; }
    let j = i; while (/[0-9]/.test(s[i] || "")) i++;
    if (j === i) throw 0;
    const n = Number(s.slice(j, i)); used.push(n); return n;
  }
  function term() { let v = num(); while (peek() === "*" || peek() === "/") { const op = s[i++]; const b = num(); if (op === "/" && b === 0) throw 0; v = op === "*" ? v * b : v / b; } return v; }
  function expr() { let v = term(); while (peek() === "+" || peek() === "-") { const op = s[i++]; const b = term(); v = op === "+" ? v + b : v - b; } return v; }
  try { const v = expr(); if (i !== s.length) return null; return { value: v, numbers: used }; } catch { return null; }
}
const sameMultiset = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).every((v, k) => v === [...b].sort((x, y) => x - y)[k]);

// Daily word feedback: "g" right letter right place, "y" in the word elsewhere, "x" not in the word.
export function wordFeedback(guess, word) {
  const g = guess.split(""), w = word.split(""), out = Array(5).fill("x"), left = {};
  w.forEach((c, k) => { if (g[k] === c) out[k] = "g"; else left[c] = (left[c] || 0) + 1; });
  g.forEach((c, k) => { if (out[k] !== "g" && left[c]) { out[k] = "y"; left[c]--; } });
  return out.join("");
}

// ---------- Scoring ----------
// Up to 100 points for the answer, plus a speed bonus of up to 20 that only counts when you scored something.
export function score(type, answer, given, seconds, state = {}) {
  let base = 0, detail = {};
  if (type === "trivia" || type === "odd") {
    const key = type === "trivia" ? answer.a : answer.odd;
    const picks = Array.isArray(given) ? given.map(Number) : [];
    const right = key.map((k, i) => picks[i] === k);
    base = right.filter(Boolean).length * 20;
    detail = { right, key, why: answer.why };
  } else if (type === "anagram") {
    const tries = Array.isArray(given) ? given.map(x => String(x || "").trim().toLowerCase()) : [];
    const right = answer.words.map((w, i) => tries[i] === w);
    base = right.filter(Boolean).length * 20;
    detail = { right, words: answer.words };
  } else if (type === "sudoku") {
    const solved = validSudoku(given) && keepsGivens(given, state.givens);
    base = solved ? 100 : 0;
    detail = { solved, sol: answer.sol };
  } else if (type === "number") {
    const e = evaluate(given);
    const valid = e && sameMultiset(e.numbers, state.numbers || []);
    const off = valid ? Math.abs(e.value - answer.target) : Infinity;
    base = !valid ? 0 : off === 0 ? 100 : off <= 2 ? 60 : off <= 5 ? 30 : 0;
    detail = { valid: !!valid, value: e ? Math.round(e.value * 100) / 100 : null, target: answer.target, example: answer.example };
  } else if (type === "word") {
    const n = (state.guesses || []).length, solved = (state.guesses || []).includes(answer.word);
    base = solved ? Math.max(25, 100 - (n - 1) * 15) : 0;
    detail = { solved, word: answer.word, guesses: n };
  }
  const par = TYPES[type].par;
  const bonus = base > 0 ? Math.max(0, Math.round(20 * (1 - seconds / (2 * par)))) : 0;
  return { base, bonus, total: base + bonus, detail };
}
const keepsGivens = (g, givens) => !givens || givens.every((row, i) => row.every((v, j) => v === 0 || Number(g[i][j]) === v));

// ---------- Time zones ----------
export function validTz(tz) { try { Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } }
export function localNow(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
export const addDays = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
export const roundDate = (s, day) => addDays(s.start_date, (day - 1) * s.interval_days);

// When a date ends (the local midnight after it) in a time zone, as a UTC timestamp.
export function dayEndUtc(iso, tz) {
  const guess = Date.parse(addDays(iso, 1) + "T00:00:00Z");
  const off = t => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(t)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  return guess - off(guess - off(guess));
}
// Answers for a day come out the next day: as soon as that day has ended in every time zone the game's players use
// (India is always counted), and nobody is still inside the 2 hours they get to finish a started game.
// It never waits for everyone to play. plays: this game's plays ({ day, tz, started_at, finished_at }).
export const HOME_TZ = "Asia/Kolkata";
export function revealTime(s, day, plays = []) {
  const zones = new Set([HOME_TZ, ...plays.map(p => p.tz).filter(z => z && validTz(z))]);
  const d = roundDate(s, day);
  let t = Math.max(...[...zones].map(z => dayEndUtc(d, z)));
  for (const p of plays) if (p.day === day && !p.finished_at) t = Math.max(t, new Date(p.started_at).getTime() + 2 * 3600e3);
  return t;
}
export const isRevealed = (s, day, plays, now = new Date()) => now.getTime() >= revealTime(s, day, plays);

// Where a round stands for this player right now: "locked" (not yet), "open", "missed" (that day has passed).
export function roundState(s, day, tz, now = new Date()) {
  const d = roundDate(s, day), l = localNow(tz, now);
  if (l.date < d || (l.date === d && l.hour < s.open_hour)) return "locked";
  if (l.date === d) return "open";
  return "missed";
}
// The series is over once the last day has ended everywhere on Earth (UTC−12).
export const seriesOver = (s, now = new Date()) => now.getTime() > Date.parse(addDays(roundDate(s, s.rounds), 1) + "T12:00:00Z");
