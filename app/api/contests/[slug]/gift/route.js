import { after } from "next/server";
import { sql, contestBySlug, ensureUser } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { notifyGift } from "@/lib/notify";
import { route, json, fail, body, baseUrl } from "@/lib/util";

// The Santa tells the site they've picked, bought or given the gift. The giftee is told, without learning who or what.
export const POST = route(async (request, { email, params }) => {
  const b = await body(request);
  const status = ["picked", "bought", "given"].includes(b.status) ? b.status : null;
  const c = await contestBySlug(params.slug);
  if (!c || (c.status !== "locked" && c.status !== "ended")) return fail("Names haven’t been drawn yet.");
  const me = await ensureUser(email);
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${c.id} AND user_id = ${me.id} AND in_draw = true`)[0];
  if (!e) return fail("You’re not part of this draw.", 403);
  let rid;
  try { rid = openMatch(e.match_cipher); } catch { return fail("Your match couldn’t be unlocked."); }
  const prev = (await sql`SELECT santa_gift_status FROM entries WHERE contest_id = ${c.id} AND user_id = ${rid}`)[0];
  await sql`UPDATE entries SET santa_gift_status = ${status}, santa_gift_at = now() WHERE contest_id = ${c.id} AND user_id = ${rid}`;
  if (status && status !== "given" && (!prev || prev.santa_gift_status !== status)) {
    const origin = baseUrl(request);
    after(() => notifyGift({ contest: c, receiverId: rid, status, origin }));
  }
  return json({ ok: true, status });
}, { auth: true });
