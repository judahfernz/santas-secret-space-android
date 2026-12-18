import { sql } from "./db";
import { wrap, button, esc } from "./email";
import { NB, NB_LABELS, nbVar } from "./templates-nb";
import { t as tr } from "./i18n";

// Every email the site sends, with its default wording. The super organizer can change the wording
// (Organizer panel → Emails). A saved version wins over the default here; "Reset" goes back to it.
// {{name}}-style fill-ins are replaced when the email is sent. A paragraph whose fill-ins come out
// empty is left out (so "Budget: {{budget}}." disappears when there is no budget). **text** is bold.
const OFF = "You can turn these emails off in “My wishlist” on the site.";

export const GROUPS = [["signin", "Signing in"], ["draw", "The draw"], ["activity", "Wishlists, chat and gifts"], ["reminders", "Organizer reminders"], ["groups", "Groups and birthdays"], ["family", "Family life, all year"]];

export const TEMPLATES = {
  login: {
    group: "signin", name: "Sign-in code", when: "Someone signs in or joins a Secret Santa.", who: "The person signing in.", often: "Each time they ask. At most once every 30 seconds.",
    block: "code", vars: { code: "482913" },
    d: { subject: "🎄 {{code}} is your Santa’s Secret Space code", heading: "", body: "Ho ho ho! Here’s your code to confirm your email:", button: "Confirm my email",
      after: "Type it on the page you came from, or tap the button on the same device. The code and link work once and expire in 30 minutes. If you didn’t ask for this, you can ignore this email." },
    note: "The code is always shown in a big box under the text, whatever the wording says."
  },
  drawn: {
    group: "draw", name: "Your person (names drawn)", when: "Names are drawn: by the organizer, on the draw date, or in a redraw.", who: "Everyone in the draw. Each person gets only their own match.", often: "Once per draw.",
    block: "match", afterBig: true, vars: { name: "Priya", recipient: "Aunty Meera", contest: "Family Christmas 2026", budget: "₹1,500", date: "24 Dec 2026" },
    d: { subject: "🎁 Secret Santa: you’re buying for {{recipient}}!", heading: "", body: "Hi {{name}},\n\nThe roster for **{{contest}}** is locked. You are the Secret Santa for:", button: "See their wishlist & gift ideas", after: "Shh! Keep it a secret. 🤫" },
    note: "Their person’s name is shown big under the text, with the budget, exchange date and house rules under the button."
  },
  ended: {
    group: "draw", name: "The big reveal (ended)", when: "The organizer ends the Secret Santa.", who: "Everyone who was in the draw.", often: "Once, when it ends.",
    block: "results", afterBig: true, vars: { name: "Priya", contest: "Family Christmas 2026" },
    d: { subject: "🎉 The big reveal: {{contest}}", heading: "", body: "Hi {{name}},\n\n**{{contest}}** is over. Here’s who was whose Secret Santa:", button: "See it on Santa’s Secret Space", after: "Thanks for playing, and merry Christmas! 🎄" },
    note: "The full list of who bought for whom is added under the text."
  },
  wish_changed: {
    group: "activity", name: "Wishlist updated", optional: true, when: "Someone changes their wishlist or likes after the draw.", who: "Their Secret Santa.", often: "At most every 3 hours per person.",
    vars: { who: "Meera", contest: "Family Christmas 2026" },
    d: { subject: "🎁 {{who}} updated their wishlist", heading: "{{who}} updated their wishlist", body: "Good news for your Secret Santa shopping in “{{contest}}”: {{who}} has changed their wishlist or likes.", button: "See what’s new", after: OFF }
  },
  chat_to_giftee: {
    group: "activity", name: "Chat: message from your Santa", optional: true, when: "A Santa sends their person a chat message.", who: "The person receiving the gift.", often: "At most every 30 minutes per chat.",
    vars: { contest: "Family Christmas 2026" },
    d: { subject: "🤫 Your Secret Santa sent you a message", heading: "You have a message from your Secret Santa", body: "Someone in “{{contest}}” has a question for you. They stay anonymous, of course.", button: "Read and reply", after: OFF }
  },
  chat_to_santa: {
    group: "activity", name: "Chat: your person replied", optional: true, when: "Someone replies to their Secret Santa in the chat.", who: "Their Secret Santa.", often: "At most every 30 minutes per chat.",
    vars: { who: "Meera", contest: "Family Christmas 2026" },
    d: { subject: "💬 {{who}} replied in Secret Santa Chat", heading: "{{who}} replied to you", body: "{{who}} answered your message in “{{contest}}”.", button: "Open the chat", after: OFF }
  },
  gift_picked: {
    group: "activity", name: "Gift picked", optional: true, when: "A Santa marks the gift as picked.", who: "The person receiving the gift (never told who or what).", often: "When the status changes.",
    vars: { contest: "Family Christmas 2026" },
    d: { subject: "✨ Your Secret Santa has picked your gift", heading: "Your Secret Santa has an idea", body: "Your Secret Santa in “{{contest}}” has chosen what to get you.", button: "Open Secret Santa", after: OFF }
  },
  gift_bought: {
    group: "activity", name: "Gift bought", optional: true, when: "A Santa marks the gift as bought.", who: "The person receiving the gift (never told who or what).", often: "When the status changes.",
    vars: { contest: "Family Christmas 2026" },
    d: { subject: "🎁 Your Secret Santa has bought your gift!", heading: "Your gift is wrapped and waiting", body: "Your Secret Santa in “{{contest}}” has bought your gift. No peeking until the exchange!", button: "Open Secret Santa", after: OFF }
  },
  hint_request: {
    group: "activity", name: "Your Santa asked for a hint", optional: true, when: "A Santa taps “Ask for a hint” because their person’s wishlist is empty.", who: "The person receiving the gift (never told who asked).", often: "At most every 3 days per person, only while their list is empty.",
    vars: { contest: "Family Christmas 2026" },
    d: { subject: "🎁 Your Secret Santa would love a hint", heading: "Your Secret Santa needs a hint", body: "Your Secret Santa in “{{contest}}” is shopping for you, but your wishlist is empty.\n\nAdd two or three things you’d love. Not sure what to ask for? Tap **Help me build my list** and Santa’s elf will suggest some.", button: "Add a few wishes", after: OFF }
  },
  nudge_wishlist: {
    group: "reminders", name: "Reminder: add a wishlist", when: "An organizer taps “Remind” for empty wishlists.", who: "People in that Secret Santa with no wishlist.", often: "At most every 12 hours per Secret Santa.",
    vars: { who: "Rahul", contest: "Family Christmas 2026" },
    d: { subject: "🎁 Help your Secret Santa, {{who}}", heading: "Your Secret Santa needs a hint", body: "Your wishlist for “{{contest}}” is empty. Add two or three things you’d love, so your Santa doesn’t have to guess.", button: "Add a few wishes", after: OFF }
  },
  nudge_unseen: {
    group: "reminders", name: "Reminder: see your person", when: "An organizer taps “Remind” for people who haven’t opened their match.", who: "People who haven’t looked since the draw.", often: "At most every 12 hours per Secret Santa.",
    vars: { who: "Rahul", contest: "Family Christmas 2026" },
    d: { subject: "🤫 Have you seen who you’re buying for, {{who}}?", heading: "Your person is waiting", body: "Names were drawn for “{{contest}}”, and you haven’t looked yet. Reveal who you’re buying for and see their wishlist.", button: "Reveal my person", after: OFF }
  },
  group_invite: {
    group: "groups", name: "Group invite", when: "A group admin invites someone by email.", who: "The person invited. The link only works for that email.", often: "Each time they’re invited.",
    vars: { inviter: "Judah", group: "The Fernandes Family" },
    d: { subject: "🎄 {{inviter}} invited you to {{group}}", heading: "Join {{group}}", body: "{{inviter}} invited you to their Secret Santa group.\n\nOnce you’re in, you’ll hear about every Secret Santa the group runs, and see everyone’s wishlists and birthdays.\n\nThis link is just for you.", button: "Join the group", after: OFF }
  },
  group_event: {
    group: "groups", name: "New Secret Santa in a group", when: "A group admin starts or adds a Secret Santa.", who: "Group members who haven’t joined it yet.", often: "Once per Secret Santa.",
    vars: { admin: "Judah", group: "The Fernandes Family", contest: "Family Christmas 2026", budget: "₹1,500" },
    d: { subject: "🎁 {{contest}} has started. Are you in?", heading: "{{contest}} is on!", body: "{{admin}} started a new Secret Santa in {{group}}.\n\nBudget: {{budget}}.\n\nTap below and join in one tap.", button: "I’m in", after: OFF }
  },
  group_chat: {
    group: "groups", name: "Group chat: new messages", optional: true, when: "Someone writes in a group’s chat.", who: "Everyone else in the group who has updates turned on.", often: "At most every 30 minutes per person, per group.",
    vars: { who: "Meera", group: "The Fernandes Family", preview: "Who’s bringing dessert this year?" },
    d: { subject: "💬 {{who}} wrote in {{group}}", heading: "New messages in {{group}}", body: "**{{who}}**: “{{preview}}”", button: "Open the group chat", after: OFF }
  },
  game_call: {
    group: "groups", name: "Live Tombola: come and play", when: "A Live Tombola opens for tickets, and whenever its caller taps Notify everyone.", who: "Everyone else in the group who has updates turned on.", often: "When the game opens, then only when the caller taps Notify everyone (at most every 3 minutes).",
    vars: { caller: "Judah", group: "The Fernandes Family", game: "Christmas Eve Tombola", tickets: "6" },
    d: { subject: "🎱 {{game}}: get your tickets", heading: "{{caller}} is calling {{game}}", body: "Live Tombola is on in **{{group}}**.\n\nTap below to open the game, take up to {{tickets}} free tickets and get ready for the first ball.", button: "Open the game", after: OFF }
  },
  birthday_member: {
    group: "groups", name: "Birthday coming up", optional: true, when: "A member’s birthday is 1 to 14 days away (daily check).", who: "Everyone else in their groups.", often: "Once a year per person, per group.",
    vars: { person: "Priya", fullname: "Priya D’Souza", group: "The Fernandes Family", when: "9 December", days: "in 8 days" },
    d: { subject: "🎂 {{person}}’s birthday is on {{when}}", heading: "{{person}}’s birthday is coming up", body: "{{fullname}} from {{group}} has a birthday on {{when}}, {{days}}.\n\nTheir wishlist is one tap away.", button: "See {{person}}’s wishlist", after: OFF }
  },
  birthday_relative: {
    group: "groups", name: "Birthday coming up (relative not on the app)", optional: true, when: "A relative added to the family tree has a birthday 1 to 14 days away.", who: "Everyone in that group.", often: "Once a year per person.",
    vars: { person: "Grandma", fullname: "Grandma Lily", group: "The Fernandes Family", when: "18 December", days: "in 5 days" },
    d: { subject: "🎂 {{person}}’s birthday is on {{when}}", heading: "{{person}}’s birthday is coming up", body: "{{fullname}} from {{group}} has a birthday on {{when}}, {{days}}.\n\nTime to plan something nice.", button: "Open the family calendar", after: OFF }
  },
  anniversary: {
    group: "family", name: "Anniversary coming up", optional: true, when: "A couple married in a family tree has an anniversary 1 to 14 days away (daily check).", who: "Everyone else in that group.", often: "Once a year per couple, per group.",
    vars: { couple: "Priya & Rahul", group: "The Fernandes Family", when: "14 December", days: "in 9 days" },
    d: { subject: "💍 {{couple}}’s anniversary is on {{when}}", heading: "An anniversary is coming up", body: "{{couple}} from {{group}} celebrate their anniversary on {{when}}, {{days}}.\n\nA card, a call or a little surprise goes a long way.", button: "Open {{group}}", after: OFF }
  },
  family_digest: {
    group: "family", name: "Sunday family digest", optional: true, when: "Sunday morning, where each person lives, when something happened in the group that week.", who: "Every member with updates on.", often: "Once a week per group. Skipped on quiet weeks.",
    vars: { name: "Priya", group: "The Fernandes Family", headline: "Meera won 3 days, 2 new wishes, and Rahul’s birthday is next week.", summary: "🏆 Meera won 3 days in Advent calendar\n🎁 Rahul and Asha added new wishes\n🎂 Rahul’s birthday is on 12 December" },
    d: { subject: "☀️ Your week in {{group}}", heading: "Your week in {{group}}", body: "Hi {{name}}, here’s what happened this week:\n\n{{summary}}", button: "Open {{group}}", after: OFF },
    note: "The summary is put together each week from the group’s games, answers, new wishes and the celebrations coming up."
  },
  idea_reminder: {
    group: "family", name: "Your gift ideas (private)", optional: true, when: "7 days before the birthday or anniversary of someone you saved gift ideas for.", who: "Only the person who saved the ideas.", often: "Once a year per person you saved ideas for.",
    vars: { person: "Mum", occasion: "birthday", days: "in 7 days", count: "2 ideas", ideas: "• The blue scarf from the market\n• That cookbook she mentioned" },
    d: { subject: "💡 Your gift ideas for {{person}}", heading: "{{person}}’s {{occasion}} is {{days}}", body: "You saved {{count}} for {{person}}. Only you can see them:\n\n{{ideas}}", button: "See {{person}}’s wishlist too", after: OFF }
  }
};

