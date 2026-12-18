import { after } from "next/server";
import { sql, ensureUser } from "@/lib/db";
import { notifyWishlistChanged } from "@/lib/notify";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);

  // Just the email-notifications switch
  if (b.notifyOnly) {
    await sql`UPDATE users SET notify = ${!!b.notify} WHERE id = ${u.id}`;
    return json({ ok: true });
  }

  const name = clip(b.name, 60);
  if (!name) return fail("Add your name so your Santa knows who you are.");
  // Joining asks only for a name; everything else can be added later.
  if (b.nameOnly) {
    await sql`UPDATE users SET name = ${name} WHERE id = ${u.id}`;
    return json({ ok: true });
  }
  let age = b.age === "" || b.age === null || b.age === undefined ? null : Math.round(Number(b.age));
  if (age !== null && (!isFinite(age) || age < 1 || age > 120)) return fail("Age should be a number between 1 and 120.");
  const interests = JSON.stringify((Array.isArray(b.interests) ? b.interests : []).map(x => clip(x, 40)).filter(Boolean).slice(0, 30));
  const before = [u.about, u.likes, u.dislikes, JSON.stringify(u.interests || [])].join("|");
  const nowVals = [clip(b.about, 400), clip(b.likes, 400), clip(b.dislikes, 400), interests].join("|");
  await sql`UPDATE users SET name = ${name}, age = ${age}, about = ${clip(b.about, 400)}, likes = ${clip(b.likes, 400)},
            dislikes = ${clip(b.dislikes, 400)}, interests = ${interests}::jsonb WHERE id = ${u.id}`;
  if (before !== nowVals) { const origin = baseUrl(request); after(() => notifyWishlistChanged(u.id, origin)); }
  return json({ ok: true });
}, { auth: true });
