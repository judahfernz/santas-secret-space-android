import { sql, ensureUser } from "@/lib/db";
import { PUSH, PUSH_ICONS, PUSH_LIMITS, ensurePushTemplateTables, ensurePushTables, pushOverrides, dropPushCache, currentPush, renderPush, samplePush, iconUrl } from "@/lib/push";
import { TEMPLATES, overrides, current } from "@/lib/templates";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";

// Super organizer only: every phone notification, its wording and picture. Saved versions are logged; nothing is deleted.
export const GET = route(async (request) => {
  await ensurePushTemplateTables(); await ensurePushTables();
  const kind = new URL(request.url).searchParams.get("history");
  if (kind) {
    if (!PUSH[kind]) return fail("Unknown notification.");
    return json({ history: await sql`SELECT id, action, title, body, icon, by_email, at FROM push_template_log WHERE kind = ${kind} ORDER BY at DESC LIMIT 30` });
  }
  const o = await pushOverrides(true);
  let eo = {};
  try { eo = await overrides(true); } catch {}
  const sent = Object.fromEntries((await sql`SELECT kind, sum(sent)::int AS n FROM push_log WHERE at > now() - interval '30 days' GROUP BY kind`).map(r => [r.kind, r.n]));
  const pushes = Object.entries(PUSH).map(([k, p]) => {
    const c = currentPush(k, o), t = TEMPLATES[k];
    return { kind: k, name: p.name, when: t ? t.when : "", who: t ? t.who : "", often: t ? t.often : "", vars: p.vars,
      defaults: { title: p.title, body: p.body, icon: p.icon }, title: c.title, body: c.body, icon: c.icon, custom: c.custom,
      enabled: t ? current(k, eo).enabled : true, emailName: t ? t.name : "", sent30: sent[k] || 0,
      updatedAt: o[k] ? o[k].updated_at : null, updatedBy: o[k] ? o[k].updated_by : null };
  });
  return json({ pushes, icons: Object.entries(PUSH_ICONS).map(([id, label]) => ({ id, label, url: iconUrl(id) })), limits: PUSH_LIMITS });
}, { superOnly: true });

function check(kind, f) {
  const p = PUSH[kind];
  if (!p) return "Unknown notification.";
  if (!String(f.title || "").trim()) return "The title can’t be empty.";
  if (String(f.title).length > PUSH_LIMITS.title) return `The title is too long (up to ${PUSH_LIMITS.title} characters).`;
  if (String(f.body || "").length > PUSH_LIMITS.body) return `The text is too long (up to ${PUSH_LIMITS.body} characters).`;
  if (!PUSH_ICONS[f.icon]) return "Pick a picture from the list.";
  const known = new Set(Object.keys(p.vars));
  const bad = [...`${f.title} ${f.body}`.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1]).filter(k => !known.has(k));
  if (bad.length) return `This notification doesn’t know ${[...new Set(bad)].map(b => `{{${b}}}`).join(", ")}. Use only the fill-ins listed.`;
  return null;
}

export const POST = route(async (request, { email }) => {
  await ensurePushTemplateTables();
  const b = await body(request);
  const p = PUSH[b.kind];
  if (!p) return fail("Unknown notification.");
  const f = { title: String(b.title ?? ""), body: String(b.body ?? ""), icon: String(b.icon || p.icon) };
  switch (b.action) {
    case "preview": return json({ ...renderPush(b.kind, p.vars, { [b.kind]: f }), error: check(b.kind, f) });
    case "test": {
      const err = check(b.kind, f);
      if (err) return fail(err);
      const me = await ensureUser(email);
      const r = await samplePush(me.id, b.kind, f);
      if (!r.sent) return fail("No phone or computer of yours has notifications turned on. Turn them on under My profile → Updates, then try again.");
      return json({ ok: true, sent: r.sent });
    }
    case "save": {
      const err = check(b.kind, f);
      if (err) return fail(err);
      // Only what differs from the default is stored, so later improvements to defaults still apply.
      const v = { title: f.title === p.title ? null : f.title, body: f.body === p.body ? null : f.body, icon: f.icon === p.icon ? null : f.icon };
      await sql`INSERT INTO push_templates (kind, title, body, icon, updated_by, updated_at) VALUES (${b.kind}, ${v.title}, ${v.body}, ${v.icon}, ${email}, now())
        ON CONFLICT (kind) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, icon = EXCLUDED.icon, updated_by = EXCLUDED.updated_by, updated_at = now()`;
      await sql`INSERT INTO push_template_log (kind, action, title, body, icon, by_email) VALUES (${b.kind}, 'saved', ${f.title}, ${f.body}, ${f.icon}, ${email})`;
      dropPushCache();
      return json({ ok: true });
    }
    case "reset": {
      await sql`INSERT INTO push_templates (kind, updated_by, updated_at) VALUES (${b.kind}, ${email}, now())
        ON CONFLICT (kind) DO UPDATE SET title = NULL, body = NULL, icon = NULL, updated_by = EXCLUDED.updated_by, updated_at = now()`;
      await sql`INSERT INTO push_template_log (kind, action, title, body, icon, by_email) VALUES (${b.kind}, 'reset', ${p.title}, ${p.body}, ${p.icon}, ${email})`;
      dropPushCache();
      return json({ ok: true });
    }
    default: return fail("Unknown action.");
  }
}, { superOnly: true });
