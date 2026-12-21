// In-app journeys (22 Dec 2026): batches from app/components/Journeys.js, sent with sendBeacon. See lib/journeys.js.
import { userByEmail } from "@/lib/db";
import { route } from "@/lib/util";
import { recordBatch } from "@/lib/journeys";

export const dynamic = "force-dynamic";
const ok = () => new Response(null, { status: 204 });
export const POST = route(async (request, { email }) => {
  let b; try { b = JSON.parse((await request.text()).slice(0, 60000)); } catch { return ok(); }
  const u = email ? await userByEmail(email).catch(() => null) : null;
  await recordBatch(b, u ? u.id : null, request.headers.get("user-agent")).catch(e => console.error("journeys", e && e.message));
  return ok();
});
