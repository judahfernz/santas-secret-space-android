import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureTenTables, cleanState, liveTen, latestTen } from "@/lib/ten";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// Ten to Find (13 Dec 2026). The game runs on one phone; that phone saves its state here after each move so the
// group can watch it live on another screen. Group members only. The start and final scores also go in the group's log.
async function gate(email, slug) {
  await ensureGroupTables(); await ensureTenTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}
const hostName = r => r ? firstName(r.host_name) || String(r.host_email || "").split("@")[0] || "Someone" : "Someone";

// ?lite=1: the Live now strip. Otherwise: the game to watch (live, or just finished).
export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const lite = new URL(request.url).searchParams.get("lite");
  if (lite) {
    const r = await liveTen(g.id);
    return json({ game: r ? { id: r.id, host: hostName(r), mine: String(r.host_id) === String(me.id), players: (r.state.players || []).length, card: r.state.round || 1, level: r.level, phase: r.state.phase } : null });
  }
  const r = await latestTen(g.id);
  return json({ group: { name: g.name, slug: g.slug }, game: r ? { id: r.id, host: hostName(r), state: r.state, ended: !!r.ended_at, endReason: r.end_reason, updatedAt: r.updated_at } : null });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const level = ["kids", "family", "expert"].includes(b.level) ? b.level : null;
  const country = /^[A-Z]{2}$/.test(String(b.country || "")) ? b.country : null;
  const mine = async id => /^[0-9a-f-]{36}$/i.test(String(id || "")) ? (await sql`SELECT * FROM ten_games WHERE id = ${id} AND group_id = ${g.id} AND host_id = ${me.id}`)[0] : null;
  if (b.action === "start") {
    const st = cleanState(b.state) || {};
    // A new game on this phone ends any earlier one that's still open (kept, marked as replaced).
    await sql`UPDATE ten_games SET ended_at = now(), end_reason = 'replaced' WHERE group_id = ${g.id} AND ended_at IS NULL`;
    const row = (await sql`INSERT INTO ten_games (group_id, host_id, level, country, state) VALUES (${g.id}, ${me.id}, ${level}, ${country}, ${JSON.stringify(st)}::jsonb) RETURNING id`)[0];
    await log(g.id, me.id, "ten_started", { id: row.id, level, country, players: Math.min(20, Number(b.players) || 0), target: Number(b.target) === 15 ? 15 : 30 });
    return json({ ok: true, id: row.id });
  }
  if (b.action === "sync") {
    const r = await mine(b.id);
    if (!r) return fail("That game isn’t yours or has gone.", 404);
    if (r.ended_at) return json({ ok: true, ended: true });
    const st = cleanState(b.state);
    if (!st) return fail("That game is too big to save.");
    await sql`UPDATE ten_games SET state = ${JSON.stringify(st)}::jsonb, moves = moves + 1, updated_at = now() WHERE id = ${r.id}`;
    return json({ ok: true });
  }
  if (b.action === "finish") {
    const r = await mine(b.id);
    if (r && !r.ended_at) {
      const st = cleanState(b.state);
      if (st) await sql`UPDATE ten_games SET state = ${JSON.stringify(st)}::jsonb, updated_at = now(), ended_at = now(), end_reason = 'finished' WHERE id = ${r.id}`;
      else await sql`UPDATE ten_games SET updated_at = now(), ended_at = now(), end_reason = 'finished' WHERE id = ${r.id}`;
    }
    const scores = (Array.isArray(b.scores) ? b.scores : []).slice(0, 20).map(x => ({ name: clip(x && x.name, 24), score: Math.max(0, Math.min(999, Number(x && x.score) || 0)) }));
    await log(g.id, me.id, "ten_finished", { id: r ? r.id : null, level, country, rounds: Math.min(999, Number(b.rounds) || 0), scores });
    return json({ ok: true });
  }
  if (b.action === "end") {
    const r = await mine(b.id);
    if (r && !r.ended_at) await sql`UPDATE ten_games SET updated_at = now(), ended_at = now(), end_reason = 'ended' WHERE id = ${r.id}`;
    if (r) await log(g.id, me.id, "ten_ended", { id: r.id, card: Number(b.round) || null });
    return json({ ok: true });
  }
  return fail("Unknown action.");
}, { auth: true });
