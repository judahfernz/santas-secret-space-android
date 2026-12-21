import { sql, ensureUser } from "@/lib/db";
import { hashToken } from "@/lib/secure";
import { ensureGroupTables, addMember, memberRow, prettySlug } from "@/lib/groups";
import { route, json, fail, body, normEmail } from "@/lib/util";
import { ensureTempFields, applyInviteUntil } from "@/lib/tempmembers";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";

// A token is either the group's shareable join link, or a personal email invite.
async function lookup(t) {
  const token = String(t || "").slice(0, 100);
  if (!token) return null;
  const g = (await sql`SELECT * FROM groups WHERE join_code = ${token} AND deleted_at IS NULL`)[0];
  if (g) { g.slug = await prettySlug(g); return { g, kind: "link" }; }
  const inv = (await sql`SELECT i.*, u.name AS inviter FROM group_invites i LEFT JOIN users u ON u.id = i.invited_by WHERE i.token_hash = ${hashToken(token)}`)[0];
  if (!inv) return null;
  const gi = (await sql`SELECT * FROM groups WHERE id = ${inv.group_id} AND deleted_at IS NULL`)[0];
  if (gi) gi.slug = await prettySlug(gi);
  return gi ? { g: gi, kind: "invite", inv } : null;
}

export const GET = route(async (request, { email }) => {
  await ensureGroupTables(); await ensureTempFields();
  const f = await lookup(new URL(request.url).searchParams.get("t"));
  if (!f) return fail("This invite link doesn’t work any more. Ask whoever sent it for a new one.", 404);
  const n = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${f.g.id} AND left_at IS NULL`)[0].n;
  const faces = await sql`SELECT u.name FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${f.g.id} AND m.left_at IS NULL AND u.name <> '' ORDER BY m.joined_at LIMIT 4`;
  let member = false, name = "";
  if (email) { const u = await ensureUser(email); name = u.name; member = !!(await memberRow(f.g.id, u.id)); }
  const used = f.kind === "invite" && (f.inv.accepted_at || f.inv.revoked_at);
  return json({ name: f.g.name, slug: f.g.slug, members: n, faces: faces.map(x => x.name), kind: f.kind,
    inviter: f.inv ? f.inv.inviter : null, until: f.inv ? f.inv.until || null : null, forEmail: f.kind === "invite" ? f.inv.email : null, used: !!used,
    signedIn: !!email, email: email || null, member, myName: name });
});

export const POST = route(async (request, { email }) => {
  await ensureGroupTables(); await ensureTempFields();
  const b = await body(request);
  const f = await lookup(b.t);
  if (!f) return fail("This invite link doesn’t work any more. Ask whoever sent it for a new one.", 404);
  const u = await ensureUser(email);
  if (await memberRow(f.g.id, u.id)) return json({ slug: f.g.slug });
  if (f.kind === "invite") {
    if (f.inv.revoked_at || f.inv.accepted_at) return fail("This invite has already been used or was cancelled. Ask for a new one.");
    if (normEmail(f.inv.email) !== normEmail(email)) return fail(`This invite was sent to ${f.inv.email}. Sign in with that email to accept it.`);
  }
  if (!u.name && b.name) await sql`UPDATE users SET name = ${String(b.name).trim().slice(0, 60)} WHERE id = ${u.id} AND name = ''`;
  if (!u.name && !String(b.name || "").trim()) return fail("Add your name so everyone knows who you are.");
  if (f.kind === "invite" && f.inv.until && new Date(f.inv.until) <= new Date()) return fail("This temporary invite has already ended. Ask for a new one.");
  await addMember(f.g.id, u.id, { via: f.kind, addedBy: f.kind === "invite" ? f.inv.invited_by : null }); step(u.id, "group_joined", { via: f.kind });
  if (f.kind === "invite") await sql`UPDATE group_invites SET accepted_at = now() WHERE id = ${f.inv.id}`;
  // A temporary invite makes the membership temporary; a permanent invite or the group link makes it permanent.
  await applyInviteUntil(f.g.id, u.id, f.kind === "invite" ? f.inv.until : null, f.kind === "invite" ? f.inv.invited_by : null);
  return json({ slug: f.g.slug });
}, { auth: true });
