import { sql, contestBySlug, ensureUser } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { route, json, fail } from "@/lib/util";

// A participant chooses to share their own match, only after the organizer asks for a reveal.
export const POST = route(async (request, { email, params }) => {
  const c = await contestBySlug(params.slug);
  if (!c || c.status !== "locked" || !c.reveal_requested) return fail("The organizer hasn’t asked for a reveal.");
  const u = await ensureUser(email);
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${c.id} AND user_id = ${u.id} AND in_draw = true`)[0];
  if (!e || !e.match_cipher) return fail("You’re not in this roster.");
  await sql`UPDATE entries SET revealed_receiver = ${openMatch(e.match_cipher)} WHERE contest_id = ${c.id} AND user_id = ${u.id}`;
  return json({ ok: true });
}, { auth: true });
