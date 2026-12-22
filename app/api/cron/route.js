import { route, json, fail, baseUrl } from "@/lib/util";
import { lockDueContests, emailGivers } from "@/lib/draw";
import { birthdayReminders } from "@/lib/groups";
import { anniversaryReminders, ideaReminders } from "@/lib/daily";
import { goalReminders } from "@/lib/goals";
import { pushTo } from "@/lib/push";

export const maxDuration = 300;

// Runs daily on Vercel: locks any contest whose closing date has passed and emails everyone.
export const GET = route(async (request) => {
  if (process.env.CRON_SECRET && request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return fail("Not allowed", 401);
  const locked = await lockDueContests();
  let sent = 0;
  for (const l of locked) sent += await emailGivers(l.id, l.ids, baseUrl(null));
  let birthdays = 0;
  try { birthdays = await birthdayReminders(baseUrl(null)); } catch (e) { console.error(e); }
  let anniversaries = 0, ideas = 0;
  try { anniversaries = await anniversaryReminders(baseUrl(null)); } catch (e) { console.error(e); }
  try { ideas = await ideaReminders(baseUrl(null)); } catch (e) { console.error(e); }
  let goals = 0;
  try { goals = await goalReminders(baseUrl(null), pushTo); } catch (e) { console.error(e); }
  return json({ locked: locked.length, sent, birthdays, anniversaries, ideas, goals });
});
