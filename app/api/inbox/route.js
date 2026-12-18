import { userByEmail } from "@/lib/db";
import { route, json, fail } from "@/lib/util";
import { inboxFor, unreadCount, markRead, touchSeen } from "@/lib/inbox";

export const dynamic = "force-dynamic";

// The bell. GET ?count=1 returns only the unread number (cheap, polled every minute); GET returns the list too.
// Every GET also records that the person has the app open, which lets chatty emails wait (lib/inbox.js).
export const GET = route(async (request, { email }) => {
  if (!email) return json({ signedIn: false, unread: 0, items: [] });
  const u = await userByEmail(email);
  if (!u) return json({ unread: 0, items: [] });
  await touchSeen(u.id).catch(() => {});
  if (new URL(request.url).searchParams.get("count")) return json({ unread: await unreadCount(u.id) });
  return json(await inboxFor(u.id));
});

// { read: [ids] } or { all: true }
export const POST = route(async (request, { email }) => {
  if (!email) return fail("Sign in first", 401);
  const u = await userByEmail(email);
  if (!u) return fail("Sign in first", 401);
  const b = await request.json().catch(() => ({}));
  await markRead(u.id, b.all ? "all" : (b.read || []).slice(0, 50));
  return json({ ok: true, unread: await unreadCount(u.id) });
});
