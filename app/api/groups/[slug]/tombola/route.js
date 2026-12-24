import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureTombolaTables, currentGame, isOpen, isRoom, tombolaView, createGame, takeTickets, roll, endGame, release, checkClaim, decideClaim, luckyDraw, tlog, PRIZES, DEFAULT_PRIZES, REVEAL_MS } from "@/lib/tombola";
import { pushTo } from "@/lib/push";
import { sendEmail } from "@/lib/email";
import { tmail } from "@/lib/templates";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { viewerOf } from "@/lib/watch"; // ?watch=1: the onlooker view (13 Dec 2026)

export const dynamic = "force-dynamic";

async function gate(email, slug) {
  await ensureGroupTables(); await ensureTombolaTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}

// A phone notification to everyone else in the group (each person's Updates switch still applies).
async function tellGroup(group, me, title, line, url) {
  const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${group.id} AND left_at IS NULL AND user_id <> ${me.id}`;
  await Promise.allSettled(rows.map(r => pushTo(r.user_id, "game_nudge", { title, line, who: firstName(me.name) || "Someone", game: "Live Tombola" }, url)));
}

// "Come and play": a phone notification and an email to everyone else in the group with updates on, linking straight
// to the game. Sent when a game opens, and again whenever the caller taps Notify everyone (at most every 3 minutes).
async function callEveryone(group, me, game, url, why) {
  const rows = await sql`SELECT u.id, u.email FROM group_members m JOIN users u ON u.id = m.user_id
    WHERE m.group_id = ${group.id} AND m.left_at IS NULL AND u.id <> ${me.id} AND u.notify = true`;
  const who = firstName(me.name) || "Someone";
  const vars = { caller: who, group: group.name, game: game.name, tickets: String(game.max_tickets) };
  const mail = await tmail("game_call", vars, url).catch(() => null);
  let emails = 0;
  for (const r of rows) {
    await pushTo(r.id, "game_nudge", { title: `🎱 ${game.name}: get your tickets`, line: `${who} is calling Live Tombola in ${group.name}. Tap to open the game.`, who, game: game.name }, url).catch(() => {});
    if (mail) { const s = await sendEmail({ to: r.email, ...mail }).catch(() => ({})); if (s && s.ok) emails++; await new Promise(x => setTimeout(x, 300)); }
  }
  await tlog(game.id, me.id, "notified", { why, people: rows.length, emails });
  return { people: rows.length, emails };
}

// The group's latest Live Tombola as this member sees it (or none), plus the prizes a new one can have.
export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const game = await currentGame(g.id);
  return json({ game: game ? await tombolaView(g, viewerOf(request, me), game) : null, open: isOpen(game), group: { name: g.name, slug: g.slug },
    catalog: PRIZES.filter(p => p.key !== "fullhouse").map(p => ({ key: p.key, name: p.name, alt: p.alt || null, how: p.how, rows: p.rows || null, cols: p.cols || null, count: p.count || null })),
    defaults: DEFAULT_PRIZES, revealMs: REVEAL_MS });
}, { auth: true });

// create (any member, when none is open) · join (take 1 to 6 tickets) · start / roll / end (the caller only).
export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const url = `${baseUrl(request)}/g/${g.slug}/tombola`;
  let game = await currentGame(g.id);
  const view = async () => json({ game: await tombolaView(g, me, game), open: isOpen(game) });
  if (b.action === "create") {
    if (isOpen(game)) return fail("A Live Tombola is already on in this group.");
    const prizes = Array.isArray(b.prizes) ? b.prizes : [];
    game = await createGame(g, me, { name: clip(b.name, 60) || "Live Tombola", prizes, fullHouses: Number(b.fullHouses), maxTickets: b.maxTickets, mode: b.mode });
    await log(g.id, me.id, "tombola-created", { game: game.id });
    if (b.tickets) await takeTickets(game, me, b.tickets);
    callEveryone(g, me, game, url, "opened").catch(() => {});
    return view();
  }
  if (!game) return fail("There’s no Live Tombola in this group yet.");
  const caller = String(game.created_by) === String(me.id);
  if (b.action === "join") {
    if (!isOpen(game)) return fail("This game has finished.");
    const started = (await sql`SELECT 1 FROM tombola_calls WHERE game_id = ${game.id} LIMIT 1`).length > 0;
    if (started) return fail("The first ball is out, so tickets are closed for this game.");
    if (game.closed_at) return fail("The caller has closed entries for this game.");
    await takeTickets(game, me, b.tickets);
    return view();
  }
  if (!caller && ["start", "close", "notify", "roll", "end", "show", "claim", "decide", "draw"].includes(b.action)) return fail("Only the caller can do that.", 403);
  // Notify everyone again (phone and email), at most every 3 minutes per game.
  if (b.action === "notify") {
    if (!isOpen(game)) return fail("This game has finished.");
    const recent = await sql`SELECT 1 FROM tombola_log WHERE game_id = ${game.id} AND action = 'notified' AND at > now() - interval '3 minutes'`;
    if (recent.length) return fail("Everyone was just told. Try again in a few minutes.");
    const r = await callEveryone(g, me, game, url, "caller");
    return json({ notified: r, game: await tombolaView(g, me, game), open: true });
  }
  // Close entries and start: no more tickets; the caller rolls when ready.
  if (b.action === "close") {
    if (!isOpen(game)) return fail("This game has finished.");
    game = (await sql`UPDATE tombola_games SET closed_at = COALESCE(closed_at, now()), status = CASE WHEN status = 'open' THEN 'live' ELSE status END,
      started_at = COALESCE(started_at, now()) WHERE id = ${game.id} RETURNING *`)[0];
    await tlog(game.id, me.id, "entries-closed", {});
    return view();
  }
  // In the room: show the ball just read out to everyone now; check a called-out claim; give or refuse it.
  if (["show", "claim", "decide"].includes(b.action)) {
    if (!isRoom(game)) return fail("This game shows balls and prizes to everyone automatically.");
    if (!isOpen(game)) return fail("This game has finished.");
    if (b.action === "show") { await release(game, me, "show now"); return view(); }
    if (b.action === "claim") {
      const r = await checkClaim(game, me, { userId: String(b.userId || ""), prize: String(b.prize || "") });
      if (r.error) return fail(r.error);
      return json({ check: r, game: await tombolaView(g, me, game), open: true });
    }
    const r = await decideClaim(game, me, { id: b.id, give: !!b.give, cancel: !!b.cancel });
    if (r.error) return fail(r.error);
    game = await currentGame(g.id);
    return view();
  }
  if (b.action === "start") {
    if (game.status !== "open") return view();
    game = (await sql`UPDATE tombola_games SET status = 'live', started_at = now() WHERE id = ${game.id} AND status = 'open' RETURNING *`)[0] || game;
    await tlog(game.id, me.id, "started", {});
    tellGroup(g, me, `🎱 ${game.name} is starting now`, `The cage is about to turn in ${g.name}. Grab your tickets and come and watch.`, url).catch(() => {});
    return view();
  }
  if (b.action === "roll") {
    if (!isOpen(game)) return fail("This game has finished.");
    const r = await roll(game, me);
    if (r.error) return fail(r.error);
    if (r.seq === 1) tellGroup(g, me, `🎱 ${game.name} has started`, `The first ball is rolling in ${g.name}. Come and watch the cage.`, url).catch(() => {});
    game = await currentGame(g.id);
    return view();
  }
  // The lucky draw (24 Dec 2026): every ticket into the bucket, one wins. Once the first ball has been rolled.
  if (b.action === "draw") {
    if (game.status === "open") return fail("Start the game first.");
    const r = await luckyDraw(game, me);
    if (r.error) return fail(r.error);
    await log(g.id, me.id, "tombola-lucky-draw", { game: game.id });
    return view();
  }
  if (b.action === "end") {
    if (!isOpen(game)) return view();
    await endGame(game, me);
    await log(g.id, me.id, "tombola-ended", { game: game.id });
    game = await currentGame(g.id);
    return view();
  }
  return fail("Unknown action.");
}, { auth: true });
