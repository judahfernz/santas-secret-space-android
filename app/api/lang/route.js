import { ensureUser, userByEmail } from "@/lib/db";
import { route, json, fail, body } from "@/lib/util";
import { setChoice, noteDetected, langRow, groupLangInfo, setGroupLang } from "@/lib/langstore";
import { groupBySlug, memberRow, log } from "@/lib/groups";

export const dynamic = "force-dynamic";

// GET: your language, and with ?group=slug that group's language (and whether you can change it).
export const GET = route(async (request, { email }) => {
  if (!email) return json({ signedIn: false });
  const u = await userByEmail(email);
  if (!u) return json({ signedIn: false });
  const r = await langRow(u.id);
  const out = { signedIn: true, choice: (r && r.lang) || "auto", phone: (r && r.lang_auto) || null };
  const slug = new URL(request.url).searchParams.get("group");
  if (slug) {
    const g = await groupBySlug(slug);
    const m = g && await memberRow(g.id, u.id);
    if (m) out.group = { ...(await groupLangInfo(g.id)), canEdit: m.role === "admin", kind: g.kind };
  }
  return json(out);
});

// POST { choice: "auto"|language, detected: phone language, group: slug, groupLang: "auto"|language } (languages: lib/lang.js).
// Signed-out visitors are fine: nothing is saved for them (their choice lives on their device).
export const POST = route(async (request, { email }) => {
  const b = await body(request);
  if (!email) return json({ saved: false });
  const u = await ensureUser(email);
  if (b.detected) await noteDetected(u.id, b.detected);
  const out = { saved: true };
  if (b.choice) out.choice = (await setChoice(u.id, b.choice)) || "auto";
  if (b.group && b.groupLang) {
    const g = await groupBySlug(b.group);
    const m = g && await memberRow(g.id, u.id);
    if (!m) return fail("You’re not in this group.", 403);
    if (m.role !== "admin") return fail("Only group admins can change the group’s language.", 403);
    const before = (await groupLangInfo(g.id)).choice;
    const next = await setGroupLang(g.id, u.id, b.groupLang);
    if ((next || "auto") !== before) log(g.id, u.id, "lang", { before, after: next || "auto" });
    out.group = await groupLangInfo(g.id);
  }
  return json(out);
});
