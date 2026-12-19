import { NextResponse } from "next/server";
import { ensureSchema } from "./db";
import { getSessionEmail } from "./session";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const normEmail = e => String(e || "").trim().toLowerCase();
export const clip = (v, n) => String(v ?? "").trim().slice(0, n);

// The super organizer (ADMIN_EMAIL) sees every organizer and every Secret Santa.
export function isSuperEmail(email) {
  const admins = String(process.env.ADMIN_EMAIL || "").split(",").map(normEmail).filter(Boolean);
  return !!email && admins.includes(normEmail(email));
}

export function baseUrl(request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (request) return new URL(request.url).origin;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return "";
}

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

// Wraps a route: sets up the database, reads the signed-in email and route params, turns crashes into a readable error.
import { passEmail } from "./watchpass";

export function route(handler, { auth = false, superOnly = false } = {}) {
  return async (request, ctx) => {
    try {
      await ensureSchema();
      const params = ctx && ctx.params ? await ctx.params : {};
      // A cast pass (19 Dec 2026) stands in for the session only on watch-only GETs for its own group (lib/watchpass.js).
      const email = (await getSessionEmail(request)) || (!superOnly ? await passEmail(request, params.slug) : null);
      if ((auth || superOnly) && !email) return fail("Please sign in first.", 401);
      if (superOnly && !isSuperEmail(email)) return fail("Only the super organizer can do that.", 403);
      return await handler(request, { email, params, isSuper: isSuperEmail(email) });
    } catch (e) {
      console.error(e);
      return fail(e && e.message ? e.message : "Something went wrong.", 500);
    }
  };
}

export async function body(request) {
  try { return await request.json(); } catch { return {}; }
}

export function safeNext(next) {
  const n = String(next || "/");
  return n.startsWith("/") && !n.startsWith("//") ? n.slice(0, 300) : "/";
}
