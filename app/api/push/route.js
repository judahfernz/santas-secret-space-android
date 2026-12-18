import { sql, ensureUser } from "@/lib/db";
import { vapidKeys, ensurePushTables, testPush } from "@/lib/push";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// This device's notification switch. GET gives the public key; POST turns it on, off, or sends a test.
export const GET = route(async (request, { email }) => {
  const k = vapidKeys();
  if (!email) return json({ publicKey: k ? k.publicKey : null });
  await ensurePushTables();
  const u = await ensureUser(email);
  const n = (await sql`SELECT count(*)::int AS n FROM push_subscriptions WHERE user_id = ${u.id} AND disabled_at IS NULL`)[0].n;
  return json({ publicKey: k ? k.publicKey : null, devices: n });
});

const okEndpoint = s => /^https:\/\/[^\s]{10,800}$/.test(String(s || ""));

export const POST = route(async (request, { email }) => {
  if (!vapidKeys()) return fail("Notifications aren’t set up on this site yet.", 503);
  await ensurePushTables();
  const u = await ensureUser(email);
  const b = await body(request);
  const sub = b.subscription || {};
  if (b.action === "test") {
    const r = await testPush(u.id);
    return r.sent ? json({ ok: true, sent: r.sent }) : fail("We couldn’t reach this device. Try turning notifications off and on again.");
  }
  if (!okEndpoint(sub.endpoint)) return fail("That doesn’t look like a notification subscription.");
  if (b.action === "off") {
    await sql`UPDATE push_subscriptions SET disabled_at = now() WHERE endpoint = ${sub.endpoint} AND user_id = ${u.id}`;
    return json({ ok: true });
  }
  const p256dh = clip(sub.keys && sub.keys.p256dh, 200), auth = clip(sub.keys && sub.keys.auth, 100);
  if (!p256dh || !auth) return fail("That doesn’t look like a notification subscription.");
  const device = clip(request.headers.get("user-agent") || "", 200);
  // One row per device. Signing in as someone else on the same phone moves the device to them.
  await sql`INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, device) VALUES (${u.id}, ${sub.endpoint}, ${p256dh}, ${auth}, ${device})
            ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, device = EXCLUDED.device,
              disabled_at = NULL, fails = 0`;
  return json({ ok: true });
}, { auth: true });
