import { sql, ensureUser, manageableContest } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, groupView, sendInvite, announceEvent, log, KINDS, relate, unrelate, parseBirthday, canCare, personWishes, linkablePeople } from "@/lib/groups";
import { route, json, fail, body, clip, normEmail, EMAIL_RE, baseUrl } from "@/lib/util";
import { randomInt } from "@/lib/secure";
import { setClaim } from "@/lib/wishclaims";
import { pushTo } from "@/lib/push";
import { addMember, ownerOf, transferOwner } from "@/lib/groups";
import { endExpired, tempInfo, parseUntil, sendTempInvite, setMemberUntil } from "@/lib/tempmembers";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Groups are invite-only: only members can see one.
async function load(slug, email) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { error: "This group doesn’t exist." };
  const me = await ensureUser(email);
  await endExpired(g.id).catch(() => {});   // temporary members whose time is up leave first
  const mine = await memberRow(g.id, me.id);
  if (!mine) return { error: "This group is invite-only. Ask a member to invite you." };
  return { g, me, mine };
}

export const GET = route(async (request, { email, params }) => {
  const x = await load(params.slug, email);
  if (x.error) return fail(x.error, 403);
  if (new URL(request.url).searchParams.get("invite")) return json({ joinCode: x.g.join_code, slug: x.g.slug });
  const v = await groupView(x.g, x.me, x.mine);
  // When temporary members leave, and (for admins) when open temporary invites end.
  const t = await tempInfo(x.g.id).catch(() => ({ members: {}, invites: {} }));
  v.tempUntil = t.members;
  if (x.mine.role === "admin") v.inviteUntil = t.invites;
  return json(v);
}, { auth: true });

// 18 Dec 2026 (Judah): any member may invite people by email; the rest stays with admins.
const ADMIN_ONLY = new Set(["inviteTemp", "memberUntil", "inviteGuest", "revokeInvite", "resetLink", "addEvent", "exclude", "unexclude", "role", "remove", "move", "rename", "kind"]);

