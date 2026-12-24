// Treasure hunt uploads (24 Dec 2026): ?hunt=<id>&kind=clue (organizer: a picture or PDF) | photo (a team's photo at the spot).
// Team players who aren't in the group can upload their team's photos.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug } from "@/lib/groups";
import { route, json, fail } from "@/lib/util";
import { saveMedia, MEDIA_MAX_BYTES } from "@/lib/media";
import { huntById, roleIn } from "@/lib/hunt";

export const dynamic = "force-dynamic";

export const POST = route(async (request, { email, params }) => {
  await ensureGroupTables();
  const q = new URL(request.url).searchParams;
  const g = await groupBySlug(params.slug);
  if (!g) return fail("This group doesn’t exist.", 404);
  const me = await ensureUser(email);
  const h = await huntById(q.get("hunt"));
  if (!h || String(h.group_id) !== String(g.id)) return fail("That treasure hunt isn’t here.", 404);
  const role = await roleIn(h, g, me);
  const kind = q.get("kind");
  if (kind === "clue" ? !role.organizer : kind === "photo" ? !role.teamId : true) return fail("You can’t add that to this hunt.", 403);
  if (Number(request.headers.get("content-length") || 0) > MEDIA_MAX_BYTES) return fail("That’s too big. Keep it under 4 MB.", 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const r = await saveMedia({ ownerId: me.id, groupId: g.id, purpose: "hunt", bytes, mime: request.headers.get("content-type") });
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
