// Opening a cast pass (19 Dec 2026): the TV's browser keeps the pass as a cookie and goes to the watch screen in TV mode.
import { NextResponse } from "next/server";
import { readPass, PASS_COOKIE, PASS_HOURS } from "@/lib/watchpass";

export async function GET(request, ctx) {
  const { token } = await ctx.params;
  const p = await readPass(token);
  const base = new URL(request.url).origin;
  if (!p || typeof p.p !== "string" || !p.p.startsWith("/g/")) return NextResponse.redirect(`${base}/`, 302);
  const res = NextResponse.redirect(`${base}${p.p}?watch=1&tv=1`, 302);
  res.cookies.set(PASS_COOKIE, token, { httpOnly: true, secure: base.startsWith("https"), sameSite: "lax", path: "/", maxAge: PASS_HOURS * 3600 });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