export const POST = route(async (request, { email, params, isSuper }) => {
  const x = await load(params.slug, email);
  if (x.error) return fail(x.error, 403);
  const { g, me, mine } = x;
  const b = await body(request);
  const origin = baseUrl(request);
  if (ADMIN_ONLY.has(b.action) && mine.role !== "admin") return fail("Only group admins can do that.", 403);
  const UUID = /^[0-9a-f-]{36}$/i;
  const isMember = async id => UUID.test(String(id)) && !!(await memberRow(g.id, String(id)));
  // 21 Dec 2026: the owner can't be removed, moved, made a member, timed out or leave; they hand the group over first.
  const owner = await ownerOf(g);
  const amOwner = String(me.id) === owner;
  const target = b.action === "leave" ? String(me.id) : String(b.userId || "");
  if (["remove", "move", "memberUntil", "leave"].includes(b.action) && target === owner)
    return fail(b.action === "leave" ? "You own this group. Hand it over to someone else first (Settings → Members)." : "That’s the group’s owner. Only they can hand the group over.", 403);
  if (b.action === "role" && target === owner && b.role !== "admin") return fail("The owner is always an admin.", 403);

  switch (b.action) {
    case "claim": {
      // Reserve or mark bought a gift from someone else's wishlist. It shows everywhere that wishlist is seen.
      if (!["reserved", "bought", "release"].includes(b.status)) return fail("Pick reserve, bought or undo.");
      const r = await setClaim({ wishId: b.wishId, me, groupId: g.id, status: b.status });
      if (r.error) return fail(r.error, 409);
      await log(g.id, me.id, "gift-" + b.status, { wish: String(b.wishId) });
      return json({ ok: true });
    }
    case "invite": {
      const emails = [...new Set(String(b.emails || "").split(/[\s,;]+/).map(normEmail).filter(Boolean))];
      if (!emails.length) return fail("Add at least one email address.");
      if (emails.length > 20) return fail("Invite up to 20 people at a time.");
      const bad = emails.filter(e => !EMAIL_RE.test(e));
      if (bad.length) return fail(`These don’t look like email addresses: ${bad.join(", ")}`);
      const out = [];
      for (const e of emails) {
        const already = (await sql`SELECT 1 FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${g.id} AND u.email = ${e} AND m.left_at IS NULL`).length;
        if (already) { out.push({ email: e, status: "member" }); continue; }
        const r = await sendInvite(g, me, e, origin);
        out.push({ email: e, status: r.ok ? "sent" : "failed", error: r.error || null });
      }
      return json({ results: out });
    }
    case "inviteTemp": {
      // Invite someone for a limited time: new to the app, or already on it with this email.
      const emails = [...new Set(String(b.emails || "").split(/[\s,;]+/).map(normEmail).filter(Boolean))];
      if (!emails.length) return fail("Add at least one email address.");
      if (emails.length > 20) return fail("Invite up to 20 people at a time.");
      const bad = emails.filter(e => !EMAIL_RE.test(e));
      if (bad.length) return fail(`These don’t look like email addresses: ${bad.join(", ")}`);
      const u = parseUntil(b.until);
      if (u.error || !u.until) return fail(u.error || "Pick when their access ends.");
      const out = [];
      for (const e of emails) {
        const already = (await sql`SELECT 1 FROM group_members m JOIN users x ON x.id = m.user_id WHERE m.group_id = ${g.id} AND x.email = ${e} AND m.left_at IS NULL`).length;
        if (already) { out.push({ email: e, status: "member" }); continue; }
        const r = await sendTempInvite(g, me, e, u.until, origin);
        out.push({ email: e, status: r.ok ? "sent" : "failed", error: r.error || null });
      }
      return json({ results: out, until: u.until });
    }
    case "memberUntil": {
      // Change when a temporary member leaves, make someone temporary, or make them permanent (until empty).
      if (!(await isMember(b.userId))) return fail("That person isn’t in the group.");
      if (String(b.userId) === String(me.id)) return fail("You can’t set an end date for yourself.");
      const u = parseUntil(b.until);
      if (u.error) return fail(u.error);
      await setMemberUntil(g.id, b.userId, u.until, me.id);
      return json({ ok: true, until: u.until });
    }
    case "inviteGuest": {
      // Someone from one of the group's Secret Santas. Their email stays private.
      const u = (await sql`SELECT u.email FROM users u WHERE u.id::text = ${String(b.userId)} AND EXISTS (
                  SELECT 1 FROM group_events ge JOIN entries e ON e.contest_id = ge.contest_id WHERE ge.group_id = ${g.id} AND ge.removed_at IS NULL AND e.user_id = u.id)`)[0];
      if (!u) return fail("That person isn’t in any of this group’s Secret Santas.");
      const r = await sendInvite(g, me, u.email, origin);
      return r.ok ? json({ ok: true }) : fail("The invite email didn’t go through. Try again in a minute.");
    }
    case "revokeInvite":
      await sql`UPDATE group_invites SET revoked_at = now() WHERE id::text = ${String(b.id)} AND group_id = ${g.id} AND accepted_at IS NULL`;
      await log(g.id, me.id, "invite-cancelled", { id: b.id });
      return json({ ok: true });
    case "resetLink": {
      const code = Array.from({ length: 12 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
      await sql`UPDATE groups SET join_code = ${code} WHERE id = ${g.id}`;
      await log(g.id, me.id, "link-reset");
      return json({ joinCode: code });
    }
    case "addEvent": {
      // Links a Secret Santa I organize to the group, and tells members who haven't joined it yet.
      const c = await manageableContest(b.contestId, email, isSuper);
      if (!c) return fail("You can only add a Secret Santa you organize.");
      // Linking again after it was taken out puts it back (the removal stays in the group log).
      const added = await sql`INSERT INTO group_events (group_id, contest_id, added_by) VALUES (${g.id}, ${c.id}, ${me.id})
        ON CONFLICT (group_id, contest_id) DO UPDATE SET removed_at = NULL, removed_by = NULL WHERE group_events.removed_at IS NOT NULL RETURNING contest_id`;
      await log(g.id, me.id, "event-added", { contest: c.id });
      const sent = added.length && b.announce !== false && c.status === "open" ? await announceEvent(g, c, me, origin) : 0;
      return json({ ok: true, sent });
    }
    case "exclude": case "unexclude": {
      const [a, z] = [String(b.a), String(b.b)].sort();
      if (a === z || !(await isMember(a)) || !(await isMember(z))) return fail("Pick two different members.");
      if (b.action === "exclude") await sql`INSERT INTO group_exclusions (group_id, a, b) VALUES (${g.id}, ${a}, ${z}) ON CONFLICT DO NOTHING`;
      else await sql`DELETE FROM group_exclusions WHERE group_id = ${g.id} AND a = ${a} AND b = ${z}`;
      await log(g.id, me.id, b.action, { a, b: z });
      return json({ ok: true });
    }
    case "role": {
      if (!(await isMember(b.userId))) return fail("That person isn’t in the group.");
      const role = b.role === "admin" ? "admin" : "member";
      if (role === "member") {
        const admins = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND role = 'admin' AND left_at IS NULL`)[0].n;
        if (admins <= 1) return fail("A group needs at least one admin.");
      }
      await sql`UPDATE group_members SET role = ${role} WHERE group_id = ${g.id} AND user_id::text = ${String(b.userId)}`;
      await log(g.id, me.id, "role", { user: b.userId, role });
      return json({ ok: true });
    }
    case "remove": case "leave": {
      const target = b.action === "leave" ? me.id : String(b.userId);
      const row = UUID.test(String(target)) ? await memberRow(g.id, target) : null;
      if (!row) return fail("That person isn’t in the group.");
      if (row.role === "admin") {
        const admins = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND role = 'admin' AND left_at IS NULL`)[0].n;
        if (admins <= 1) return fail(b.action === "leave" ? "You’re the only admin. Make someone else an admin first." : "A group needs at least one admin.");
      }
      // Kept on record, never deleted. They stay in any Secret Santa they already joined.
      await sql`UPDATE group_members SET left_at = now() WHERE group_id = ${g.id} AND user_id::text = ${String(target)}`;
      await log(g.id, me.id, b.action, { user: target });
      return json({ ok: true });
    }
    case "transferOwner": {
      if (!amOwner && !isSuper) return fail("Only the group’s owner can hand it over.", 403);
      if (!(await isMember(b.userId))) return fail("That person isn’t in the group.");
      if (String(b.userId) === owner) return fail("They already own the group.");
      await transferOwner(g, owner, String(b.userId), amOwner ? "handover" : "super-organizer");
      await log(g.id, me.id, "owner-handover", { from: owner, to: String(b.userId) });
      return json({ ok: true });
    }
    case "move": {
      // 21 Dec 2026 (Judah): someone joined the wrong group. An admin of both groups moves them in one step: they're
      // added to the other group and taken out of this one (kept on record, as with Remove). No new invite needed.
      const target = String(b.userId || "");
      const row = UUID.test(target) ? await memberRow(g.id, target) : null;
      if (!row) return fail("That person isn’t in the group.");
      if (target === String(me.id)) return fail("You can’t move yourself. Join the other group with its link instead.");
      const to = await groupBySlug(String(b.to || ""));
      if (!to || String(to.id) === String(g.id)) return fail("Pick the group to move them to.");
      const meThere = await memberRow(to.id, me.id);
      if (!isSuper && (!meThere || meThere.role !== "admin")) return fail("You need to be an admin of the other group too.", 403);
      if (row.role === "admin") {
        const admins = (await sql`SELECT count(*)::int AS n FROM group_members WHERE group_id = ${g.id} AND role = 'admin' AND left_at IS NULL`)[0].n;
        if (admins <= 1) return fail("A group needs at least one admin.");
      }
      await addMember(to.id, target, { via: "moved", addedBy: me.id });
      await sql`UPDATE group_members SET left_at = now() WHERE group_id = ${g.id} AND user_id::text = ${target}`;
      await log(g.id, me.id, "moved-out", { user: target, to: String(to.id) });
      await log(to.id, me.id, "moved-in", { user: target, from: String(g.id) });
      const who = (await sql`SELECT name FROM users WHERE id = ${me.id}`)[0];
      pushTo(target, "group_moved", { title: `You’re now in ${to.name}`, line: `${(who && who.name) || "An organizer"} moved you from ${g.name} to ${to.name}.` }, `${origin}/g/${to.slug}`).catch(() => {});
      return json({ ok: true, to: { name: to.name, slug: to.slug } });
    }
    case "rename": {
      const name = clip(b.name, 60);
      if (!name) return fail("Give the group a name.");
      await sql`UPDATE groups SET name = ${name} WHERE id = ${g.id}`;
      await log(g.id, me.id, "renamed", { from: g.name, to: name });
      return json({ ok: true });
    }
    case "kind": {
      if (!KINDS[b.kind]) return fail("Pick a group type.");
      await sql`UPDATE groups SET kind = ${b.kind} WHERE id = ${g.id}`;
      await log(g.id, me.id, "kind", { from: g.kind, to: b.kind });
      return json({ ok: true });
    }
    case "addPerson": case "editPerson": {
      // A relative who isn't on the app (a child, a grandparent). Any member can add one, usually their own child or parent;
      // after that, whoever looks after them (or an admin) keeps their details and wishlist.
      const name = clip(b.name, 60);
      if (!name) return fail("Add their name.");
      const bd = b.date ? parseBirthday(b.date) : null;
      if (b.date && !bd) return fail("Pick a real birthday from the calendar, or leave it empty.");
      const m = bd ? bd.month : null, d = bd ? bd.day : null, y = bd ? bd.year : null;
      const about = clip(b.about, 300);
      const admin = mine.role === "admin";
      if (b.action === "addPerson") {
        const n = (await sql`SELECT count(*)::int AS n FROM group_people WHERE group_id = ${g.id} AND removed_at IS NULL`)[0].n;
        if (n >= 100) return fail("That’s a big family! The tree holds up to 100 relatives who aren’t on the app.");
        const KID = ["son", "daughter", "child"], PARENT = ["father", "mother", "parent"];
        const rel = KID.includes(b.rel) || PARENT.includes(b.rel) || b.rel === "spouse" ? b.rel : "";
        if (!admin && !rel) return fail("Say how they’re related to you.");
        const r = (await sql`INSERT INTO group_people (group_id, name, month, day, year, added_by, about) VALUES (${g.id}, ${name}, ${m}, ${d}, ${y}, ${me.id}, ${about}) RETURNING id`)[0];
        await log(g.id, me.id, "person-added", { id: r.id, name, rel });
        const node = "p:" + r.id, meNode = "u:" + me.id, notes = [];
        const link = async x => { const e = await relate(g, me, true, x); if (e) notes.push(e); };
        if (KID.includes(rel)) {
          await link({ a: meNode, b: node, kind: "parent", label: rel });
          if (b.other) await link({ a: String(b.other), b: node, kind: "parent", label: rel });   // their other parent
        } else if (PARENT.includes(rel)) {
          await link({ a: node, b: meNode, kind: "parent", label: rel });
          if (b.other) await link({ a: node, b: String(b.other), kind: "spouse" });              // their partner
        } else if (rel === "spouse") await link({ a: meNode, b: node, kind: "spouse" });
        return json({ id: r.id, note: notes[0] || null });
      }
      const cared = await canCare(g, me, admin, b.id);
      if (!cared) return fail("Only the people who look after them, or a group admin, can change this.", 403);
      // The same person in other groups gets the same details.
      await sql`UPDATE group_people SET name = ${name}, month = ${m}, day = ${d}, year = ${y}, about = ${about}
                WHERE removed_at IS NULL AND (id = ${cared.root} OR same_as = ${cared.root})`;
      await log(g.id, me.id, "person-edited", { id: b.id, name });
      return json({ ok: true });
    }
    case "removePerson":
      if (!(await canCare(g, me, mine.role === "admin", b.id))) return fail("Only the people who look after them, or a group admin, can remove them.", 403);
      await sql`UPDATE group_people SET removed_at = now() WHERE id::text = ${String(b.id)} AND group_id = ${g.id}`;
      await log(g.id, me.id, "person-removed", { id: b.id });
      return json({ ok: true });
    case "personWish": case "personWishRemove": {
      // The wishlist of a relative without an account, kept by whoever looks after them.
      const p = await canCare(g, me, mine.role === "admin", b.personId);
      if (!p) return fail("Only the people who look after them, or a group admin, can change their wishlist.", 403);
      const plog = (wishId, action, detail = {}) => sql`INSERT INTO person_wish_log (wish_id, person_id, group_id, user_id, action, detail)
        VALUES (${wishId}, ${p.id}, ${g.id}, ${me.id}, ${action}, ${JSON.stringify(detail)}::jsonb)`.catch(() => {});
      if (b.action === "personWishRemove") {
        const r = await sql`UPDATE person_wishes SET removed_at = now(), updated_at = now() WHERE id::text = ${String(b.id)} AND person_id = ${p.root} AND removed_at IS NULL RETURNING id`;
        if (r.length) await plog(r[0].id, "removed");
        return json({ items: await personWishes(p.root) });
      }
      const surprise = b.surprise === true;
      const title = clip(b.title, 200) || (surprise ? "Surprise me" : "");
      if (!title) return fail("Give the gift a name.");
      const httpUrl = u => { const v = clip(u, 1000); return /^https?:\/\//i.test(v) && !surprise ? v : ""; };
      const prio = Math.min(5, Math.max(1, Math.round(Number(b.priority) || 3)));
      if (b.id) {
        const r = await sql`UPDATE person_wishes SET title = ${title}, description = ${clip(b.description, 300)}, price = ${clip(b.price, 40)}, image = ${httpUrl(b.image)},
                            url = ${httpUrl(b.url)}, priority = ${prio}, updated_at = now() WHERE id::text = ${String(b.id)} AND person_id = ${p.root} AND removed_at IS NULL RETURNING id`;
        if (r.length) await plog(r[0].id, "edited", { title });
      } else {
        const have = await personWishes(p.root);
        if (have.length >= 30) return fail("This wishlist is full (30 items). Remove something first.");
        if (surprise && have.some(w => w.surprise)) return fail("There’s already a Surprise me wish. Edit that one instead.");
        const r = (await sql`INSERT INTO person_wishes (person_id, group_id, url, title, description, image, price, priority, surprise, added_by)
                             VALUES (${p.root}, ${g.id}, ${httpUrl(b.url)}, ${title}, ${clip(b.description, 300)}, ${httpUrl(b.image)}, ${clip(b.price, 40)}, ${prio}, ${surprise}, ${me.id}) RETURNING id`)[0];
        await plog(r.id, "added", { title, surprise });
      }
      return json({ items: await personWishes(p.root) });
    }
    case "linkPerson": {
      // Add a child or relative I look after in another group to this one. Same person, same wishlist.
      if ((g.kind || "family") !== "family") return fail("Children and relatives can be added to family groups.");
      const can = (await linkablePeople(g, me)).find(x => String(x.id) === String(b.fromId));
      if (!can) return fail("That person isn’t one you look after in another group, or they’re already here.");
      const src = (await sql`SELECT * FROM group_people WHERE id = ${can.id}`)[0];
      const root = src.same_as || src.id;
      const r = (await sql`INSERT INTO group_people (group_id, name, month, day, year, added_by, about, same_as)
                           VALUES (${g.id}, ${src.name}, ${src.month}, ${src.day}, ${src.year}, ${me.id}, ${src.about || ""}, ${root}) RETURNING id`)[0];
      await log(g.id, me.id, "person-linked", { id: r.id, from: src.id, root });
      // Bring their family links along where the other person is in this group too (you, their other parent, a partner).
      const from = "p:" + src.id, to = "p:" + r.id;
      for (const rel of await sql`SELECT a, b, kind, label FROM group_relations WHERE group_id = ${src.group_id} AND (a = ${from} OR b = ${from})`) {
        const other = rel.a === from ? rel.b : rel.a;
        if (!other.startsWith("u:") || !(await isMember(other.slice(2)))) continue;
        await relate(g, me, true, { a: rel.a === from ? to : rel.a, b: rel.b === from ? to : rel.b, kind: rel.kind, label: rel.label });
      }
      return json({ id: r.id });
    }
    case "relate": case "unrelate": {
      const err = await (b.action === "relate" ? relate : unrelate)(g, me, mine.role === "admin", { a: String(b.a), b: String(b.b), kind: b.kind, label: b.label });
      return err ? fail(err) : json({ ok: true });
    }
    default:
      return fail("Unknown action.");
  }
}, { auth: true });
