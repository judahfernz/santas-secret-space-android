import { addInbox } from "./inbox";
import crypto from "crypto";
import webpush from "web-push";
import { sql } from "./db";
import { PUSH_NB } from "./push-nb";
import { nbVar } from "./templates-nb";
import { t as tr } from "./i18n";
import { userLang } from "./langstore";

// Phone and computer notifications (web push), for the site installed from the browser. No app store needed.
// The signing keys are derived from APP_SECRET, so there is no extra secret to store.
// A push goes out alongside the matching email (same moments, same throttles, same on/off switch on the Emails page).
const b64u = buf => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let keys;
export function vapidKeys() {
  if (keys) return keys;
  const secret = process.env.APP_SECRET;
  if (!secret) return null;
  const priv = crypto.createHmac("sha256", secret).update("santa-web-push-v1").digest();
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(priv);
  keys = { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(priv) };
  return keys;
}

let ready;
export function ensurePushTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS push_subscriptions (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE CASCADE,
      endpoint text UNIQUE NOT NULL,
      p256dh text NOT NULL,
      auth text NOT NULL,
      device text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      last_ok_at timestamptz,
      disabled_at timestamptz,
      fails int NOT NULL DEFAULT 0
    )`;
    await sql`CREATE TABLE IF NOT EXISTS push_log (
      id bigserial PRIMARY KEY,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      kind text NOT NULL,
      sent int NOT NULL DEFAULT 0,
      failed int NOT NULL DEFAULT 0,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// What shows on the lock screen. Kept short, and never names who someone is buying for ("Your person" instead).
// The super organizer can change the wording and picture (Organizer panel → Push notifications); a saved version wins.
// Each one goes out with the email of the same name, so the email's on/off switch covers it too.
export const PUSH = {
  drawn: { name: "Names drawn", title: "🎁 Names are drawn!", body: "Tap to see who you’re buying for in {{contest}}.", icon: "gift", vars: { contest: "Family Christmas 2026" } },
  ended: { name: "The big reveal", title: "🎉 The big reveal", body: "{{contest}} is over. See who was whose Secret Santa.", icon: "star", vars: { contest: "Family Christmas 2026" } },
  wish_changed: { name: "Wishlist updated", title: "🎁 Your person updated their wishlist", body: "See what’s new before you shop.", icon: "gift", vars: { contest: "Family Christmas 2026" } },
  chat_to_giftee: { name: "Chat: message from your Santa", title: "🤫 Message from your Secret Santa", body: "Tap to read and reply. They stay anonymous.", icon: "chat", vars: { contest: "Family Christmas 2026" } },
  chat_to_santa: { name: "Chat: your person replied", title: "💬 Your person replied", body: "Tap to open the chat.", icon: "chat", vars: { contest: "Family Christmas 2026" } },
  gift_picked: { name: "Gift picked", title: "✨ Your Secret Santa picked your gift", body: "No peeking!", icon: "star", vars: { contest: "Family Christmas 2026" } },
  gift_bought: { name: "Gift bought", title: "🎁 Your gift is bought!", body: "It’s wrapped and waiting.", icon: "gift", vars: { contest: "Family Christmas 2026" } },
  hint_request: { name: "Your Santa asked for a hint", title: "🎁 Your Secret Santa wants a hint", body: "Add a few wishes, or let the elf suggest some.", icon: "bell", vars: { contest: "Family Christmas 2026" } },
  nudge_wishlist: { name: "Reminder: add a wishlist", title: "🎁 Your Santa needs a hint", body: "Your wishlist is empty. Add two or three things.", icon: "bell", vars: { who: "Rahul", contest: "Family Christmas 2026" } },
  nudge_unseen: { name: "Reminder: see your person", title: "🤫 Your person is waiting", body: "Names are drawn. Tap to see who you’re buying for.", icon: "bell", vars: { who: "Rahul", contest: "Family Christmas 2026" } },
  group_event: { name: "New Secret Santa in a group", title: "🎁 {{contest}} has started", body: "{{group}}: are you in? Join in one tap.", icon: "tree", vars: { admin: "Judah", group: "The Fernandes Family", contest: "Family Christmas 2026", budget: "₹1,500" } },
  game_chat: { name: "Game chat: new messages", title: "💬 {{game}} · {{group}}", body: "{{who}}: {{preview}}", icon: "game", vars: { who: "Meera", game: "Card table", group: "The Fernandes Family", preview: "Nice hand! 👏" } },
  group_chat: { name: "Group chat: new messages", title: "💬 {{group}}", body: "{{who}}: {{preview}}", icon: "chat", vars: { who: "Meera", group: "The Fernandes Family", preview: "Who’s bringing dessert?" } },
  birthday_member: { name: "Birthday coming up", title: "🎂 {{person}}’s birthday is {{days}}", body: "See their wishlist.", icon: "cake", vars: { person: "Priya", fullname: "Priya D’Souza", group: "The Fernandes Family", when: "9 December", days: "in 8 days" } },
  birthday_relative: { name: "Birthday coming up (relative)", title: "🎂 {{person}}’s birthday is {{days}}", body: "Time to plan something nice.", icon: "cake", vars: { person: "Grandma", fullname: "Grandma Lily", group: "The Fernandes Family", when: "18 December", days: "in 5 days" } },
  // Daily engagement. {{title}} and {{line}} are written fresh each time from a set of variations that fit the moment
  // (a streak, how many of the family have played, the last door), so reminders never read the same two days running.
  game_reminder: { name: "Game reminder (evening)", title: "{{title}}", body: "{{line}}", icon: "star", vars: { title: "🎄 Door 5 is still open", line: "Your 4-day streak is waiting. Two minutes, tops.", game: "Advent calendar", group: "The Fernandes Family", day: "5" } },
  family_help: { name: "Family: chip-ins, gift ideas and suggested dates", title: "{{title}}", body: "{{line}}", icon: "gift", vars: { title: "🤝 Chip in for Mum?", line: "Asha wants to go in on “A cosy blanket”. Tap to join.", group: "Fernandez family" } },
  hunt: { name: "Treasure hunts: start, photos to check, clues approved", title: "{{title}}", body: "{{line}}", icon: "game", vars: { title: "✅ Clue 3 approved", line: "Your next clue is waiting.", group: "Fernandez family" } },
  group_request: { name: "Asking to join a group, and the answer", title: "{{title}}", body: "{{line}}", icon: "bell", vars: { title: "🙋 Ravi asks to join Fernandez family", line: "Tap to let them in.", who: "Ravi", group: "Fernandez family" } },
  game_nudge: { name: "Nudge from family (games)", title: "{{title}}", body: "{{line}}", icon: "bell", vars: { title: "👋 Meera nudged you", line: "Today’s Mini Sudoku is waiting in Advent calendar.", who: "Meera", game: "Advent calendar" } },
  group_moved: { name: "Moved to another group", title: "{{title}}", body: "{{line}}", icon: "tree", vars: { title: "You’re now in The Fernandes Family", line: "Judah moved you from Fernandes Cousins to The Fernandes Family." } },
  question_reminder: { name: "Question of the day reminder", title: "{{title}}", body: "{{line}}", icon: "chat", vars: { title: "💬 3 of the family answered today", line: "“What’s a smell that takes you straight back to childhood?” Answer to see theirs.", group: "The Fernandes Family" } },
  anniversary: { name: "Anniversary coming up", title: "💍 {{couple}}’s anniversary is {{days}}", body: "{{group}}: time to plan something nice.", icon: "star", vars: { couple: "Priya & Rahul", group: "The Fernandes Family", when: "14 December", days: "in 9 days" } },
  family_digest: { name: "Sunday family digest", title: "☀️ Your week in {{group}}", body: "{{headline}}", icon: "tree", vars: { name: "Priya", group: "The Fernandes Family", headline: "Meera won 3 days, 2 new wishes, and Rahul’s birthday is next week.", summary: "" } },
  goal_reminder: { name: "New Year goals: set, check in, recap", title: "{{title}}", body: "{{line}}", icon: "star", vars: { title: "🎯 April check-in", line: "The Fernandes Family: how are your goals going? On track, struggling or done?", group: "The Fernandes Family" } },
  idea_reminder: { name: "Your gift ideas (private)", title: "💡 Your gift ideas for {{person}}", body: "Their {{occasion}} is {{days}}. You saved {{count}}.", icon: "gift", vars: { person: "Mum", occasion: "birthday", days: "in 7 days", count: "2 ideas", ideas: "" } }
};
export const PUSH_KINDS = Object.keys(PUSH);
export const PUSH_ICONS = { app: "The app icon", gift: "Gift", tree: "Christmas tree", bell: "Bell", chat: "Chat bubble", cake: "Birthday cake", star: "Star", santa: "Santa hat" };
export const PUSH_LIMITS = { title: 80, body: 180 };
export const fillPush = (s, v) => String(s || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (v[k] == null ? "" : String(v[k]))).replace(/\s+/g, " ").trim();

let pready;
export function ensurePushTemplateTables() {
  if (!pready) pready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS push_templates (
      kind text PRIMARY KEY,
      title text, body text, icon text,
      updated_by text,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS push_template_log (
      id bigserial PRIMARY KEY,
      kind text NOT NULL,
      action text NOT NULL,
      title text, body text, icon text,
      by_email text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { pready = null; throw e; });
  return pready;
}
let pcache = null, pcacheAt = 0;
export async function pushOverrides(fresh = false) {
  if (!fresh && pcache && Date.now() - pcacheAt < 30000) return pcache;
  await ensurePushTemplateTables();
  pcache = Object.fromEntries((await sql`SELECT * FROM push_templates`).map(r => [r.kind, r]));
  pcacheAt = Date.now();
  return pcache;
}
export const dropPushCache = () => { pcache = null; };
// The wording and picture in use for one push: the saved version where there is one, otherwise the default.
export function currentPush(kind, o) {
  const d = PUSH[kind], r = (o && o[kind]) || {};
  return { title: r.title != null ? r.title : d.title, body: r.body != null ? r.body : d.body, icon: r.icon && PUSH_ICONS[r.icon] ? r.icon : d.icon,
    custom: !!(o && o[kind] && (r.title != null || r.body != null || r.icon != null)) };
}
export const iconUrl = icon => icon === "app" || !PUSH_ICONS[icon] ? "/icon/192" : `/push-icon/${icon}`;
// lang "nb": the Norwegian wording (lib/push-nb.js) with Norwegian fill-ins, keeping the picture in use.
let textNowFn = null;
async function loadLang(lang) {
  if (!lang || lang === "en" || lang === "nb") return;
  try { const A = await import("./i18n/auto"); await A.loadTexts(lang); textNowFn = A.textNow; } catch (e) { console.error("push lang", e); }
}
// Which group or Secret Santa a notification is about (13 Dec 2026): people in several groups couldn't tell which one
// was waiting. If neither the title nor the text already names it, the text starts with "<group>: ".
function withPlace(r, vars) {
  const place = String((vars && (vars.group || vars.contest)) || "").trim();
  if (!place || !r) return r;
  const has = x => String(x || "").toLowerCase().includes(place.toLowerCase());
  if (has(r.title) || has(r.body)) return r;
  const b = String(r.body || ""), low = /^[A-Z][a-z’']/.test(b) && !/^I\b/.test(b) ? b[0].toLowerCase() + b.slice(1) : b;
  return { ...r, body: (b ? `${place}: ${low}` : place).slice(0, 240) };
}
export function renderPush(kind, vars, o, lang = "en") {
  return withPlace(renderPushText(kind, vars, o, lang), vars);
}
function renderPushText(kind, vars, o, lang = "en") {
  if (lang === "nb" && PUSH_NB[kind]) {
    const icon = currentPush(kind, o).icon;
    const v = Object.fromEntries(Object.entries(vars || {}).map(([k, x]) => [k, ["who", "person", "fullname", "couple", "group", "contest", "preview", "title", "line"].includes(k) ? x : nbVar(x, tr)]));
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    return { title: cap(fillPush(PUSH_NB[kind].title, v)).slice(0, 120), body: cap(fillPush(PUSH_NB[kind].body, v)).slice(0, 240), icon: iconUrl(icon) };
  }
  const c = currentPush(kind, o);
  // The other languages: Claude's saved translation (loaded beforehand by pushForEmail/pushTo), else English.
  if (lang !== "en" && textNowFn) {
    const tt = textNowFn(lang, c.title), tb = textNowFn(lang, c.body);
    if (tt && (tb || !c.body)) return { title: fillPush(tt, vars).slice(0, 120), body: fillPush(tb || "", vars).slice(0, 240), icon: iconUrl(c.icon) };
  }
  return { title: fillPush(c.title, vars).slice(0, 120) || fillPush(PUSH[kind].title, vars), body: fillPush(c.body, vars).slice(0, 240), icon: iconUrl(c.icon) };
}

const pathOf = url => { try { const u = new URL(url); return u.pathname + u.search + u.hash; } catch { return "/go"; } };

async function deliver(userId, kind, payload) {
  const k = vapidKeys();
  if (!k) return { sent: 0, failed: 0 };
  await ensurePushTables();
  const subs = await sql`SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ${userId} AND disabled_at IS NULL`;
  if (!subs.length) return { sent: 0, failed: 0 };
  const subject = "mailto:" + (String(process.env.ADMIN_EMAIL || "").split(",")[0].trim() || "santa@santassecret.space");
  let sent = 0, failed = 0;
  await Promise.all(subs.map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload),
        { vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 86400, timeout: 6000 });
      sent++;
      await sql`UPDATE push_subscriptions SET last_ok_at = now(), fails = 0 WHERE id = ${s.id}`;
    } catch (e) {
      failed++;
      const gone = e && (e.statusCode === 404 || e.statusCode === 410);
      // A phone that uninstalled the app or turned notifications off: stop sending to it (kept on record).
      await sql`UPDATE push_subscriptions SET fails = fails + 1, disabled_at = CASE WHEN ${gone} OR fails >= 4 THEN now() ELSE disabled_at END WHERE id = ${s.id}`;
    }
  }));
  await sql`INSERT INTO push_log (user_id, kind, sent, failed) VALUES (${userId}, ${kind}, ${sent}, ${failed})`.catch(() => {});
  return { sent, failed };
}

