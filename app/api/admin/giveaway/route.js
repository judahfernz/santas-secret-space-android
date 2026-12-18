import { route, json, fail } from "@/lib/util";

export const dynamic = "force-dynamic";

// Organizer panel → Giveaway (super organizer only, 16 Dec 2026).
// The Christmas giveaway's entries live in a private store behind lists.santassecret.space/api/giveaway (project
// santa-gift-pages). This reads them with the shared GIVEAWAY_ADMIN_KEY (set on both projects; never sent to a browser)
// and adds counts. Nothing is changed or stored here.
const SOURCE = "https://lists.santassecret.space/api/giveaway";
const CLOSES = "2026-12-24T23:59:59+05:30";
const DRAW = "2026-12-25";
const TEST = e => ["santassecretspace", "santa.test.entry"].includes(String(e.handle || "").toLowerCase()) || /^test-entry\d*@santassecret\.space$/i.test(e.email || "");
const istDay = iso => new Date(new Date(iso).getTime() + 5.5 * 36e5).toISOString().slice(0, 10);

export const GET = route(async () => {
  const key = process.env.GIVEAWAY_ADMIN_KEY;
  if (!key) return fail("The giveaway key isn't set on this site yet (GIVEAWAY_ADMIN_KEY).", 503);
  let raw;
  try {
    const r = await fetch(`${SOURCE}?key=${encodeURIComponent(key)}`, { cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!r.ok) return fail(`The giveaway store answered ${r.status}.`, 502);
    raw = await r.json();
  } catch (e) { return fail("Couldn't reach the giveaway store. Try again in a minute.", 502); }
  const list = Array.isArray(raw) ? raw : (raw.entries || []);
  const entries = list.map(e => {
    // Entries from before the two-step form (16 Dec, before ~14:05) had no "complete" field: they were one form, so they count as finished.
    const complete = e.complete === undefined ? true : !!e.complete;
    return { id: e.id || e.handle || e.email, name: e.name || "", email: e.email || "", phone: e.phone || "", handle: (e.handle || "").replace(/^@/, ""),
      tagged: (e.tagged || "").replace(/^@/, ""), pin: e.pin || "", complete, enteredAt: e.enteredAt || null, completedAt: e.completedAt || null,
      emailedAt: e.emailedAt || null, remindedAt: e.remindedAt || null, test: TEST(e) };
  }).sort((a, b) => String(b.enteredAt).localeCompare(String(a.enteredAt)));
  const real = entries.filter(e => !e.test);
  const byDay = {};
  for (const e of real) if (e.enteredAt) { const d = istDay(e.enteredAt); byDay[d] ||= { day: d, entries: 0, complete: 0 }; byDay[d].entries++; if (e.complete) byDay[d].complete++; }
  const today = istDay(new Date().toISOString());
  return json({
    closes: CLOSES, draw: DRAW, prize: "Pocket photo sticker printer (black-and-white thermal), Flipkart ₹1,898",
    totals: { entries: real.length, complete: real.filter(e => e.complete).length, unfinished: real.filter(e => !e.complete).length,
      today: real.filter(e => e.enteredAt && istDay(e.enteredAt) === today).length, withHandle: real.filter(e => e.handle).length,
      tests: entries.length - real.length, emailed: real.filter(e => e.emailedAt).length },
    days: Object.values(byDay).sort((a, b) => a.day.localeCompare(b.day)),
    entries
  });
}, { superOnly: true });
