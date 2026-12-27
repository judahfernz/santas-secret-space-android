import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureVirar, currentGame, isOpen, gameView, createGame, join, cancelAsk, answerAsk, start, deal, call, trump, play, playFor, leave, finish } from "@/lib/virar";
import { pushTo } from "@/lib/push";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { viewerOf } from "@/lib/watch";

export const dynamic = "force-dynamic";

// Virar (27 Dec 2026): one live table per group. Group members only. ?watch=1 gives the onlooker view (no cards).
async function gate(email, slug) {
  await ensureGroupTables(); await ensureVirar();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}
const nudge = (userId, title, line, url, who) => pushTo(userId, "game_nudge", { title, line, who, game: "Virar" }, url).catch(() => {});
const turnOf = t => t && t.status === "live" && t.state && t.state.cur ? t.state.cur.turn : null;

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const t = await currentGame(g.id);
  if (new URL(request.url).searchParams.get("lite")) {
    if (!isOpen(t)) return json({ game: null });
    const n = (await sql`SELECT count(*)::int AS n FROM vr_seats WHERE game_id = ${t.id} AND left_at IS NULL`)[0].n;
    const h = (await sql`SELECT name, email FROM users WHERE id = ${t.host_id}`)[0];
    return json({ game: { status: t.status, players: n, round: t.state ? t.state.cur.round : 0, host: h ? firstName(h.name) || String(h.email).split("@")[0] : "Someone" } });
  }
  return json({ game: t ? await gameView(viewerOf(request, me), t) : null, group: { name: g.name, slug: g.slug } });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const url = `${baseUrl(request)}/g/${g.slug}/virar`;
  const who = firstName(me.name) || "Someone";
  let t = await currentGame(g.id);
  const view = async () => { t = await currentGame(g.id); return json({ game: t ? await gameView(me, t) : null }); };
  if (b.action === "create") {
    if (isOpen(t)) return fail("A Virar table is already open in this group.");
    t = await createGame(g, me, { name: clip(b.name, 60), rounds: b.rounds, hostPlays: b.hostPlays !== false });
    await log(g.id, me.id, "virar-created", { game: t.id });
    const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND left_at IS NULL AND user_id <> ${me.id}`;
    Promise.allSettled(rows.map(r => nudge(r.user_id, "🃏 Virar: pull up a chair!", `${who} opened a Virar table in ${g.name}. Tap to sit down.`, url, who))).catch(() => {});
    return view();
  }
  if (!t) return fail("There’s no Virar table in this group yet.");
  if (!isOpen(t)) return fail("This game has finished.");
  const host = String(t.host_id) === String(me.id);
  if (["start", "let", "playfor", "remove", "end"].includes(b.action) && !host) return fail("Only the host can do that.", 403);
  const userId = String(b.userId || "");
  const before = t.state && t.state.cur ? `${t.state.cur.round}:${turnOf(t)}` : null;
  let r;
  switch (b.action) {
    case "join": r = await join(t, me); if (r.fresh) nudge(t.host_id, "🃏 Someone wants to play", `${who} asked to join your Virar game.`, url, who); break;
    case "unask": r = await cancelAsk(t, me); break;
    case "let": r = await answerAsk(t, me, userId, !!b.yes); break;
    case "start": r = await start(t, me); break;
    case "deal": if (!(await gameView(me, t)).canDeal) return fail("Only the host or the next dealer can deal.", 403); r = await deal(t, me); break;
    case "call": r = await call(t, me, b.n); break;
    case "trump": r = await trump(t, me, b.suit); break;
    case "play": r = await play(t, me, String(b.c || "")); break;
    case "playfor": r = await playFor(t, me, userId); break;
    case "leave": r = await leave(t, me); break;
    case "remove": r = userId === String(me.id) ? { error: "Use Leave instead." } : await leave(t, me, userId); break;
    case "end": r = await finish(t, me); break;
    default: return fail("Unknown action.");
  }
  if (r.error) return fail(r.error, 400);
  // Tell the next player it's their call. Cards go round quickly, so only calling, picking trumps and the first lead send a notification.
  t = await currentGame(g.id);
  const now = turnOf(t);
  if (now && now !== String(me.id) && `${t.state.cur.round}:${now}` !== before && !t.state.cur.tricks && !t.state.cur.trick.length)
    nudge(now, ...({ call: ["🃏 Your call in Virar", "How many hands will you make?"], trump: ["🃏 Pick trumps in Virar", "You called the most hands, so you choose the suit."] }[t.state.cur.phase] || ["🃏 You lead in Virar", "Trumps are picked. Play the first card."]), url, who);
  return view();
}, { auth: true });
