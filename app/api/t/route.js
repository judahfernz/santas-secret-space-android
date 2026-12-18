import { sql, userByEmail } from "@/lib/db";
import { route, json, clip, baseUrl } from "@/lib/util";
import { ensureAnalytics, classify, parseAgent, isBot, cleanPath } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const ID = /^[a-z0-9]{8,40}$/i;
const ok = () => new Response(null, { status: 204 });

// The page-view beacon from app/components/Track.js. Sent with navigator.sendBeacon as text, so it never slows a page down.
export const POST = route(async (request, { email }) => {
  const ua = request.headers.get("user-agent") || "";
  if (isBot(ua)) return ok();
  let b;
  try { b = JSON.parse(await request.text()); } catch { return ok(); }
  if (!b || !ID.test(String(b.v || "")) || !ID.test(String(b.s || ""))) return ok();
  const path = cleanPath(b.p);
  if (path.startsWith("/organizer") || path.startsWith("/api")) return ok();
  await ensureAnalytics();
  const kind = String(b.k || "view");

  if (kind === "leave" || kind === "click") {
    const ms = kind === "leave" ? Math.max(0, Math.min(36e5, Number(b.ms) | 0)) : null;
    await sql`INSERT INTO site_events (visitor, session, kind, name, path, ms) VALUES (${b.v}, ${b.s}, ${kind}, ${clip(b.n, 60)}, ${path}, ${ms})`;
    return ok();
  }
  if (kind !== "view") return ok();

  const self = (() => { try { return new URL(baseUrl(request)).hostname; } catch { return ""; } })();
  const u = b.u && typeof b.u === "object" ? b.u : {};
  const utm = { source: clip(u.source, 60), medium: clip(u.medium, 60), campaign: clip(u.campaign, 80), term: clip(u.term, 80), content: clip(u.content, 80) };
  const ref = clip(b.r, 300);
  const { source, channel } = classify(ref, utm, self);
  const refHost = (() => { if (ref.startsWith("android-app://")) return ref.slice(0, 80); try { const h = new URL(ref).hostname.replace(/^www\./, ""); return h === self.replace(/^www\./, "") ? "" : h; } catch { return ""; } })();
  const ft = b.f && typeof b.f === "object" ? b.f : {};
  const { device, os, browser } = parseAgent(ua);
  const h = request.headers;
  const dec = v => { try { return decodeURIComponent(v || ""); } catch { return v || ""; } };
  const me = email ? await userByEmail(email).catch(() => null) : null;
  // A private page's title can carry a group or Secret Santa name, so only public pages keep theirs.
  const title = path.includes("(") ? "" : clip(b.t, 140);
  await sql`INSERT INTO site_views (visitor, session, path, title, referrer, source, channel, first_source, first_channel,
      utm_source, utm_medium, utm_campaign, utm_term, utm_content, country, region, city, device, os, browser, lang, screen, new_visitor, user_id)
    VALUES (${b.v}, ${b.s}, ${path}, ${title}, ${refHost}, ${source}, ${channel}, ${clip(ft.source, 60) || source}, ${clip(ft.channel, 40) || channel},
      ${utm.source}, ${utm.medium}, ${utm.campaign}, ${utm.term}, ${utm.content},
      ${clip(h.get("x-vercel-ip-country"), 4)}, ${clip(dec(h.get("x-vercel-ip-country-region")), 40)}, ${clip(dec(h.get("x-vercel-ip-city")), 60)},
      ${device}, ${os}, ${browser}, ${clip(b.l, 12)}, ${Number.isFinite(+b.w) ? Math.min(10000, Math.max(0, b.w | 0)) : null}, ${!!b.n}, ${me ? me.id : null})`;
  return json({ source, channel }, 200);
});
