import { contestBySlug } from "@/lib/db";
import { route, fail, baseUrl } from "@/lib/util";

export const dynamic = "force-dynamic";

const esc = s => String(s || "").replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");

// "Add to calendar": an all-day event on the gift exchange day.
export const GET = route(async (request, { params }) => {
  const c = await contestBySlug(params.slug);
  if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.exchange_on || "")) return fail("No gift exchange day has been set yet.", 404);
  const d = c.exchange_on.replace(/-/g, "");
  const next = new Date(c.exchange_on + "T00:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10).replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const url = `${baseUrl(request)}/c/${c.slug}`;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secret Santa//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${c.id}@santassecret.space`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${esc("🎁 " + c.name + ": gift exchange")}`,
    `DESCRIPTION:${esc((c.budget ? "Budget: " + c.budget + "\n" : "") + "Your Secret Santa page: " + url)}`,
    ...(c.exchange_place ? [`LOCATION:${esc(c.exchange_place)}`] : []), `URL:${url}`,
    "BEGIN:VALARM", "TRIGGER:-P2D", "ACTION:DISPLAY", "DESCRIPTION:Secret Santa gift exchange in 2 days", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="secret-santa.ics"` } });
});
