// 25 Dec 2026: suggested dates, secret gift ideas and chip-ins. See lib/suggest.js.
// GET ?subject=u:<id>|p:<id>: the hidden ideas for that person (nothing at all if it's you).
// POST: date / dateDecide / idea / ideaRemove / reserve / bought / release / together / join / leave / go / chipBought / cancel.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, canCare } from "@/lib/groups";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { ideasFor, suggestDate, decideDate, addIdea, ideaAction } from "@/lib/suggest";
import { setClaim } from "@/lib/wishclaims";
import { pushTo } from "@/lib/push";

export const dynamic = "force-dynamic";
async function gate(email, slug) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  if (!m) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me, m, admin: m.role === "admin" };
}
export const GET = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const subject = new URL(request.url).searchParams.get("subject") || "";
  return json({ ideas: await ideasFor(x.g, x.me, subject) });
}, { auth: true });
export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  const { g, me, admin } = x;
  const url = `${baseUrl(request)}/g/${g.slug}`;
  const notify = (uid, v) => pushTo(uid, "family_help", { ...v, group: g.name }, url);
  let r;
  if (b.action === "date") r = await suggestDate(g, me, b, notify);
  else if (b.action === "dateDecide") r = await decideDate(g, me, admin, { id: b.id, ok: b.ok === true }, canCare);
  else if (b.action === "idea") r = await addIdea(g, me, b, notify);
  else r = await ideaAction(g, me, admin, b, { notify, setClaim });
  if (r.error) return fail(r.error, 400);
  const subject = b.subject || null;
  return json({ ok: true, ...(subject ? { ideas: await ideasFor(g, me, subject) } : {}) });
}, { auth: true });
