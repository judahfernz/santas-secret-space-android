import { sql, contestBySlug, ensureUser } from "@/lib/db";
import { setClaim } from "@/lib/wishclaims";
import { route, json, fail, body } from "@/lib/util";

// Reserve, or mark bought, a gift from someone's wishlist inside a Secret Santa. The reservation shows in every
// group and Secret Santa where that wishlist is seen. Others see "Reserved by someone", never who, so it can't give a Santa away.
export const POST = route(async (request, { email, params }) => {
  const b = await body(request);
  if (!["reserved", "bought", "release"].includes(b.status)) return fail("Pick reserve, bought or undo.");
  const c = await contestBySlug(params.slug);
  if (!c) return fail("We couldn’t find that Secret Santa.", 404);
  const me = await ensureUser(email);
  const mine = (await sql`SELECT 1 FROM entries WHERE contest_id = ${c.id} AND user_id = ${me.id} AND opt_out = false`).length;
  if (!mine) return fail("Join this Secret Santa first.", 403);
  const r = await setClaim({ wishId: b.wishId, me, contestId: c.id, status: b.status });
  if (r.error) return fail(r.error, 409);
  return json({ ok: true });
}, { auth: true });
