// Play a video or show a photo (21 Dec 2026): only for members of the group it was shared in.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, memberRow } from "@/lib/groups";
import { route, fail } from "@/lib/util";
import { mediaRow, mediaResponse } from "@/lib/media";
import { capsuleMediaAllowed } from "@/lib/keepsakes";

export const dynamic = "force-dynamic";

export const GET = route(async (request, { email, params }) => {
  await ensureGroupTables();
  const row = await mediaRow(params.id);
  if (!row || row.removed_at) return fail("This was removed.", 404);
  const me = await ensureUser(email);
  if (!(await memberRow(row.group_id, me.id))) return fail("Only people in the group can see this.", 403);
  // A time capsule video stays sealed until its box opens: only the person who recorded it can watch it before then.
  if (row.purpose === "capsule" && !(await capsuleMediaAllowed(row, me))) return fail("This is sealed in the time capsule until it opens.", 403);
  return mediaResponse(row, request);
}, { auth: true });
