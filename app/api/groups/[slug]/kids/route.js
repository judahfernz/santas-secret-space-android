import { sql, ensureUser, firstName } from "@/lib/db";
import { ensureGroupTables, groupBySlug, memberRow, log } from "@/lib/groups";
import { ensureKidTables, kidCandidates, kidsOf, kidById, kidView, recordPlay, completeMission, isCarer, canSee, cleanKidName, validYm, FACES, klog, today, kidBand, todaysGame, cardOf, levelOf } from "@/lib/kids";
import { gameById } from "@/lib/kidgames";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";

// Santa's Little Helpers (14 Dec 2026). Any member of the group can play with any child they can see; only a child's
// carers (the grown-up who added them and anyone they add) can change the profile, rewards, missions and give
// real-life stars. Hidden children are seen only by their carers.
async function gate(email, slug) {
  await ensureGroupTables(); await ensureKidTables();
  const g = await groupBySlug(slug);
  if (!g) return { err: fail("This group doesn’t exist.", 404) };
  const me = await ensureUser(email);
  if (!(await memberRow(g.id, me.id))) return { err: fail("This group is invite-only. Ask a member to invite you.", 403) };
  return { g, me };
}

async function totalsFor(ids) {
  if (!ids.length) return {};
  const p = await sql`SELECT kid_id, COALESCE(sum(stars + bonus), 0)::int AS s FROM kid_plays WHERE kid_id = ANY(${ids}) GROUP BY kid_id`;
  const m = await sql`SELECT kid_id, COALESCE(sum(stars), 0)::int AS s FROM kid_missions WHERE kid_id = ANY(${ids}) GROUP BY kid_id`;
  const t = {}; for (const r of [...p, ...m]) t[r.kid_id] = (t[r.kid_id] || 0) + r.s;
  return t;
}

