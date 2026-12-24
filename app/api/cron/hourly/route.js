import { route, json, fail, baseUrl } from "@/lib/util";
import { eveningReminders, sundayDigest } from "@/lib/daily";
import { dailyPost } from "@/lib/blog";
import { syncAllContestGroups, undoWrongAutoAdds } from "@/lib/contestgroups";
import { endExpired } from "@/lib/tempmembers";
import { settleAll } from "@/lib/spin";
import { hourlyInApp } from "@/lib/inapp";
import { launchDue } from "@/lib/hunt";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Runs every hour on Vercel: evening reminders (8 pm where each person is), the Sunday digest (10 am Sunday where they are)
// the blog's daily guide (from 9 am India time, retried each hour until one is published) and Daily Spin draws.
export const GET = route(async (request) => {
  if (process.env.CRON_SECRET && request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return fail("Not allowed", 401);
  const origin = baseUrl(null);
  const out = {};
  try { out.reminders = await eveningReminders(origin); } catch (e) { console.error("reminders", e); out.reminders = "failed"; }
  try { out.digest = await sundayDigest(origin); } catch (e) { console.error("digest", e); out.digest = "failed"; }
  try { out.tempEnded = await endExpired(); } catch (e) { console.error("temp", e); out.tempEnded = "failed"; }
  try { out.undone = await undoWrongAutoAdds(); } catch (e) { console.error("undo", e); out.undone = "failed"; }
  try { out.groups = await syncAllContestGroups(); } catch (e) { console.error("groups", e); out.groups = "failed"; }
  try { out.spin = await settleAll(); } catch (e) { console.error("spin", e); out.spin = "failed"; }
  try { out.inapp = await hourlyInApp(origin); } catch (e) { console.error("inapp", e); out.inapp = "failed"; }
  try { out.hunts = await launchDue(); } catch (e) { console.error("hunts", e); out.hunts = "failed"; }
  try { out.blog = await dailyPost(); } catch (e) { console.error("blog", e); out.blog = "failed"; }
  return json(out);
});
