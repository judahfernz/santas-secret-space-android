// Upload a video or photo for a group (21 Dec 2026). The file is the request body; ?group=<slug>&purpose=game|chat|status&secs=N.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail } from "@/lib/util";
import { saveMedia, MEDIA_MAX_BYTES } from "@/lib/media";

export const dynamic = "force-dynamic";

export const POST = route(async (request, { email }) => {
  await ensureGroupTables();
  const q = new URL(request.url).searchParams;
  const g = await groupBySlug(String(q.get("group") || ""));
  if (!g) return fail("This group doesn’t exist.", 404);
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return fail("This group is invite-only.", 403);
  if (Number(request.headers.get("content-length") || 0) > MEDIA_MAX_BYTES) return fail("That’s too big. Keep videos under 15 seconds.", 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const r = await saveMedia({ ownerId: me.id, groupId: g.id, purpose: String(q.get("purpose") || ""), bytes, mime: request.headers.get("content-type"), secs: q.get("secs") });
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
