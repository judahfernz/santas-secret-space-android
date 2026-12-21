// Asking to join a group (22 Dec 2026 audit: someone opening a group's plain address, not an invite link, used to hit
// "Ask a member to invite you" with no way to do it). Now they can ask; the group's admins get a notification and let
// them in with one tap (or say not now). Groups stay invite-only: nobody joins without an admin saying yes.
import { sql, firstName } from "./db";
import { ensureGroupTables, addMember, memberRow } from "./groups";
import { pushTo } from "./push";

let ready;
export function ensureJoinRequests() {
  if (!ready) ready = (async () => {
    await ensureGroupTables();
    await sql`CREATE TABLE IF NOT EXISTS group_join_requests (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL,
      user_id uuid NOT NULL,
      at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz,
      decided_by uuid,
      outcome text
    )`;
    await sql`CREATE INDEX IF NOT EXISTS group_join_requests_group ON group_join_requests (group_id) WHERE decided_at IS NULL`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
const nameOf = u => firstName(u.name) || String(u.email).split("@")[0];

export async function myRequest(g, me) {
  await ensureJoinRequests();
  const r = (await sql`SELECT at, decided_at, outcome FROM group_join_requests WHERE group_id = ${g.id} AND user_id = ${me.id} ORDER BY at DESC LIMIT 1`)[0];
  return r ? { at: r.at, pending: !r.decided_at, outcome: r.outcome || null } : null;
}

export async function askToJoin(g, me, origin) {
  await ensureJoinRequests();
  if (await memberRow(g.id, me.id)) return { error: "You’re already in this group." };
  if (!String(me.name || "").trim()) return { error: "Add your name first, so they know who’s asking." };
  const open = await sql`SELECT 1 FROM group_join_requests WHERE group_id = ${g.id} AND user_id = ${me.id} AND decided_at IS NULL`;
  if (open.length) return { error: "You’ve already asked. An admin will let you in soon." };
  const today = (await sql`SELECT count(*)::int AS n FROM group_join_requests WHERE user_id = ${me.id} AND at > now() - interval '1 day'`)[0].n;
  if (today >= 5) return { error: "You’ve asked to join a lot of groups today. Try again tomorrow." };
  const recentNo = await sql`SELECT 1 FROM group_join_requests WHERE group_id = ${g.id} AND user_id = ${me.id} AND outcome = 'declined' AND decided_at > now() - interval '7 days'`;
  if (recentNo.length) return { error: "An admin said not now. Ask someone in the group to send you an invite link." };
  await sql`INSERT INTO group_join_requests (group_id, user_id) VALUES (${g.id}, ${me.id})`;
  const admins = await sql`SELECT user_id FROM group_members WHERE group_id = ${g.id} AND role = 'admin' AND left_at IS NULL`;
  const who = nameOf(me);
  await Promise.allSettled(admins.map(a => pushTo(a.user_id, "group_request", { title: `🙋 ${who} asks to join ${g.name}`, line: "Tap to let them in.", who, group: g.name }, `${origin}/g/${g.slug}#people`)));
  return { ok: true };
}

export async function pendingRequests(g) {
  await ensureJoinRequests();
  const rows = await sql`SELECT r.id, r.at, u.id AS user_id, u.name, u.email FROM group_join_requests r JOIN users u ON u.id = r.user_id
    WHERE r.group_id = ${g.id} AND r.decided_at IS NULL ORDER BY r.at`;
  // Admins see the name and the email address they asked with, so they can tell who it is.
  return rows.map(r => ({ id: String(r.id), at: r.at, name: r.name || String(r.email).split("@")[0], email: r.email }));
}

export async function decide(g, admin, id, yes, origin) {
  await ensureJoinRequests();
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return { error: "Not found." };
  const r = (await sql`SELECT r.*, u.name, u.email FROM group_join_requests r JOIN users u ON u.id = r.user_id WHERE r.id = ${id} AND r.group_id = ${g.id} AND r.decided_at IS NULL`)[0];
  if (!r) return { error: "Someone already answered this one." };
  await sql`UPDATE group_join_requests SET decided_at = now(), decided_by = ${admin.id}, outcome = ${yes ? "approved" : "declined"} WHERE id = ${r.id}`;
  if (yes) {
    if (!(await memberRow(g.id, r.user_id))) await addMember(g.id, r.user_id, { via: "request", addedBy: admin.id });
    await pushTo(r.user_id, "group_request", { title: `🎉 You’re in ${g.name}!`, line: `${nameOf(admin)} let you in. Tap to open the group.`, who: nameOf(admin), group: g.name }, `${origin}/g/${g.slug}`).catch(() => {});
  }
  return { ok: true };
}
