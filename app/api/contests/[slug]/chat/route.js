import { after } from "next/server";
import { sql, contestBySlug, ensureUser, markRead } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { notifyChat } from "@/lib/notify";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

// Secret Santa Chat. Each giftee has one thread per contest with their (anonymous) Santa.
// side "giftee": I'm the Santa, chatting with the person I'm buying for.
// side "santa":  I'm the giftee, chatting with my Secret Santa.
async function thread(request, email, slug, side) {
  const c = await contestBySlug(slug);
  if (!c || (c.status !== "locked" && c.status !== "ended")) return { error: fail("Chat opens once names are drawn.") };
  const me = await ensureUser(email);
  const e = (await sql`SELECT match_cipher FROM entries WHERE contest_id = ${c.id} AND user_id = ${me.id} AND in_draw = true`)[0];
  if (!e) return { error: fail("You’re not part of this draw.", 403) };
  if (side === "giftee") {
    let rid;
    try { rid = openMatch(e.match_cipher); } catch { return { error: fail("Your match couldn’t be unlocked.") }; }
    return { c, me, receiverId: rid, iAmSanta: true };
  }
  return { c, me, receiverId: me.id, iAmSanta: false };
}

export const GET = route(async (request, { email, params }) => {
  const side = new URL(request.url).searchParams.get("side") === "giftee" ? "giftee" : "santa";
  const t = await thread(request, email, params.slug, side);
  if (t.error) return t.error;
  const rows = await sql`SELECT id, from_santa, body, created_at FROM chat_messages
                         WHERE contest_id = ${t.c.id} AND receiver_id = ${t.receiverId} AND round = ${t.c.round} ORDER BY created_at ASC LIMIT 300`;
  await markRead(t.c.id, t.me.id, side);
  return json({ messages: rows.map(m => ({ id: m.id, mine: m.from_santa === t.iAmSanta, body: m.body, at: m.created_at })) });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const b = await body(request);
  const side = b.side === "giftee" ? "giftee" : "santa";
  const text = clip(b.body, 1000);
  if (!text) return fail("Write a message first.");
  const t = await thread(request, email, params.slug, side);
  if (t.error) return t.error;
  const recent = (await sql`SELECT count(*)::int AS n FROM chat_messages WHERE contest_id = ${t.c.id} AND receiver_id = ${t.receiverId}
                            AND from_santa = ${t.iAmSanta} AND round = ${t.c.round} AND created_at > now() - interval '1 minute'`)[0].n;
  if (recent >= 10) return fail("Slow down a little, Santa! Try again in a minute.", 429);
  await sql`INSERT INTO chat_messages (contest_id, receiver_id, from_santa, body, round) VALUES (${t.c.id}, ${t.receiverId}, ${t.iAmSanta}, ${text}, ${t.c.round})`;
  const origin = baseUrl(request);
  const santa = t.iAmSanta ? null : await findSanta(t.c.id, t.me.id);
  after(() => notifyChat({ contest: t.c, receiverId: t.receiverId, fromSanta: t.iAmSanta, santa, origin }));
  return json({ ok: true });
}, { auth: true });

async function findSanta(contestId, receiverId) {
  const rows = await sql`SELECT u.email, u.notify, e.match_cipher FROM entries e JOIN users u ON u.id = e.user_id
                         WHERE e.contest_id = ${contestId} AND e.in_draw = true AND e.match_cipher IS NOT NULL`;
  return rows.find(r => { try { return openMatch(r.match_cipher) === String(receiverId); } catch { return false; } }) || null;
}
