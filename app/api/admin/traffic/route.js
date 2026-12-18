import { route, json } from "@/lib/util";
import { trafficReport } from "@/lib/analytics";

export const dynamic = "force-dynamic";

// Organizer panel → Traffic (super organizer only): who visits the public site, from where, and what they do.
export const GET = route(async (request) => {
  const days = Number(new URL(request.url).searchParams.get("days")) || 30;
  return json(await trafficReport(days));
}, { superOnly: true });
