// Wishlist safety (22 Dec 2026, Judah: a family member's wishlist went missing). Before any wishlist item is removed,
// a full copy goes into wishlist_removed with who removed it and when, so it can be put back from Organizer panel →
// People. New table only; restoring adds the item back to the wishlist.
import { sql } from "./db";

let ready;
export function ensureArchive() {
  if (!ready) ready = sql`CREATE TABLE IF NOT EXISTS wishlist_removed (
      id uuid PRIMARY KEY, user_id uuid NOT NULL, url text, title text, description text, image text, price text,
      priority int, surprise boolean, created_at timestamptz, removed_at timestamptz NOT NULL DEFAULT now(),
      removed_by uuid, restored_at timestamptz
    )`.catch(e => { ready = null; throw e; });
  return ready;
}

export async function archiveWish(id, userId, by) {
  await ensureArchive();
  await sql`INSERT INTO wishlist_removed (id, user_id, url, title, description, image, price, priority, surprise, created_at, removed_by)
    SELECT id, user_id, url, title, description, image, price, priority, surprise, created_at, ${by} FROM wishlist
    WHERE id::text = ${String(id)} AND user_id = ${userId}
    ON CONFLICT (id) DO UPDATE SET removed_at = now(), removed_by = EXCLUDED.removed_by, restored_at = NULL`;
}

export async function restoreWish(id) {
  await ensureArchive();
  const r = (await sql`SELECT * FROM wishlist_removed WHERE id::text = ${String(id)} AND restored_at IS NULL`)[0];
  if (!r) return { error: "That item isn’t in the removed list." };
  await sql`INSERT INTO wishlist (id, user_id, url, title, description, image, price, priority, surprise, created_at)
    VALUES (${r.id}, ${r.user_id}, ${r.url || ""}, ${r.title}, ${r.description || ""}, ${r.image || ""}, ${r.price || ""}, ${r.priority || 3}, ${!!r.surprise}, ${r.created_at || new Date()})
    ON CONFLICT (id) DO NOTHING`;
  await sql`UPDATE wishlist_removed SET restored_at = now() WHERE id = ${r.id}`;
  return { ok: true };
}
