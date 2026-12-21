import { NextResponse } from "next/server";
import { sql, ensureSchema, ensureUser } from "@/lib/db";
import { hashToken } from "@/lib/secure";
import { setSession } from "@/lib/session";
import { safeNext } from "@/lib/util";
import { step } from "@/lib/journeys";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const origin = new URL(request.url).origin;
  try {
    await ensureSchema();
    const token = new URL(request.url).searchParams.get("token") || "";
    const rows = await sql`UPDATE login_tokens SET used = true
      WHERE token_hash = ${hashToken(token)} AND used = false AND expires_at > now() RETURNING email, next`;
    if (!rows.length) return NextResponse.redirect(origin + "/signin?login=expired");
    const u = await ensureUser(rows[0].email); step(u && u.id, "signed_in", { how: "link" });
    const res = NextResponse.redirect(origin + safeNext(rows[0].next));
    await setSession(res, rows[0].email);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.redirect(origin + "/signin?login=error");
  }
}
