// Asking to join a group (22 Dec 2026): GET (admins: who's asking; anyone else: their own request), POST ask / let in /
// not now. See lib/joinrequests.js.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { askToJoin, myRequest, pendingRequests, decide } from "@/lib/joinrequests";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";
async function gate(email, slug) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  return { g, me, m: await memberRow(g.id, me.id) };
}
export const GET = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  if (x.m) return json({ requests: x.m.role === "admin" ? await pendingRequests(x.g) : [] });
  return json({ mine: await myRequest(x.g, x.me), group: { name: x.g.name } });
}, { auth: true });
export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request), origin = baseUrl(request);
  if (b.action === "ask") { const r = await askToJoin(x.g, x.me, origin); if (!r.error) step(x.me.id, "group_asked"); return r.error ? fail(r.error) : json(r); }
  if (!x.m || x.m.role !== "admin") return fail("Only group admins can let people in.", 403);
  if (b.action === "approve" || b.action === "decline") {
    const r = await decide(x.g, x.me, b.id, b.action === "approve", origin);
    if (!r.error) await log(x.g.id, x.me.id, b.action === "approve" ? "request-approved" : "request-declined", { request: b.id });
    return r.error ? fail(r.error) : json(r);
  }
  return fail("Unknown action.");
}, { auth: true });
