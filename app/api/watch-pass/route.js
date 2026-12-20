// A cast pass for the watch screen (19 Dec 2026): members only, for a page of their own group.
import { ensureUser } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { makePass, PASS_HOURS } from "@/lib/watchpass";

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const path = String(b.path || "");
  const m = path.match(/^\/g\/([a-z0-9-]{1,120})\/[a-z0-9/_-]{0,200}$/i);
  if (!m) return fail("That page can’t be cast.", 400);
  await ensureGroupTables();
  const g = await groupBySlug(m[1]);
  if (!g) return fail("This group doesn’t exist.", 404);
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return fail("This group is invite-only.", 403);
  const token = await makePass({ email, slug: m[1], path });
  await log(g.id, me.id, "cast-pass", { path }).catch(() => {});
  // castApp: the Google Cast receiver app (CAST_APP_ID in Vercel). With it, the cast button opens the phone's own
  // list of Chromecasts; without it, the help sheet.
  return json({ url: `${baseUrl(request)}/w/${token}`, hours: PASS_HOURS, castApp: process.env.CAST_APP_ID || null });
}, { auth: true });
