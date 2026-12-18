import { sql, ensureUser } from "@/lib/db";
import { ensureDailyTables, notesFor } from "@/lib/daily";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// Private gift-idea notes: "remember this for Mum". Only the person who wrote a note can ever see it.
// A note is about someone you share a group with: a member ("u:<id>") or a relative without an account ("p:<id>").
async function allowed(me, subject) {
  const [t, id] = String(subject || "").split(":");
  if (!/^[0-9a-f-]{36}$/i.test(id || "") || String(id) === String(me.id)) return false;
  if (t === "u") return (await sql`SELECT 1 FROM group_members a JOIN group_members b ON b.group_id = a.group_id
                                   WHERE a.user_id = ${me.id} AND a.left_at IS NULL AND b.user_id::text = ${id} AND b.left_at IS NULL LIMIT 1`).length > 0;
  if (t === "p") return (await sql`SELECT 1 FROM group_people p JOIN group_members a ON a.group_id = p.group_id
                                   WHERE p.id::text = ${id} AND p.removed_at IS NULL AND a.user_id = ${me.id} AND a.left_at IS NULL LIMIT 1`).length > 0;
  return false;
}

export const GET = route(async (request, { email }) => {
  await ensureDailyTables();
  const me = await ensureUser(email);
  const subject = new URL(request.url).searchParams.get("subject");
  if (!(await allowed(me, subject))) return fail("You can keep notes about people in your groups.", 403);
  return json({ notes: await notesFor(me.id, subject) });
}, { auth: true });

export const POST = route(async (request, { email }) => {
  await ensureDailyTables();
  const me = await ensureUser(email);
  const b = await body(request);
  const text = clip(b.body, 300);
  if (!text) return fail("Write the idea first.");
  if (!(await allowed(me, b.subject))) return fail("You can keep notes about people in your groups.", 403);
  if ((await sql`SELECT count(*)::int AS n FROM gift_notes WHERE author_id = ${me.id} AND subject = ${b.subject} AND removed_at IS NULL`)[0].n >= 30) return fail("That’s 30 ideas already. Remove one first.");
  await sql`INSERT INTO gift_notes (author_id, subject, body) VALUES (${me.id}, ${b.subject}, ${text})`;
  return json({ notes: await notesFor(me.id, b.subject) });
}, { auth: true });

// Removing marks the note removed; it's kept on record but never shown.
export const DELETE = route(async (request, { email }) => {
  await ensureDailyTables();
  const me = await ensureUser(email);
  const id = Number(new URL(request.url).searchParams.get("id")) || 0;
  const n = (await sql`SELECT subject FROM gift_notes WHERE id = ${id} AND author_id = ${me.id} AND removed_at IS NULL`)[0];
  if (!n) return fail("That note doesn’t exist.", 404);
  await sql`UPDATE gift_notes SET removed_at = now() WHERE id = ${id}`;
  return json({ notes: await notesFor(me.id, n.subject) });
}, { auth: true });
