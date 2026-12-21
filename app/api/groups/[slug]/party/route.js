import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensurePartyTables, currentParty, isOpen, partyView, createParty, join, leave, start, move, finish, plog } from "@/lib/party";
import { PARTY_GAMES, DARE_PACKS } from "@/lib/partyContent";
import { pushTo } from "@/lib/push";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { viewerOf } from "@/lib/watch"; // ?watch=1: the onlooker view (13 Dec 2026)
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";

// Party games (9 Dec 2026). Group members only.
async function gate(email, slug) {
  await ensureGroupTables(); await ensurePartyTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}
async function callEveryone(group, me, p, url, why) {
  const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${group.id} AND left_at IS NULL AND user_id <> ${me.id}`;
  const who = firstName(me.name) || "Someone", G = PARTY_GAMES[p.game];
  await Promise.allSettled(rows.map(r => pushTo(r.user_id, "game_nudge", { title: `🎉 ${G.name}: come and play!`, line: `${who} started a party game in ${group.name}. Tap to join in.`, who, game: G.name }, url)));
  await plog(p.id, me.id, "notified", { why, people: rows.length });
  return { people: rows.length };
}

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const p = await currentParty(g.id);
  if (new URL(request.url).searchParams.get("lite")) {
    if (!isOpen(p)) return json({ party: null });
    const host = (await sql`SELECT name, email FROM users WHERE id = ${p.host_id}`)[0];
    return json({ party: { game: p.game, name: PARTY_GAMES[p.game].name, emoji: PARTY_GAMES[p.game].emoji, status: p.status, players: p.state.order.length, host: host ? firstName(host.name) || String(host.email).split("@")[0] : "Someone" } });
  }
  return json({ party: p ? await partyView(g, viewerOf(request, me), p) : null, open: isOpen(p), group: { name: g.name, slug: g.slug }, games: PARTY_GAMES, packs: DARE_PACKS });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const url = `${baseUrl(request)}/g/${g.slug}/party`;
  let p = await currentParty(g.id);
  const view = async (extra = {}) => { p = await currentParty(g.id); return json({ party: p ? await partyView(g, me, p) : null, open: isOpen(p), ...extra }); };
  if (b.action === "create") {
    if (!PARTY_GAMES[b.game]) return fail("Pick a game.");
    if (isOpen(p)) return fail(`A party game (${PARTY_GAMES[p.game].name}) is already on. Join it, or ask the host to end it.`);
    p = await createParty(g, me, b.game, { settings: b.settings, hostPlays: b.hostPlays !== false });
    await log(g.id, me.id, "party-created", { party: p.id, game: b.game }); step(me.id, "game_created", { game: b.game });
    callEveryone(g, me, p, url, "opened").catch(() => {});
    return view();
  }
  if (!p) return fail("There’s no party game in this group yet.");
  if (!isOpen(p)) return fail("This game has finished.");
  const host = String(p.host_id) === String(me.id);
  if (["start", "notify", "end"].includes(b.action) && !host) return fail("Only the host can do that.", 403);
  let r = {};
  switch (b.action) {
    case "join": r = await join(p, me); break;
    case "leave": r = await leave(p, me); break;
    case "start": r = await start(p, me); if (!r.error) step(me.id, "game_started", { game: p.game }); break;
    case "move": r = await move(p, me, String(b.move || ""), b.data || {}, host);
      if (r && !r.error && b.move !== "tap") { const np = await currentParty(g.id); if (np && np.id === p.id && np.status === "over") step(me.id, "game_finished", { game: p.game }); }
      break;
    case "notify": {
      const recent = await sql`SELECT 1 FROM party_log WHERE session_id = ${p.id} AND action = 'notified' AND at > now() - interval '3 minutes'`;
      if (recent.length) return fail("Everyone was just told. Try again in a few minutes.");
      r = { notified: await callEveryone(g, me, p, url, "host") }; break;
    }
    case "end": r = await finish(p, me); step(me.id, "game_finished", { game: p.game, how: "ended" }); await log(g.id, me.id, "party-ended", { party: p.id }); break;
    default: return fail("Unknown action.");
  }
  if (r && r.error) return fail(r.error);
  return view(r && r.notified ? { notified: r.notified } : {});
}, { auth: true });
