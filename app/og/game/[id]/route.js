import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gameShareInfo, statusLine, formatLine, shortDate } from "@/lib/gameShare";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The picture shown with a shared game link (1200×630, the size chat apps and social sites use).
// An advent calendar is drawn as its own wall of doors, with today's door lit gold and opened doors starred;
// a weekly puzzle as its weeks; a one-off challenge as one big gift. Never shows players or scores.
const W = 1200, H = 630;
const C = { night: "#0B231C", pine: "#1B4D3B", cream: "#FFFBF3", gold: "#E3B95A", goldDk: "#B8892B", holly: "#C0283C", hollyDk: "#9E1F31", green: "#1F5A44", mint: "#BFD3C8" };

// Fonts ship with the app (assets/fonts, open licences). If they're ever missing, the same files come from the
// public npm CDN; if that fails too, the picture still draws in the default font.
const FONT_FILES = [
  ["Figtree", 600, "figtree-latin-600-normal.woff", "@fontsource/figtree@5.3.0"],
  ["Figtree", 800, "figtree-latin-800-normal.woff", "@fontsource/figtree@5.3.0"],
  ["Mountains", 700, "mountains-of-christmas-latin-700-normal.woff", "@fontsource/mountains-of-christmas@5.3.0"]
];
let fonts;
async function loadFonts() {
  if (fonts) return fonts;
  const out = await Promise.all(FONT_FILES.map(async ([name, weight, file, pkg]) => {
    let data = await readFile(join(process.cwd(), "assets", "fonts", file)).catch(() => null);
    if (!data) data = await fetch(`https://cdn.jsdelivr.net/npm/${pkg}/files/${file}`, { signal: AbortSignal.timeout(4000) })
      .then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    return data ? { name, data, weight, style: "normal" } : null;
  }));
  const got = out.filter(Boolean);
  if (got.length === FONT_FILES.length) fonts = got;   // keep only a full set; otherwise try again next time
  return got;
}

const flex = (s = {}) => ({ display: "flex", ...s });
const Star = ({ size, color }) => <svg width={size} height={size} viewBox="0 0 24 24"><path d="M12 2.5l2.7 6.1 6.6.6-5 4.4 1.5 6.5L12 16.8 6.2 20.1l1.5-6.5-5-4.4 6.6-.6z" fill={color} /></svg>;
const Gift = ({ size }) => (
  <svg width={size} height={size} viewBox="4 4 40 40">
    <rect x="9" y="23" width="30" height="19" rx="3" fill="#C0283C" />
    <rect x="21" y="23" width="6" height="19" fill="#E3B95A" />
    <rect x="9" y="23" width="30" height="3" fill="#000" opacity=".15" />
    <rect x="6" y="15" width="36" height="8" rx="2.5" fill="#D8344A" />
    <rect x="21" y="15" width="6" height="8" fill="#E3B95A" />
    <path d="M24 15 C18 6 11 9 15 14 C17 16 21 15.5 24 15 Z M24 15 C30 6 37 9 33 14 C31 16 27 15.5 24 15 Z" fill="#E3B95A" />
    <circle cx="24" cy="14.5" r="2.6" fill="#F0C96A" />
  </svg>
);

// Fixed snowflakes, so the picture is the same every time for the same game.
// Kept to the edges, clear of the words and the doors.
const SNOW = [[480, 40, 4], [640, 40, 6], [1150, 60, 7], [30, 250, 3], [1172, 330, 4], [1170, 570, 5], [40, 600, 5], [330, 606, 4], [700, 604, 5], [960, 608, 4]];

function Doors({ i }) {
  const n = Math.max(1, Math.min(i.rounds, 42));
  const cols = i.kind === "weekly" ? Math.min(4, n) : n <= 12 ? 4 : n <= 30 ? 6 : 7;
  const rows = Math.ceil(n / cols), gap = 12, boxW = 470, boxH = 470;
  const tile = Math.floor(Math.min((boxW - gap * (cols - 1)) / cols, (boxH - gap * (rows - 1)) / rows));
  const shades = [C.holly, C.green, C.hollyDk, C.green, C.holly, C.hollyDk];
  const off = i.status === "cancelled";
  const doors = Array.from({ length: n }, (_, k) => {
    const d = k + 1;
    const done = i.status === "over" || (i.status === "live" && d < i.day);
    const now = i.status === "live" && d === i.day && !!i.todayType;
    const bg = now ? C.gold : done ? "#2B6A52" : shades[(d * 5) % shades.length];
    return (
      <div key={d} style={flex({
        width: tile, height: tile, borderRadius: Math.round(tile * 0.16), background: bg,
        border: `${Math.max(2, Math.round(tile * 0.05))}px solid ${now ? C.cream : C.gold}`,
        alignItems: "center", justifyContent: "center", position: "relative",
        boxShadow: now ? "0 0 40px 10px rgba(227,185,90,.55)" : "0 6px 0 rgba(0,0,0,.25)",
        opacity: off ? 0.4 : done ? 0.85 : 1
      })}>
        <div style={flex({ fontFamily: "Mountains", fontSize: Math.round(tile * (d > 9 ? 0.46 : 0.54)), color: now ? C.night : C.cream, lineHeight: 1 })}>
          {i.kind === "weekly" ? `W${d}` : String(d)}
        </div>
        {done && <div style={flex({ position: "absolute", top: Math.round(tile * 0.07), right: Math.round(tile * 0.07) })}><Star size={Math.round(tile * 0.28)} color={C.gold} /></div>}
      </div>
    );
  });
  const rowsEls = Array.from({ length: rows }, (_, r) => <div key={r} style={flex({ gap })}>{doors.slice(r * cols, r * cols + cols)}</div>);
  return <div style={flex({ flexDirection: "column", gap, padding: 26, borderRadius: 30, background: "rgba(255,251,243,.06)", border: "2px solid rgba(227,185,90,.35)" })}>{rowsEls}</div>;
}

