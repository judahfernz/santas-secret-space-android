import { sql, contestBySlug, ensureUser } from "@/lib/db";
import { route, json, fail } from "@/lib/util";

export const POST = route(async (request, { email, params }) => {
  const c = await contestBySlug(params.slug);
  if (!c) return fail("Contest not found.", 404);
  const u = await ensureUser(email);
  await sql`UPDATE entries SET opt_out = true WHERE contest_id = ${c.id} AND user_id = ${u.id}`;
  return json({ ok: true });
}, { auth: true });
