import { sql } from "./db";
import { CHATTY, seenWithin, ilog } from "./inbox";
import { pushForEmail } from "./push";

const sleep = ms => new Promise(r => setTimeout(r, ms));
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Sends an email. When it comes from a template with a matching notification, a push goes to that person's devices too.
// People whose language is Norwegian get the Norwegian wording of a template email (and of its notification).
export async function sendEmail({ to, subject, text, html, _push, _extra, _lang }) {
  let lang = _lang || "en";
  if (!_lang) { try { lang = await (await import("./langstore")).langOfEmail(to); } catch {} }
  if (lang === "nb" && _push && _push.key) {
    try {
      const T = await import("./templates");
      if (T.TEMPLATES[_push.key]) ({ subject, text, html } = T.build(_push.key, null, _push.vars || {}, _push.url, _extra || {}, "nb"));
    } catch (e) { console.error("nb email", e); }
  } else if (lang !== "en" && _push && _push.key) {
    // The other languages: Claude's saved translation of this email's wording (English until it has been translated).
    try {
      const r = await (await import("./i18n/auto")).mailIn(lang, _push.key, _push.vars || {}, _push.url, _extra || {});
      if (r) ({ subject, text, html } = r);
    } catch (e) { console.error("auto email", e); }
  }
  // In-app first (8 Dec 2026): chatty updates skip the email when the person had the app open in the last 24 hours.
  // They still get the bell (and a phone notification if they turned those on). Everything is logged in inbox_log.
  let skip = false;
  if (_push && CHATTY.has(_push.key)) {
    try {
      const u = (await sql`SELECT id FROM users WHERE email = ${String(to).toLowerCase()}`)[0];
      if (u && await seenWithin(u.id, 24)) { skip = true; await ilog(u.id, "email_skipped", { key: _push.key }); }
    } catch (e) { console.error("in-app first", e); }
  }
  const [res] = await Promise.all([skip ? { ok: true, inApp: true } : sendMail({ to, subject, text, html }), _push ? pushForEmail(to, _push, lang, skip).catch(() => {}) : null]);
  return res;
}

async function sendMail({ to, subject, text, html }) {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY is not set" };
  if (!process.env.EMAIL_FROM) return { ok: false, error: "EMAIL_FROM is not set" };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html })
      });
      if (res.ok) return { ok: true };
      const data = await res.json().catch(() => ({}));
      if (res.status === 429 && attempt === 0) { await sleep(1200); continue; }
      return { ok: false, error: (data.message || "Email service error " + res.status).slice(0, 200) };
    } catch {
      if (attempt === 0) { await sleep(800); continue; }
      return { ok: false, error: "Couldn’t reach the email service" };
    }
  }
  return { ok: false, error: "Couldn’t send" };
}

export function wrap(inner, lang = "en", footer = null) {
  return `<div style="background:#0E2A22;padding:28px 12px;font-family:Georgia,'Times New Roman',serif;color:#1E2B26">
  <div style="max-width:540px;margin:0 auto;text-align:center;font-size:22px;letter-spacing:6px;color:#E3B95A">✦ ❄ ✦ ❄ ✦</div>
  <div style="max-width:540px;margin:10px auto 0;background:#FFFBF3;border:3px solid #C0283C;border-radius:18px;padding:26px;font-family:Arial,Helvetica,sans-serif">
  <div style="font-family:Georgia,serif;font-size:28px;font-weight:bold;color:#C0283C;margin-bottom:12px"><img src="${(process.env.APP_URL || "https://santassecret.space").replace(/\/$/, "")}/icon/192" width="34" height="34" alt="" style="vertical-align:-7px;margin-right:8px;border-radius:8px;border:0" />Santa’s Secret Space</div>${inner}</div>
  <div style="max-width:540px;margin:12px auto 0;text-align:center;color:#9FC4B3;font-size:12px">${footer ? esc(footer) : lang === "nb" ? "Laget med kjærlighet, glitter og litt alvemagi" : "Made with love, tinsel and a little elf magic"}</div></div>`;
}
export const button = (url, label) => `<p style="margin:22px 0"><a href="${esc(url)}" style="background:#C0283C;color:#fff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;

// The wording of every email lives in lib/templates.js, and the super organizer can edit it.

export { sleep };
