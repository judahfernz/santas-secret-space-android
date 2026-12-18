import { sql } from "@/lib/db";
import { newToken, hashToken, randomInt } from "@/lib/secure";
import { sendEmail } from "@/lib/email";
import { validLang } from "@/lib/lang";
import { tmail } from "@/lib/templates";
import { route, json, fail, body, EMAIL_RE, normEmail, baseUrl, safeNext } from "@/lib/util";

// Emails a 6-digit code (for typing in, which also works inside the installed app) and a one-tap link.
export const POST = route(async (request) => {
  const b = await body(request);
  const email = normEmail(b.email);
  if (!EMAIL_RE.test(email) || email.length > 120) return fail("Enter a valid email address.");
  const next = safeNext(b.next);

  const recent = await sql`SELECT 1 FROM login_tokens WHERE email = ${email} AND created_at > now() - interval '30 seconds'`;
  if (recent.length) return fail("We just sent a code. Check your inbox (and spam), or try again in 30 seconds.", 429);

  const token = newToken();
  const code = String(randomInt(1000000)).padStart(6, "0");
  await sql`DELETE FROM login_tokens WHERE expires_at < now() - interval '1 day'`;
  await sql`UPDATE login_tokens SET used = true WHERE email = ${email} AND used = false`;
  await sql`INSERT INTO login_tokens (token_hash, code_hash, email, next, expires_at)
            VALUES (${hashToken(token)}, ${hashToken(email + ":" + code)}, ${email}, ${next}, now() + interval '30 minutes')`;
  const url = `${baseUrl(request)}/api/auth/verify?token=${encodeURIComponent(token)}`;
  // The code comes in the language of the page they asked from.
  const r = await sendEmail({ to: email, ...(await tmail("login", { code }, url)), _lang: validLang(b.lang) || undefined });
  if (!r.ok) return fail("Couldn’t send the email: " + r.error, 502);
  return json({ ok: true });
});
