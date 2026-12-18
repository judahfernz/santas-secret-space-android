import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureSketchTables, currentGame, isOpen, sketchView, createGame, join, leave, moveTeam, start, begin, newWord, addStrokes, guess, decide, skip, advance, finish, slog, TURN_SECS } from "@/lib/sketch";
import { THEMES, LEVELS } from "@/lib/sketchwords";
import { pushTo } from "@/lib/push";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { viewerOf } from "@/lib/watch"; // ?watch=1: the onlooker view (13 Dec 2026)

export const dynamic = "force-dynamic";

async function gate(email, slug) {
  await ensureGroupTables(); await ensureSketchTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}

// "Come and play": a phone notification to everyone else in the group (each person's Updates switch still applies).
async function callEveryone(group, me, game, url, why) {
  const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${group.id} AND left_at IS NULL AND user_id <> ${me.id}`;
  const who = firstName(me.name) || "Someone";
  await Promise.allSettled(rows.map(r => pushTo(r.user_id, "game_nudge", { title: `✏️ ${game.name}: come and draw!`, line: `${who} started Sketch & Guess in ${group.name}. Tap to join in.`, who, game: game.name }, url)));
  await slog(game.id, me.id, "notified", { why, people: rows.length });
  return { people: rows.length };
}

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const q = new URL(request.url).searchParams;
  const since = Number(q.get("since")) || 0;
  const game = await currentGame(g.id);
  // The banner on Home and Games only needs a summary.
  if (q.get("lite")) {
    if (!game || (game.status === "over" && Date.now() - new Date(game.ended_at || 0).getTime() > 6 * 3600e3)) return json({ game: null });
    const n = (await sql`SELECT count(*)::int AS n FROM sketch_players WHERE game_id = ${game.id} AND left_at IS NULL`)[0].n;
    const t = (await sql`SELECT seq FROM sketch_turns WHERE game_id = ${game.id} ORDER BY seq DESC LIMIT 1`)[0];
    const host = (await sql`SELECT name, email FROM users WHERE id = ${game.created_by}`)[0];
    return json({ game: { name: game.name, status: game.status, players: n, turn: t ? t.seq + 1 : 0, total: game.turns_total, host: host ? firstName(host.name) || String(host.email).split("@")[0] : "Someone" } });
  }
  return json({ game: game ? await sketchView(g, viewerOf(request, me), game, since) : null, open: isOpen(game), group: { name: g.name, slug: g.slug, kind: g.kind },
    themes: THEMES.map(t => ({ key: t.key, name: t.name, emoji: t.emoji, sample: { beginner: t.beginner.slice(0, 3).map(w => w.split("|")[0]), advanced: t.advanced.slice(0, 3).map(w => w.split("|")[0]) } })),
    levels: LEVELS, turnSecs: TURN_SECS });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const url = `${baseUrl(request)}/g/${g.slug}/sketch`;
  let game = await currentGame(g.id);
  const view = async (extra = {}) => { game = await currentGame(g.id); return json({ game: game ? await sketchView(g, me, game, Number(b.since) || 0) : null, open: isOpen(game), ...extra }); };
  if (b.action === "create") {
    if (isOpen(game)) return fail("A Sketch & Guess game is already on in this group.");
    game = await createGame(g, me, { name: clip(b.name, 60) || "Sketch & Guess", mode: b.mode, teams: b.teams, themes: b.themes, level: b.level, turnSecs: b.turnSecs, rounds: b.rounds, hostPlays: b.hostPlays !== false });
    await log(g.id, me.id, "sketch-created", { game: game.id });
    callEveryone(g, me, game, url, "opened").catch(() => {});
    return view();
  }
  if (!game) return fail("There’s no Sketch & Guess game in this group yet.");
  if (!isOpen(game) && b.action !== "guess") return fail("This game has finished.");
  const host = String(game.created_by) === String(me.id);
  if (["start", "move", "skip", "end", "notify"].includes(b.action) && !host) return fail("Only the host can do that.", 403);
  let r = {};
  switch (b.action) {
    case "join": await join(game, me, Number.isInteger(b.team) ? b.team : undefined); break;   // late joiners in team games go to the smallest team
    case "leave": await leave(game, me); break;
    case "move": await moveTeam(game, me, String(b.userId || ""), Number(b.team)); break;
    case "start": if (game.status !== "open") break; r = await start(game, me); break;
    case "begin": r = await begin(game, me); break;
    case "newword": r = await newWord(game, me); break;
    case "strokes": {
      const s = await addStrokes(game, me, b.items);
      if (s.error) return fail(s.error);
      return json({ ok: true });   // the drawer doesn't need the whole view back on every batch
    }
    case "guess": r = await guess(game, me, b.text); break;
    case "decide": r = await decide(game, me, { who: b.who, got: !!b.got }); break;
    case "skip": r = await skip(game, me); break;
    case "next": r = await advance(game, me); break;
    case "notify": {
      const recent = await sql`SELECT 1 FROM sketch_log WHERE game_id = ${game.id} AND action = 'notified' AND at > now() - interval '3 minutes'`;
      if (recent.length) return fail("Everyone was just told. Try again in a few minutes.");
      r = { notified: await callEveryone(g, me, game, url, "host") }; break;
    }
    case "end": r = await finish(game, me); await log(g.id, me.id, "sketch-ended", { game: game.id }); break;
    default: return fail("Unknown action.");
  }
  if (r && r.error) return fail(r.error);
  return view(r && r.notified ? { notified: r.notified } : r && "correct" in r ? { correct: r.correct } : {});
}, { auth: true });
