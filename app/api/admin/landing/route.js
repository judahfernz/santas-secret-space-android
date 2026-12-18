import { revalidatePath } from "next/cache";
import { landingLook, setLandingLook, LANDING_CHOICES } from "@/lib/landinglook";
import { route, json, body } from "@/lib/util";
import { sql } from "@/lib/db";
import { ensureSkin } from "@/lib/skinstore";

export const dynamic = "force-dynamic";

// Organizer panel → Looks → Landing page look (super organizer). "" = automatic.
export const GET = route(async () => {
  // How many people use each look for themselves (counts only, for Organizer panel → Looks).
  let people = [];
  try { await ensureSkin(); people = (await sql`SELECT skin, count(*)::int AS n FROM users WHERE skin IS NOT NULL GROUP BY skin ORDER BY n DESC`).map(r => ({ skin: r.skin, n: r.n })); } catch {}
  return json({ look: await landingLook(), choices: LANDING_CHOICES, people });
}, { superOnly: true });
export const POST = route(async (request, { email }) => {
  const { look } = await body(request);
  const v = await setLandingLook(String(look || ""), email);
  try { revalidatePath("/"); revalidatePath("/no"); } catch {}
  return json({ ok: true, look: v });
}, { superOnly: true });
