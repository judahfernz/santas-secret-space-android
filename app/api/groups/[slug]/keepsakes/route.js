// Time capsule and wishes jar (21 Dec 2026): GET ?kind=capsule|wishes (or ?summary=1); POST add / remove / move.
// Entries stay sealed until the box opens; see lib/keepsakes.js.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";
import { keepsakeView, keepsakeSummary, addEntry, removeEntry, moveOpening } from "@/lib/keepsakes";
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
  const q = new URL(request.url).searchParams;
  if (q.get("summary")) return json(await keepsakeSummary(x.g, x.me));
  const r = await keepsakeView(x.g, x.me, q.get("kind"));
  return r.error ? fail(r.error, 400) : json({ ...r, admin: x.m.role === "admin", group: { name: x.g.name } });
}, { auth: true });
export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  let r;
  if (b.action === "add") { r = await addEntry(x.g, x.me, b.kind, b); if (!r.error) step(x.me.id, "keepsake_added", { kind: b.kind }); }
  else if (b.action === "remove") r = await removeEntry(x.g, x.me, b.id);
  else if (b.action === "move") r = await moveOpening(x.g, x.me, x.m.role === "admin", String(b.box || ""), b.to);
  else return fail("Unknown action.", 400);
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
