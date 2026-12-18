import { sql, ensureUser } from "@/lib/db";
import { groupBySlug, memberRow, canCare, log } from "@/lib/groups";
import { ensureDailyTables, todayView, storyBook, questionFor, rememberTz, occasionSuggestions, occasionsOf, OCCASIONS, dlog } from "@/lib/daily";
import { localNow, validTz } from "@/lib/games/engine";
import { route, json, fail, body, clip } from "@/lib/util";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Today in a group: question of the day (or the weekly family story), new wishes, occasions and memories.
// Members only, like the group itself.
async function load(slug, email) {
  await ensureDailyTables();
  const g = await groupBySlug(slug);
  if (!g) return { error: "This group doesn’t exist." };
  const me = await ensureUser(email);
  const mine = await memberRow(g.id, me.id);
  if (!mine) return { error: "This group is invite-only. Ask a member to invite you." };
  return { g, me, mine };
}
const tzOr = tz => (tz && validTz(tz) ? tz : "Asia/Kolkata");

export const GET = route(async (request, { email, params }) => {
  const x = await load(params.slug, email);
  if (x.error) return fail(x.error, 403);
  const q = new URL(request.url).searchParams;
  const tz = tzOr(q.get("tz"));
  await rememberTz(x.me.id, q.get("tz")).catch(() => {});
  if (q.get("view") === "stories") return json({ stories: await storyBook(x.g, x.me.id) });
  if (q.get("view") === "occasions") {
    const list = await occasionsOf(x.g, localNow(tz).date);
    return json({ occasions: list, ...(await occasionSuggestions(x.g, list.map(o => o.key).filter(k => k !== "custom"))), admin: x.mine.role === "admin" });
  }
  return json({ ...(await todayView(x.g, x.me, tz)), admin: x.mine.role === "admin" });
}, { auth: true });

