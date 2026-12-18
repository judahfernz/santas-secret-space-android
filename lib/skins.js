import { SEASON_SKINS, PICK_SRC, pickSeason } from "./seasons";

// Site-wide looks ("skins"). The page reads the chosen one before it draws (see app/layout.js), so there's no flash.
// Classic needs nothing; the others set data-skin on <html> and load their display font.
export const SKINS = [
  { id: "classic", name: "Christmas Eve", blurb: "Midnight pines, holly and gold. The original.", theme: "#0E2A22",
    swatch: ["#0E2A22", "#C0283C", "#E3B95A", "#FFFBF3"] },
  { id: "nordic", name: "Nordic", blurb: "Light and calm. White, spruce and lingonberry, with straw ornaments.", theme: "#F1F2EF", font: "Jost:wght@400;500;600",
    swatch: ["#F1F2EF", "#2E4A42", "#B23A3A", "#FFFFFF"] },
  { id: "frost", name: "Northern lights", blurb: "Wintry, not Christmassy. Night blue, ice and an aurora.", theme: "#0A1424", font: "Marcellus",
    swatch: ["#0A1424", "#9FE3E8", "#D9466F", "#F5F9FD"] },
  // Added 6 Dec 2026 (styles in app/skins-more.css). Original designs, not tied to any brand or character.
  { id: "pinkpop", name: "Pink Pop", blurb: "Bubblegum pink, glitter and hearts. Loud and happy.", theme: "#FFE6F2", font: "Fredoka:wght@500;600;700",
    swatch: ["#FFE6F2", "#E6338C", "#FF9FCF", "#FFFFFF"] },
  { id: "arcade", name: "Pixel Arcade", blurb: "8-bit fun. Pixel letters, neon and chunky buttons.", theme: "#10102A", font: "Pixelify+Sans:wght@500;700",
    swatch: ["#10102A", "#FFD23F", "#FF3B3B", "#FFFFFF"] },
  { id: "mono", name: "Monochrome", blurb: "Pure black and white. Nothing else.", theme: "#FFFFFF", font: "Space+Grotesk:wght@500;700",
    swatch: ["#FFFFFF", "#000000", "#000000", "#FFFFFF"] },
  // Added 6 Dec 2026 (styles in app/skins-sunset.css). An original design, not tied to any game or brand.
  { id: "sunset", name: "Sunset City", blurb: "Neon sunset, palm trees and a city skyline. Hot pink, orange and teal.", theme: "#160A26", font: "Bebas+Neue",
    swatch: ["#160A26", "#FF2E88", "#FF9F45", "#FFFFFF"] },
  // Added 11 Dec 2026: seasons and festivals (lib/seasons.js, styles in app/skins-seasons.css).
  ...SEASON_SKINS
];
export const SKIN_IDS = SKINS.map(s => s.id);
// 11 Dec 2026: "auto" is a choice, not a look: it follows the seasons and festivals where the person is (the same rules
// as the landing page, lib/seasons.js), worked out on their own device. Christmas Eve from 1 to 26 December.
export const AUTO = "auto";
export const validSkin = s => (s === AUTO || SKIN_IDS.includes(s) ? s : "classic");
const tzHere = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };
// The look to show for a choice: itself, or for "auto" today's season or festival.
export const resolveSkin = id => (id === AUTO ? pickSeason(new Date(), tzHere(), "") : (SKIN_IDS.includes(id) ? id : "classic"));

// Runs in <head> before the page draws. Kept tiny and dependency-free.
export const SKIN_BOOT = `(function(){try{var S=${JSON.stringify(Object.fromEntries(SKINS.map(s => [s.id, [s.font || "", s.theme]])))};var s=localStorage.getItem('ss-skin');if(s==='auto'){var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}s=(${PICK_SRC})(new Date(),tz,'')}if(!s||!S[s]||s==='classic')return;var d=document.documentElement;d.setAttribute('data-skin',s);if(S[s][0]){var l=document.createElement('link');l.rel='stylesheet';l.id='ss-skin-font';l.href='https://fonts.googleapis.com/css2?family='+S[s][0]+'&display=swap';document.head.appendChild(l)}var m=document.querySelector('meta[name=theme-color]');if(m)m.content=S[s][1]}catch(e){}})();`;

// Switch the look right away (client only).
export function applySkin(id) {
  const s = SKINS.find(x => x.id === resolveSkin(id)) || SKINS[0];
  const d = document.documentElement;
  if (s.id === "classic") d.removeAttribute("data-skin"); else d.setAttribute("data-skin", s.id);
  try { localStorage.setItem("ss-skin", id === AUTO ? AUTO : s.id); } catch {}
  const old = document.getElementById("ss-skin-font");
  if (s.font && (!old || !old.href.includes(s.font.split(":")[0]))) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.id = "ss-skin-font";
    l.href = `https://fonts.googleapis.com/css2?family=${s.font}&display=swap`;
    if (old) old.replaceWith(l); else document.head.appendChild(l);
  }
  const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = s.theme;
}
export function currentSkin() {
  try { return validSkin(localStorage.getItem("ss-skin")); } catch { return "classic"; }
}
