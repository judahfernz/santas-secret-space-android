// The private calendar feed for a planner (21 Dec 2026). Anyone with the link can read it, so the link is long and
// random, and "Make a new link" switches the old one off. Google, Apple and Outlook calendars subscribe to it.
import { route, fail, baseUrl } from "@/lib/util";
import { userByIcsToken, icsFor } from "@/lib/planner";

export const dynamic = "force-dynamic";
export const GET = route(async (request) => {
  const u = await userByIcsToken(new URL(request.url).searchParams.get("t"));
  if (!u) return fail("This calendar link was switched off. Make a new one in your Christmas planner.", 404);
  const ics = await icsFor(u, baseUrl(request));
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=900",
    "content-disposition": `inline; filename="christmas-planner.ics"` } });
});
