import { route, json, fail, body } from "@/lib/util";
import { ensureSocial, socialReport, saveDay, savePost } from "@/lib/social";

export const dynamic = "force-dynamic";

// Organizer panel → Social analytics (super organizer only).
export const GET = route(async (request) => {
  const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
  return json(await socialReport(days));
}, { superOnly: true });

export const POST = route(async (request, { email }) => {
  await ensureSocial();
  const b = await body(request);
  let r;
  if (b.action === "day") r = await saveDay(b, email);
  else if (b.action === "post") r = await savePost(b, email);
  else if (b.action === "paste") {
    // Tab-separated rows copied from a sheet, header row included: "Date, Followers, Following, Posts…" or "Date, Post, Pillar, Hook, Plays…".
    const lines = String(b.text || "").split(/\r?\n/).map(l => l.split("\t")).filter(c => c.some(x => x.trim()));
    if (lines.length < 2) return fail("Paste the header row and at least one row.");
    const head = lines[0].map(h => h.trim().toLowerCase());
    const col = name => head.findIndex(h => h.startsWith(name));
    const date = v => { const d = new Date(v); return isNaN(d) ? null : d.toISOString().slice(0, 10); };
    let n = 0;
    for (const row of lines.slice(1)) {
      const g = name => { const i = col(name); return i >= 0 ? row[i] : ""; };
      if (col("post") >= 0) {
        const res = await savePost({ url: g("url") || g("link"), key: g("post"), title: g("post"), posted_on: date(g("date")), pillar: g("pillar"), hook: g("hook"), plays: g("plays"), likes: g("likes"),
          comments: g("comments"), shares: g("shares"), saves: g("saves"), reach: g("reach"), follows: g("follows"), verdict: String(g("verdict")).toLowerCase(), learned: g("what we learned") }, email);
        if (res.ok) n++;
      } else {
        const res = await saveDay({ day: date(g("date")), followers: g("followers"), following: g("following"), posts: g("posts"), reach_7d: g("reach"), profile_visits: g("profile"), link_taps: g("link"), notes: g("notes") }, email);
        if (res.ok) n++;
      }
    }
    r = { ok: true, saved: n };
  } else return fail("Unknown action.");
  if (r.error) return fail(r.error);
  return json(r);
}, { superOnly: true });
