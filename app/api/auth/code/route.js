import { sql, ensureUser } from "@/lib/db";
import { hashToken } from "@/lib/secure";
import { setSession } from "@/lib/session";
import { route, json, fail, body, normEmail } from "@/lib/util";
import { step } from "@/lib/journeys";

// Checks the 6-digit code from the email. Five wrong tries and the code stops working.
export const POST = route(async (request) => {
  const b = await body(request);
  const email = normEmail(b.email);
  const code = String(b.code || "").replace(/\D/g, "");
  if (code.length !== 6) return fail("Enter the 6-digit code from the email.");
  const t = (await sql`SELECT token_hash, code_hash, attempts FROM login_tokens
                       WHERE email = ${email} AND used = false AND expires_at > now() AND code_hash IS NOT NULL
                       ORDER BY created_at DESC LIMIT 1`)[0];
  if (!t) return fail("That code has expired. Ask for a new one.");
  if (t.attempts >= 5) return fail("Too many tries. Ask for a new code.");
  if (t.code_hash !== hashToken(email + ":" + code)) {
    await sql`UPDATE login_tokens SET attempts = attempts + 1 WHERE token_hash = ${t.token_hash}`;
    return fail(`That code isn’t right. ${Math.max(0, 4 - t.attempts)} ${4 - t.attempts === 1 ? "try" : "tries"} left.`);
  }
  await sql`UPDATE login_tokens SET used = true WHERE token_hash = ${t.token_hash}`;
  const u = await ensureUser(email); step(u && u.id, "signed_in", { how: "code" });
  const res = json({ ok: true });
  await setSession(res, email);
  return res;
});