function OneGift({ i }) {
  return (
    <div style={flex({ flexDirection: "column", alignItems: "center", gap: 18 })}>
      <div style={flex({ width: 380, height: 380, borderRadius: 999, alignItems: "center", justifyContent: "center", background: "radial-gradient(circle, rgba(227,185,90,.35) 0%, rgba(227,185,90,0) 70%)" })}>
        <Gift size={320} />
      </div>
      {/* A gift tag with the day it's played */}
      <div style={flex({ marginTop: -36, background: C.cream, color: C.holly, fontFamily: "Mountains", fontSize: 44, padding: "4px 26px", borderRadius: 12, border: `3px solid ${C.gold}`, transform: "rotate(-4deg)" })}>{shortDate(i.start)}</div>
    </div>
  );
}

function Picture({ i }) {
  const title = i.name.length <= 16 ? 96 : i.name.length <= 26 ? 80 : i.name.length <= 40 ? 64 : 52;
  return (
    <div style={flex({ width: W, height: H, position: "relative", fontFamily: "Figtree", color: C.cream,
      background: `radial-gradient(circle at 78% 45%, ${C.pine} 0%, ${C.night} 70%)` })}>
      {/* A ribbon across the top, like wrapping paper */}
      <div style={flex({ position: "absolute", left: 0, top: 0, width: W, height: 14,
        background: `repeating-linear-gradient(135deg, ${C.holly} 0px, ${C.holly} 22px, ${C.cream} 22px, ${C.cream} 34px, ${C.green} 34px, ${C.green} 56px, ${C.cream} 56px, ${C.cream} 68px)` })} />
      {SNOW.map(([x, y, r], k) => <div key={k} style={flex({ position: "absolute", left: x, top: y, width: r * 2, height: r * 2, borderRadius: 999, background: "rgba(255,255,255,.28)" })} />)}

      <div style={flex({ flexDirection: "column", width: 640, padding: "58px 0 54px 68px", justifyContent: "space-between" })}>
        <div style={flex({ flexDirection: "column" })}>
          <div style={flex({ alignItems: "center", gap: 12, fontSize: 26, fontWeight: 600, color: "#F4E7C8" })}><Gift size={44} />Santa’s Secret Space</div>
          <div style={flex({ marginTop: 34 })}>
            <div style={flex({ background: C.gold, color: C.night, fontWeight: 800, fontSize: 24, padding: "8px 20px", borderRadius: 999 })}>{formatLine(i)}</div>
          </div>
          <div style={flex({ marginTop: 18, fontFamily: "Mountains", fontSize: title, lineHeight: 1.04, color: C.cream, maxWidth: 560 })}>{i.name}</div>
          <div style={flex({ marginTop: 14, fontSize: 30, fontWeight: 600, color: C.gold })}>For everyone in {i.group}</div>
        </div>
        <div style={flex({ flexDirection: "column", gap: 10 })}>
          <div style={flex({ alignSelf: "flex-start", fontSize: 28, fontWeight: 800, color: C.cream, padding: "12px 22px", borderRadius: 18,
            background: "rgba(255,251,243,.08)", border: "2px solid rgba(227,185,90,.6)", maxWidth: 560, ...(statusLine(i).length > 38 ? { fontSize: 24 } : {}) })}>{statusLine(i)}</div>
          <div style={flex({ fontSize: 24, fontWeight: 600, color: C.mint })}>
            {i.status === "over" || i.status === "cancelled" ? (i.players ? `${i.players} ${i.players === 1 ? "person" : "people"} played. Tap to see how it went.` : "Tap to see how it went.")
              : i.players ? `${i.players} ${i.players === 1 ? "person" : "people"} playing. Tap to join in.` : "Tap to play. Members of the group only."}
          </div>
        </div>
      </div>

      <div style={flex({ flex: 1, alignItems: "center", justifyContent: "center", paddingRight: 40 })}>
        {i.kind === "once" ? <OneGift i={i} /> : <Doors i={i} />}
      </div>
    </div>
  );
}

export async function GET(request, { params }) {
  const p = await params;
  let info = null;
  try { info = await gameShareInfo(null, p.id); } catch {}
  const f = await loadFonts();
  const headers = { "Cache-Control": "public, max-age=1800, s-maxage=1800, stale-while-revalidate=86400" };
  if (!info) {
    // Unknown or removed game: a plain branded card, nothing about any game.
    return new ImageResponse(
      <div style={flex({ width: W, height: H, alignItems: "center", justifyContent: "center", gap: 28, background: `radial-gradient(circle at 50% 40%, ${C.pine} 0%, ${C.night} 75%)`, color: C.cream, fontFamily: "Mountains", fontSize: 72 })}>
        <Gift size={160} />Family games
      </div>, { width: W, height: H, ...(f.length ? { fonts: f } : {}), headers });
  }
  return new ImageResponse(<Picture i={info} />, { width: W, height: H, ...(f.length ? { fonts: f } : {}), headers });
}
