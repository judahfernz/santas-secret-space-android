// Organizer panel → Journeys (super organizer only): where people get stuck in the app. ?session=… for one visit.
import { route, json } from "@/lib/util";
import { journeysReport, sessionTimeline } from "@/lib/journeys";

export const dynamic = "force-dynamic";
export const GET = route(async (request) => {
  const q = new URL(request.url).searchParams;
  if (q.get("session")) return json({ events: await sessionTimeline(q.get("session")) });
  return json(await journeysReport(Number(q.get("days")) || 7));
}, { superOnly: true });
