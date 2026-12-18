// Screenshots of every main screen. Usage: node shot-audit.mjs <outdir> [skin]
import { createRequire } from "node:module"; const require = createRequire((process.env.UI_WORK || "/tmp/ui-check") + "/app/package.json");
const { chromium, devices } = require("playwright");
import fs from "node:fs";
const out = process.argv[2] || "audit"; const skin = process.argv[3] || ""; const only = process.argv[4] ? process.argv[4].split(",") : null;
fs.mkdirSync(`${process.env.UI_WORK || "/tmp/ui-check"}/shots/${out}`, { recursive: true });
const A = JSON.parse(fs.readFileSync((process.env.UI_WORK || "/tmp/ui-check") + "/audit.json"));
const U = "http://localhost:3100";
const pages = [
  ["landing", null, "/"],
  ["signin", null, "/signin"],
  ["home-in", "org", "/"],
  ["profile", "a", "/profile"],
  ["g-home", "a", `/g/${A.gslug}`],
  ["g-chat", "a", `/g/${A.gslug}#chat`],
  ["g-games", "a", `/g/${A.gslug}#games`],
  ["g-people", "a", `/g/${A.gslug}#people`],
  ["g-tree", "a", `/g/${A.gslug}#tree`],
  ["g-cal", "a", `/g/${A.gslug}#calendar`],
  ["g-me", "org", `/g/${A.gslug}#me`],
  ["g-admin", "org", `/g/${A.gslug}`],
  ["g-invite", "org", `/g/${A.gslug}#invite`],
  ["game", "a", `/g/${A.gslug}/game/${A.sid}`],
  ["c-home", "a", `/c/${A.cslug}`],
  ["c-wish", "a", `/c/${A.cslug}#wishlist`],
  ["c-people", "a", `/c/${A.cslug}#people`],
  ["c-chats", "a", `/c/${A.cslug}#chats`],
  ["c-me", "a", `/c/${A.cslug}#me`],
  ["c-invite", null, `/c/${A.oslug}`],
  ["org-dash", "org", "/organizer"],
  ["org-contest", "org", `/organizer/${A.oid}`],
  ["org-emails", "org", "/organizer/emails"],
  ["groups", "a", "/groups"],
  ["org-santas", "org", "/organizer/santas"],
  ["org-groups", "org", "/organizer/groups"],
  ["org-games", "org", "/organizer/games"],
  ["org-traffic", "org", "/organizer/traffic"],
  ["org-blog", "org", "/organizer/blog"],
  ["org-settings", "org", "/organizer/settings"],
  ["blog", null, "/blog"],
  ["blog-post", null, "/blog/secret-santa-rules"],
  ["org-a", "a", "/organizer"],
  ["g-spin", "a", `/g/${A.gslug}/spin`],
  ["g-tombola", "a", `/g/${A.gslug}/tombola`],
  ["g-sketch", "a", `/g/${A.gslug}/sketch`],
  ["g-poker", "a", `/g/${A.gslug}/poker`],
  ["g-blackjack", "a", `/g/${A.gslug}/blackjack`],
  ["g-party", "a", `/g/${A.gslug}/party`],
  ["g-santa", "org", `/g/${A.gslug}/santa`]
];
// Google Fonts can't be reached from here: serve the same fonts from local copies.
const F = (process.env.UI_WORK || "/tmp/ui-check") + "/fonts";
const FACES = [["Figtree", [400, 600, 700, 800], "fontsource-figtree-5.3.0", "figtree"], ["Mountains of Christmas", [700], "fontsource-mountains-of-christmas-5.3.0", "mountains-of-christmas"],
  ["Jost", [400, 500, 600], "fontsource-jost-5.3.0", "jost"], ["Fredoka", [500, 600, 700], "fontsource-fredoka-5.3.0", "fredoka"], ["Marcellus", [400], "fontsource-marcellus-5.3.0", "marcellus"]];
const fontCss = FACES.flatMap(([fam, ws, dir, slug]) => ws.map(w => `@font-face{font-family:"${fam}";font-weight:${w};font-style:normal;font-display:swap;src:url(https://fonts.gstatic.com/local/${dir}/package/files/${slug}-latin-${w}-normal.woff2) format("woff2")}`)).join("\n");
async function fontRoutes(c) {
  await c.route("https://fonts.googleapis.com/**", r => r.fulfill({ contentType: "text/css", body: fontCss }));
  await c.route("https://fonts.gstatic.com/local/**", r => r.fulfill({ contentType: "font/woff2", body: fs.readFileSync(F + "/" + new URL(r.request().url()).pathname.replace("/local/", "")) }));
}
const b = await chromium.launch();
for (const [dev, opts] of [["phone", { ...devices["Pixel 7"] }], ["laptop", { viewport: { width: 1280, height: 800 } }]]) {
  for (const who of [null, "org", "a"]) {
    const c = await b.newContext({ ...opts, reducedMotion: "reduce" });
    if (who) { const [name, value] = A.ck[who].split("="); await c.addCookies([{ name, value, domain: "localhost", path: "/" }]); }
    await c.addInitScript(s => { try { localStorage.setItem("ss-installed", "1"); localStorage.setItem("ss-install-snooze", String(Date.now() + 864e5)); if (s) localStorage.setItem("ss-skin", s); } catch {} }, skin);
    await fontRoutes(c);
    const p = await c.newPage();
    for (const [name, w, path] of pages) {
      if (w !== who) continue; if (only && !only.includes(name)) continue;
      await p.goto(U + path, { waitUntil: "networkidle" }).catch(() => {});
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `${process.env.UI_WORK || "/tmp/ui-check"}/shots/${out}/${dev}-${name}.png`, fullPage: dev === "phone" });
    }
    await c.close();
  }
}
await b.close();
console.log("done");
