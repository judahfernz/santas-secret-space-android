import { sql } from "./db";
import { log, sendInvite } from "./groups";

// Temporary members: an admin can invite someone (new to the app or already on it) for a limited time.
// The end time is stored on the invite and, once accepted, on the membership. When it passes, the membership
// is marked as left (the normal removal: the row and the log are kept). New fields only.
let ready;
export function ensureTempFields() {
  if (!ready) ready = (async () => {
    await sql`ALTER TABLE group_invites ADD COLUMN IF NOT EXISTS until timestamptz`;
    await sql`ALTER TABLE group_members ADD COLUMN IF NOT EXISTS until timestamptz`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// The end time from the form: must be in the future and within a year.
export function parseUntil(v) {
  if (!v) return { until: null };
  const d = new Date(v);
  if (isNaN(d)) return { error: "That end date isn’t valid." };
  if (d <= new Date(Date.now() + 5 * 60e3)) return { error: "Pick an end time in the future." };
  if (d > new Date(Date.now() + 366 * 864e5)) return { error: "A temporary invite can last up to a year." };
  return { until: d.toISOString() };
}

// Sends a temporary invite: the usual personal invite, with an end time on it.
export async function sendTempInvite(g, inviter, email, until, origin) {
  await ensureTempFields();
  const res = await sendInvite(g, inviter, email, origin);
  await sql`UPDATE group_invites SET until = ${until} WHERE group_id = ${g.id} AND email = ${email} AND accepted_at IS NULL AND revoked_at IS NULL`;
  await log(g.id, inviter.id, "invited-temporary", { email, until });
  return res;
}

// After someone accepts an invite: a temporary invite makes the membership temporary; any other invite makes it permanent.
export async function applyInviteUntil(groupId, userId, until, by) {
  await ensureTempFields();
  await sql`UPDATE group_members SET until = ${until || null} WHERE group_id = ${groupId} AND user_id = ${userId}`;
  if (until) await log(groupId, userId, "temporary-joined", { until, by });
}

// An admin changes how long someone stays, or makes them permanent (until = null).
export async function setMemberUntil(groupId, userId, until, by) {
  await ensureTempFields();
  const r = await sql`UPDATE group_members SET until = ${until} WHERE group_id = ${groupId} AND user_id::text = ${String(userId)} AND left_at IS NULL RETURNING user_id`;
  if (r.length) await log(groupId, by, until ? "temporary-set" : "made-permanent", { user: userId, until });
  return r.length > 0;
}

// Ends memberships whose time is up: one group (when it's opened) or all groups (hourly).
export async function endExpired(groupId = null) {
  await ensureTempFields();
  const rows = groupId
    ? await sql`UPDATE group_members SET left_at = now() WHERE group_id = ${groupId} AND until IS NOT NULL AND until <= now() AND left_at IS NULL RETURNING group_id, user_id, until`
    : await sql`UPDATE group_members SET left_at = now() WHERE until IS NOT NULL AND until <= now() AND left_at IS NULL RETURNING group_id, user_id, until`;
  for (const r of rows) await log(r.group_id, r.user_id, "temporary-ended", { until: r.until });
  return rows.length;
}

// End times for a group's temporary members and open temporary invites, for the admin views.
export async function tempInfo(groupId) {
  await ensureTempFields();
  const m = await sql`SELECT user_id, until FROM group_members WHERE group_id = ${groupId} AND left_at IS NULL AND until IS NOT NULL`;
  const i = await sql`SELECT id, until FROM group_invites WHERE group_id = ${groupId} AND accepted_at IS NULL AND revoked_at IS NULL AND until IS NOT NULL`;
  return { members: Object.fromEntries(m.map(r => [String(r.user_id), r.until])), invites: Object.fromEntries(i.map(r => [String(r.id), r.until])) };
}
