import { sql } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { TEMPLATES, GROUPS, FIELDS, ensureTemplateTables, overrides, dropCache, current, validate, build } from "@/lib/templates";
import { route, json, fail, body, baseUrl, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// Super organizer only: every email the site sends, and the wording of each.
export const GET = route(async (request) => {
  await ensureTemplateTables();
  const key = new URL(request.url).searchParams.get("history");
  if (key) {
    if (!TEMPLATES[key]) return fail("Unknown email.");
    return json({ history: await sql`SELECT id, action, subject, heading, body, button, after, enabled, by_email, at FROM email_template_log WHERE key = ${key} ORDER BY at DESC LIMIT 30` });
  }
  const o = await overrides(true);
  const emails = Object.entries(TEMPLATES).map(([k, t]) => {
    const c = current(k, o);
    return { key: k, group: t.group, name: t.name, when: t.when, who: t.who, often: t.often, optional: !!t.optional, note: t.note || "",
      vars: t.vars, defaults: t.d, fields: c.fields, enabled: c.enabled, custom: c.custom,
      updatedAt: o[k] ? o[k].updated_at : null, updatedBy: o[k] ? o[k].updated_by : null };
  });
  return json({ groups: GROUPS, emails });
}, { superOnly: true });

const SAMPLE = { pairs: [{ giver: "Priya", receiver: "Aunty Meera" }, { giver: "Aunty Meera", receiver: "Rahul" }, { giver: "Rahul", receiver: "Priya" }], rules: "Handmade gifts welcome. Keep it under the budget!" };
const pick = f => Object.fromEntries(FIELDS.map(k => [k, String((f && f[k]) ?? "")]));

export const POST = route(async (request, { email }) => {
  await ensureTemplateTables();
  const b = await body(request);
  const t = TEMPLATES[b.key];
  if (!t) return fail("Unknown email.");
  const f = pick(b.fields);
  const sampleUrl = `${baseUrl(request)}/`;

  switch (b.action) {
    case "preview": {
      const m = build(b.key, f, t.vars, sampleUrl, SAMPLE);
      return json({ subject: m.subject, html: m.html, error: validate(b.key, f) });
    }
    case "test": {
      const err = validate(b.key, f);
      if (err) return fail(err);
      const m = build(b.key, f, t.vars, sampleUrl, SAMPLE);
      const r = await sendEmail({ to: email, ...m, subject: "[Test] " + m.subject });
      return r.ok ? json({ ok: true, to: email }) : fail("The test didn’t send: " + r.error, 502);
    }
    case "save": {
      const err = validate(b.key, f);
      if (err) return fail(err);
      const enabled = t.optional ? b.enabled !== false : true;
      // Only fields that differ from the default are stored, so later improvements to defaults still apply.
      const v = Object.fromEntries(FIELDS.map(k => [k, f[k] === t.d[k] ? null : f[k]]));
      await sql`INSERT INTO email_templates (key, subject, heading, body, button, after, enabled, updated_by, updated_at)
                VALUES (${b.key}, ${v.subject}, ${v.heading}, ${v.body}, ${v.button}, ${v.after}, ${enabled}, ${email}, now())
                ON CONFLICT (key) DO UPDATE SET subject = EXCLUDED.subject, heading = EXCLUDED.heading, body = EXCLUDED.body, button = EXCLUDED.button,
                  after = EXCLUDED.after, enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by, updated_at = now()`;
      await sql`INSERT INTO email_template_log (key, action, subject, heading, body, button, after, enabled, by_email)
                VALUES (${b.key}, 'saved', ${f.subject}, ${f.heading}, ${f.body}, ${f.button}, ${f.after}, ${enabled}, ${email})`;
      dropCache();
      return json({ ok: true });
    }
    case "reset": {
      // Back to the default wording. The row is kept (with no custom fields) and the change is logged.
      const enabled = t.optional ? b.enabled !== false : true;
      await sql`INSERT INTO email_templates (key, enabled, updated_by, updated_at) VALUES (${b.key}, ${enabled}, ${email}, now())
                ON CONFLICT (key) DO UPDATE SET subject = NULL, heading = NULL, body = NULL, button = NULL, after = NULL,
                  enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by, updated_at = now()`;
      await sql`INSERT INTO email_template_log (key, action, subject, heading, body, button, after, enabled, by_email)
                VALUES (${b.key}, 'reset', ${t.d.subject}, ${t.d.heading}, ${t.d.body}, ${t.d.button}, ${t.d.after}, ${enabled}, ${clip(email, 120)})`;
      dropCache();
      return json({ ok: true });
    }
    default:
      return fail("Unknown action.");
  }
}, { superOnly: true });
