import { sql, ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureSantaTables, kidsFor, listOf, talksOf, worriesOf, startTalk, sayToSanta, endTalk, slog, aiReady, MAX_TURNS } from "@/lib/santa";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Santa's Naughty List (see lib/santa.js). Family groups only. Grown-ups see and talk for the children they look
// after (group admins: every child in the group).
async function gate(email, slug) {
  await ensureGroupTables(); await ensureSantaTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  if (!m) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  if ((g.kind || "family") !== "family") return { err: fail("Santa’s Naughty List is for family groups.", 400) };
  return { g, me, isAdmin: m.role === "admin" };
}
const kidOf = async (g, me, isAdmin, id) => (await kidsFor(g, me, isAdmin)).find(k => k.id === String(id) || k.root === String(id));

export const GET = route(async (request, { email, params }) => {
  const { g, me, isAdmin, err } = await gate(email, params.slug);
  if (err) return err;
  const kids = await kidsFor(g, me, isAdmin);
  const want = new URL(request.url).searchParams.get("kid");
  const consent = (await sql`SELECT 1 FROM santa_consent WHERE group_id = ${g.id} AND user_id = ${me.id}`).length > 0;
  const counts = kids.length ? await sql`SELECT person_id, kind, count(*)::int AS n FROM santa_list WHERE person_id = ANY(${kids.map(k => k.root)}) AND removed_at IS NULL GROUP BY person_id, kind` : [];
  const worries = kids.length ? await sql`SELECT person_id, count(*)::int AS n FROM santa_worries WHERE person_id = ANY(${kids.map(k => k.root)}) AND seen_at IS NULL GROUP BY person_id` : [];
  const out = {
    group: { name: g.name, slug: g.slug }, consent, ai: await aiReady(), maxTurns: MAX_TURNS,
    kids: kids.map(k => ({ ...k, nice: (counts.find(c => String(c.person_id) === k.root && c.kind === "nice") || {}).n || 0,
      naughty: (counts.find(c => String(c.person_id) === k.root && c.kind === "naughty") || {}).n || 0,
      worries: (worries.find(c => String(c.person_id) === k.root) || {}).n || 0 }))
  };
  if (want) {
    const kid = kids.find(k => k.id === want || k.root === want);
    if (kid) out.kid = { ...kid, list: await listOf(kid.root), talks: await talksOf(kid.root), worries: await worriesOf(kid.root) };
  }
  return json(out);
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, isAdmin, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  if (b.action === "consent") {
    await sql`INSERT INTO santa_consent (group_id, user_id) VALUES (${g.id}, ${me.id}) ON CONFLICT DO NOTHING`;
    await slog(g.id, me.id, "consent", {});
    return json({ ok: true });
  }
  const kid = await kidOf(g, me, isAdmin, b.kid);
  if (!kid) return fail("Pick one of the children you look after.");
  if (b.action === "start") {
    if (!(await sql`SELECT 1 FROM santa_consent WHERE group_id = ${g.id} AND user_id = ${me.id}`).length) return fail("Please read and agree to how Santa works first.");
    const r = await startTalk(g, me, kid, b.lang);
    if (r.error) return fail(r.error, 429);
    await log(g.id, me.id, "santa-talk", { person: kid.root, session: r.session });
    return json(r);
  }
  if (b.action === "say") {
    const r = await sayToSanta(g, me, kid, b.session, b.text);
    if (r.error) return fail(r.error);
    return json(r);
  }
  if (b.action === "end") { await endTalk(g, me, b.session); return json({ ok: true }); }
  if (b.action === "add") {
    const kind = b.kind === "naughty" ? "naughty" : "nice", text = clip(b.text, 160);
    if (!text) return fail("Write what it was.");
    const r = (await sql`INSERT INTO santa_list (group_id, person_id, kind, text, source, mention, added_by) VALUES (${g.id}, ${kid.root}, ${kind}, ${text}, 'parent', ${kind === "naughty" && !!b.mention}, ${me.id}) RETURNING id`)[0];
    await slog(g.id, me.id, "list-add", { id: String(r.id), person: kid.root, kind });
    return json({ list: await listOf(kid.root) });
  }
  if (b.action === "remove") {
    const r = await sql`UPDATE santa_list SET removed_at = now(), removed_by = ${me.id} WHERE id = ${Number(b.id) || 0} AND person_id = ${kid.root} AND removed_at IS NULL RETURNING id`;
    if (r.length) await slog(g.id, me.id, "list-remove", { id: String(b.id), person: kid.root });
    return json({ list: await listOf(kid.root) });
  }
  if (b.action === "mention") {
    await sql`UPDATE santa_list SET mention = ${!!b.on} WHERE id = ${Number(b.id) || 0} AND person_id = ${kid.root} AND kind = 'naughty' AND removed_at IS NULL`;
    await slog(g.id, me.id, "list-mention", { id: String(b.id), on: !!b.on });
    return json({ list: await listOf(kid.root) });
  }
  if (b.action === "seen") {
    await sql`UPDATE santa_worries SET seen_at = now(), seen_by = ${me.id} WHERE person_id = ${kid.root} AND seen_at IS NULL`;
    await slog(g.id, me.id, "worries-seen", { person: kid.root });
    return json({ worries: await worriesOf(kid.root) });
  }
  return fail("Unknown action.");
}, { auth: true });
