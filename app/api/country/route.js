import { ensureUser } from "@/lib/db";
import { COUNTRY_OPTIONS, countryOf, countryCodeOf, setCountry } from "@/lib/country";
import { route, json, fail, body } from "@/lib/util";

export const dynamic = "force-dynamic";

// The optional country on your profile. It sets the currency, price ranges and shops the gift elf uses.
export const GET = route(async (request, { email }) => {
  const u = await ensureUser(email);
  const ip = String(request.headers.get("x-vercel-ip-country") || "").toUpperCase();
  return json({ country: await countryCodeOf(u.id), options: COUNTRY_OPTIONS, guess: countryOf(ip) ? ip : null });
}, { auth: true });

export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const u = await ensureUser(email);
  try { return json({ country: await setCountry(u.id, b.country || null) }); }
  catch (e) { return fail(e.message); }
}, { auth: true });