export const FIELDS = ["subject", "heading", "body", "button", "after"];
const LIMITS = { subject: 150, heading: 150, body: 3000, button: 60, after: 600 };

let ready;
export function ensureTemplateTables() {
  if (!ready) ready = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS email_templates (
      key text PRIMARY KEY,
      subject text, heading text, body text, button text, after text,
      enabled boolean NOT NULL DEFAULT true,
      updated_by text,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS email_template_log (
      id bigserial PRIMARY KEY,
      key text NOT NULL,
      action text NOT NULL,
      subject text, heading text, body text, button text, after text,
      enabled boolean,
      by_email text,
      at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// Saved versions, cached briefly so sending many emails doesn't query each time.
let cache = null, cacheAt = 0;
export async function overrides(fresh = false) {
  if (!fresh && cache && Date.now() - cacheAt < 30000) return cache;
  await ensureTemplateTables();
  const rows = await sql`SELECT * FROM email_templates`;
  cache = Object.fromEntries(rows.map(r => [r.key, r]));
  cacheAt = Date.now();
  return cache;
}
export const dropCache = () => { cache = null; };

// The wording in use for one email: the saved version where there is one, otherwise the default.
export function current(key, o) {
  const t = TEMPLATES[key], row = o && o[key];
  const f = {};
  for (const k of FIELDS) f[k] = row && row[k] != null ? row[k] : t.d[k];
  return { fields: f, enabled: row ? row.enabled !== false : true, custom: !!row && FIELDS.some(k => row[k] != null) };
}

const fill = (s, v) => String(s || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (v[k] == null ? "" : String(v[k])));
const paras = (s, v) => String(s || "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  .filter(p => [...p.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].every(m => v[m[1]] != null && String(v[m[1]]).trim() !== ""))
  .map(p => fill(p, v));
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
const plain = s => s.replace(/\*\*(.+?)\*\*/g, "$1");

// Placeholders used in the wording that this email doesn't know about.
export function unknownVars(key, f) {
  const known = new Set(Object.keys(TEMPLATES[key].vars));
  const bad = new Set();
  for (const k of FIELDS) for (const m of String(f[k] || "").matchAll(/\{\{\s*(\w+)\s*\}\}/g)) if (!known.has(m[1])) bad.add(m[1]);
  return [...bad];
}

export function validate(key, f) {
  if (!TEMPLATES[key]) return "Unknown email.";
  for (const k of FIELDS) if (String(f[k] || "").length > LIMITS[k]) return `The ${k} is too long (up to ${LIMITS[k]} characters).`;
  if (!String(f.subject || "").trim()) return "The subject can’t be empty.";
  if (!String(f.button || "").trim()) return "The button needs a label.";
  if (!String(f.body || "").trim() && !String(f.heading || "").trim()) return "Add a heading or some text.";
  const bad = unknownVars(key, f);
  if (bad.length) return `This email doesn’t know ${bad.map(b => `{{${b}}}`).join(", ")}. Use only the fill-ins listed.`;
  return null;
}

// Builds the email (subject, plain text and HTML). "extra" carries the fixed parts: the code, the match details, the results list.
// lang "nb": the Norwegian wording (lib/templates-nb.js) and Norwegian fixed parts, whatever "f" says.
export function build(key, f, vars, url, extra = {}, lang = "en") {
  const t = TEMPLATES[key];
  const nb = lang === "nb" && !!NB[key];
  if (nb) f = NB[key];
  const L = nb ? NB_LABELS : { budget: "Budget", exchange: "Gift exchange", rules: "House rules", santa: "Santa", boughtFor: "Bought for", code: "Your code is", open: "Open Santa’s Secret Space" };
  const v = nb ? Object.fromEntries(Object.entries(vars || {}).map(([k, x]) => [k, ["code", "recipient", "name", "who", "inviter", "admin", "person", "fullname", "couple", "group", "contest", "preview"].includes(k) ? x : nbVar(x, tr)])) : { ...vars };
  if (nb && v.name === "there") v.name = "der";
  if (nb && v.admin === "Your group admin") v.admin = "Gruppeadministratoren";
  const subject = plain(fill(f.subject, v)).replace(/\s+/g, " ").trim();
  const heading = plain(fill(f.heading, v)).trim();
  const body = paras(f.body, v), after = paras(f.after, v);
  const label = plain(fill(f.button, v)).trim() || L.open;
  let blockHtml = "", blockText = [], tailHtml = "", tailText = [];
  if (t.block === "code") {
    blockHtml = `<div style="font-family:'Courier New',monospace;font-size:34px;font-weight:bold;letter-spacing:10px;color:#1F5A44;background:#F2EBDD;border-radius:12px;padding:14px 10px;text-align:center;margin:8px 0 4px">${esc(v.code)}</div>`;
    blockText = [`${L.code} ${v.code}`];
  } else if (t.block === "match") {
    blockHtml = `<div style="font-family:Georgia,serif;font-size:34px;font-weight:bold;color:#1F5A44;margin:10px 0 4px">🎁 ${esc(v.recipient)}</div>`;
    blockText = [String(v.recipient)];
    const facts = [];
    if (v.budget) facts.push([L.budget, v.budget]);
    if (v.date) facts.push([L.exchange, nb ? nbVar(v.date, tr) : v.date]);
    tailHtml = facts.map(([k, x]) => `<p style="margin:4px 0"><b>${esc(k)}:</b> ${esc(x)}</p>`).join("")
      + (extra.rules ? `<p style="margin-top:16px"><b>${esc(L.rules)}</b></p><p style="white-space:pre-wrap">${esc(extra.rules)}</p>` : "");
    tailText = [...facts.map(([k, x]) => `${k}: ${x}`), ...(extra.rules ? ["", `${L.rules}:`, extra.rules] : [])];
  } else if (t.block === "results") {
    const pairs = extra.pairs || [];
    blockHtml = `<table style="border-collapse:collapse;width:100%;margin:10px 0;font-size:15px"><tr><th style="text-align:left;padding:6px 8px;color:#5E6B64;font-size:12px">${esc(L.santa)}</th><th></th><th style="text-align:left;padding:6px 8px;color:#5E6B64;font-size:12px">${esc(L.boughtFor)}</th></tr>${pairs.map(p => `<tr><td style="padding:6px 8px;border-bottom:1px solid #E6DCCB"><b>${esc(p.giver)}</b></td><td style="padding:6px 4px;border-bottom:1px solid #E6DCCB;color:#C0283C">🎁 →</td><td style="padding:6px 8px;border-bottom:1px solid #E6DCCB">${esc(p.receiver)}</td></tr>`).join("")}</table>`;
    blockText = pairs.map(p => `${p.giver} → ${p.receiver}`);
  }
  const afterHtml = after.map(p => t.afterBig ? `<p style="margin-top:20px">${rich(p)}</p>` : `<p style="color:#5E6B64;font-size:12px">${rich(p)}</p>`).join("");
  const html = wrap(`${heading ? `<p style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#1F5A44;margin:0 0 10px">${esc(heading)}</p>` : ""}
    ${body.map(p => `<p>${rich(p)}</p>`).join("")}${blockHtml}${button(url, label)}${tailHtml}${afterHtml}`, nb ? "nb" : "en");
  const text = [...(heading ? [heading, ""] : []), ...body.map(plain).flatMap(p => [p, ""]), ...(blockText.length ? [...blockText, ""] : []),
    `${label}: ${url}`, ...(tailText.length ? ["", ...tailText] : []), ...(after.length ? ["", ...after.map(plain)] : [])].join("\n");
  return { subject, text, html };
}

// The email to send, in the current wording. Returns null when the super organizer has turned this (optional) email off.
export async function tmail(key, vars, url, extra) {
  let o = {};
  try { o = await overrides(); } catch {}
  const c = current(key, o);
  if (TEMPLATES[key].optional && !c.enabled) return null;
  // _extra lets sendEmail build the same email again in the reader's language (see lib/email.js).
  return { ...build(key, c.fields, vars, url, extra), _push: { key, vars, url }, _extra: extra || {} };
}
