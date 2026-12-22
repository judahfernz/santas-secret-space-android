import { after } from "next/server";
import { archiveWish } from "@/lib/wisharchive";
import { sql, ensureUser, wishlistFor } from "@/lib/db";
import { notifyWishlistChanged } from "@/lib/notify";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { step } from "@/lib/journeys";

const prio = p => Math.min(5, Math.max(1, Math.round(Number(p) || 3)));
const httpUrl = u => { const s = clip(u, 1000); return /^https?:\/\//i.test(s) ? s : ""; };
// Tell this person's Secret Santa(s) after the response is sent (throttled in notify.js).
const tellSanta = (request, userId) => { const origin = baseUrl(request); after(() => notifyWishlistChanged(userId, origin)); };

export const GET = route(async (request, { email }) => {
  const u = await ensureUser(email);
  return json({ items: await wishlistFor(u.id) });
}, { auth: true });

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const surprise = b.surprise === true;
  const title = clip(b.title, 200) || (surprise ? "Surprise me" : "");
  if (!title) return fail("Give the gift a name.");
  const u = await ensureUser(email);
  const count = (await sql`SELECT count(*)::int AS n FROM wishlist WHERE user_id = ${u.id}`)[0].n;
  if (count >= 30) return fail("Your wishlist is full (30 items). Remove something first.");
  if (surprise && (await sql`SELECT 1 FROM wishlist WHERE user_id = ${u.id} AND surprise = true`).length) return fail("You already have a Surprise me wish. Edit that one instead.");
  await sql`INSERT INTO wishlist (user_id, url, title, description, image, price, priority, surprise)
            VALUES (${u.id}, ${surprise ? "" : httpUrl(b.url)}, ${title}, ${clip(b.description, 300)}, ${surprise ? "" : httpUrl(b.image)}, ${clip(b.price, 40)}, ${prio(b.priority)}, ${surprise})`;
  tellSanta(request, u.id); step(u.id, "wish_added");
  return json({ items: await wishlistFor(u.id) });
}, { auth: true });

export const PATCH = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);
  const title = clip(b.title, 200) || (b.surprise === true ? "Surprise me" : "");
  if (!title) return fail("Give the gift a name.");
  await sql`UPDATE wishlist SET title = ${title}, description = ${clip(b.description, 300)}, price = ${clip(b.price, 40)},
            image = ${httpUrl(b.image)}, url = ${httpUrl(b.url)}, priority = ${prio(b.priority)}
            WHERE id::text = ${String(b.id)} AND user_id = ${u.id}`;
  tellSanta(request, u.id);
  return json({ items: await wishlistFor(u.id) });
}, { auth: true });

export const DELETE = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);
  await archiveWish(b.id, u.id, u.id); // a copy is kept so it can be put back (22 Dec 2026)
  step(u.id, "wish_removed");
  await sql`DELETE FROM wishlist WHERE id::text = ${String(b.id)} AND user_id = ${u.id}`;
  return json({ items: await wishlistFor(u.id) });
}, { auth: true });
