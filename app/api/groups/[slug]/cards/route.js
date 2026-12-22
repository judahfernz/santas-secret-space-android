import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { hostIds, setHost, sitOut, holdOut, removePlayer, handOver, showCards, answerSeat, cancelSeatAsk, askBuyin, answerBuyin, cancelBuyin, ensureCardTables, currentTable, isOpen, tableView, createTable, join, leave, start, deal, move, skip, spin, setBet, giveChips, finish, clog, GAMES, START_CHIPS } from "@/lib/cards";
import { pushTo } from "@/lib/push";
import { route, json, fail, body, clip, baseUrl } from "@/lib/util";
import { touchView, notifyTurn } from "@/lib/cardturns";
import { viewerOf } from "@/lib/watch"; // ?watch=1: the onlooker view (13 Dec 2026)

export const dynamic = "force-dynamic";

// Live card tables: Texas Hold'em and Blackjack (9 Dec 2026), Roulette (15 Dec 2026). ?game=holdem|blackjack|roulette. Group members only.
async function gate(email, slug) {
  await ensureGroupTables(); await ensureCardTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}
const gameOf = v => (GAMES[v] ? v : null);

async function callEveryone(group, me, t, url, why) {
  const rows = await sql`SELECT user_id FROM group_members WHERE group_id = ${group.id} AND left_at IS NULL AND user_id <> ${me.id}`;
  const who = firstName(me.name) || "Someone";
  const G = GAMES[t.game];
  await Promise.allSettled(rows.map(r => pushTo(r.user_id, "game_nudge", { title: `${G.emoji} ${t.name}: pull up a chair!`, line: `${who} is dealing ${G.name} in ${group.name}. Everyone starts with ${t.start_chips} chips. Tap to ${t.game === "roulette" ? "place your bets" : "sit down"}.`, who, game: t.name }, url)));
  await clog(t.id, me.id, "notified", { why, people: rows.length });
  return { people: rows.length };
}

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const q = new URL(request.url).searchParams;
  // The strip on Home and Games: any table that's open or being played.
  if (q.get("lite")) {
    const out = [];
    for (const game of Object.keys(GAMES)) {
      const t = await currentTable(g.id, game);
      if (!isOpen(t)) continue;
      const n = (await sql`SELECT count(*)::int AS n FROM card_seats WHERE table_id = ${t.id} AND left_at IS NULL`)[0].n;
      const d = (await sql`SELECT name, email FROM users WHERE id = ${t.dealer_id}`)[0];
      out.push({ game, path: GAMES[game].path, name: t.name, status: t.status, players: n, hand: t.hand_n, dealer: d ? firstName(d.name) || String(d.email).split("@")[0] : "Someone" });
    }
    return json({ tables: out });
  }
  const game = gameOf(q.get("game"));
  if (!game) return fail("Which game?");
  const t = await currentTable(g.id, game);
  const viewer = viewerOf(request, me);
  if (t && viewer === me) await touchView(t, me.id);
  return json({ table: t ? await tableView(g, viewer, t) : null, open: isOpen(t), group: { name: g.name, slug: g.slug }, startChips: START_CHIPS, now: new Date().toISOString() });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  const game = gameOf(b.game);
  if (!game) return fail("Which game?");
  const url = `${baseUrl(request)}/g/${g.slug}/${GAMES[game].path}`;
  let t = await currentTable(g.id, game);
  const view = async (extra = {}) => { t = await currentTable(g.id, game); return json({ table: t ? await tableView(g, me, t) : null, open: isOpen(t), ...extra }); };
  if (b.action === "create") {
    if (isOpen(t)) return fail(`A ${GAMES[game].name} table is already open in this group.`);
    t = await createTable(g, me, game, { name: clip(b.name, 60), startChips: b.startChips, sb: b.sb, bb: b.bb, minBet: b.minBet, maxBet: b.maxBet, dealerPlays: b.dealerPlays !== false });
    await log(g.id, me.id, "cards-created", { table: t.id, game });
    callEveryone(g, me, t, url, "opened").catch(() => {});
    return view();
  }
  if (!t) return fail(`There’s no ${GAMES[game].name} table in this group yet.`);
  if (!isOpen(t)) return fail("This game has finished.");
  // 20 Dec 2026: the organizer and their co-organizers share the tools; only the organizer hands over or names
  // co-organizers. Whoever holds the dealer button next may deal the next Hold'em hand too.
  const hosts = await hostIds(t);
  const dealer = hosts.has(String(me.id)), organizer = String(t.dealer_id) === String(me.id);
  let buttonDeal = false;
  if (b.action === "deal" && !dealer && t.game === "holdem") { const v = await tableView(g, me, t); buttonDeal = !!v.canDeal; }
  if (["start", "deal", "spin", "skip", "give", "notify", "end", "seat", "buyin-answer", "holdout", "remove"].includes(b.action) && !dealer && !buttonDeal) return fail("Only the organizer can do that.", 403);
  if (["handover", "host"].includes(b.action) && !organizer) return fail("Only the organizer can do that.", 403);
  let r = {};
  switch (b.action) {
    case "join": {
      r = await join(t, me);
      // Tell the dealer someone is waiting for a seat (phone and bell), once per request.
      if (r.fresh) { const who = firstName(me.name) || String(me.email || "").split("@")[0] || "Someone"; pushTo(t.dealer_id, "game_nudge", { title: `🪑 ${who} wants to sit down`, line: `${who} is asking for a seat at ${t.name}. Open the table to let them in.`, who, game: t.name }, url).catch(() => {}); }
      break;
    }
    case "seat": r = await answerSeat(t, me, String(b.userId || ""), !!b.yes); break;
    case "unask": r = await cancelSeatAsk(t, me); break;
    case "buyin": {
      r = await askBuyin(t, me);
      if (r.fresh) { const who = firstName(me.name) || String(me.email || "").split("@")[0] || "Someone"; pushTo(t.dealer_id, "game_nudge", { title: `🪙 ${who} asks for a buy-in`, line: `${who} is out of chips at ${t.name} and asks for ${t.start_chips.toLocaleString()} more. Open the table to allow it.`, who, game: t.name }, url).catch(() => {}); }
      break;
    }
    case "buyin-answer": r = await answerBuyin(t, me, String(b.userId || ""), !!b.yes); break;
    case "buyin-cancel": r = await cancelBuyin(t, me); break;
    case "host": r = await setHost(t, me, String(b.userId || ""), !!b.on); break;
    case "sitout": r = await sitOut(t, me, b.mode); break;
    case "holdout": r = await holdOut(t, me, String(b.userId || ""), !!b.on); break;
    case "remove": r = await removePlayer(t, me, String(b.userId || "")); break;
    case "handover": {
      r = await handOver(t, me, String(b.userId || ""));
      if (r.ok) { const who = firstName(me.name) || "The dealer"; pushTo(String(b.userId), "game_nudge", { title: `🎩 You’re the dealer now`, line: `${who} handed you the dealer role at ${t.name}. You deal the next hand.`, who, game: t.name }, url).catch(() => {}); }
      break;
    }
    case "leave": r = await leave(t, me); break;
    case "show": r = await showCards(t, me); break;
    case "start": r = await start(t, me); break;
    case "deal": r = await deal(t, me); break;
    case "move": r = await move(t, me, { move: String(b.move || ""), to: b.to, spot: b.spot, amount: b.amount }); break;
    case "bet": r = await setBet(t, me, b.amount); break;
    case "skip": r = await skip(t, me); break;
    case "spin": r = await spin(t, me); break;
    case "give": r = await giveChips(t, me, String(b.userId || ""), b.amount); break;
    case "notify": {
      const recent = await sql`SELECT 1 FROM card_log WHERE table_id = ${t.id} AND action = 'notified' AND at > now() - interval '3 minutes'`;
      if (recent.length) return fail("Everyone was just told. Try again in a few minutes.");
      r = { notified: await callEveryone(g, me, t, url, "dealer") }; break;
    }
    case "end": r = await finish(t, me); await log(g.id, me.id, "cards-ended", { table: t.id, game }); break;
    default: return fail("Unknown action.");
  }
  if (r && r.error) return fail(r.error);
  // 22 Dec 2026: tell whoever's turn it is now, if they're not looking at the table.
  if (["deal", "move", "skip", "start", "leave", "remove", "holdout", "bet", "spin"].includes(b.action)) { const tt = await currentTable(g.id, game); await notifyTurn(g, me, tt, url, pushTo); }
  return view(r && r.notified ? { notified: r.notified } : {});
}, { auth: true });
