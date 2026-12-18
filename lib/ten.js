import { sql } from "./db";

// Ten to Find (13 Dec 2026): the game is played on one phone, which saves its state here after every move,
// so anyone in the group can watch it live on another screen (/g/<group>/ten?watch=1, or a TV in full screen).
// One row per game. Nothing is deleted: a finished or ended game keeps its row, with ended_at and why.
let ready;
export function ensureTenTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS ten_games (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      host_id uuid REFERENCES users(id) ON DELETE SET NULL,
      level text, country text,
      state jsonb NOT NULL DEFAULT '{}'::jsonb,
      moves int NOT NULL DEFAULT 0,
      started_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      ended_at timestamptz,
      end_reason text
    )`;
    await sql`CREATE INDEX IF NOT EXISTS ten_games_group ON ten_games (group_id, updated_at DESC)`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Only what the screen needs, kept small: players and scores, the card, which answers are taken, whose turn.
const LIMIT = 40000;
export function cleanState(s) {
  if (!s || typeof s !== "object") return null;
  const str = JSON.stringify(s);
  if (str.length > LIMIT) return null;
  const keep = ["v", "level", "country", "target", "players", "card", "round", "turn", "phase", "pegs", "pick", "shown", "last", "starter"];
  return Object.fromEntries(keep.filter(k => k in s).map(k => [k, s[k]]));
}

// The game being played now: started in the last 12 hours, not ended, and moved in the last 3 hours.
export async function liveTen(groupId) {
  await ensureTenTables();
  return (await sql`SELECT g.*, u.name AS host_name, u.email AS host_email FROM ten_games g LEFT JOIN users u ON u.id = g.host_id
                    WHERE g.group_id = ${groupId} AND g.ended_at IS NULL AND g.started_at > now() - interval '12 hours' AND g.updated_at > now() - interval '3 hours'
                    ORDER BY g.updated_at DESC LIMIT 1`)[0] || null;
}
// The latest game, live or just finished (for watchers who arrive at the very end).
export async function latestTen(groupId) {
  await ensureTenTables();
  return (await sql`SELECT g.*, u.name AS host_name, u.email AS host_email FROM ten_games g LEFT JOIN users u ON u.id = g.host_id
                    WHERE g.group_id = ${groupId} AND g.updated_at > now() - interval '3 hours' ORDER BY g.updated_at DESC LIMIT 1`)[0] || null;
}
