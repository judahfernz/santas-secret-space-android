import { sql, manageableContest } from "@/lib/db";
import { route, json, fail, body } from "@/lib/util";
import { ensureGroupTables, log } from "@/lib/groups";

export const dynamic = "force-dynamic";

// The groups a Secret Santa is in, who linked it to each and when, and taking it out of one.
// Taking it out only marks the link as removed (group_events.removed_at) and writes it in the group log.
// The group made for the Secret Santa can't be removed (it would simply be made again).
async function list(c) {
  const rows = await sql`SELECT g.id, g.name, g.kind, ge.added_at, ge.removed_at, u.name AS added_by_name, r.name AS removed_by_name,
      EXISTS (SELECT 1 FROM group_log l WHERE l.group_id = g.id AND l.action = 'auto-created' AND l.detail->>'contest' = ${String(c.id)}) AS made_for_it,
      EXISTS (SELECT 1 FROM group_log l WHERE l.group_id = g.id AND l.action = 'imported' AND l.detail->>'contest' = ${String(c.id)}) AS started_from_it,
      (SELECT count(*)::int FROM group_members m WHERE m.group_id = g.id AND m.left_at IS NULL) AS members
    FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
    LEFT JOIN users u ON u.id = ge.added_by LEFT JOIN users r ON r.id = ge.removed_by
    WHERE ge.contest_id = ${c.id} ORDER BY ge.removed_at NULLS FIRST, ge.added_at`;
  return rows.map(g => ({ id: g.id, name: g.name, kind: g.kind || "family", members: g.members, addedAt: g.added_at, addedBy: g.added_by_name || null,
    removedAt: g.removed_at, removedBy: g.removed_by_name || null, madeForIt: g.made_for_it, startedFromIt: g.started_from_it }));
}

export const GET = route(async (request, { params, email, isSuper }) => {
  const c = await manageableContest(params.id, email, isSuper);
  if (!c) return fail("Not found.", 404);
  await ensureGroupTables();
  return json({ groups: await list(c) });
}, { auth: true });

export const POST = route(async (request, { params, email, isSuper }) => {
  const c = await manageableContest(params.id, email, isSuper);
  if (!c) return fail("Not found.", 404);
  await ensureGroupTables();
  const b = await body(request);
  if (b.action !== "remove") return fail("Unknown action.");
  const g = (await list(c)).find(x => String(x.id) === String(b.groupId) && !x.removedAt);
  if (!g) return fail("This Secret Santa isn't in that group.");
  if (g.madeForIt) return fail("This group was made for this Secret Santa, so it stays.");
  const me = (await sql`SELECT id FROM users WHERE email = ${email}`)[0];
  const done = await sql`UPDATE group_events SET removed_at = now(), removed_by = ${me ? me.id : null}
    WHERE group_id = ${g.id} AND contest_id = ${c.id} AND removed_at IS NULL RETURNING group_id`;
  if (done.length) await log(g.id, me ? me.id : null, "event-removed", { contest: c.id, name: c.name, role: c.role });
  return json({ groups: await list(c) });
}, { auth: true });
