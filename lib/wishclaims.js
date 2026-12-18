// Gift reservations: anyone can reserve something from someone else's wishlist, or mark it bought, so nobody else
// buys the same thing. A wishlist is the same everywhere, so a reservation shows in every group and Secret Santa
// where that wishlist is seen. The person whose wishlist it is never sees any of this.
// Names: shown only inside groups, and never for a reservation made in a Secret Santa (it could give the Santa away).
// Nothing is ever deleted: un-reserving sets released_at, and every change is kept in wish_claim_log.
import { sql } from "./db";

let ready;
export function ensureClaimTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS wish_claims (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      wish_id uuid NOT NULL,
      owner_id uuid NOT NULL,
      claimed_by uuid NOT NULL,
      group_id uuid,
      status text NOT NULL DEFAULT 'reserved',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      released_at timestamptz
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS wish_claims_active ON wish_claims (wish_id) WHERE released_at IS NULL`;
    await sql`CREATE TABLE IF NOT EXISTS wish_claim_log (
      id bigserial PRIMARY KEY,
      claim_id uuid,
      wish_id uuid NOT NULL,
      user_id uuid,
      group_id uuid,
      action text NOT NULL,
      at timestamptz NOT NULL DEFAULT now()
    )`;
    // Reservations made from inside a Secret Santa remember which one (new fields only).
    await sql`ALTER TABLE wish_claims ADD COLUMN IF NOT EXISTS contest_id uuid`;
    await sql`ALTER TABLE wish_claim_log ADD COLUMN IF NOT EXISTS contest_id uuid`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Active claims on these people's wishes, as seen by `viewerId` in a group ({ groupId }) or a Secret Santa ({ contestId }).
// The wish owner gets nothing. The claimer's first name shows only in a group they're in, for claims made in a group.
export async function claimsFor(ownerIds, viewerId, scope = {}) {
  if (!ownerIds.length) return {};
  if (typeof scope === "string") scope = { groupId: scope };
  const groupId = scope.groupId || null;
  await ensureClaimTables();
  const rows = await sql`SELECT c.wish_id, c.owner_id, c.claimed_by, c.status, c.updated_at, c.contest_id, u.name,
      EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = ${groupId} AND m.user_id = c.claimed_by AND m.left_at IS NULL) AS here
    FROM wish_claims c LEFT JOIN users u ON u.id = c.claimed_by
    WHERE c.owner_id = ANY(${ownerIds}) AND c.owner_id <> ${viewerId} AND c.released_at IS NULL`;
  return Object.fromEntries(rows.map(r => [r.wish_id, {
    status: r.status, mine: r.claimed_by === viewerId, at: r.updated_at,
    by: r.claimed_by === viewerId ? "you" : groupId && r.here && !r.contest_id ? (String(r.name || "").trim().split(/\s+/)[0] || "Someone") : "someone"
  }]));
}

// status: "reserved", "bought" or "release". Returns { ok } or { error }.
export async function setClaim({ wishId, me, groupId = null, contestId = null, status }) {
  await ensureClaimTables();
  // A member's own wish, or a wish on the list of a relative without an account (owner_id is then their group_people id).
  let w = (await sql`SELECT id, user_id FROM wishlist WHERE id::text = ${String(wishId)}`)[0];
  const relative = !w;
  if (!w && groupId) w = (await sql`SELECT id, person_id AS user_id FROM person_wishes WHERE id::text = ${String(wishId)} AND removed_at IS NULL`)[0];
  if (!w) return { error: "That wish isn’t there anymore." };
  if (w.user_id === me.id) return { error: "That’s your own wish." };
  const inGroup = contestId
    ? (await sql`SELECT 1 FROM entries WHERE contest_id = ${contestId} AND user_id = ${w.user_id} AND opt_out = false`).length
    : relative
    ? (await sql`SELECT 1 FROM group_people WHERE group_id = ${groupId} AND (id = ${w.user_id} OR same_as = ${w.user_id}) AND removed_at IS NULL`).length
    : (await sql`SELECT 1 FROM group_members WHERE group_id = ${groupId} AND user_id = ${w.user_id} AND left_at IS NULL`).length;
  if (!inGroup) return { error: contestId ? "That person isn’t in this Secret Santa." : "That person isn’t in this group." };
  const cur = (await sql`SELECT c.*, u.name FROM wish_claims c LEFT JOIN users u ON u.id = c.claimed_by WHERE c.wish_id = ${w.id} AND c.released_at IS NULL`)[0];
  const who = cur && groupId && !cur.contest_id ? (String(cur.name || "").trim().split(/\s+/)[0] || "Someone") : "Someone";
  if (cur && cur.claimed_by !== me.id) return { error: cur.status === "bought" ? `${who} already bought this.` : `${who} already reserved this.` };
  let claimId = cur && cur.id;
  if (status === "release") {
    if (!cur) return { ok: true };
    await sql`UPDATE wish_claims SET released_at = now(), updated_at = now() WHERE id = ${cur.id}`;
  } else if (cur) {
    await sql`UPDATE wish_claims SET status = ${status}, updated_at = now() WHERE id = ${cur.id}`;
  } else {
    try {
      claimId = (await sql`INSERT INTO wish_claims (wish_id, owner_id, claimed_by, group_id, status, contest_id) VALUES (${w.id}, ${w.user_id}, ${me.id}, ${groupId}, ${status}, ${contestId}) RETURNING id`)[0].id;
    } catch { return { error: "Someone reserved this a moment ago." }; }
  }
  await sql`INSERT INTO wish_claim_log (claim_id, wish_id, user_id, group_id, action, contest_id) VALUES (${claimId}, ${w.id}, ${me.id}, ${groupId}, ${status}, ${contestId})`;
  return { ok: true };
}