// Called next to an email: { key, vars, url } from the email template. Silently does nothing for emails without a push.
export async function pushForEmail(email, { key, vars, url }, lang = "en", skipped = false) {
  if (!PUSH[key] || !email) return;
  const u = (await sql`SELECT id FROM users WHERE email = ${String(email).toLowerCase()}`)[0];
  if (!u) return;
  let o = {};
  try { o = await pushOverrides(); } catch {}
  await loadLang(lang);
  const { title, body, icon } = renderPush(key, vars || {}, o, lang);
  await addInbox(u.id, { kind: key, title, body, icon, url: pathOf(url), emailSkipped: !!skipped });
  return deliver(u.id, key, { title, body, icon, url: pathOf(url), tag: key });
}

// A push to one person, without an email: game reminders, nudges and question reminders.
// Follows the person's Updates switch. Returns null when they have it off.
// Always kept in the in-app inbox (the bell), even with Updates off: the bell is quiet and only shows in the app.
export async function pushTo(userId, kind, vars, url) {
  const u = (await sql`SELECT id, notify FROM users WHERE id = ${userId}`)[0];
  if (!u || !PUSH[kind]) return null;
  let o = {};
  try { o = await pushOverrides(); } catch {}
  const lang = await userLang(u.id);
  await loadLang(lang);
  const { title, body, icon } = renderPush(kind, vars || {}, o, lang);
  await addInbox(u.id, { kind, title, body, icon, url: pathOf(url) });
  if (!u.notify) return null;
  return deliver(u.id, kind, { title, body, icon, url: pathOf(url), tag: kind });
}
// Who can get a push at all (any phone with notifications on), so reminders aren't worked out for nobody.
export async function pushable(userIds) {
  if (!userIds.length) return new Set();
  await ensurePushTables();
  return new Set((await sql`SELECT DISTINCT user_id FROM push_subscriptions WHERE user_id = ANY(${userIds}) AND disabled_at IS NULL`).map(r => String(r.user_id)));
}

// A sample of one push, sent to the super organizer's own devices from the Push notifications page.
export async function samplePush(userId, kind, draft) {
  const o = draft ? { [kind]: draft } : await pushOverrides(true);
  const { title, body, icon } = renderPush(kind, PUSH[kind].vars, o);
  return deliver(userId, "sample:" + kind, { title, body, icon, url: "/organizer/push", tag: "sample-" + kind });
}

export async function testPush(userId) {
  return deliver(userId, "test", { title: "🎄 Notifications are on!", body: "This is how Santa’s Secret Space will tap you on the shoulder.", url: "/go", tag: "test" });
}
