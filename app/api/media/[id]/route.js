// Play a video or show a photo (21 Dec 2026): only for members of the group it was shared in.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, memberRow } from "@/lib/groups";
import { route, fail } from "@/lib/util";
import { mediaRow, mediaResponse } from "@/lib/media";
import { capsuleMediaAllowed } from "@/lib/keepsakes";
import { huntMediaAllowed } from "@/lib/hunt";

export const dynamic = "force-dynamic";

export const GET = route(async (request, { email, params }) => {
  await ensureGroupTables();
  const row = await mediaRow(params.id);
  if (!row || row.removed_at) return fail("This was removed.", 404);
  const me = await ensureUser(email);
  // Treasure hunt photos and clues (24 Dec 2026) have their own rules: team players who aren't in the group can see them too.
  if (row.purpose === "hunt") return (await huntMediaAllowed(row, me)) ? mediaResponse(row, request) : fail("This is part of a treasure hunt you’re not in, or a clue you haven’t reached yet.", 403);
  if (!(await memberRow(row.group_id, me.id))) return fail("Only people in the group can see this.", 403);
  // A time capsule video stays sealed until its box opens: only the person who recorded it can watch it before then.
  if (row.purpose === "capsule" && !(await capsuleMediaAllowed(row, me))) return fail("This is sealed in the time capsule until it opens.", 403);
  return mediaResponse(row, request);
}, { auth: true });