export const GET = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const u = new URL(request.url);
  const tz = u.searchParams.get("tz");
  const kidId = u.searchParams.get("kid");
  if (kidId) {
    const k = await kidById(g.id, kidId);
    if (!k || !canSee(k, me.id)) return fail("This helper isn’t here any more.", 404);
    const members = isCarer(k, me.id) ? await sql`SELECT u.id, u.name, u.email FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ${g.id} AND m.left_at IS NULL ORDER BY u.name` : [];
    return json({ kid: await kidView(g, k, me, tz), group: { name: g.name, slug: g.slug }, members: members.map(x => ({ id: x.id, name: firstName(x.name) || String(x.email).split("@")[0] })) });
  }
  const kids = (await kidsOf(g.id)).filter(k => canSee(k, me.id));
  const day = today(tz);
  const tot = await totalsFor(kids.map(k => k.id));
  const playedRows = kids.length ? await sql`SELECT kid_id, game FROM kid_plays WHERE kid_id = ANY(${kids.map(k => k.id)}) AND day = ${day} AND stars > 0` : [];
  const played = new Set(playedRows.map(r => r.kid_id + ":" + r.game));
  return json({
    group: { name: g.name, slug: g.slug },
    candidates: await kidCandidates(g, me, day),
    kids: kids.map(k => { const c = cardOf(tot[k.id] || 0); const tg = todaysGame(k, day); return {
      id: k.id, name: k.name, face: k.face, band: kidBand(k, day), hidden: k.hidden, mine: isCarer(k, me.id),
      total: tot[k.id] || 0, card: c, level: levelOf(c.done), today: { game: tg.id, played: played.has(k.id + ":" + tg.id) } }; })
  });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const { g, me, err } = await gate(email, params.slug);
  if (err) return err;
  const b = await body(request);
  if (b.action === "add") {
    // Picked from the family: the name and birth month come from there unless the grown-up typed others.
    let ref = null, pick = null;
    if (b.from) {
      pick = (await kidCandidates(g, me, today(b.tz))).find(c => c.ref === String(b.from));
      if (!pick) return fail("That person is already a helper here, or isn't someone you can add.");
      ref = pick.ref;
    }
    const name = cleanKidName(b.name) || (pick ? cleanKidName(pick.name) : "");
    if (!name) return fail("Give your helper a name.");
    const mine = (await kidsOf(g.id)).filter(k => isCarer(k, me.id));
    if (mine.length >= 8) return fail("You can add up to 8 helpers.");
    const face = FACES.includes(b.face) ? b.face : "deer";
    const band = ["little", "big"].includes(b.band) ? b.band : "";
    const birth = validYm(b.birth) || (pick ? validYm(pick.birth) : "");
    const [k] = await sql`INSERT INTO kid_profiles (group_id, name, birth_ym, band, face, carers, created_by, person_ref)
      VALUES (${g.id}, ${name}, ${birth}, ${band}, ${face}, ${[me.id]}, ${me.id}, ${ref}) RETURNING *`;
    await klog(k.id, g.id, me.id, "added", { name, face, band, birth, from: ref });
    await log(g.id, me.id, "kid-added", { kid: k.id });
    return json({ kid: await kidView(g, k, me, b.tz) });
  }
  const k = await kidById(g.id, b.kid);
  if (!k || !canSee(k, me.id)) return fail("This helper isn’t here any more.", 404);
  const carer = isCarer(k, me.id);
  const needCarer = () => carer ? null : fail(`Only ${k.name}’s grown-ups can do that.`, 403);
  let out = {};

  if (b.action === "play") {
    if (!gameById(b.game)) return fail("Unknown game.");
    out = await recordPlay(g, k, me, b.game, b.tz);
    if (out.error) return fail(out.error);
  } else if (b.action === "unwrap") {
    const v = await kidView(g, k, me, b.tz);
    const card = Number(b.card);
    if (!(card >= 1 && card <= v.card.done)) return fail("That present isn’t ready yet.");
    await sql`INSERT INTO kid_rewards (kid_id, card, text, set_by, unwrapped_at) VALUES (${k.id}, ${card}, '', NULL, now())
      ON CONFLICT (kid_id, card) DO UPDATE SET unwrapped_at = COALESCE(kid_rewards.unwrapped_at, now())`;
    await klog(k.id, g.id, me.id, "unwrapped", { card });
    const [r] = await sql`SELECT text, url FROM kid_rewards WHERE kid_id = ${k.id} AND card = ${card}`;
    out = { reward: r || { text: "" } };
  } else {
    const no = needCarer(); if (no) return no;
    if (b.action === "mission") {
      out = await completeMission(g, k, me, String(b.key || ""), b.tz);
      if (out.error) return fail(out.error);
    } else if (b.action === "update") {
      const name = b.name !== undefined ? cleanKidName(b.name) || k.name : k.name;
      const face = FACES.includes(b.face) ? b.face : k.face;
      const band = b.band === "auto" ? "" : ["little", "big"].includes(b.band) ? b.band : k.band;
      const birth = b.birth !== undefined ? validYm(b.birth) : k.birth_ym;
      const hidden = b.hidden !== undefined ? !!b.hidden : k.hidden;
      await sql`UPDATE kid_profiles SET name = ${name}, face = ${face}, band = ${band}, birth_ym = ${birth}, hidden = ${hidden} WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "updated", { name, face, band, birth, hidden });
    } else if (b.action === "routine-add") {
      const text = clip(b.text, 80);
      if (!text) return fail("Write the mission first.");
      const routine = (k.routine || []).slice(0, 7).concat([{ id: Math.random().toString(36).slice(2, 9), text }]);
      await sql`UPDATE kid_profiles SET routine = ${JSON.stringify(routine)} WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "mission-added", { text });
    } else if (b.action === "routine-remove") {
      const routine = (k.routine || []).filter(r => r.id !== b.id);
      await sql`UPDATE kid_profiles SET routine = ${JSON.stringify(routine)} WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "mission-removed", { id: b.id });
    } else if (b.action === "reward-set") {
      const card = Number(b.card), text = clip(b.text, 120);
      let url = clip(b.url, 500);
      if (url && !/^https?:\/\//i.test(url)) url = "";
      if (!(card >= 1 && card <= 200)) return fail("Pick a card.");
      if (!text) return fail("Write what's inside the present.");
      const [r] = await sql`SELECT unwrapped_at FROM kid_rewards WHERE kid_id = ${k.id} AND card = ${card}`;
      if (r && r.unwrapped_at) return fail("That present has already been opened.");
      await sql`INSERT INTO kid_rewards (kid_id, card, text, url, set_by) VALUES (${k.id}, ${card}, ${text}, ${url}, ${me.id})
        ON CONFLICT (kid_id, card) DO UPDATE SET text = EXCLUDED.text, url = EXCLUDED.url, set_by = EXCLUDED.set_by, set_at = now()`;
      await klog(k.id, g.id, me.id, "reward-set", { card, text, url });
    } else if (b.action === "reward-remove") {
      await sql`DELETE FROM kid_rewards WHERE kid_id = ${k.id} AND card = ${Number(b.card)} AND unwrapped_at IS NULL`;
      await klog(k.id, g.id, me.id, "reward-removed", { card: Number(b.card) });
    } else if (b.action === "carer-add") {
      const u = String(b.user || "");
      if (!/^[0-9a-f-]{36}$/i.test(u) || !(await memberRow(g.id, u))) return fail("Pick someone in this group.");
      if (!isCarer(k, u)) await sql`UPDATE kid_profiles SET carers = array_append(carers, ${u}::uuid) WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "carer-added", { user: u });
    } else if (b.action === "carer-remove") {
      const u = String(b.user || "");
      if ((k.carers || []).length <= 1) return fail(`${k.name} needs at least one grown-up.`);
      await sql`UPDATE kid_profiles SET carers = array_remove(carers, ${u}::uuid) WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "carer-removed", { user: u });
    } else if (b.action === "delete") {
      await sql`UPDATE kid_profiles SET deleted_at = now() WHERE id = ${k.id}`;
      await klog(k.id, g.id, me.id, "deleted", {});
      await log(g.id, me.id, "kid-removed", { kid: k.id });
      return json({ deleted: true });
    } else return fail("Unknown action.");
  }
  const fresh = await kidById(g.id, k.id);
  return json({ ...out, kid: await kidView(g, fresh, me, b.tz) });
}, { auth: true });
