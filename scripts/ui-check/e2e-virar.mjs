// Virar (27 Dec 2026): plays whole games through the API with 3 to 10 people. Run after restart.sh.
import fs from "node:fs";
import { deckFor, scoreFor, trumpPicker } from "../../lib/virarRules.js";
const B = "http://localhost:3100", S = "http://127.0.0.1:5555", W = process.env.UI_WORK || "/tmp/ui-check";
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + m); };
async function call(cookie, path, body) {
  const r = await fetch(B + path, { method: body !== undefined ? "POST" : "GET", headers: { "content-type": "application/json", cookie: cookie || "" }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const q = async (text, params = []) => (await fetch(S + "/q", { method: "POST", body: JSON.stringify({ text, params }) })).json();
async function login(email) {
  const emails = async () => (await fetch(S + "/emails")).json();
  const n = (await emails()).length;
  await call("", "/api/auth/request", { email, next: "/" });
  const code = JSON.stringify((await emails()).slice(n).find(e => JSON.stringify(e).includes(email))).match(/\b(\d{6})\b/)[1];
  const r = await fetch(B + "/api/auth/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }) });
  return (r.headers.get("set-cookie") || "").split(";")[0];
}
const { gslug } = JSON.parse(fs.readFileSync(W + "/audit.json"));
const gid = (await q("SELECT id FROM groups WHERE slug = $1", [gslug]))[0].id;
const people = [];
for (const name of ["Donald", "Rohan", "Tanya", "Letty", "Colin", "Judah", "Maya", "Ivan", "Sara", "Leo", "Outsider"]) {
  const email = `vr-${name.toLowerCase()}@test.com`, ck = await login(email);
  await call(ck, "/api/profile", { name, nameOnly: true });
  const id = (await q("SELECT id FROM users WHERE email = $1", [email]))[0].id;
  if (name !== "Outsider") await q("INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [gid, id]);
  people.push({ name, ck, id });
}
const out = people.pop(), url = `/api/groups/${gslug}/virar`;
fs.writeFileSync(W + "/virar.json", JSON.stringify({ gslug, people }));
const post = (p, b) => call(p.ck, url, b), see = async p => (await call(p.ck, url)).data.game;
ok((await call(out.ck, url)).status === 403, "someone outside the group can't see the table");

// Play the round that's on. Each move is made by whoever's turn it is, choosing from what their own phone was sent.
async function playRound(n, checks) {
  const host = people[0];
  let g = await see(host), blocked = 0, leaks = 0, badCard = 0, trumpOk = false;
  while (g.cur.phase !== "scored" && g.status === "live") {
    const p = people.find(x => x.id === g.cur.turn), v = await see(p), c = v.cur;
    if (checks) for (const o of people.slice(0, n)) if (o !== p) { const w = JSON.stringify(await see(o)); if (c.hand.some(x => w.includes(`"${x}"`) && !c.trick.some(t => t.c === x))) leaks++; }
    if (c.phase === "call") {
      if (c.blocked !== null) { blocked++; if ((await post(p, { action: "call", n: c.blocked })).status !== 400) leaks += 100; }
      let k = Math.floor(Math.random() * 3); if (k === c.blocked) k++;
      g = (await post(p, { action: "call", n: k })).data.game;
    } else if (c.phase === "trump") {
      // The highest caller picks; nobody else can, and no card can be played before that.
      const right = p.id === trumpPicker(Object.fromEntries(c.seats.map(s => [s.id, s.call])), c.seats.map(s => s.id)) && c.seats.every(s => s.call <= c.seats.find(x => x.id === p.id).call);
      const other = people.slice(0, n).find(o => o !== p);
      const no = [await post(other, { action: "trump", suit: "s" }), await post(p, { action: "trump", suit: "x" }), await post(p, { action: "play", c: c.hand[0] })].every(a => a.status === 400);
      const suit = ["s", "h", "d", "c", "none"][n % 5];
      g = (await post(p, { action: "trump", suit })).data.game;
      trumpOk = right && no && g.cur.trump === (suit === "none" ? null : suit) && g.cur.turn === g.cur.seats[0].id;
    } else {
      const bad = c.hand.find(x => !c.legal.includes(x));
      if (bad && (await post(p, { action: "play", c: bad })).status !== 400) badCard++;
      g = (await post(p, { action: "play", c: c.legal[Math.floor(Math.random() * c.legal.length)] })).data.game;
    }
  }
  return { g, blocked, leaks, badCard, trumpOk };
}
for (let n = 3; n <= 10; n++) {
  const [host, ...rest] = people.slice(0, n), d = deckFor(n);
  let r = await post(host, { action: "create", rounds: 0 });
  ok(r.status === 200 && r.data.game.status === "open", `${n} players: table opened`);
  if (n === 3) ok((await post(host, { action: "start" })).status === 400, "can't start alone");
  for (const p of rest) await post(p, { action: "join" });
  ok((await post(rest[0], { action: "start" })).status === 403, "only the host starts");
  r = await post(host, { action: "start" });
  ok(r.data.game.cur.cards === d.cards && r.data.game.cur.hand.length === d.cards && r.data.game.cur.removed.length === 52 % n, `${n} players: ${d.cards} cards each, ${52 % n} out`);
  let x = await playRound(n, n === 6);
  const c = x.g.cur;
  ok(x.trumpOk, `${n} players: the highest caller picks trumps, then the player after the dealer leads`);
  ok(!x.leaks && !x.badCard, `${n} players: no hidden cards sent, no illegal move allowed`);
  ok(x.blocked <= 1 && c.called !== d.cards, `${n} players: calls (${c.called}) don't add up to ${d.cards}`);
  ok(c.seats.reduce((a, s) => a + s.made, 0) === d.cards && c.seats.every(s => s.pts === scoreFor(s.call, s.made, d.cards) && s.total === s.pts), `${n} players: hands and points add up`);
  const nd = people.find(p => p.id === x.g.nextDealer.id), not = rest.find(p => p !== nd);
  ok((await post(not, { action: "deal" })).status === 403, "only the host or next dealer deals");
  r = await post(nd, { action: "deal" });
  ok(r.data.game.cur.round === 2 && r.data.game.cur.dealer === nd.id, `${n} players: the deal moves round`);
  x = await playRound(n);
  ok(x.g.players.every(p => p.total === x.g.history.reduce((a, h) => a + h.rows[p.id].pts, 0)), `${n} players: totals add up over 2 rounds`);
  if (n === 6) {
    // Someone leaves part-way through, someone new asks in, the host moves for someone away, then the host leaves.
    await post(host, { action: "deal" });
    const w = (await call(host.ck, url + "?watch=1")).data.game.cur; ok(w.hand === null && !w.myTurn, "the watch screen shows no cards");
    await post(rest[1], { action: "leave" });
    let g = await see(host);
    ok(g.people.length === 5 && g.cur.seats.length === 6, "leaving part-way keeps the round going");
    await post(people[7], { action: "join" });
    g = await see(host); ok(g.requests.length === 1, "late joiner has to ask");
    await post(host, { action: "let", userId: people[7].id, yes: true });
    let guard = 0;
    while (g.cur.phase !== "scored" && guard++ < 80) g = (await post(host, { action: "playfor", userId: g.cur.turn })).data.game || await see(host);
    ok(g.cur.phase === "scored", "the host can move for people who are away");
    g = (await post(host, { action: "deal" })).data.game;
    ok(g.cur.seats.some(s => s.id === people[7].id) && !g.cur.seats.some(s => s.id === rest[1].id) && g.cur.seats.length === 6, "joiner is dealt in, leaver isn't");
    // Two taps at once must only count once.
    const t = people.find(p => p.id === g.cur.turn), two = await Promise.all([post(t, { action: "call", n: 0 }), post(t, { action: "call", n: 1 })]);
    ok(two.filter(a => a.status === 200).length === 1, "two calls at once count once");
    await post(host, { action: "leave" });
    g = await see(rest[0]); ok(g.isHost && g.status === "live", "the next player becomes the host");
    ok((await post(rest[0], { action: "end" })).data.game.status === "over", "the new host can end it");
  } else ok((await post(host, { action: "end" })).data.game.status === "over", `${n} players: game ends`);
}
await post(people[0], { action: "create", rounds: 5 });
for (const p of people.slice(1, 3)) await post(p, { action: "join" });
await post(people[0], { action: "start" });
let g; for (let i = 0; i < 5; i++) { g = (await playRound(3)).g; if (i < 4) await post(people[0], { action: "deal" }); }
ok(g.status === "over" && g.history.length === 5 && g.endReason === "finished", "a 5-round game ends by itself");
const res = (await call(people[0].ck, `/api/groups/${gslug}/results`)).data;
ok(JSON.stringify(res).includes('"game":"Virar"'), "results page lists it");
ok((await q("SELECT count(*)::int AS n FROM vr_moves"))[0].n > 500, "every move is kept");
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
