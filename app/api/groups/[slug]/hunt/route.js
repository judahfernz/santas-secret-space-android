// Treasure hunt (24 Dec 2026): see lib/hunt.js for the rules.
// GET ?id=<hunt> (or the group's current hunt), ?lite=1 for the live strip, ?join=<team code> to preview a team link.
// POST { action, id, ... }: create, save, launch, end, extend, decide, through, notice, team, editteam, join, leave, hint, photo.
import { ensureUser, sql } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { pushTo } from "@/lib/push";
import { step } from "@/lib/journeys";
import * as H from "@/lib/hunt";

export const dynamic = "force-dynamic";

async function ctx(email, slug) {
  await ensureGroupTables(); await H.ensureHunt();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  return { g, me, m };
}
async function huntFor(x, id) {
  const h = id ? await H.huntById(id) : await H.currentHunt(x.g.id);
  return h && String(h.group_id) === String(x.g.id) ? h : null;
}

export const GET = route(async (request, { email, params }) => {
  const x = await ctx(email, params.slug); if (x.err) return x.err;
  const q = new URL(request.url).searchParams;
  if (q.get("lite")) return json({ hunt: x.m ? await H.huntLite(x.g.id) : null });
  const join = q.get("join");
  if (join) {
    const t = await H.teamByCode(join);
    const h = t ? await H.huntById(t.hunt_id) : null;
    if (!t || !h || String(h.group_id) !== String(x.g.id)) return fail("That team link doesn’t work any more.", 404);
    return json({ preview: { team: t.name, emoji: t.emoji, hunt: h.name, status: h.status, id: String(h.id), group: x.g.name } });
  }
  const h = await huntFor(x, q.get("id"));
  if (!h) {
    if (!x.m) return fail("This group is invite-only.", 403);
    const past = await sql`SELECT id, name, ended_at FROM hunts WHERE group_id = ${x.g.id} AND status = 'over' AND removed_at IS NULL ORDER BY created_at DESC LIMIT 10`;
    return json({ hunt: null, canCreate: true, past: past.map(p => ({ id: String(p.id), name: p.name, endedAt: p.ended_at })), group: { name: x.g.name } });
  }
  const v = await H.huntView(x.g, x.me, h);
  if (v.role === "none") return fail("This treasure hunt is for the group and the teams playing it.", 403);
  return json({ hunt: v, group: { name: x.g.name }, me: { member: !!x.m } });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const x = await ctx(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  const origin = baseUrl(request);
  const a = String(b.action || "");
  if (a === "create") {
    if (!x.m) return fail("This group is invite-only.", 403);
    const r = await H.createHunt(x.g, x.me, b);
    if (!r.error) step(x.me.id, "hunt_created");
    return r.error ? fail(r.error, 400) : json(r);
  }
  const h = await huntFor(x, b.id);
  if (!h) return fail("That treasure hunt isn’t here.", 404);
  const role = await H.roleIn(h, x.g, x.me);
  const org = ["save", "launch", "end", "extend", "decide", "through", "notice"];
  // 26 Dec 2026 (Judah): the group's admins may play; only whoever set the hunt up can't join a team.
  const creator = String(h.created_by) === String(x.me.id);
  if (org.includes(a) && !role.organizer) return fail("Only the hunt’s organizer can do that.", 403);
  let r;
  if (a === "save") r = await H.saveHunt(h, x.me, b);
  else if (a === "launch") r = await H.launchHunt(x.g, h, x.me, origin, pushTo);
  else if (a === "end") r = await H.endHunt(h, x.me);
  else if (a === "extend") r = await H.extendHunt(h, x.me, b.minutes);
  else if (a === "decide") r = await H.decide(x.g, h, x.me, b.find, !!b.ok, b.note, origin, pushTo);
  else if (a === "through") r = await H.letThrough(x.g, h, x.me, b.team, origin, pushTo);
  else if (a === "notice") r = await H.sendNotice(x.g, h, x.me, b.text, origin, pushTo);
  else if (a === "team") {
    if (!x.m) return fail("Ask a team to send you their link to join.", 403);
    if (creator) return fail("You’re running this hunt, so you don’t join a team.", 400);
    r = await H.makeTeam(h, x.me, b); if (!r.error) step(x.me.id, "hunt_team");
  } else if (a === "join") {
    if (creator) return fail("You’re running this hunt, so you don’t join a team.", 400);
    // People in the group join by tapping a team; anyone else needs the team's link.
    r = b.team && x.m ? await H.joinTeamById(h, x.me, b.team) : await H.joinTeam(h, x.me, b.code); if (!r.error) step(x.me.id, "hunt_joined");
  } else if (a === "editteam") {
    if (!role.teamId) return fail("You’re not in a team.", 403);
    r = await H.editTeam(h, x.me, role.teamId, b);
  } else if (a === "leave") r = await H.leaveTeam(h, x.me);
  else if (a === "hint") { if (!role.teamId) return fail("You’re not in a team.", 403); r = await H.useHint(h, x.me, role.teamId); }
  else if (a === "photo") { if (!role.teamId) return fail("You’re not in a team.", 403); r = await H.sendPhoto(x.g, h, x.me, role.teamId, b.clue, b.photo, origin, pushTo); }
  else return fail("Unknown action.", 400);
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
