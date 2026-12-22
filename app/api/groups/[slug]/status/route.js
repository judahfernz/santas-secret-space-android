// Status reels for a group (21 Dec 2026): GET everyone's live status; POST post / seen / remove; GET ?views=<id> who watched yours.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";
import { statusList, postStatus /* kept for when status returns */, markSeen, viewers, removeStatus } from "@/lib/status";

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
  const v = new URL(request.url).searchParams.get("views");
  if (v) { const r = await viewers(x.g, x.me, v); return r.error ? fail(r.error, 403) : json(r); }
  return json({ people: await statusList(x.g, x.me), me: String(x.me.id) });
}, { auth: true });
export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  let r;
  if (b.action === "seen") r = await markSeen(x.g, x.me, String(b.id || ""));
  else if (b.action === "remove") r = await removeStatus(x.g, x.me, String(b.id || ""), x.m.role === "admin");
  // Posting is switched off (22 Dec 2026, Judah). Removing your own still works. To bring status back, restore the line below.
  // else r = await postStatus(x.g, x.me, String(b.media || ""), b.caption);
  else return fail("Status is switched off for now.", 410);
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
