import { sql, firstName } from "./db";
import { WATCHER } from "./watch";
import { ensureTombolaTables, tombolaView } from "./tombola";
import { ensureSketchTables, sketchView } from "./sketch";
import { ensureCardTables, tableView, GAMES as CARD_GAMES } from "./cards";
import { ensurePartyTables } from "./party";
import { PARTY_GAMES } from "./partyContent";
import { ensureSpinTables, spinView } from "./spin";
import { ensureTenTables } from "./ten";
import { localNow } from "./games/engine";
import { ensureWordTiles } from "./wordtiles";
import { ensureVirar } from "./virar";

// Results of the group's live games (13 Dec 2026): every finished Live Tombola, Sketch & Guess, Texas Hold'em,
// Blackjack, party game, Genius 10, Daily Spin and Word Tiles (20 Dec 2026), newest first. Read-only: it only reads what each game already
// kept, seen as an onlooker (no one's own cards or tickets). Shown on Home and Games for a day after a game ends,
// and on the group's Results page for good.
// One result: { kind, id, emoji, game, name, endedAt, how, headline, podium: [{ name, score, unit }], lines: [], path }.
const who = u => firstName(u && u.name) || String((u && u.email) || "").split("@")[0] || "Someone";
const iso = d => (d ? new Date(d).toISOString() : null);
const top = (list, key) => { if (!list.length) return []; const best = Math.max(...list.map(x => x[key])); return best > 0 ? list.filter(x => x[key] === best) : []; };
const names = l => l.map(x => x.name).join(" & ");
const level = (best, all) => best.length > 1 && best.length === all.length;   // everyone tied

async function tombola(g, before, limit) {
  await ensureTombolaTables();
  const rows = await sql`SELECT * FROM tombola_games WHERE group_id = ${g.id} AND status = 'over' AND COALESCE(ended_at, created_at) < ${before} ORDER BY COALESCE(ended_at, created_at) DESC LIMIT ${limit}`;
  const out = [];
  for (const r of rows) {
    const v = await tombolaView(g, WATCHER, r).catch(() => null);
    if (!v) continue;
    const won = (v.prizes || []).filter(p => p.winners && p.winners.length);
    const fh = won.filter(p => p.key === "fullhouse").flatMap(p => p.winners.map(w => w.name));
    out.push({ kind: "tombola", id: String(r.id), emoji: "🎟️", game: "Live Tombola", name: r.name, endedAt: iso(r.ended_at || r.created_at), path: "tombola",
      headline: fh.length ? `${[...new Set(fh)].join(" & ")} got the full house` : won.length ? `${won.length} ${won.length === 1 ? "prize" : "prizes"} won` : "Nobody won a prize",
      podium: [], lines: won.map(p => `${p.name}: ${[...new Set(p.winners.map(w => w.name))].join(", ")}`), how: v.calls ? `${(v.calls || []).length} balls called` : "" });
  }
  return out;
}

async function sketch(g, before, limit) {
  await ensureSketchTables();
  const rows = await sql`SELECT * FROM sketch_games WHERE group_id = ${g.id} AND status = 'over' AND COALESCE(ended_at, created_at) < ${before} ORDER BY COALESCE(ended_at, created_at) DESC LIMIT ${limit}`;
  const out = [];
  for (const r of rows) {
    const v = await sketchView(g, WATCHER, r, Number.MAX_SAFE_INTEGER).catch(() => null);
    if (!v) continue;
    const teams = v.mode === "teams" ? (v.teams || []).map(t => ({ name: t.name, score: t.points || 0 })).sort((a, b) => b.score - a.score) : [];
    const ps = (v.players || []).map(p => ({ name: p.name, score: p.points || 0 })).sort((a, b) => b.score - a.score);
    const lead = teams.length ? teams : ps, best = top(lead, "score");
    out.push({ kind: "sketch", id: String(r.id), emoji: "✏️", game: "Sketch & Guess", name: r.name, endedAt: iso(r.ended_at || r.created_at), path: "sketch",
      headline: best.length ? `${names(best)} ${best.length > 1 ? "share the win" : "won"} with ${best[0].score} ${best[0].score === 1 ? "point" : "points"}` : "No points scored",
      podium: lead.slice(0, 8).map(x => ({ name: x.name, score: x.score, unit: "pts" })), lines: teams.length ? ps.slice(0, 12).map(p => `${p.name}: ${p.score}`) : [], how: "" });
  }
  return out;
}

