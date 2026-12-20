// Word Tiles (20 Dec 2026, Judah): the classic crossword tile game. These are the rules, with no database and no word
// list, so the page can use them too (the premium squares, letter points and a score preview). The server checks
// every word (lib/wordtiles.js). Board cells: "" empty, "A".."Z" a letter tile, "a".."z" a blank played as that letter.
export const N = 15, CENTRE = 7 * 15 + 7, RACK = 7, BINGO = 50;
export const POINTS = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, "?": 0 };
export const DIST = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, "?": 2 };
// The standard premium squares. TW triple word, DW double word (the centre star is one), TL triple letter, DL double letter.
export const PREMIUM = (() => {
  const m = Array(N * N).fill("");
  const put = (k, list) => list.forEach(([r, c]) => { m[r * N + c] = k; });
  put("TW", [[0, 0], [0, 7], [0, 14], [7, 0], [7, 14], [14, 0], [14, 7], [14, 14]]);
  put("DW", [[1, 1], [2, 2], [3, 3], [4, 4], [1, 13], [2, 12], [3, 11], [4, 10], [13, 1], [12, 2], [11, 3], [10, 4], [13, 13], [12, 12], [11, 11], [10, 10], [7, 7]]);
  put("TL", [[1, 5], [1, 9], [5, 1], [5, 5], [5, 9], [5, 13], [9, 1], [9, 5], [9, 9], [9, 13], [13, 5], [13, 9]]);
  put("DL", [[0, 3], [0, 11], [2, 6], [2, 8], [3, 0], [3, 7], [3, 14], [6, 2], [6, 6], [6, 8], [6, 12], [7, 3], [7, 11], [8, 2], [8, 6], [8, 8], [8, 12], [11, 0], [11, 7], [11, 14], [12, 6], [12, 8], [14, 3], [14, 11]]);
  return m;
})();
export const fullBag = () => Object.entries(DIST).flatMap(([l, n]) => Array(n).fill(l));
export const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const rackValue = rack => rack.reduce((n, l) => n + (POINTS[l] || 0), 0);
const valueOf = cell => (cell && cell === cell.toUpperCase() ? POINTS[cell] || 0 : 0);
const at = (b, r, c) => (r < 0 || c < 0 || r >= N || c >= N ? "" : b[r * N + c]);
function line(b, i, dr, dc) {
  let r = Math.floor(i / N), c = i % N;
  while (at(b, r - dr, c - dc)) { r -= dr; c -= dc; }
  const cells = [];
  while (at(b, r, c)) { cells.push(r * N + c); r += dr; c += dc; }
  return cells;
}

// Check a play and score it. tiles: [{ i, l, blank }]. isWord(w) checks the word list (the page passes () => true
// for a preview). Returns { error } or { board, words: [{ w, score, cells }], score, bingo, used: [rack letters] }.
export function checkPlay(board, rack, tiles, isWord) {
  if (!Array.isArray(tiles) || !tiles.length) return { error: "Put some tiles on the board first." };
  if (tiles.length > RACK) return { error: "You can play at most 7 tiles." };
  const left = [...rack], nb = [...board], seen = new Set(), used = [];
  for (const t of tiles) {
    const i = Number(t.i), l = String(t.l || "").toUpperCase();
    if (!Number.isInteger(i) || i < 0 || i >= N * N) return { error: "That tile is off the board." };
    if (seen.has(i)) return { error: "Two tiles on one square." };
    if (board[i]) return { error: "That square already has a tile." };
    if (!/^[A-Z]$/.test(l)) return { error: "Pick a letter for each blank tile." };
    const k = left.indexOf(t.blank ? "?" : l);
    if (k < 0) return { error: t.blank ? "You don’t have a blank tile." : `You don’t have the letter ${l}.` };
    left.splice(k, 1); used.push(t.blank ? "?" : l); seen.add(i);
    nb[i] = t.blank ? l.toLowerCase() : l;
  }
  const idx = [...seen];
  const rows = new Set(idx.map(i => Math.floor(i / N))), cols = new Set(idx.map(i => i % N));
  if (rows.size > 1 && cols.size > 1) return { error: "All your tiles must be in one row or one column." };
  const across = idx.length > 1 ? rows.size === 1 : line(nb, idx[0], 0, 1).length > 1 || line(nb, idx[0], 1, 0).length < 2;
  const [dr, dc] = across ? [0, 1] : [1, 0];
  const main = line(nb, idx[0], dr, dc);
  if (!idx.every(i => main.includes(i))) return { error: "Your tiles must make one word with no gaps." };
  const groups = [];
  if (main.length > 1) groups.push(main);
  for (const i of idx) { const x = line(nb, i, dc, dr); if (x.length > 1) groups.push(x); }
  if (!groups.length) return { error: "A word needs at least two letters." };
  const empty = !board.some(Boolean);
  if (empty) {
    if (!seen.has(CENTRE)) return { error: "The first word must cover the ★ in the middle." };
  } else if (!groups.some(g => g.some(i => !seen.has(i)))) return { error: "Your word must join on to tiles already on the board." };
  const words = [];
  for (const g of groups) {
    const w = g.map(i => nb[i].toUpperCase()).join("");
    if (!isWord(w.toLowerCase())) return { error: `${w} isn’t in the word list.`, bad: w };
    let sum = 0, mult = 1;
    for (const i of g) {
      let v = valueOf(nb[i]);
      if (seen.has(i)) { const p = PREMIUM[i]; if (p === "DL") v *= 2; else if (p === "TL") v *= 3; else if (p === "DW") mult *= 2; else if (p === "TW") mult *= 3; }
      sum += v;
    }
    words.push({ w, score: sum * mult, cells: g });
  }
  const bingo = tiles.length === RACK;
  return { board: nb, words, used, rest: left, bingo, score: words.reduce((n, x) => n + x.score, 0) + (bingo ? BINGO : 0) };
}
