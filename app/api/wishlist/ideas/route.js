import { sql, ensureUser } from "@/lib/db";
import { aiReady } from "@/lib/ai";
import { countryCodeOf, countryOf, rangesFor, rangeAnywhere, DEFAULT_COUNTRY } from "@/lib/country";
import { IDEA_INTERESTS, KID_INTERESTS, savedIdeas, usedToday, buildIdeas } from "@/lib/wishideas";
import { ensureGroupTables, groupBySlug, memberRow, canCare, personWishes } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

// A child or relative without an account, when the list is for them. Only the people who look after them
// (and group admins) can use it, the same rule as editing their wishlist.
async function personFor(me, slug, personId) {
  if (!slug || !personId) return null;
  await ensureGroupTables();
  const g = await groupBySlug(String(slug));
  const mine = g && await memberRow(g.id, me.id);
  if (!mine) throw new Error("This group is invite-only.");
  const p = await canCare(g, me, mine.role === "admin", personId);
  if (!p) throw new Error("Only the people who look after them, or a group admin, can build their wishlist.");
  const row = (await sql`SELECT name, year, about FROM group_people WHERE id = ${p.id}`)[0];
  const kid = (await sql`SELECT 1 FROM group_relations WHERE group_id = ${g.id} AND kind = 'parent' AND b = ${"p:" + p.id} LIMIT 1`).length > 0;
  const age = row.year ? new Date().getFullYear() - Number(row.year) : null;
  return { root: String(p.root), name: String(row.name || "them").split(/\s+/)[0], age: age != null && age >= 0 && age < 120 ? age : null,
    about: row.about || "", kid: age != null ? age < 14 : kid, wishes: (await personWishes(p.root)).map(w => w.title) };
}

// "Help me build my list": ideas for your own wishlist (or one you keep for a child or relative), from a budget and interests.
export const GET = route(async (request, { email }) => {
  const u = await ensureUser(email);
  const q = new URL(request.url).searchParams;
  let person;
  try { person = await personFor(u, q.get("group"), q.get("person")); } catch (e) { return fail(e.message, 403); }
  // Budgets and shops follow the country on your profile; India if you haven't set one.
  const mine = await countryCodeOf(u.id);
  const k = countryOf(mine || DEFAULT_COUNTRY);
  const saved = await savedIdeas(u.id, person);
  const labels = Object.fromEntries([...new Set(saved.map(s => s.range))].map(id => [id, (rangeAnywhere(id) || {}).label || id]));
  return json({ ready: await aiReady(), ranges: rangesFor(k.code).map(r => ({ id: r.id, label: r.label })), labels,
    market: { code: k.code, name: k.place, currency: k.currency, set: !!mine },
    interests: person ? (person.kid ? KID_INTERESTS : IDEA_INTERESTS) : IDEA_INTERESTS,
    mine: person ? [] : Array.isArray(u.interests) ? u.interests : [], saved, usedToday: await usedToday(u.id),
    person: person ? { name: person.name, kid: person.kid } : null });
}, { auth: true });

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);
  let person;
  try { person = await personFor(u, b.group, b.person); } catch (e) { return fail(e.message, 403); }
  if (!(await aiReady())) return fail("The elf is resting right now. Add a wish by hand for now.", 503);
  try { return json(await buildIdeas(u, { rangeId: b.range, interests: b.interests, more: !!b.more, person })); }
  catch (e) { return fail(e.message); }
}, { auth: true });