async function cards(g, before, limit) {
  await ensureCardTables();
  const rows = await sql`SELECT * FROM card_tables WHERE group_id = ${g.id} AND status = 'over' AND COALESCE(ended_at, created_at) < ${before} ORDER BY COALESCE(ended_at, created_at) DESC LIMIT ${limit}`;
  const out = [];
  for (const r of rows) {
    const v = await tableView(g, WATCHER, r).catch(() => null);
    if (!v) continue;
    const st = (v.standings || []).map(x => ({ name: x.name, score: x.chips, net: x.net })).sort((a, b) => b.score - a.score);
    const best = st.length && r.hand_n ? top(st, "score") : [];
    const G = CARD_GAMES[r.game] || { name: "Cards", emoji: "🃏", path: r.game };
    out.push({ kind: r.game, id: String(r.id), emoji: G.emoji, game: G.name, name: r.name, endedAt: iso(r.ended_at || r.created_at), path: G.path,
      headline: level(best, st) ? `Everyone finished level on ${best[0].score.toLocaleString("en")} chips` : best.length ? `${names(best)} finished with the most chips (${best[0].score.toLocaleString("en")})` : "No hands were played",
      podium: st.slice(0, 8).map(x => ({ name: x.name, score: x.score, unit: "chips", net: x.net })), lines: [], how: r.hand_n ? `${r.hand_n} ${r.hand_n === 1 ? "hand" : "hands"} played` : "" });
  }
  return out;
}

async function party(g, before, limit) {
  await ensurePartyTables();
  const rows = await sql`SELECT * FROM party_sessions WHERE group_id = ${g.id} AND status = 'over' AND COALESCE(ended_at, created_at) < ${before} ORDER BY COALESCE(ended_at, created_at) DESC LIMIT ${limit}`;
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap(r => (r.state && r.state.order) || []))];
  const people = ids.length ? Object.fromEntries((await sql`SELECT id, name, email FROM users WHERE id = ANY(${ids})`).map(u => [String(u.id), who(u)])) : {};
  return rows.map(r => {
    const s = r.state || {}, G = PARTY_GAMES[r.game] || { name: "Party game", emoji: "🎉" };
    const st = (s.order || []).map(id => ({ name: people[id] || "Someone", score: (s.scores || {})[id] || 0 })).sort((a, b) => b.score - a.score);
    const best = top(st, "score");
    return { kind: "party", id: String(r.id), emoji: G.emoji, game: G.name, name: G.name, endedAt: iso(r.ended_at || r.created_at), path: "party",
      headline: level(best, st) ? `Everyone finished level on ${best[0].score}` : best.length ? `${names(best)} ${best.length > 1 ? "share the win" : "won"} with ${best[0].score}` : `${st.length} ${st.length === 1 ? "player" : "players"}, no points scored`,
      podium: st.slice(0, 8).map(x => ({ name: x.name, score: x.score, unit: "pts" })), lines: [], how: "" };
  });
}

async function ten(g, before, limit) {
  await ensureTenTables();
  const rows = await sql`SELECT * FROM ten_games WHERE group_id = ${g.id} AND ended_at IS NOT NULL AND COALESCE(end_reason, '') <> 'replaced' AND ended_at < ${before} ORDER BY ended_at DESC LIMIT ${limit}`;
  const LV = { kids: "Kids", family: "Family", expert: "Expert" };
  return rows.map(r => {
    const s = r.state || {};
    const st = (s.players || []).map(p => ({ name: p.name, score: p.score || 0 })).sort((a, b) => b.score - a.score);
    const best = top(st, "score"), early = r.end_reason !== "finished";
    return { kind: "ten", id: String(r.id), emoji: "🔟", game: "Genius 10", name: "Genius 10", endedAt: iso(r.ended_at), path: "ten",
      headline: best.length ? `${names(best)} ${early ? (best.length > 1 ? "were leading" : "was leading") : best.length > 1 ? "share the win" : "won"} with ${best[0].score}` : "Ended before anyone scored",
      podium: st.slice(0, 12).map(x => ({ name: x.name, score: x.score, unit: "pts" })), lines: [],
      how: [LV[r.level], s.round ? `${s.round} ${s.round === 1 ? "card" : "cards"}` : "", early ? "ended early" : `first to ${s.target || 30}`].filter(Boolean).join(" · ") };
  });
}

