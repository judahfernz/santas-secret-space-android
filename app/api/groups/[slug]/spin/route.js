import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureSpinTables, gameOf, isRunning, spinView, pull, startGame, settle, slog, defaultEnd } from "@/lib/spin";
import { localNow, validTz } from "@/lib/games/engine";
import { route, json, fail, body, clip } from "@/lib/util";
import { viewerOf } from "@/lib/watch"; // ?watch=1: the onlooker view (13 Dec 2026)

export const dynamic = "force-dynamic";

async function gate(email, slug) {
  await ensureGroupTables(); await ensureSpinTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}

// The group's Daily Spin as this member sees it (or none yet), plus what a new one would look like.
export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const game = await gameOf(g.id);
  const tz = new URL(request.url).searchParams.get("tz");
  const today = localNow(validTz(tz) ? tz : "Asia/Kolkata").date;
  return json({ game: game ? await spinView(g, viewerOf(request, me), game) : null, running: isRunning(game), group: { name: g.name, kind: g.kind || "family", slug: g.slug },
    defaults: { end: defaultEnd(today), today } });
}, { auth: true });

// start: any member starts one when none is running (they can end it early). pull: one a day each. end: the starter ends it.
export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  let game = await gameOf(g.id);
  if (b.action === "start") {
    if (isRunning(game)) return fail("A Daily Spin is already running in this group.");
    const name = clip(b.name, 60) || "Daily Spin";
    game = await startGame(g, me, { name, tz: b.tz, days: b.days });
    await log(g.id, me.id, "spin-started", { game: game.id, name });
    return json({ game: await spinView(g, me, game), running: true });
  }
  if (!game) return fail("There’s no Daily Spin in this group yet.");
  if (b.action === "pull") {
    if (!isRunning(game)) return fail("This Daily Spin has finished.");
    const r = await pull(g, game, me);
    if (r.error && !r.pull) return fail(r.error);
    const v = await spinView(g, me, game);
    return json({ game: v, running: true, already: !!r.error });
  }
  if (b.action === "end") {
    if (String(game.created_by) !== String(me.id)) return fail("Only the person who started it can end it.", 403);
    if (!isRunning(game)) return fail("It has already finished.");
    game = (await sql`UPDATE spin_games SET ended_at = now(), ended_by = ${me.id} WHERE id = ${game.id} AND ended_at IS NULL RETURNING *`)[0] || game;
    await slog(game.id, me.id, "ended-early");
    await log(g.id, me.id, "spin-ended", { game: game.id });
    await settle(game);
    return json({ game: await spinView(g, me, game), running: false });
  }
  return fail("Unknown action.");
}, { auth: true });
