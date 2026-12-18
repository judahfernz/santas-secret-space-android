import { sql, firstName } from "./db";
import { randomInt } from "./secure";
import { wordPool, matches, themeOf, THEMES } from "./sketchwords";

// Sketch & Guess (8 Dec 2026): a live drawing game for the whole group, played on everyone's phones, in the same room
// or apart. A host opens a game; people join; the host starts it. Players take turns to draw (round robin): the
// drawer secretly sees a word and has a minute to draw it, with no letters, numbers or talking. Everyone else sees
// the drawing appear live on their phone and guesses out loud or by typing. A typed guess that matches is counted
// straight away; for guesses shouted out, the host (or the drawer) taps who got it.
//   - Solo: everyone for themselves. A right guess earns the guesser 2 points and the drawer 1.
//   - Teams: 2 to 4 teams take turns; only the drawer's own team guesses, and a right guess earns the team 1 point.
//   - Themes (any mix): animals, objects, actions, food, places, people, sports, Christmas, nature, transport.
//   - Level: Beginner (simple things) or Advanced (phrases and ideas).
// Everything lives in new tables; nothing existing changes. Every stroke, guess and decision is kept.

export const TEAM_NAMES = [["Red", "#C8102E"], ["Green", "#1F7A45"], ["Blue", "#2463B5"], ["Gold", "#C98A00"]];
export const TURN_SECS = [45, 60, 90, 120];
export const GRACE_MS = 1500;

