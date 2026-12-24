// Scanning a treasure hunt clue's QR code (24 Dec 2026). The code holds the link /h/<token>; that page calls this.
import { ensureUser } from "@/lib/db";
import { route, json, fail, body } from "@/lib/util";
import { scanToken } from "@/lib/hunt";

export const dynamic = "force-dynamic";
export const POST = route(async (request, { email }) => {
  const b = await body(request);
  const me = await ensureUser(email);
  const r = await scanToken(b.token, me);
  return r.error ? fail(r.error, 404) : json(r);
}, { auth: true });
