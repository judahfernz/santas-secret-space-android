import { sql, firstName } from "./db";
import { openMatch } from "./secure";
import { sendEmail } from "./email";
import { tmail } from "./templates";

// Returns true at most once per `minutes` for a key, so people aren't flooded with emails.
async function allowed(key, minutes) {
  const rows = await sql`INSERT INTO notify_log (key, at) VALUES (${key}, now())
    ON CONFLICT (key) DO UPDATE SET at = now() WHERE notify_log.at < now() - make_interval(mins => ${minutes})
    RETURNING key`;
  return rows.length > 0;
}

// Who is the Secret Santa of this person, in every locked contest they're in.
export async function santasOf(receiverId) {
  const rows = await sql`SELECT e.contest_id, e.user_id, e.match_cipher, c.slug, c.name AS contest_name,
      u.email, u.name, u.notify
    FROM entries e JOIN contests c ON c.id = e.contest_id JOIN users u ON u.id = e.user_id
    WHERE c.status = 'locked' AND e.in_draw = true AND e.match_cipher IS NOT NULL
      AND e.contest_id IN (SELECT contest_id FROM entries WHERE user_id = ${receiverId} AND in_draw = true)`;
  return rows.filter(r => { try { return openMatch(r.match_cipher) === String(receiverId); } catch { return false; } });
}

async function send(to, mail) {
  if (!mail) return; // turned off by the super organizer
  try { await sendEmail({ to, ...mail }); } catch (e) { console.error("notify", e); }
}

// Someone changed their wishlist or likes: tell their Santa(s), at most every 3 hours.
export async function notifyWishlistChanged(receiverId, origin) {
  const me = (await sql`SELECT name FROM users WHERE id = ${receiverId}`)[0];
  if (!me) return;
  for (const s of await santasOf(receiverId)) {
    if (!s.notify || !(await allowed(`wish:${s.contest_id}:${receiverId}`, 180))) continue;
    const who = firstName(me.name) || "Your giftee";
    await send(s.email, await tmail("wish_changed", { who, contest: s.contest_name }, `${origin}/c/${s.slug}`));
  }
}

// A new chat message: tell the other side, at most every 30 minutes per direction.
export async function notifyChat({ contest, receiverId, fromSanta, santa, origin }) {
  const url = `${origin}/c/${contest.slug}#chat`;
  if (fromSanta) {
    const r = (await sql`SELECT email, notify FROM users WHERE id = ${receiverId}`)[0];
    if (!r || !r.notify || !(await allowed(`chat:${contest.id}:${receiverId}:toGiftee`, 30))) return;
    await send(r.email, await tmail("chat_to_giftee", { contest: contest.name }, url));
  } else if (santa && santa.notify && (await allowed(`chat:${contest.id}:${receiverId}:toSanta`, 30))) {
    const r = (await sql`SELECT name FROM users WHERE id = ${receiverId}`)[0];
    const who = firstName(r && r.name) || "Your giftee";
    await send(santa.email, await tmail("chat_to_santa", { who, contest: contest.name }, url));
  }
}

// Organizer reminders. "wishlist": people with an empty wishlist. "unseen": people who haven't opened their match since the draw.
// Each kind can be sent once every 12 hours per Secret Santa.
export async function nudge(contest, kind, origin) {
  const url = `${origin}/c/${contest.slug}`;
  const people = kind === "wishlist"
    ? await sql`SELECT u.name, u.email FROM entries e JOIN users u ON u.id = e.user_id
                WHERE e.contest_id = ${contest.id} AND e.opt_out = false AND NOT EXISTS (SELECT 1 FROM wishlist w WHERE w.user_id = u.id)`
    : await sql`SELECT u.name, u.email FROM entries e JOIN users u ON u.id = e.user_id
                WHERE e.contest_id = ${contest.id} AND e.in_draw = true AND e.opt_out = false
                  AND (e.seen_at IS NULL OR e.seen_at < ${contest.locked_at})`;
  if (!people.length) return { sent: 0, tried: 0, none: true };
  if (!(await allowed(`nudge:${contest.id}:${kind}`, 720))) return { sent: 0, tried: people.length, tooSoon: true };
  let sent = 0;
  for (const p of people) {
    const who = firstName(p.name) || "there";
    const mail = kind === "wishlist"
      ? await tmail("nudge_wishlist", { who, contest: contest.name }, `${url}#wishlist`)
      : await tmail("nudge_unseen", { who, contest: contest.name }, url);
    try { const r = await sendEmail({ to: p.email, ...mail }); if (r.ok) sent++; } catch {}
    await new Promise(r => setTimeout(r, 600));
  }
  return { sent, tried: people.length };
}

// The Santa picked or bought the gift: tell the giftee (without saying who or what).
export async function notifyGift({ contest, receiverId, status, origin }) {
  const r = (await sql`SELECT email, notify FROM users WHERE id = ${receiverId}`)[0];
  if (!r || !r.notify || !status) return;
  const bought = status === "bought";
  await send(r.email, await tmail(bought ? "gift_bought" : "gift_picked", { contest: contest.name }, `${origin}/c/${contest.slug}`));
}
