// In-game chat for live games (20 Dec 2026). Members only; a watch screen (cast pass) can read it.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow } from "@/lib/groups";
import { route, json, fail, body } from "@/lib/util";
import { KINDS, listChat, postChat, removeChat } from "@/lib/gamechat";

async function gate(email, slug) {
  await ensureGroupTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  const m = await memberRow(g.id, me.id);
  if (!m) return { err: fail("This group is invite-only.", 403) };
  return { g, me, m };
}
const key = (kind, id) => KINDS.has(kind) && /^[0-9a-z-]{1,64}$/i.test(id || "");

export const GET = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const u = new URL(request.url), kind = u.searchParams.get("kind"), id = u.searchParams.get("id");
  if (!key(kind, id)) return fail("Which game?", 400);
  return json({ messages: await listChat(x.g.id, kind, id, Number(u.searchParams.get("after")) || 0), me: String(x.me.id) });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const x = await gate(email, params.slug); if (x.err) return x.err;
  const b = await body(request);
  if (b.action === "remove") { const r = await removeChat(x.g.id, Number(b.id), x.me.id, x.m.role === "admin"); return r.error ? fail(r.error, 400) : json(r); }
  if (!key(b.kind, b.id)) return fail("Which game?", 400);
  const r = await postChat(x.g.id, b.kind, String(b.id), x.me.id, b.text);
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
