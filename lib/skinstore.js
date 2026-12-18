// Each person's chosen look: one optional column on users, plus a log of every change. Nothing existing changes.
import { sql } from "@/lib/db";
import { validSkin } from "@/lib/skins";

let ready;
export function ensureSkin() {
  if (!ready) ready = (async () => {
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS skin text`;
    await sql`CREATE TABLE IF NOT EXISTS skin_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      before text, after text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}
export async function skinOf(userId) {
  await ensureSkin();
  const r = (await sql`SELECT skin FROM users WHERE id = ${userId}`)[0];
  return r && r.skin ? validSkin(r.skin) : null;
}
export async function setSkin(userId, skin) {
  const next = validSkin(skin);
  const before = await skinOf(userId);
  if (before === next) return next;
  await sql`UPDATE users SET skin = ${next} WHERE id = ${userId}`;
  await sql`INSERT INTO skin_log (user_id, before, after) VALUES (${userId}, ${before}, ${next})`;
  return next;
}
