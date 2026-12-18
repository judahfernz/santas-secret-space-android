import { sql } from "./db";
import { daysUntil } from "./groups";

// Wedding anniversaries. Each person can save theirs; a married couple (linked as "married to" in a
// family tree) shares one date, so it's enough for either of them to add it. Only day and month are shown.
// New tables only: nothing existing is changed. Every save is logged.
let ready;
export function ensureAnniversaryTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS user_anniversaries (
      user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      month int NOT NULL,
      day int NOT NULL,
      year int,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS anniversary_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      action text NOT NULL,
      month int, day int, year int,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

export const dateOf = r => r && r.year ? `${r.year}-${String(r.month).padStart(2, "0")}-${String(r.day).padStart(2, "0")}` : "";

export async function anniversariesFor(ids) {
  await ensureAnniversaryTables();
  if (!ids.length) return {};
  const rows = await sql`SELECT user_id, month, day, year, updated_at FROM user_anniversaries WHERE user_id = ANY(${ids})`;
  return Object.fromEntries(rows.map(r => [String(r.user_id), r]));
}

// Everyone I'm linked to as "married to" in any of my groups' family trees (members only).
export async function spousesOf(userId) {
  const me = `u:${userId}`;
  const rows = await sql`SELECT DISTINCT CASE WHEN r.a = ${me} THEN r.b ELSE r.a END AS other FROM group_relations r
                         JOIN group_members m ON m.group_id = r.group_id AND m.user_id = ${userId} AND m.left_at IS NULL
                         WHERE r.kind = 'spouse' AND (r.a = ${me} OR r.b = ${me})`;
  const ids = rows.map(r => r.other).filter(k => k.startsWith("u:")).map(k => k.slice(2));
  if (!ids.length) return [];
  return sql`SELECT id, name FROM users WHERE id::text = ANY(${ids})`;
}

// The couple's date: whichever of the two saved it (the most recent save if both did).
export function coupleDate(x, y) {
  if (x && y) return new Date(x.updated_at) >= new Date(y.updated_at) ? x : y;
  return x || y || null;
}

export const withDays = r => r ? { month: r.month, day: r.day, ...daysUntil(r.month, r.day) } : null;