let ready;
export function ensureSketchTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS sketch_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      name text NOT NULL,
      mode text NOT NULL DEFAULT 'solo',
      teams int NOT NULL DEFAULT 0,
      themes jsonb NOT NULL DEFAULT '[]',
      level text NOT NULL DEFAULT 'beginner',
      turn_secs int NOT NULL DEFAULT 60,
      rounds int NOT NULL DEFAULT 2,
      host_plays boolean NOT NULL DEFAULT true,
      status text NOT NULL DEFAULT 'open',
      turns_total int,
      created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      ended_at timestamptz,
      ended_by uuid
    )`;
    await sql`CREATE TABLE IF NOT EXISTS sketch_players (
      game_id uuid NOT NULL REFERENCES sketch_games(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      team int,
      seat int,
      joined_at timestamptz NOT NULL DEFAULT now(),
      left_at timestamptz,
      PRIMARY KEY (game_id, user_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS sketch_turns (
      id bigserial PRIMARY KEY,
      game_id uuid NOT NULL REFERENCES sketch_games(id) ON DELETE CASCADE,
      seq int NOT NULL,
      drawer uuid,
      team int,
      word text NOT NULL,
      answers jsonb NOT NULL,
      theme text,
      started_at timestamptz,
      ends_at timestamptz,
      result text,
      guessed_by uuid,
      decided_by uuid,
      decided_at timestamptz,
      UNIQUE (game_id, seq)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS sketch_strokes (
      id bigserial PRIMARY KEY,
      turn_id bigint NOT NULL REFERENCES sketch_turns(id) ON DELETE CASCADE,
      data jsonb NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE INDEX IF NOT EXISTS sketch_strokes_turn ON sketch_strokes (turn_id, id)`;
    await sql`CREATE TABLE IF NOT EXISTS sketch_guesses (
      id bigserial PRIMARY KEY,
      turn_id bigint NOT NULL REFERENCES sketch_turns(id) ON DELETE CASCADE,
      user_id uuid,
      text text NOT NULL,
      correct boolean NOT NULL DEFAULT false,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS sketch_log (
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
export const slog = (gameId, userId, action, detail = {}) =>
  sql`INSERT INTO sketch_log (game_id, user_id, action, detail) VALUES (${gameId}, ${userId}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});

export async function currentGame(groupId) {
  const r = await sql`SELECT * FROM sketch_games WHERE group_id = ${groupId} ORDER BY created_at DESC LIMIT 1`;
  return r[0] || null;
}
export const isOpen = g => !!g && g.status !== "over";

async function players(game) {
  return (await sql`SELECT p.user_id, p.team, p.seat, p.joined_at, u.name, u.email FROM sketch_players p JOIN users u ON u.id = p.user_id
    WHERE p.game_id = ${game.id} AND p.left_at IS NULL ORDER BY p.seat NULLS LAST, p.joined_at`)
    .map(r => ({ id: String(r.user_id), team: r.team, seat: r.seat, name: r.name || String(r.email).split("@")[0] }));
}

export async function createGame(group, me, o) {
  const mode = o.mode === "teams" ? "teams" : "solo";
  const teams = mode === "teams" ? Math.max(2, Math.min(4, Number(o.teams) || 2)) : 0;
  const themes = (Array.isArray(o.themes) ? o.themes : []).filter(k => themeOf(k)).slice(0, THEMES.length);
  const level = o.level === "advanced" ? "advanced" : "beginner";
  const secs = TURN_SECS.includes(Number(o.turnSecs)) ? Number(o.turnSecs) : 60;
  const rounds = Math.max(1, Math.min(5, Number(o.rounds) || 2));
  const hostPlays = o.hostPlays !== false;
  const g = (await sql`INSERT INTO sketch_games (group_id, name, mode, teams, themes, level, turn_secs, rounds, host_plays, created_by)
    VALUES (${group.id}, ${o.name || "Sketch & Guess"}, ${mode}, ${teams}, ${JSON.stringify(themes)}::jsonb, ${level}, ${secs}, ${rounds}, ${hostPlays}, ${me.id}) RETURNING *`)[0];
  await slog(g.id, me.id, "created", { mode, teams, themes, level, secs, rounds, hostPlays });
  if (hostPlays) await join(g, me);
  return g;
}

// Join (or come back). In team games new players go to the smallest team unless they pick one.
export async function join(game, me, team) {
  const ps = await players(game);
  let t = null;
  if (game.mode === "teams") {
    const n = game.teams;
    const counts = Array.from({ length: n }, (_, i) => ps.filter(p => p.team === i && p.id !== String(me.id)).length);
    t = Number.isInteger(team) && team >= 0 && team < n ? team : counts.indexOf(Math.min(...counts));
  }
  await sql`INSERT INTO sketch_players (game_id, user_id, team) VALUES (${game.id}, ${me.id}, ${t})
    ON CONFLICT (game_id, user_id) DO UPDATE SET left_at = NULL, team = COALESCE(${t}, sketch_players.team)`;
  await slog(game.id, me.id, "joined", { team: t });
}
export async function leave(game, me) {
  await sql`UPDATE sketch_players SET left_at = now() WHERE game_id = ${game.id} AND user_id = ${me.id} AND left_at IS NULL`;
  await slog(game.id, me.id, "left", {});
}
export async function moveTeam(game, host, userId, team) {
  if (game.mode !== "teams" || !(team >= 0 && team < game.teams)) return;
  await sql`UPDATE sketch_players SET team = ${team} WHERE game_id = ${game.id} AND user_id::text = ${userId}`;
  await slog(game.id, host.id, "moved", { user: userId, team });
}

const shuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = randomInt(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// Start: fix the drawing order (shuffled, round robin) and how many turns there will be.
export async function start(game, host) {
  const ps = await players(game);
  if (game.mode === "solo" && ps.length < 2) return { error: "You need at least 2 players to start." };
  if (game.mode === "teams") {
    for (let t = 0; t < game.teams; t++) if (!ps.some(p => p.team === t)) return { error: `The ${TEAM_NAMES[t][0]} team has nobody in it yet. Move someone there, or start again with fewer teams.` };
  }
  const order = shuffle(ps);
  for (let i = 0; i < order.length; i++) await sql`UPDATE sketch_players SET seat = ${i} WHERE game_id = ${game.id} AND user_id = ${order[i].id}`;
  const total = game.mode === "teams"
    ? game.rounds * game.teams * Math.max(...Array.from({ length: game.teams }, (_, t) => ps.filter(p => p.team === t).length))
    : game.rounds * ps.length;
  const g = (await sql`UPDATE sketch_games SET status = 'live', started_at = now(), turns_total = ${total} WHERE id = ${game.id} RETURNING *`)[0];
  await slog(game.id, host.id, "started", { players: ps.length, turns: total });
  await nextTurn(g);
  return { game: g };
}

// Who draws turn number seq (0-based). Solo: everyone in seat order. Teams: the teams take turns, and each team's
// members take turns within it.
function drawerFor(game, ps, seq) {
  if (!ps.length) return null;
  if (game.mode === "teams") {
    const team = seq % game.teams;
    const mem = ps.filter(p => p.team === team);
    if (!mem.length) return null;
    return { ...mem[Math.floor(seq / game.teams) % mem.length], team };
  }
  return { ...ps[seq % ps.length], team: null };
}

// Make the next turn (not started yet: it starts when the drawer taps to see the word). Words don't repeat in a game.
export async function nextTurn(game) {
  const last = (await sql`SELECT seq FROM sketch_turns WHERE game_id = ${game.id} ORDER BY seq DESC LIMIT 1`)[0];
  const seq = last ? last.seq + 1 : 0;
  if (game.turns_total != null && seq >= game.turns_total) return finish(game, null);
  const ps = await players(game);
  const d = drawerFor(game, ps, seq);
  if (!d) return finish(game, null);
  const used = new Set((await sql`SELECT word FROM sketch_turns WHERE game_id = ${game.id}`).map(r => r.word));
  let pool = wordPool(game.themes, game.level).filter(w => !used.has(w.word));
  if (!pool.length) pool = wordPool(game.themes, game.level);
  const w = pool[randomInt(pool.length)];
  await sql`INSERT INTO sketch_turns (game_id, seq, drawer, team, word, answers, theme) VALUES (${game.id}, ${seq}, ${d.id}, ${d.team}, ${w.word}, ${JSON.stringify(w.answers)}::jsonb, ${w.theme})
    ON CONFLICT (game_id, seq) DO NOTHING`;
  return { seq };
}

export async function finish(game, by) {
  await sql`UPDATE sketch_games SET status = 'over', ended_at = now(), ended_by = ${by ? by.id : null} WHERE id = ${game.id} AND status <> 'over'`;
  await slog(game.id, by ? by.id : null, "ended", {});
  return { over: true };
}

const turnNow = async game => (await sql`SELECT * FROM sketch_turns WHERE game_id = ${game.id} ORDER BY seq DESC LIMIT 1`)[0] || null;

// A turn whose time is up (and a little grace for the last shout) ends with no points.
async function settle(turn) {
  if (turn && turn.started_at && !turn.result && Date.now() > new Date(turn.ends_at).getTime() + GRACE_MS) {
    const r = await sql`UPDATE sketch_turns SET result = 'missed', decided_at = now() WHERE id = ${turn.id} AND result IS NULL RETURNING *`;
    return r[0] || turn;
  }
  return turn;
}

// The drawer taps to see the word: the clock starts. Also used to give a fresh word in the first 10 seconds.
export async function begin(game, me) {
  const t = await turnNow(game);
  if (!t || t.result) return { error: "There’s no turn waiting." };
  if (String(t.drawer) !== String(me.id)) return { error: "It isn’t your turn to draw." };
  if (t.started_at) return { turn: t };
  const r = (await sql`UPDATE sketch_turns SET started_at = now(), ends_at = now() + make_interval(secs => ${game.turn_secs}) WHERE id = ${t.id} AND started_at IS NULL RETURNING *`)[0];
  await slog(game.id, me.id, "turn-started", { seq: t.seq });
  return { turn: r || t };
}
export async function newWord(game, me) {
  const t = await turnNow(game);
  if (!t || t.result || !t.started_at) return { error: "There’s no word to change." };
  if (String(t.drawer) !== String(me.id)) return { error: "Only the drawer can change the word." };
  if (Date.now() - new Date(t.started_at).getTime() > 10000) return { error: "You can only change the word in the first 10 seconds." };
  const changed = (await sql`SELECT count(*)::int AS n FROM sketch_log WHERE game_id = ${game.id} AND action = 'new-word' AND detail->>'turn' = ${String(t.id)}`)[0].n;
  if (changed >= 1) return { error: "You’ve already changed the word once this turn." };
  const used = new Set((await sql`SELECT word FROM sketch_turns WHERE game_id = ${game.id}`).map(r => r.word));
  const pool = wordPool(game.themes, game.level).filter(w => !used.has(w.word));
  if (!pool.length) return { error: "There are no more words left." };
  const w = pool[randomInt(pool.length)];
  await sql`UPDATE sketch_turns SET word = ${w.word}, answers = ${JSON.stringify(w.answers)}::jsonb, theme = ${w.theme} WHERE id = ${t.id}`;
  await sql`INSERT INTO sketch_strokes (turn_id, data) VALUES (${t.id}, ${JSON.stringify({ clear: true })}::jsonb)`;
  await slog(game.id, me.id, "new-word", { turn: String(t.id), from: t.word, to: w.word });
  return { ok: true };
}

// Strokes from the drawer: small batches every few hundred milliseconds. Coordinates are 0 to 1000 across and
// 0 to 750 down, so they draw the same on any screen.
export async function addStrokes(game, me, items) {
  const t = await settle(await turnNow(game));
  if (!t || t.result || !t.started_at) return { error: "The turn is over." };
  if (String(t.drawer) !== String(me.id)) return { error: "It isn’t your turn to draw." };
  const clean = (Array.isArray(items) ? items : []).slice(0, 60).map(x => {
    if (x && x.clear) return { clear: true };
    if (x && x.undo) return { undo: Number(x.undo) || 0 };
    const p = (Array.isArray(x && x.p) ? x.p : []).slice(0, 400).map(q => [Math.max(0, Math.min(1000, Math.round(Number(q[0]) || 0))), Math.max(0, Math.min(750, Math.round(Number(q[1]) || 0)))]);
    if (!p.length) return null;
    return { s: Number(x.s) || 0, c: /^#[0-9a-f]{6}$/i.test(x.c || "") ? x.c : "#222222", w: Math.max(2, Math.min(60, Number(x.w) || 6)), p };
  }).filter(Boolean);
  for (const d of clean) await sql`INSERT INTO sketch_strokes (turn_id, data) VALUES (${t.id}, ${JSON.stringify(d)}::jsonb)`;
  return { ok: true, n: clean.length };
}

function score(game, turns, ps) {
  const pts = {}, teamPts = Array.from({ length: game.teams || 0 }, () => 0);
  for (const p of ps) pts[p.id] = 0;
  for (const t of turns) {
    if (t.result !== "guessed") continue;
    if (game.mode === "teams") { if (t.team != null) teamPts[t.team] = (teamPts[t.team] || 0) + 1; }
    else {
      if (t.guessed_by) pts[String(t.guessed_by)] = (pts[String(t.guessed_by)] || 0) + 2;
      if (t.drawer) pts[String(t.drawer)] = (pts[String(t.drawer)] || 0) + 1;
    }
  }
  return { pts, teamPts };
}

// A typed guess. If it matches, the turn ends straight away and the points go in.
export async function guess(game, me, text) {
  const t = await settle(await turnNow(game));
  const said = String(text || "").trim().slice(0, 60);
  if (!said) return { error: "Type a guess first." };
  if (!t || t.result || !t.started_at) return { error: "There’s nothing to guess right now." };
  if (String(t.drawer) === String(me.id)) return { error: "You’re drawing! No guessing your own word." };
  if (game.mode === "teams") {
    const p = (await sql`SELECT team FROM sketch_players WHERE game_id = ${game.id} AND user_id = ${me.id} AND left_at IS NULL`)[0];
    if (!p || p.team !== t.team) return { error: "It’s the other team’s turn. Watch, and get ready for yours!" };
  }
  const ok = matches(said, t.answers);
  await sql`INSERT INTO sketch_guesses (turn_id, user_id, text, correct) VALUES (${t.id}, ${me.id}, ${said}, ${ok})`;
  if (ok) {
    await sql`UPDATE sketch_turns SET result = 'guessed', guessed_by = ${me.id}, decided_by = ${me.id}, decided_at = now() WHERE id = ${t.id} AND result IS NULL`;
    await slog(game.id, me.id, "guessed", { turn: String(t.id), how: "typed" });
  }
  return { correct: ok };
}

// The host (or the drawer) decides a turn: someone shouted the right answer (who), or nobody got it.
export async function decide(game, me, { who, got }) {
  const t = await turnNow(game);
  if (!t || !t.started_at) return { error: "The drawer hasn’t started yet." };
  const host = String(game.created_by) === String(me.id), drawer = String(t.drawer) === String(me.id);
  if (!host && !drawer) return { error: "Only the host or the drawer can do that." };
  // A late "they got it" can still correct a turn that timed out, but not one already decided by a person.
  if (t.result && t.result !== "missed") return { error: "This turn has already been decided." };
  if (got) {
    let by = null;
    if (game.mode === "solo") {
      by = String(who || "");
      if (!by || by === String(t.drawer)) return { error: "Pick who guessed it." };
      const p = await sql`SELECT 1 FROM sketch_players WHERE game_id = ${game.id} AND user_id::text = ${by} AND left_at IS NULL`;
      if (!p.length) return { error: "That person isn’t playing." };
    }
    await sql`UPDATE sketch_turns SET result = 'guessed', guessed_by = ${by}, decided_by = ${me.id}, decided_at = now() WHERE id = ${t.id}`;
  } else {
    await sql`UPDATE sketch_turns SET result = 'missed', decided_by = ${me.id}, decided_at = now() WHERE id = ${t.id} AND (result IS NULL OR result = 'missed')`;
  }
  await slog(game.id, me.id, got ? "guessed" : "missed", { turn: String(t.id), who: who || null, how: "host" });
  return { ok: true };
}

// The host skips a drawer who isn't there (their turn passes with no points).
export async function skip(game, me) {
  const t = await turnNow(game);
  if (!t || t.result) return { error: "There’s no turn to skip." };
  await sql`UPDATE sketch_turns SET result = 'skipped', decided_by = ${me.id}, decided_at = now() WHERE id = ${t.id} AND result IS NULL`;
  await slog(game.id, me.id, "skipped", { turn: String(t.id) });
  return { ok: true };
}

// Move on once a turn is decided (the host, or the next drawer, taps Next).
export async function advance(game, me) {
  const t = await settle(await turnNow(game));
  if (t && !t.result) return { error: "This turn isn’t finished yet." };
  const host = String(game.created_by) === String(me.id);
  if (t && !host && String(t.drawer) !== String(me.id)) {
    const ps = await players(game);
    const nxt = drawerFor(game, ps, t.seq + 1);
    if (!nxt || nxt.id !== String(me.id)) return { error: "The host or the next drawer moves the game on." };
  }
  return nextTurn(game);
}

// What this person sees. The word goes only to the drawer while drawing (and to a host who isn't playing);
// everyone sees it once the turn is over.
export async function sketchView(group, me, game, since = 0) {
  const ps = await players(game);
  let t = await settle(await turnNow(game));
  const turns = await sql`SELECT * FROM sketch_turns WHERE game_id = ${game.id} ORDER BY seq`;
  const { pts, teamPts } = score(game, turns, ps);
  const host = String(game.created_by) === String(me.id);
  const meP = ps.find(p => p.id === String(me.id));
  const name = id => { const p = ps.find(x => x.id === String(id)); return p ? firstName(p.name) || p.name : "Someone"; };
  let turn = null, strokes = [], last = Number(since) || 0, guesses = [];
  if (t) {
    const drawer = String(t.drawer) === String(me.id);
    const seesWord = !!t.result || drawer || (host && !game.host_plays) || game.status === "over";
    turn = { id: String(t.id), seq: t.seq, n: t.seq + 1, total: game.turns_total, drawer: String(t.drawer), drawerName: name(t.drawer), team: t.team,
      started: !!t.started_at, endsAt: t.ends_at, result: t.result, guessedBy: t.guessed_by ? String(t.guessed_by) : null, guessedName: t.guessed_by ? name(t.guessed_by) : null,
      word: seesWord ? t.word : null, letters: t.word.replace(/[^ ]/g, "_").split(" ").map(w => w.length), theme: t.theme, themeName: (themeOf(t.theme) || {}).name || "",
      mine: drawer, canChangeWord: drawer && t.started_at && !t.result && Date.now() - new Date(t.started_at).getTime() < 10000 };
    if (t.started_at) {
      const rows = await sql`SELECT id, data FROM sketch_strokes WHERE turn_id = ${t.id} AND id > ${last} ORDER BY id LIMIT 1500`;
      strokes = rows.map(r => ({ id: Number(r.id), ...r.data }));
      if (rows.length) last = Number(rows[rows.length - 1].id);
      guesses = (await sql`SELECT user_id, text, correct, at FROM sketch_guesses WHERE turn_id = ${t.id} ORDER BY id DESC LIMIT 12`)
        .map(g => ({ who: name(g.user_id), mine: String(g.user_id) === String(me.id), text: t.result || String(g.user_id) === String(me.id) || g.correct ? g.text : null, correct: g.correct }));
    }
  }
  const history = turns.filter(x => x.result).map(x => ({ n: x.seq + 1, word: x.word, drawer: name(x.drawer), team: x.team, result: x.result, by: x.guessed_by ? name(x.guessed_by) : null }));
  return {
    id: game.id, name: game.name, status: game.status, mode: game.mode, teams: game.mode === "teams" ? TEAM_NAMES.slice(0, game.teams).map(([n, c], i) => ({ i, name: n, color: c, points: teamPts[i] || 0, players: ps.filter(p => p.team === i).map(p => p.id) })) : [],
    themes: (game.themes && game.themes.length ? game.themes : THEMES.map(x => x.key)).map(k => (themeOf(k) || {}).name).filter(Boolean),
    level: game.level, turnSecs: game.turn_secs, rounds: game.rounds, hostPlays: game.host_plays,
    host: host, hostName: name(game.created_by), hostId: String(game.created_by),
    me: String(me.id), joined: !!meP, myTeam: meP ? meP.team : null,
    players: ps.map(p => ({ id: p.id, name: firstName(p.name) || p.name, team: p.team, points: pts[p.id] || 0 })),
    turn, strokes, since: last, guesses, history, now: new Date().toISOString()
  };
}