export const POST = route(async (request, { email, params }) => {
  const x = await load(params.slug, email);
  if (x.error) return fail(x.error, 403);
  const { g, me, mine } = x;
  const b = await body(request);
  const tz = tzOr(b.tz);

  // Group settings: turn question of the day on or off (admins only). Logged in the group log and the daily log.
  if (b.action === "qotd") {
    if (mine.role !== "admin") return fail("Only group admins can change this.", 403);
    const on = !!b.on;
    const before = (await sql`SELECT qotd FROM groups WHERE id = ${g.id}`)[0]?.qotd === true;
    if (before !== on) {
      await sql`UPDATE groups SET qotd = ${on} WHERE id = ${g.id}`;
      await dlog(g.id, me.id, "qotd", { on });
      await log(g.id, me.id, on ? "qotd-on" : "qotd-off", {});
    }
    return json({ qotd: on });
  }

  if (b.action === "answer") {
    const text = clip(b.body, b.long ? 1500 : 300);
    if (!text) return fail("Write an answer first.");
    const today = localNow(tz).date;
    const q = (await sql`SELECT * FROM group_questions WHERE id = ${Number(b.questionId) || 0} AND group_id = ${g.id}`)[0];
    if (!q) return fail("That question doesn’t exist.", 404);
    // Today's question, or yesterday's for people whose day started earlier. Older questions are closed.
    if (q.day < localNow(tz, new Date(Date.now() - 24 * 3600e3)).date) return fail("That question has closed. Today’s is waiting!");
    let personId = null;
    if (b.personId) {
      if (q.kind !== "story") return fail("Only story prompts can be answered for someone else.");
      if (!(await canCare(g, me, mine.role === "admin", b.personId))) return fail("You can answer for relatives you look after.", 403);
      personId = String(b.personId);
    }
    const recent = (await sql`SELECT count(*)::int AS n FROM group_answers WHERE user_id = ${me.id} AND created_at > now() - interval '1 minute'`)[0].n;
    if (recent >= 10) return fail("Slow down a little! Try again in a minute.", 429);
    // A changed answer is a new row; the latest one shows and earlier ones are kept.
    await sql`INSERT INTO group_answers (question_id, group_id, user_id, person_id, body) VALUES (${q.id}, ${g.id}, ${me.id}, ${personId}, ${text})`;
    await dlog(g.id, me.id, "answer", { questionId: String(q.id), personId, kind: q.kind, today });
    return json({ ok: true, ...(await todayView(g, me, tz)) });
  }

  if (b.action === "removeAnswer") {
    const a = (await sql`SELECT id, user_id, question_id, person_id FROM group_answers WHERE id = ${Number(b.id) || 0} AND group_id = ${g.id}`)[0];
    if (!a) return fail("That answer doesn’t exist.", 404);
    if (String(a.user_id) !== String(me.id) && mine.role !== "admin") return fail("Only the writer or a group admin can remove an answer.", 403);
    // Removing hides every version of that person's answer to that question (kept on record).
    await sql`UPDATE group_answers SET removed_at = now() WHERE question_id = ${a.question_id} AND user_id = ${a.user_id}
              AND COALESCE(person_id::text, '') = COALESCE(${a.person_id ? String(a.person_id) : null}::text, '') AND removed_at IS NULL`;
    await dlog(g.id, me.id, "answer_removed", { id: String(a.id) });
    return json({ ok: true });
  }

  // ---------- Occasions: group admins choose which celebrations the group marks ----------
  if (["occasionAdd", "occasionDate", "occasionRemove"].includes(b.action)) {
    if (mine.role !== "admin") return fail("Only group admins can change the group’s occasions.", 403);
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    if (b.action === "occasionAdd") {
      const count = (await sql`SELECT count(*)::int AS n FROM group_occasions WHERE group_id = ${g.id} AND removed_at IS NULL`)[0].n;
      if (count >= 30) return fail("A group can mark up to 30 occasions.");
      if (b.key === "custom") {
        const name = clip(b.name, 60), emoji = clip(b.emoji, 8) || "🎉";
        if (!name) return fail("Give the occasion a name.");
        if (!DATE.test(b.date || "")) return fail("Pick its date.");
        const [, m, d] = b.date.split("-").map(Number);
        const repeat = b.repeat !== false;
        await sql`INSERT INTO group_occasions (group_id, key, name, emoji, month, day, dates, added_by)
                  VALUES (${g.id}, 'custom', ${name}, ${emoji}, ${repeat ? m : null}, ${repeat ? d : null}, ${JSON.stringify(repeat ? {} : { [b.date.slice(0, 4)]: b.date })}::jsonb, ${me.id})`;
        await dlog(g.id, me.id, "occasion_added", { key: "custom", name, date: b.date, repeat });
      } else {
        const o = OCCASIONS[b.key];
        if (!o) return fail("Pick an occasion from the list.");
        if ((await sql`SELECT 1 FROM group_occasions WHERE group_id = ${g.id} AND key = ${b.key} AND removed_at IS NULL`).length) return fail(`${o.name} is already on the list.`);
        const dates = o.movable && DATE.test(b.date || "") ? { [b.date.slice(0, 4)]: b.date } : {};
        await sql`INSERT INTO group_occasions (group_id, key, name, emoji, dates, added_by) VALUES (${g.id}, ${b.key}, ${o.name}, ${o.emoji}, ${JSON.stringify(dates)}::jsonb, ${me.id})`;
        await dlog(g.id, me.id, "occasion_added", { key: b.key, dates });
      }
    } else {
      const o = (await sql`SELECT * FROM group_occasions WHERE id = ${Number(b.id) || 0} AND group_id = ${g.id} AND removed_at IS NULL`)[0];
      if (!o) return fail("That occasion isn’t on the list.", 404);
      if (b.action === "occasionRemove") {
        await sql`UPDATE group_occasions SET removed_at = now() WHERE id = ${o.id}`;
        await dlog(g.id, me.id, "occasion_removed", { id: String(o.id), key: o.key, name: o.name });
      } else {
        if (!DATE.test(b.date || "")) return fail("Pick a date.");
        const dates = { ...(o.dates || {}), [b.date.slice(0, 4)]: b.date };
        // The dates map only grows: setting a year's date adds or replaces that year, and the change is logged.
        await sql`UPDATE group_occasions SET dates = ${JSON.stringify(dates)}::jsonb WHERE id = ${o.id}`;
        await dlog(g.id, me.id, "occasion_date", { id: String(o.id), before: o.dates, after: dates });
      }
    }
    const list = await occasionsOf(g, localNow(tz).date);
    return json({ ok: true, occasions: list, ...(await occasionSuggestions(g, list.map(o => o.key).filter(k => k !== "custom"))), admin: true });
  }
  return fail("Unknown action.");
}, { auth: true });
