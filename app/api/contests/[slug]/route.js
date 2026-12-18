import { after } from "next/server";
import { sql, contestBySlug, userByEmail, wishlistFor, publicProfile, firstName, canManageContest, unreadCount } from "@/lib/db";
import { openMatch } from "@/lib/secure";
import { aiReady } from "@/lib/ai";
import { ensureContestGroup, syncContestMembers, contestGroupFor } from "@/lib/contestgroups";
import { route, json, fail, baseUrl } from "@/lib/util";
import { lockRoster, emailGivers, allPairs } from "@/lib/draw";
import { birthdaysFor } from "@/lib/groups";
import { claimsFor } from "@/lib/wishclaims";
import { santaChatUnread } from "@/lib/santachat";

export const dynamic = "force-dynamic";

const initials = n => (n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

export const GET = route(async (request, { email, params, isSuper }) => {
  let c = await contestBySlug(params.slug);
  if (!c) return fail("We couldn’t find that Secret Santa. Check the link with whoever invited you.", 404);

  // If the closing date has passed, lock the roster now and email everyone in the background.
  if (c.status === "open" && c.close_at && new Date(c.close_at) <= new Date()) {
    const r = await lockRoster(c.id, { onlyIfDue: true });
    if (r.ok) { const origin = baseUrl(request); after(() => emailGivers(c.id, r.ids, origin)); }
    c = await contestBySlug(params.slug);
  }

  const drawn = c.status === "locked" || c.status === "ended";
  const owner = c.owner_id ? (await sql`SELECT name, email FROM users WHERE id = ${c.owner_id}`)[0] : null;
  const people = await sql`SELECT u.id, u.name, e.in_draw, e.revealed_receiver,
                             (SELECT count(*)::int FROM wishlist w WHERE w.user_id = u.id) AS wish_count
                           FROM entries e JOIN users u ON u.id = e.user_id
                           WHERE e.contest_id = ${c.id} AND e.opt_out = false ORDER BY lower(u.name)`;
  const out = {
    contest: { id: c.id, name: c.name, slug: c.slug, budget: c.budget, date: c.exchange_date, rules: c.rules, closeAt: c.close_at,
      status: c.status, endedAt: c.ended_at, lockedAt: c.locked_at, revealRequested: c.reveal_requested, organizer: firstName(owner && owner.name) || "",
      exchangeOn: c.exchange_on || "", place: c.exchange_place || "" },
    count: people.length,
    // A few first names for the invite page ("Priya, Rohan and 2 others are in"). Shown once at least two have joined.
    faces: people.length >= 2 ? people.slice(0, 5).map(p => ({ name: firstName(p.name) || "Someone", initials: initials(p.name) })) : [],
    signedIn: !!email, email,
    canManage: await canManageContest(c, email, isSuper)
  };
  if (!email) return json(out);

  const me = await userByEmail(email);
  out.profile = me ? publicProfile(me) : null;
  const entry = me ? (await sql`SELECT * FROM entries WHERE contest_id = ${c.id} AND user_id = ${me.id}`)[0] : null;
  out.people = people.map(p => ({ id: p.id, name: p.name || "Someone", initials: initials(p.name), wishCount: p.wish_count, isMe: !!(me && p.id === me.id) }));
  // Everyone in this Secret Santa can open everyone's profile and wishlist (never who drew whom).
  if (entry && people.length) {
    const ids = people.map(p => p.id);
    const users = await sql`SELECT id, name, age, about, likes, dislikes, interests FROM users WHERE id = ANY(${ids})`;
    const wish = await sql`SELECT id, user_id, url, title, description, image, price, priority, surprise FROM wishlist WHERE user_id = ANY(${ids}) ORDER BY priority DESC, created_at ASC`;
    const byUser = Object.fromEntries(users.map(u => [u.id, u]));
    const bdays = await birthdaysFor(ids).catch(() => ({}));
    // Reservations from every group and Secret Santa, so two people don't buy the same thing. Never for your own list.
    const claims = me ? await claimsFor(ids, me.id, { contestId: c.id }).catch(() => ({})) : {};
    out.people = out.people.map(p => ({ ...p, ...publicProfile(byUser[p.id] || {}), name: p.name, birthday: bdays[p.id] || null,
      wishlist: wish.filter(w => w.user_id === p.id).map(({ user_id, ...w }) => (claims[w.id] ? { ...w, claim: claims[w.id] } : w)) }));
  }
  if (entry) {
    // Every Secret Santa lives in a group (same name to start with); older ones get theirs the first time someone opens them.
    try { await ensureContestGroup(c); await syncContestMembers(c.id); out.group = await contestGroupFor(c.id, me.id); } catch (e) { console.error("contest group", e); }
  }
  if (entry) await sql`UPDATE entries SET seen_at = now() WHERE contest_id = ${c.id} AND user_id = ${me.id}`;
  out.myWishCount = me ? (await sql`SELECT count(*)::int AS n FROM wishlist WHERE user_id = ${me.id}`)[0].n : 0;
  out.entry = entry ? {
    optOut: entry.opt_out, inDraw: entry.in_draw, shared: !!entry.revealed_receiver,
    santaGift: entry.santa_gift_status || null   // what my own Secret Santa has told me
  } : null;

  if (drawn && entry && entry.in_draw) {
    // Unread messages only: new since this person last opened each chat.
    out.chatCounts = { santa: await unreadCount(c.id, me.id, me.id, "santa"), giftee: 0 };
    out.aiReady = await aiReady();
  }

  if (drawn && entry && entry.in_draw && entry.match_cipher) {
    try {
      const rid = openMatch(entry.match_cipher);
      const r = (await sql`SELECT * FROM users WHERE id = ${rid}`)[0];
      if (r) {
        const rClaims = await claimsFor([r.id], me.id, { contestId: c.id }).catch(() => ({}));
        const wishlist = (await wishlistFor(r.id)).map(w => (rClaims[w.id] ? { ...w, claim: rClaims[w.id] } : w));
        const rEntry = (await sql`SELECT santa_gift_status FROM entries WHERE contest_id = ${c.id} AND user_id = ${r.id}`)[0];
        out.chatCounts.giftee = await unreadCount(c.id, me.id, r.id, "giftee");
        out.match = {
          ...publicProfile(r), initials: initials(r.name), wishlist, birthday: (await birthdaysFor([r.id]).catch(() => ({})))[r.id] || null,
          giftStatus: rEntry ? rEntry.santa_gift_status || null : null
        };
      } else out.match = { gone: true };
    } catch { out.match = { error: "Your match couldn’t be unlocked. Ask your organizer to draw names again." }; }
  }

  // Unread messages in the Secret Santa's "Everyone" chat (all its people together, names shown).
  if (entry && !entry.opt_out && (c.status === "open" || entry.in_draw)) {
    out.chatCounts = out.chatCounts || { santa: 0, giftee: 0 };
    out.chatCounts.everyone = await santaChatUnread(c.id, me.id).catch(() => 0);
  }

  if (c.status === "locked" && c.reveal_requested && entry && entry.in_draw) {
    const byId = Object.fromEntries(people.map(p => [p.id, p.name]));
    out.reveal = people.filter(p => p.revealed_receiver).map(p => ({ giver: p.name, receiver: byId[p.revealed_receiver] || "Someone" }));
  }
  if (c.status === "ended" && entry && entry.in_draw) out.results = await allPairs(c.id);
  return json(out);
});
