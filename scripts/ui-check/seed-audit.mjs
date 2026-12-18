// Run after e2e-daily.mjs: adds wishes, birthdays, a drawn Secret Santa in the group, an open one, and chats.
import fs from "node:fs";
const B = "http://localhost:3100", S = "http://127.0.0.1:5555";
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(cookie, path, body, method) { const r = await fetch(B + path, { method: method || (body !== undefined ? "POST" : "GET"), headers: { "content-type": "application/json", cookie: cookie || "" }, body: body !== undefined ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) }; }
const q = async (text, params = []) => (await fetch(S + "/q", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, params }) })).json();
const { gslug, sid, ck } = JSON.parse(fs.readFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/daily.json"));
const uid = {};
for (const [k, e] of Object.entries({ org: "super@test.com", a: "asha@test.com", b: "bala@test.com", c: "chitra@test.com" })) uid[k] = (await q("SELECT id FROM users WHERE email = $1", [e]))[0].id;

const prof = {
  a: { name: "Asha Rao", about: "Plant mum, weekend baker.", likes: "Monstera cuttings, dark chocolate, crime novels", dislikes: "Scented candles", interests: ["Gardening", "Baking", "Mystery books"] },
  b: { name: "Bala K", about: "Cricket on Sundays.", likes: "Filter coffee, vinyl", dislikes: "", interests: ["Cricket", "Music"] },
  c: { name: "Chitra M", about: "", likes: "Stationery!", dislikes: "Anything pink", interests: ["Journaling", "Travel"] }
};
for (const [k, p] of Object.entries(prof)) await call(ck[k], "/api/profile", p);
const wishes = {
  a: [["Ceramic plant pots, set of 3", "₹1,200", 3], ["The Thursday Murder Club box set", "₹1,450", 2], ["Linen apron", "₹899", 1]],
  b: [["Vinyl: Kind of Blue", "₹2,100", 3], ["Moka pot", "₹1,350", 2]],
  c: [["Dot-grid notebook A5", "₹650", 2], ["Fountain pen", "₹1,400", 3], ["Travel washi tape set", "₹399", 1]],
  org: [["Board game: Cascadia", "₹3,200", 3]]
};
for (const [k, list] of Object.entries(wishes)) for (const [title, price, priority] of list) await call(ck[k], "/api/wishlist", { title, price, priority, url: "https://www.amazon.in/s?k=" + encodeURIComponent(title) });
const bd = { org: [3, 14], a: [12, 11], b: [12, 19], c: [1, 6] };
for (const [k, [m, d]] of Object.entries(bd)) await q("INSERT INTO user_birthdays (user_id, month, day) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET month = $2, day = $3", [uid[k], m, d]).catch(e => console.log("bday", e));

// A drawn Secret Santa in the group.
const cr = (await call(ck.org, "/api/admin/contests", { name: "Rao Family Christmas 2026", budget: "₹1,500", exchangeOn: "2026-12-24" })).data;
await call(ck.org, `/api/groups/${gslug}`, { action: "addEvent", contestId: cr.id });
for (const k of ["org", "a", "b", "c"]) await call(ck[k], `/api/contests/${cr.slug}/join`, {});
await call(ck.org, `/api/admin/contests/${cr.id}`, { action: "lock" });
const say = async (k, t) => { await call(ck[k], `/api/contests/${cr.slug}/everyone`, { body: t }); await sleep(200); };
await say("org", "Names are drawn! 🎄 Exchange on the 24th at Mum's.");
await say("a", "Can't wait 🎁");
await say("c", "What time?");
await call(ck.a, `/api/contests/${cr.slug}/chat`, { side: "giftee", body: "Hi! Any colour you love?" });
await call(ck.b, `/api/contests/${cr.slug}/chat`, { side: "santa", body: "Thanks Santa, the vinyl would be perfect 😄" });
// An open one for the organizer panel.
const open = (await call(ck.org, "/api/admin/contests", { name: "Office Secret Santa", budget: "₹800" })).data;
await call(ck.org, `/api/contests/${open.slug}/join`, {});
await call(ck.a, `/api/contests/${open.slug}/join`, {});
// Group chat.
for (const [k, t] of [["org", "Who's hosting Christmas lunch this year?"], ["b", "We can! Bring dessert 🍰"], ["a", "I'll bake the plum cake"]]) { await call(ck[k], `/api/groups/${gslug}/chat`, { body: t }); await sleep(200); }
fs.writeFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/audit.json", JSON.stringify({ gslug, sid, ck, cslug: cr.slug, cid: cr.id, oslug: open.slug, oid: open.id }));
console.log("seeded", cr.slug, open.slug);
