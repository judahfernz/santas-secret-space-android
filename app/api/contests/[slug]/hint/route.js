import { sql, contestBySlug, ensureUser } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { sendEmail } from "@/lib/email";
import { tmail } from "@/lib/templates";
import { ensureWishIdeaTables } from "@/lib/wishideas";
import { route, json, fail, baseUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

// A Santa asks their person, anonymously, to add a few wishes. Once every 3 days per person, only while their list is empty.
export const POST = route(async (request, { email, params }) => {
  await ensureWishIdeaTables();
  const c = await contestBySlug(params.slug);
  if (!c || c.status !== "locked") return fail("You can ask for a hint once names are drawn.");
  const me = await ensureUser(email);
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${c.id} AND user_id = ${me.id} AND in_draw = true`)[0];
  if (!e || !e.match_cipher) return fail("You’re not part of this draw.", 403);
  let rid;
  try { rid = openMatch(e.match_cipher); } catch { return fail("Your match couldn’t be unlocked."); }
  const r = (await sql`SELECT email, notify FROM users WHERE id = ${rid}`)[0];
  if (!r) return fail("The person you drew has left.");
  const logIt = outcome => sql`INSERT INTO hint_requests (contest_id, giver_id, receiver_id, outcome) VALUES (${c.id}, ${me.id}, ${rid}, ${outcome})`.catch(() => {});
  const wishes = (await sql`SELECT count(*)::int AS n FROM wishlist WHERE user_id = ${rid}`)[0].n;
  if (wishes > 0) { await logIt("has-wishes"); return fail("They’ve added wishes since you last looked. Refresh to see them."); }
  if (!r.notify) { await logIt("emails-off"); return json({ ok: false, off: true, message: "They’ve turned off email nudges. Try asking in the chat instead." }); }
  const fresh = await sql`INSERT INTO notify_log (key, at) VALUES (${`hint:${c.id}:${rid}`}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - interval '3 days' RETURNING key`;
  if (!fresh.length) { await logIt("too-soon"); return json({ ok: false, tooSoon: true, message: "You asked recently. Give them a day or two, or try the chat." }); }
  const mail = await tmail("hint_request", { contest: c.name }, `${baseUrl(request)}/c/${c.slug}#build`);
  if (!mail) { await logIt("turned-off"); return json({ ok: false, off: true, message: "Hint emails are switched off right now. Try asking in the chat." }); }
  const res = await sendEmail({ to: r.email, ...mail });
  await logIt(res.ok ? "sent" : "failed");
  if (!res.ok) { await sql`DELETE FROM notify_log WHERE key = ${`hint:${c.id}:${rid}`}`; return fail("The email didn’t go through. Try again in a minute."); }
  return json({ ok: true });
}, { auth: true });
