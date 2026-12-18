import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { groupResults } from "@/lib/results";
import { route, json, fail } from "@/lib/util";

export const dynamic = "force-dynamic";

// Results of the group's finished live games (13 Dec 2026). ?hours=24 for the strip on Home and Games;
// ?before=<time> pages back through the Results page. Group members only. Read-only.
export const GET = route(async (request, { email, params }) => {
  await ensureGroupTables();
  const g = await groupBySlug(params.slug);
  if (!g) return fail("This group doesn’t exist.", 404);
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return fail("This group is invite-only. Ask a member to invite you.", 403);
  const q = new URL(request.url).searchParams;
  const hours = Math.min(24 * 7, Math.max(0, Number(q.get("hours")) || 0));
  const before = q.get("before") && !isNaN(Date.parse(q.get("before"))) ? q.get("before") : null;
  const limit = hours ? 8 : 20;
  const results = await groupResults(g, { hours, before, limit });
  return json({ group: { name: g.name, slug: g.slug }, results, more: !hours && results.length === limit });
}, { auth: true });
