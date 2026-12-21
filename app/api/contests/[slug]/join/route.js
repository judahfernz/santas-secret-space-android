import { ensureContestGroup, syncContestMembers } from "@/lib/contestgroups";
import { sql, contestBySlug, ensureUser, recordLeaving } from "@/lib/db";
import { route, json, fail } from "@/lib/util";
import { step } from "@/lib/journeys";

export const POST = route(async (request, { email, params }) => {
  const c = await contestBySlug(params.slug);
  if (!c) return fail("Contest not found.", 404);
  if (c.status !== "open") return fail("Sign-ups for this Secret Santa are closed.");
  const u = await ensureUser(email);
  if (!u.name) return fail("Add your name in your profile first.");
  await sql`INSERT INTO entries (contest_id, user_id) VALUES (${c.id}, ${u.id})
            ON CONFLICT (contest_id, user_id) DO UPDATE SET opt_out = false`;
  step(u.id, "santa_joined");
  // Joining a Secret Santa also puts you in its group.
  try { await ensureContestGroup(c); await syncContestMembers(c.id); } catch (e) { console.error("join group", e); }
  return json({ ok: true });
}, { auth: true });

export const DELETE = route(async (request, { email, params }) => {
  const c = await contestBySlug(params.slug);
  if (!c) return fail("Contest not found.", 404);
  if (c.status !== "open") return fail("The roster is locked. Use “I can’t take part anymore” instead.");
  const u = await ensureUser(email);
  await recordLeaving(c.id, u.id, "left");
  await sql`DELETE FROM entries WHERE contest_id = ${c.id} AND user_id = ${u.id}`;
  return json({ ok: true });
}, { auth: true });
