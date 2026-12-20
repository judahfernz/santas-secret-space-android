import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureWordTiles, currentGame, isOpen, gameView, createGame, join, cancelAsk, answerAsk, start, play, exchange, pass, leave, finish, wlog, TIMERS } from "@/lib/wordtiles";
import { pushTo } from "@/lib/push";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { viewerOf } from "@/lib/watch";

export const dynamic = "force-dynamic";

// Word Tiles (20 Dec 2026): one live table per group. Group members only. ?watch=1 gives the onlooker view (no rack).
async function gate(email, slug) {
  await ensureGroupTables(); await ensureWordTiles();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}
const nudge = (userId, title, line, url, who) => pushTo(userId, "game_nudge", { title, line, who, game: "Word Tiles" }, url).catch(() => {});

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const q = new URL(request.url).searchParams;
  const t = await currentGame(g.id);
  if (q.get("lite")) {
    if (!isOpen(t)) return json({ game: null });
    const n = (await sql`SELECT count(*)::int AS n FROM wt_seats WHERE game_id = ${t.id} AND left_at IS NULL`)[0].n;
    const h = (await sql`SELECT name, email FROM users WHERE id = ${t.host_id}`)[0];
    return json({ game: { status: t.status, players: n, turns: t.state ? t.state.n : 0, host: h ? firstName(h.name) || String(h.email).split("@")[0] : "Someone" } });
  }
  return json({ game: t ? await gameView(g, viewerOf(request, me), t) : null, group: { name: g.name, slug: g.slug }, timers: TIMERS });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const url = `${baseUrl(request)}/g/${g.slug}/wordtiles`;
  const who = firstName(me.name) || "Someone";
  let t = await currentGame(g.id);
  const view = async (extra = {}) => { t = await currentGame(g.id); return json({ game: t ? await gameView(g, me, t) : null, ...extra }); };
  if (b.action === "create") {
    if (isOpen(t)) return fail("A Word Tiles game is already open in this group.");
    t = await createGame(g, me, { name: clip(b.name, 60), timer: b.timer, hostPlays: b.hostPlays !== false });
    await log(g.id, me.id, "wordtiles-created", { game: t.id });
    const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL AND user_id <> ${me.id}`;
    Promise.allSettled(rows.map(r => nudge(r.user_id, "🔤 Word Tiles: pull up a chair!", `${who} opened a Word Tiles table in ${g.name}. Up to 4 players. Tap to sit down.`, url, who))).catch(() => {});
    return view();
  }
  if (!t) return fail("There’s no Word Tiles table in this group yet.");
  if (!isOpen(t)) return fail("This game has finished.");
  const host = String(t.host_id) === String(me.id);
  if (["start", "let", "skip", "remove", "end"].includes(b.action) && !host) return fail("Only the host can do that.", 403);
  let r = {};
  const before = t.state ? t.state.order[t.state.turn] : null;
  switch (b.action) {
    case "join": r = await join(t, me); if (r.fresh) nudge(t.host_id, "🔤 Someone wants to play", `${who} asked to join your Word Tiles game.`, url, who); break;
    case "unask": r = await cancelAsk(t, me); break;
    case "let": r = await answerAsk(t, me, String(b.userId || ""), !!b.yes); break;
    case "start": r = await start(t, me); break;
    case "play": r = await play(t, me, Array.isArray(b.tiles) ? b.tiles.slice(0, 7) : []); break;
    case "exchange": r = await exchange(t, me, b.letters); break;
    case "pass": r = await pass(t, me, "pass"); break;
    case "skip": r = await pass(t, me, "skip"); if (r.ok) await wlog(t.id, me.id, "skipped", {}); break;
    case "leave": r = await leave(t, me); break;
    case "remove": r = String(b.userId) === String(me.id) ? { error: "Use Leave instead." } : await leave(t, me, String(b.userId || ""), me.id); break;
    case "end": r = await finish(t, me); break;
    default: return fail("Unknown action.");
  }
  if (r.error) return fail(r.error, 400);
  t = await currentGame(g.id);
  // Tell the next player it's their turn (a phone notification, once per turn).
  const after = t && t.status === "live" && t.state ? t.state.order[t.state.turn] : null;
  if (after && after !== before && after !== String(me.id)) nudge(after, "🔤 Your turn in Word Tiles", t.state.last && t.state.last.kind === "play" ? `${t.state.last.words[0] ? t.state.last.words[0].w : "A word"} was played. Your go!` : "It’s your go.", url, who);
  return view(r.last ? { last: r.last } : {});
}, { auth: true });
