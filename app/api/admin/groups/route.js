import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables } from "@/lib/groups";
import { route, json, fail } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → Groups. "mine": groups you're in. "all": every group (super organizer only).
// Only names and counts: what's inside a group stays with its members.
export const GET = route(async (request, { email, isSuper }) => {
  await ensureGroupTables();
  const all = new URL(request.url).searchParams.get("scope") === "all";
  if (all && !isSuper) return fail("Only the super organizer can see every group.", 403);
  const me = await ensureUser(email);
  const rows = all
    ? await sql`SELECT g.id, g.name, g.kind, g.created_at, NULL AS role,
        COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug,
        (SELECT count(*)::int FROM group_members m WHERE m.group_id = g.id AND m.left_at IS NULL) AS members,
        (SELECT string_agg(COALESCE(NULLIF(u.name, ''), u.email), ', ') FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = g.id AND m.left_at IS NULL AND m.role = 'admin') AS admins,
        (SELECT count(*)::int FROM group_events e JOIN contests c ON c.id = e.contest_id WHERE e.group_id = g.id AND e.removed_at IS NULL AND c.deleted_at IS NULL) AS events,
        EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL) AS member
      FROM groups g WHERE g.deleted_at IS NULL ORDER BY g.created_at DESC`
    : await sql`SELECT g.id, g.name, g.kind, g.created_at, m.role,
        COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS slug,
        (SELECT count(*)::int FROM group_members x WHERE x.group_id = g.id AND x.left_at IS NULL) AS members,
        (SELECT string_agg(COALESCE(NULLIF(u.name, ''), u.email), ', ') FROM group_members x JOIN users u ON u.id = x.user_id WHERE x.group_id = g.id AND x.left_at IS NULL AND x.role = 'admin') AS admins,
        (SELECT count(*)::int FROM group_events e JOIN contests c ON c.id = e.contest_id WHERE e.group_id = g.id AND e.removed_at IS NULL AND c.deleted_at IS NULL) AS events,
        true AS member
      FROM group_members m JOIN groups g ON g.id = m.group_id
      WHERE m.user_id = ${me.id} AND m.left_at IS NULL AND g.deleted_at IS NULL ORDER BY g.created_at DESC`;
  // Admins' emails are only shown to the super organizer.
  return json({ groups: rows.map(r => ({ ...r, admins: isSuper ? r.admins : (r.admins || "").split(", ").map(a => a.includes("@") ? "" : a).filter(Boolean).join(", ") })) });
}, { auth: true });
