import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables } from "@/lib/groups";
import { ensureGameTables } from "@/lib/games/db";
import { route, json, fail } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → Games and other contests. "mine": games in your groups. "all": every game (super organizer only).
export const GET = route(async (request, { email, isSuper }) => {
  await ensureGroupTables(); await ensureGameTables();
  const all = new URL(request.url).searchParams.get("scope") === "all";
  if (all && !isSuper) return fail("Only the super organizer can see every game.", 403);
  const me = await ensureUser(email);
  const rows = await sql`SELECT s.id, s.name, s.kind, s.start_date, s.rounds, s.interval_days, s.created_at, s.cancelled_at,
      g.name AS group_name,
      COALESCE((SELECT l.name FROM link_names l WHERE l.kind = 'group' AND l.target_id = g.id ORDER BY l.created_at LIMIT 1), g.slug) AS group_slug,
      (SELECT count(DISTINCT p.user_id)::int FROM game_plays p WHERE p.series_id = s.id) AS players,
      (SELECT count(*)::int FROM game_plays p WHERE p.series_id = s.id AND p.finished_at IS NOT NULL) AS plays,
      EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL) AS member
    FROM game_series s JOIN groups g ON g.id = s.group_id AND g.deleted_at IS NULL
    WHERE ${all} OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ${me.id} AND m.left_at IS NULL)
    ORDER BY s.created_at DESC LIMIT 300`;
  return json({ games: rows });
}, { auth: true });
