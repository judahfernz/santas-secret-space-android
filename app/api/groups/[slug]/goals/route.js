// New Year goals board (22 Dec 2026): GET the board; POST add / edit / state / cheer / remove. See lib/goals.js.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";
import { goalsView, goalAction } from "@/lib/goals";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";
async function gate(email, slug) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  if (!m) return { err: fail("This group is invite-only.", 403) };
  return { g, me, m };
}
export const GET = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  return json({ ...(await goalsView(x.g, x.me)), group: { name: x.g.name } });
}, { auth: true });
export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  const r = await goalAction(x.g, x.me, b);
  if (!r.error && b.action === "add") step(x.me.id, "goal_set");
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
