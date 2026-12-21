// Christmas planner (21 Dec 2026): GET your planner (?from=&to= for things from your groups); POST add/update/done/remove/
// settings/person/feed. See lib/planner.js.
import { ensureUser } from "@/lib/db";
import { route, json, fail, body, baseUrl } from "@/lib/util";
import { plannerView, addItem, updateItem, toggleDone, removeItem, saveSettings, savePerson, icsToken } from "@/lib/planner";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";
export const GET = route(async (request, { email }) => {
  const me = await ensureUser(email);
  const q = new URL(request.url).searchParams;
  return json(await plannerView(me, { from: q.get("from"), to: q.get("to") }));
}, { auth: true });
export const POST = route(async (request, { email }) => {
  const me = await ensureUser(email);
  const b = await body(request);
  let r;
  switch (b.action) {
    case "add": r = await addItem(me, b); if (!r.error) step(me.id, "planner_added", { kind: b.kind }); break;
    case "update": r = await updateItem(me, b); break;
    case "done": r = await toggleDone(me, b.id); break;
    case "remove": r = await removeItem(me, b.id); break;
    case "settings": r = await saveSettings(me, b); break;
    case "person": r = await savePerson(me, b); break;
    case "feed": {
      const t = await icsToken(me, !!b.fresh); step(me.id, "planner_feed");
      const host = baseUrl(request).replace(/^https?:\/\//, "");
      r = { ok: true, https: `https://${host}/api/planner/ics?t=${t}`, webcal: `webcal://${host}/api/planner/ics?t=${t}` };
      break;
    }
    default: return fail("Unknown action.", 400);
  }
  return r.error ? fail(r.error, 400) : json(r);
}, { auth: true });