async function spin(g, before, limit) {
  await ensureSpinTables();
  const rows = await sql`SELECT * FROM spin_games WHERE group_id = ${g.id} ORDER BY created_at DESC LIMIT ${limit + 2}`;
  const out = [];
  for (const r of rows) {
    const end = r.ended_at ? new Date(r.ended_at) : new Date(String(r.end_date instanceof Date ? r.end_date.toISOString().slice(0, 10) : r.end_date).slice(0, 10) + "T23:59:59Z");
    if (!r.ended_at && localNow(r.tz).date <= String(r.end_date instanceof Date ? r.end_date.toISOString().slice(0, 10) : r.end_date).slice(0, 10)) continue;   // still running
    if (end >= before) continue;
    const v = await spinView(g, WATCHER, r).catch(() => null);
    if (!v) continue;
    const w = v.winners || [];
    out.push({ kind: "spin", id: String(r.id), emoji: "🎁", game: "Daily Spin", name: r.name, endedAt: iso(end), path: "spin",
      headline: w.length ? `${w[0].name} won the big draw` : "Finished",
      podium: (v.board || []).slice(0, 8).map(b => ({ name: b.name, score: b.points, unit: "pts" })), lines: w.map(x => `Place ${x.place}: ${x.name} (${x.tickets} of ${x.total} tickets)`), how: "" });
    if (out.length >= limit) break;
  }
  return out;
}

// Word Tiles (20 Dec 2026): final scores, with leftover tiles already taken off (or added to whoever finished).
async function wordtiles(g, before, limit) {
  await ensureWordTiles();
  const rows = await sql`SELECT * FROM wt_games WHERE group_id = ${g.id} AND status = 'over' AND state IS NOT NULL AND COALESCE(ended_at, created_at) < ${before} ORDER BY COALESCE(ended_at, created_at) DESC LIMIT ${limit}`;
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap(r => r.state.order || []))];
  const people = ids.length ? Object.fromEntries((await sql`SELECT id, name, email FROM users WHERE id = ANY(${ids})`).map(u => [String(u.id), who(u)])) : {};
  return rows.map(r => {
    const s = r.state;
    const st = (s.order || []).map(id => ({ name: people[id] || "Someone", score: (s.scores || {})[id] || 0 })).sort((a, b) => b.score - a.score);
    const best = top(st, "score");
    const plays = s.n || 0;
    return { kind: "wordtiles", id: String(r.id), emoji: "🔤", game: "Word Tiles", name: r.name, endedAt: iso(r.ended_at || r.created_at), path: "wordtiles",
      headline: level(best, st) ? `Everyone finished level on ${best[0].score}` : best.length ? `${names(best)} ${best.length > 1 ? "share the win" : "won"} with ${best[0].score} points` : "No words were played",
      podium: st.slice(0, 8).map(x => ({ name: x.name, score: x.score, unit: "pts" })), lines: [], how: `${plays} ${plays === 1 ? "turn" : "turns"}${r.end_reason === "ended" ? " · ended early" : ""}` };
  });
}

// Virar (27 Dec 2026): final totals. A table closed before its first round finished has no result.
async function virar(g, before, limit) {
  await ensureVirar();
  const rows = await sql`SELECT * FROM vr_games WHERE group_id = ${g.id} AND status = 'over' AND jsonb_array_length(COALESCE(state->'history', '[]'::jsonb)) > 0 AND ended_at < ${before} ORDER BY ended_at DESC LIMIT ${limit}`;
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap(r => Object.keys(r.state.totals)))];
  const people = Object.fromEntries((await sql`SELECT id, name, email FROM users WHERE id = ANY(${ids})`).map(u => [String(u.id), who(u)]));
  return rows.map(r => {
    // Totals can be below zero here, so the leader is simply the highest.
    const st = Object.entries(r.state.totals).map(([id, score]) => ({ name: people[id] || "Someone", score })).sort((a, b) => b.score - a.score);
    const best = st.filter(x => x.score === st[0].score), n = r.state.history.length;
    return { kind: "virar", id: String(r.id), emoji: "🃏", game: "Virar Fast", name: r.name, endedAt: iso(r.ended_at), path: "virar",
      headline: level(best, st) ? `Everyone finished level on ${best[0].score}` : `${names(best)} ${best.length > 1 ? "share the win" : "won"} with ${best[0].score}`,
      podium: st.map(x => ({ name: x.name, score: x.score, unit: "pts" })), lines: [], how: `${n} ${n === 1 ? "round" : "rounds"}` };
  });
}

const SOURCES = [tombola, sketch, cards, party, ten, spin, wordtiles, virar];
// Finished games newest first. hours: only games that ended in the last N hours. before: for paging back in time.
export async function groupResults(g, { hours = 0, before = null, limit = 20 } = {}) {
  const b = before ? new Date(before) : new Date(Date.now() + 60e3);
  const each = await Promise.all(SOURCES.map(f => f(g, b, limit).catch(e => { console.error("results", f.name, e); return []; })));
  let all = each.flat().filter(r => r.endedAt);
  if (hours) { const since = Date.now() - hours * 3600e3; all = all.filter(r => Date.parse(r.endedAt) >= since); }
  return all.sort((x, y) => Date.parse(y.endedAt) - Date.parse(x.endedAt)).slice(0, limit);
}
