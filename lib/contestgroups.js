import { sql } from "./db";
import { ensureGroupTables, createGroup, log, prettySlug } from "./groups";
import { guessKind } from "./kindwords";

// Every Secret Santa lives in a group. A Secret Santa that isn't in one gets its own group with the same name
// (the group's name can be changed later), so games, chat and next year's Secret Santa can run alongside it.
// Everyone in the Secret Santa (not opted out) is a member of its groups. Rows are only ever added:
// someone who left a group is never put back, and nothing about the Secret Santa itself changes.

const OLD_ENOUGH_MS = 2 * 60 * 1000; // a Secret Santa started from a group is linked within seconds; wait before giving it its own

// A Secret Santa's "own" group: one made for it (automatically, or a group started from it, so linked as the group was
// made), or the group it was started from (linked within 10 minutes of the Secret Santa being created). A Secret Santa that was only linked to a group later, such as an
// existing Secret Santa added to a family group, still gets its own group with its own name.
const OWN_GROUPS = (contestId) => sql`SELECT ge.group_id FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
    JOIN contests c ON c.id = ge.contest_id
  WHERE ge.contest_id = ${contestId} AND ge.removed_at IS NULL AND (ge.added_at <= g.created_at + interval '10 minutes' OR ge.added_at <= c.created_at + interval '10 minutes')`;

// Gives a Secret Santa its own group if it has none. Returns the groups it belongs to.
export async function ensureContestGroup(contest, { force = false } = {}) {
  await ensureGroupTables();
  const linked = await OWN_GROUPS(contest.id);
  if (linked.length) return linked.map(r => r.group_id);
  if (!force && Date.now() - new Date(contest.created_at).getTime() < OLD_ENOUGH_MS) return [];
  if (contest.deleted_at || !contest.owner_id) return [];
  // Two requests at once must not make two groups: take a short lock on this Secret Santa.
  const lock = await sql`INSERT INTO notify_log (key, at) VALUES (${"auto-group-" + contest.id}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - interval '2 minutes' RETURNING key`;
  if (!lock.length) return [];
  const again = await OWN_GROUPS(contest.id);
  if (again.length) return again.map(r => r.group_id);
  const g = await createGroup(String(contest.name || "Secret Santa").slice(0, 60).trim(), { id: contest.owner_id }, guessKind(contest.name));
  await sql`INSERT INTO group_events (group_id, contest_id, added_by) VALUES (${g.id}, ${contest.id}, ${contest.owner_id}) ON CONFLICT DO NOTHING`;
  // Co-organizers help run the group too.
  const cos = await sql`SELECT user_id FROM contest_organizers WHERE contest_id = ${contest.id}`;
  for (const c of cos) {
    await sql`INSERT INTO group_members (group_id, user_id, role, via, added_by) VALUES (${g.id}, ${c.user_id}, 'admin', 'secret-santa', ${contest.owner_id})
      ON CONFLICT (group_id, user_id) DO NOTHING`;
  }
  await log(g.id, contest.owner_id, "auto-created", { contest: contest.id, name: contest.name });
  await syncContestMembers(contest.id);
  return [g.id];
}

// Adds everyone in a Secret Santa to the group made for it. Only that group: groups a Secret Santa was linked to by hand
// stay invite-only (their admins invite people). People who left a group stay out.
export async function syncContestMembers(contestId) {
  await ensureGroupTables();
  const added = await sql`INSERT INTO group_members (group_id, user_id, role, via, added_by)
      SELECT ge.group_id, e.user_id, 'member', 'secret-santa', NULL
      FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
      JOIN entries e ON e.contest_id = ge.contest_id AND e.opt_out = false
      WHERE ge.contest_id = ${contestId} AND ge.removed_at IS NULL AND EXISTS (SELECT 1 FROM group_log l WHERE l.group_id = ge.group_id AND l.action = 'auto-created' AND l.detail->>'contest' = ge.contest_id::text)
    ON CONFLICT (group_id, user_id) DO NOTHING
    RETURNING group_id, user_id`;
  for (const a of added) await log(a.group_id, a.user_id, "joined", { via: "secret-santa", contest: contestId });
  return added.length;
}

// The group shown on a Secret Santa's page: its own group first, then the oldest other one this person is in.
export async function contestGroupFor(contestId, userId) {
  await ensureGroupTables().catch(() => {});
  const r = (await sql`SELECT g.id, g.slug, g.name, g.kind FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
      JOIN group_members m ON m.group_id = g.id AND m.user_id = ${userId} AND m.left_at IS NULL
      JOIN contests c ON c.id = ge.contest_id
    WHERE ge.contest_id = ${contestId} AND ge.removed_at IS NULL
    ORDER BY (ge.added_at <= g.created_at + interval '10 minutes' OR ge.added_at <= c.created_at + interval '10 minutes') DESC, ge.added_at NULLS LAST, g.created_at LIMIT 1`.catch(() => []))[0];
  if (!r) return null;
  return { name: r.name, slug: await prettySlug(r), kind: r.kind };
}

// Hourly: give every Secret Santa without a group its own (a few at a time), then catch up members everywhere.
export async function syncAllContestGroups(limit = 40) {
  await ensureGroupTables();
  const missing = await sql`SELECT c.* FROM contests c WHERE c.deleted_at IS NULL AND c.owner_id IS NOT NULL
      AND c.created_at < now() - interval '2 minutes'
      AND NOT EXISTS (SELECT 1 FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
        WHERE ge.contest_id = c.id AND ge.removed_at IS NULL AND (ge.added_at <= g.created_at + interval '10 minutes' OR ge.added_at <= c.created_at + interval '10 minutes'))
    ORDER BY c.created_at LIMIT ${limit}`;
  let created = 0;
  for (const c of missing) { try { if ((await ensureContestGroup(c)).length) created++; } catch (e) { console.error("auto-group", c.id, e); } }
  const added = await sql`INSERT INTO group_members (group_id, user_id, role, via, added_by)
      SELECT DISTINCT ge.group_id, e.user_id, 'member', 'secret-santa', NULL::uuid
      FROM group_events ge JOIN groups g ON g.id = ge.group_id AND g.deleted_at IS NULL
      JOIN contests c ON c.id = ge.contest_id AND c.deleted_at IS NULL
      JOIN entries e ON e.contest_id = ge.contest_id AND e.opt_out = false
      WHERE ge.removed_at IS NULL AND EXISTS (SELECT 1 FROM group_log l WHERE l.group_id = ge.group_id AND l.action = 'auto-created' AND l.detail->>'contest' = ge.contest_id::text)
    ON CONFLICT (group_id, user_id) DO NOTHING
    RETURNING group_id, user_id`;
  for (const a of added) await log(a.group_id, a.user_id, "joined", { via: "secret-santa" });
  return { created, remaining: Math.max(0, missing.length - created), membersAdded: added.length };
}

// 6 Dec 2026 fix: the first version also added Secret Santa people to groups the Secret Santa had been linked to by hand
// (for example a family group). Those memberships are marked as left (the normal removal; the row and the log are kept).
export async function undoWrongAutoAdds() {
  const rows = await sql`UPDATE group_members m SET left_at = now()
    WHERE m.via = 'secret-santa' AND m.left_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM group_log l WHERE l.group_id = m.group_id AND l.action = 'auto-created')
    RETURNING group_id, user_id`;
  for (const r of rows) await log(r.group_id, r.user_id, "auto-add-undone", { reason: "added by mistake to a group linked by hand" });
  return rows.length;
}
