// Each person's language, and each group's language for its question of the day and games.
// New optional columns and a log only; nothing existing changes.
//   users.lang       the person's own choice (a language from lib/lang.js); empty means "follow my phone"
//   users.lang_auto  the language their phone uses, as last reported
//   groups.lang      chosen by the group's admins; empty means "most members' language"
import { sql } from "@/lib/db";
import { validLang } from "@/lib/lang";

let ready;
export function ensureLang() {
  if (!ready) ready = (async () => {
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS lang text`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS lang_auto text`;
    await sql`ALTER TABLE groups ADD COLUMN IF NOT EXISTS lang text`;
    await sql`CREATE TABLE IF NOT EXISTS lang_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      group_id uuid,
      kind text NOT NULL,
      before text, after text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// The language someone gets emails, notifications and Claude's ideas in.
export const effective = u => (u && (validLang(u.lang) || validLang(u.lang_auto))) || "en";

export async function langRow(userId) {
  await ensureLang();
  return (await sql`SELECT lang, lang_auto FROM users WHERE id = ${userId}`)[0] || null;
}
export async function userLang(userId) {
  if (!userId) return "en";
  try { return effective(await langRow(userId)); } catch { return "en"; }
}
const byEmail = new Map();
export async function langOfEmail(email) {
  const e = String(email || "").toLowerCase();
  const hit = byEmail.get(e);
  if (hit && Date.now() - hit.at < 60000) return hit.lang;
  let lang = "en";
  try { await ensureLang(); lang = effective((await sql`SELECT lang, lang_auto FROM users WHERE email = ${e}`)[0]); } catch {}
  byEmail.set(e, { lang, at: Date.now() });
  return lang;
}

// The person's choice: "auto" (follow the phone) or a language. Logged when it changes.
export async function setChoice(userId, choice) {
  const next = choice === "auto" ? null : validLang(choice);
  if (choice !== "auto" && !next) throw new Error("Unknown language.");
  const r = await langRow(userId);
  const before = r ? r.lang || null : null;
  if (before === next) return next;
  await sql`UPDATE users SET lang = ${next} WHERE id = ${userId}`;
  await sql`INSERT INTO lang_log (user_id, kind, before, after) VALUES (${userId}, 'choice', ${before}, ${next})`;
  byEmail.clear();
  return next;
}
// The phone's language, as reported by the app. Logged when it changes.
export async function noteDetected(userId, detected) {
  const next = validLang(detected);
  if (!next) return;
  const r = await langRow(userId);
  const before = r ? r.lang_auto || null : null;
  if (before === next) return;
  await sql`UPDATE users SET lang_auto = ${next} WHERE id = ${userId}`;
  await sql`INSERT INTO lang_log (user_id, kind, before, after) VALUES (${userId}, 'phone', ${before}, ${next})`;
  byEmail.clear();
}

// A group's language: the admins' choice, or else the language most of its current members use (English on a tie).
export async function groupLang(groupId) {
  if (!groupId) return "en";
  try {
    await ensureLang();
    const g = (await sql`SELECT lang FROM groups WHERE id = ${groupId}`)[0];
    if (g && validLang(g.lang)) return g.lang;
    const rows = await sql`SELECT u.lang, u.lang_auto FROM group_members m JOIN users u ON u.id = m.user_id
                           WHERE m.group_id = ${groupId} AND m.left_at IS NULL`;
    // The language more than half the members use; otherwise English.
    const count = {};
    for (const r of rows) { const l = effective(r); count[l] = (count[l] || 0) + 1; }
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return top && top[0] !== "en" && top[1] * 2 > rows.length ? top[0] : "en";
  } catch { return "en"; }
}
export async function groupLangInfo(groupId) {
  await ensureLang();
  const g = (await sql`SELECT lang FROM groups WHERE id = ${groupId}`)[0];
  return { choice: g && validLang(g.lang) ? g.lang : "auto", lang: await groupLang(groupId) };
}
export async function setGroupLang(groupId, userId, choice) {
  const next = choice === "auto" ? null : validLang(choice);
  if (choice !== "auto" && !next) throw new Error("Unknown language.");
  await ensureLang();
  const g = (await sql`SELECT lang FROM groups WHERE id = ${groupId}`)[0];
  const before = g ? g.lang || null : null;
  if (before === next) return next;
  await sql`UPDATE groups SET lang = ${next} WHERE id = ${groupId}`;
  await sql`INSERT INTO lang_log (user_id, group_id, kind, before, after) VALUES (${userId}, ${groupId}, 'group', ${before}, ${next})`;
  return next;
}
