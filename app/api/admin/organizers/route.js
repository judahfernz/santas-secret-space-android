import { sql } from "@/lib/db";
import { route, json } from "@/lib/util";

export const dynamic = "force-dynamic";

// Super organizer only: everyone who runs a Secret Santa, with their totals.
export const GET = route(async () => {
  const rows = await sql`SELECT u.email, u.name, u.created_at,
      count(c.id)::int AS contests,
      count(c.id) FILTER (WHERE c.status = 'locked')::int AS locked,
      COALESCE(sum((SELECT count(*) FROM entries e WHERE e.contest_id = c.id AND e.opt_out = false)), 0)::int AS people,
      max(c.created_at) AS last_contest
    FROM users u JOIN contests c ON c.owner_id = u.id AND c.deleted_at IS NULL
    GROUP BY u.id ORDER BY max(c.created_at) DESC`;
  const totals = (await sql`SELECT (SELECT count(*)::int FROM contests WHERE deleted_at IS NULL) AS contests, (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM entries WHERE opt_out = false) AS entries`)[0];
  return json({ organizers: rows, totals });
}, { superOnly: true });
