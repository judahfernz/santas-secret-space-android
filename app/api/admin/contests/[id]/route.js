import { db, sql, manageableContest, archiveRound, recordLeaving, ensureUser } from "@/lib/db";
import { route, json, fail, body, clip, EMAIL_RE, normEmail, baseUrl } from "@/lib/util";
import { lockRoster, emailGivers, allPairs, emailResults, exclusionsFor } from "@/lib/draw";
import { nudge } from "@/lib/notify";

const fmtDay = iso => new Date(iso + "T12:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// The organizer who created it, their co-organizers and the super organizer can manage a contest.
// Only the creator (or the super organizer) can delete it or choose co-organizers.
const load = (id, email, isSuper) => manageableContest(id, email, isSuper);

// A record of everyone an organizer added straight to a drawn Secret Santa ("Add more and redraw"), and of each unlock.
let addReady;
const ensureAdditionTable = () => addReady || (addReady = sql`CREATE TABLE IF NOT EXISTS roster_additions (
    id bigserial PRIMARY KEY,
    contest_id uuid REFERENCES contests(id) ON DELETE CASCADE,
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    name text, email text,
    outcome text NOT NULL,
    added_by text,
    at timestamptz NOT NULL DEFAULT now()
  )`.catch(e => { addReady = null; throw e; }));
const isLead = c => c.role === "owner" || c.role === "super";

// Everything about a contest except who drew whom.
export const GET = route(async (request, { params, email, isSuper }) => {
  const c = await load(params.id, email, isSuper);
  if (!c) return fail("Contest not found.", 404);
  const people = await sql`SELECT u.id, u.name, u.email, u.age, u.about, u.likes, u.dislikes, u.interests,
      e.opt_out, e.in_draw, e.email_status, e.email_error, e.emailed_at, e.revealed_receiver, e.created_at AS joined_at, e.seen_at, e.santa_gift_status
    FROM entries e JOIN users u ON u.id = e.user_id WHERE e.contest_id = ${c.id} ORDER BY lower(u.name)`;
  const ids = people.map(p => p.id);
  const wish = ids.length ? await sql`SELECT user_id, title, url, image, price, priority, surprise FROM wishlist WHERE user_id = ANY(${ids}) ORDER BY priority DESC, created_at` : [];
  const byId = Object.fromEntries(people.map(p => [p.id, p.name]));
  const results = c.status === "ended" ? await allPairs(c.id) : [];
  // Totals only: how many gifts are picked, bought or given. Never who is buying for whom.
  const gifts = { picked: 0, bought: 0, given: 0, total: people.filter(p => p.in_draw && !p.opt_out).length };
  for (const p of people) if (p.in_draw && gifts[p.santa_gift_status] !== undefined) gifts[p.santa_gift_status]++;
  const exclusions = (await exclusionsFor(c.id)).map(([a, b]) => ({ a, b, aName: byId[a] || "Someone", bName: byId[b] || "Someone" }));
  const coIds = new Set((await sql`SELECT user_id FROM contest_organizers WHERE contest_id = ${c.id}`).map(r => r.user_id));
  return json({
    contest: { id: c.id, slug: c.slug, name: c.name, budget: c.budget, date: c.exchange_date, rules: c.rules, closeAt: c.close_at,
      status: c.status, lockedAt: c.locked_at, exchangeOn: c.exchange_on || "", place: c.exchange_place || "", createdAt: c.created_at, endedAt: c.ended_at, revealRequested: c.reveal_requested,
      owner: { email: c.owner_email, name: c.owner_name }, ownedByMe: c.owner_email === email, myRole: c.role },
    link: `${baseUrl(request)}/c/${c.slug}`,
    participants: people.map(p => ({
      id: p.id, name: p.name, email: p.email, age: p.age, about: p.about, likes: p.likes, dislikes: p.dislikes, interests: p.interests,
      isOwner: p.email === c.owner_email, isCoOrganizer: coIds.has(p.id),
      optOut: p.opt_out, inDraw: p.in_draw, seenAt: p.seen_at, emailStatus: p.email_status, emailError: p.email_error, emailedAt: p.emailed_at, joinedAt: p.joined_at,
      wishlist: wish.filter(w => w.user_id === p.id).map(({ user_id, ...w }) => w)
    })),
    results, gifts, exclusions,
    reveal: c.reveal_requested ? people.filter(p => p.revealed_receiver).map(p => ({ giver: p.name, receiver: byId[p.revealed_receiver] || "Someone" })) : []
  });
}, { auth: true });

export const POST = route(async (request, { params, email, isSuper }) => {
  const c = await load(params.id, email, isSuper);
  if (!c) return fail("Contest not found.", 404);
  const b = await body(request);
  const origin = baseUrl(request);

  switch (b.action) {
    case "settings": {
      const name = clip(b.name, 80);
      if (!name) return fail("The contest needs a name.");
      let closeAt = null;
      if (b.closeAt) { const d = new Date(b.closeAt); if (isNaN(d)) return fail("That closing date isn’t valid."); closeAt = d.toISOString(); }
      const on = String(b.exchangeOn || "");
      if (on && !/^\d{4}-\d{2}-\d{2}$/.test(on)) return fail("That gift exchange day isn’t a valid date.");
      const dateText = on ? fmtDay(on) : clip(b.date, 40);
      await sql`UPDATE contests SET name = ${name}, budget = ${clip(b.budget, 40)}, exchange_date = ${dateText}, exchange_on = ${on},
                exchange_place = ${clip(b.place, 80)}, rules = ${clip(b.rules, 2000)}, close_at = ${closeAt} WHERE id = ${c.id}`;
      return json({ ok: true });
    }
    case "lock": {
      if (c.status === "ended") return fail("This Secret Santa has ended. Reopen sign-ups to start a new round.");
      // The organizer confirmed a specific number of people. If someone joined or left since, stop and let them check again.
      if (b.expect !== undefined) {
        const now = (await sql`SELECT count(*)::int AS n FROM entries WHERE contest_id = ${c.id} AND opt_out = false`)[0].n;
        if (now !== Number(b.expect)) return fail(`The list changed while you were confirming: there are now ${now} people. Check the list and try again.`, 409);
      }
      const r = await lockRoster(c.id);
      if (!r.ok) return fail(r.error);
      const sent = await emailGivers(c.id, r.ids, origin);
      return json({ ok: true, drawn: r.ids.length, sent });
    }
    case "add-redraw": {
      // Latecomers: the organizer adds people by name and email, then names are drawn again for everyone.
      // People who already have an account keep their own name. Someone who opted out isn't put back in.
      if (c.status !== "locked") return fail(c.status === "ended" ? "This Secret Santa has ended. Reopen sign-ups to start a new round." : "Names haven’t been drawn yet. Share the invite link instead, then lock the draw.");
      const list = Array.isArray(b.people) ? b.people : [];
      if (list.length > 20) return fail("Add up to 20 people at a time.");
      const clean = [], seen = new Set();
      for (const p of list) {
        const name = clip(p && p.name, 60), em = normEmail(p && p.email);
        if (!name && !em) continue;
        if (!name) return fail(`Add a name for ${em}.`);
        if (!EMAIL_RE.test(em)) return fail(`Check the email for ${name}. It doesn’t look right.`);
        if (!seen.has(em)) { seen.add(em); clean.push({ name, em }); }
      }
      const waiting = (await sql`SELECT count(*)::int AS n FROM entries WHERE contest_id = ${c.id} AND opt_out = false AND in_draw = false`)[0].n;
      if (!clean.length && !waiting) return fail("Add at least one person.");
      await ensureAdditionTable();
      let added = 0;
      const skipped = [];
      for (const p of clean) {
        const u = await ensureUser(p.em);
        const prev = (await sql`SELECT opt_out FROM entries WHERE contest_id = ${c.id} AND user_id = ${u.id}`)[0];
        if (prev) {
          skipped.push(prev.opt_out ? `${u.name || p.name} (opted out)` : `${u.name || p.name} (already in)`);
          await sql`INSERT INTO roster_additions (contest_id, user_id, name, email, outcome, added_by) VALUES (${c.id}, ${u.id}, ${p.name}, ${p.em}, ${prev.opt_out ? "skipped-opted-out" : "skipped-already-in"}, ${email})`;
          continue;
        }
        await sql`UPDATE users SET name = ${p.name} WHERE id = ${u.id} AND (name IS NULL OR name = '')`;
        await sql`INSERT INTO entries (contest_id, user_id) VALUES (${c.id}, ${u.id}) ON CONFLICT (contest_id, user_id) DO NOTHING`;
        await sql`INSERT INTO roster_additions (contest_id, user_id, name, email, outcome, added_by) VALUES (${c.id}, ${u.id}, ${p.name}, ${p.em}, 'added', ${email})`;
        added++;
      }
      const r = await lockRoster(c.id);
      if (!r.ok) return fail((added ? `Added ${added}, but the redraw didn’t run: ` : "") + r.error);
      const sent = await emailGivers(c.id, r.ids, origin);
      return json({ ok: true, added, skipped, drawn: r.ids.length, sent });
    }
    case "end": {
      // Ends the Secret Santa early: everyone (and the organizers) can now see every match, and everyone gets the full list by email.
      if (c.status !== "locked") return fail(c.status === "ended" ? "This Secret Santa has already ended." : "Draw names first. You can only end a Secret Santa after the draw.");
      const done = await sql`UPDATE contests SET status = 'ended', ended_at = now() WHERE id = ${c.id} AND status = 'locked' RETURNING id`;
      if (!done.length) return fail("This Secret Santa has already ended.");
      const r = await emailResults(c.id, origin);
      return json({ ok: true, ...r });
    }
    case "exclude": {
      // Two people who should never draw each other (couples, siblings). Applies to the next draw.
      const [a, bb] = [String(b.a || ""), String(b.b || "")].sort();
      if (!a || !bb || a === bb) return fail("Pick two different people.");
      const found = await sql`SELECT user_id FROM entries WHERE contest_id = ${c.id} AND user_id::text IN (${a}, ${bb})`;
      if (found.length !== 2) return fail("Both people need to be in this Secret Santa.");
      if (b.on === false) await sql`DELETE FROM contest_exclusions WHERE contest_id = ${c.id} AND a::text = ${a} AND b::text = ${bb}`;
      else {
        const n = (await sql`SELECT count(*)::int AS n FROM contest_exclusions WHERE contest_id = ${c.id}`)[0].n;
        if (n >= 30) return fail("That’s a lot of exclusions. Remove some first.");
        await sql`INSERT INTO contest_exclusions (contest_id, a, b) VALUES (${c.id}, ${a}::uuid, ${bb}::uuid) ON CONFLICT DO NOTHING`;
      }
      return json({ ok: true });
    }
    case "nudge": {
      const kind = b.kind === "unseen" ? "unseen" : "wishlist";
      if (kind === "unseen" && c.status !== "locked") return fail("Names haven’t been drawn yet.");
      const r = await nudge(c, kind, origin);
      if (r.none) return fail(kind === "wishlist" ? "Everyone already has a wishlist. 🎉" : "Everyone has opened their match. 🎉");
      if (r.tooSoon) return fail("You sent this reminder in the last 12 hours. Give people a little time.", 429);
      return json({ ok: true, ...r });
    }
    case "email-results": {
      if (c.status !== "ended") return fail("End the Secret Santa first.");
      return json({ ok: true, ...(await emailResults(c.id, origin)) });
    }
    case "email-all": {
      const rows = await sql`SELECT user_id FROM entries WHERE contest_id = ${c.id} AND in_draw = true AND opt_out = false AND (email_status IS NULL OR email_status <> 'sent')`;
      const sent = await emailGivers(c.id, rows.map(r => r.user_id), origin);
      return json({ ok: true, tried: rows.length, sent });
    }
    case "reopen": {
      // "Unlock the draw": matches and chats from this round are archived (kept, not shown), everyone stays in,
      // and the invite link takes sign-ups again. Optionally it locks again by itself at a new time.
      let closeAt = null;
      if (b.closeAt) { const d = new Date(b.closeAt); if (isNaN(d)) return fail("That date isn’t valid."); if (d <= new Date()) return fail("Pick a time in the future to lock it again."); closeAt = d.toISOString(); }
      const q = db();
      await q.transaction([
        ...archiveRound(q, c.id),
        q`UPDATE entries SET in_draw = false, match_cipher = NULL, email_status = NULL, email_error = NULL, emailed_at = NULL, revealed_receiver = NULL, santa_gift_status = NULL, santa_gift_at = NULL WHERE contest_id = ${c.id}`,
        q`UPDATE contests SET status = 'open', locked_at = NULL, ended_at = NULL, reveal_requested = false, close_at = ${closeAt} WHERE id = ${c.id}`
      ]);
      await ensureAdditionTable();
      await sql`INSERT INTO roster_additions (contest_id, outcome, added_by, name) VALUES (${c.id}, 'unlocked', ${email}, ${closeAt ? "relock " + closeAt : null})`.catch(() => {});
      return json({ ok: true, closeAt });
    }
    case "reveal": {
      const on = !!b.on;
      if (!on) await sql`UPDATE entries SET revealed_receiver = NULL WHERE contest_id = ${c.id}`;
      await sql`UPDATE contests SET reveal_requested = ${on} WHERE id = ${c.id}`;
      return json({ ok: true });
    }
    case "delete": {
      if (!isLead(c)) return fail("Only the person who created this Secret Santa can delete it.", 403);
      // Hidden, not erased: everything in it stays in the database.
      await sql`UPDATE contests SET deleted_at = now() WHERE id = ${c.id}`;
      return json({ ok: true });
    }
    case "participant": {
      const uid = String(b.userId || "");
      const e = (await sql`SELECT user_id, in_draw FROM entries WHERE contest_id = ${c.id} AND user_id::text = ${uid}`)[0];
      if (!e) return fail("That person isn’t in this contest anymore.", 404);
      if (b.op === "email") {
        // Changing someone's sign-in email could hand over their account, so only the super organizer may.
        if (!isSuper) return fail("Only the super organizer can change someone’s email. Ask them to remove and rejoin instead.", 403);
        const email = normEmail(b.value);
        if (!EMAIL_RE.test(email)) return fail("That doesn’t look like an email address.");
        const taken = await sql`SELECT 1 FROM users WHERE email = ${email} AND id::text <> ${uid}`;
        if (taken.length) return fail("Someone else already uses that email.");
        await sql`UPDATE users SET email = ${email} WHERE id::text = ${uid}`;
        await sql`UPDATE entries SET email_status = NULL WHERE contest_id = ${c.id} AND user_id::text = ${uid} AND in_draw = true`;
        return json({ ok: true });
      }
      if (b.op === "resend") {
        if (!e.in_draw) return fail("They aren’t in the locked roster.");
        const sent = await emailGivers(c.id, [e.user_id], origin);
        return sent ? json({ ok: true }) : fail("The email didn’t go through. See the error next to their name.");
      }
      if (b.op === "optout") {
        await sql`UPDATE entries SET opt_out = ${!!b.value} WHERE contest_id = ${c.id} AND user_id::text = ${uid}`;
        return json({ ok: true });
      }
      if (b.op === "remove") {
        if (!isLead(c) && String(c.owner_id) === uid) return fail("A co-organizer can’t remove the person who created this Secret Santa.", 403);
        await sql`DELETE FROM contest_organizers WHERE contest_id = ${c.id} AND user_id::text = ${uid}`;
        await sql`DELETE FROM contest_exclusions WHERE contest_id = ${c.id} AND (a::text = ${uid} OR b::text = ${uid})`;
        await recordLeaving(c.id, uid, "removed");
        await sql`DELETE FROM entries WHERE contest_id = ${c.id} AND user_id::text = ${uid}`;
        return json({ ok: true });
      }
      if (b.op === "coorg") {
        if (!isLead(c)) return fail("Only the person who created this Secret Santa can choose co-organizers.", 403);
        const owner = (await sql`SELECT 1 FROM contests WHERE id = ${c.id} AND owner_id::text = ${uid}`).length > 0;
        if (owner) return fail("They already run this Secret Santa.");
        if (b.value) await sql`INSERT INTO contest_organizers (contest_id, user_id) VALUES (${c.id}, ${e.user_id}) ON CONFLICT DO NOTHING`;
        else await sql`DELETE FROM contest_organizers WHERE contest_id = ${c.id} AND user_id = ${e.user_id}`;
        return json({ ok: true });
      }
      return fail("Unknown action.");
    }
    default: return fail("Unknown action.");
  }
}, { auth: true });
