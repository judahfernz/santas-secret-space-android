// The seasonal and festival looks' styles (11 Dec 2026), built from code so the artwork stays small to keep in the
// source: served as one stylesheet by app/looks/seasons.css/route.js (cached). Winter, Spring, Summer, Autumn,
// New Year, Lunar New Year, Eid, Easter, Halloween and Diwali: a palette, a display font, the header scenery drawn
// as one SVG, and a small preview for the Look picker. Original artwork, not tied to any brand or character.
// (scripts/gen-seasons.py is the first version of this; this file is the one the site uses.)
const W = 1440, H = 620;
const f0 = n => Math.round(n);
const enc = s => encodeURIComponent(s).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",").replace(/%3B/g, ";").replace(/'/g, "'");
const svg = (body, sky) => `url("data:image/svg+xml,${enc(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMax slice'>${body}</svg>`)}")`;
function rng(seed) { let a = seed * 2654435761 >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const uni = (r, a, b) => a + (b - a) * r();
const pickR = (r, list) => list[Math.floor(r() * list.length)];

function hills(y, amp, color, seed, n = 7, op = 1) {
  const r = rng(seed), pts = [];
  for (let i = 0; i <= n; i++) pts.push([i * W / n, y - uni(r, 0, amp)]);
  let d = `M0 ${H} L0 ${f0(pts[0][1])} `;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += `C${f0(cx)} ${f0(y0)} ${f0(cx)} ${f0(y1)} ${f0(x1)} ${f0(y1)} `; }
  return `<path d='${d}L${W} ${H}Z' fill='${color}' opacity='${op}'/>`;
}
function pine(x, base, h, color) {
  const w = h * .42, P = (a, b) => `${f0(a)} ${f0(b)}`;
  return `<path d='M${P(x, base - h)} L${P(x - w * .55, base - h * .45)} L${P(x - w * .3, base - h * .45)} L${P(x - w * .75, base - h * .1)} L${P(x - w * .35, base - h * .1)} L${P(x - w, base)} L${P(x + w, base)} L${P(x + w * .35, base - h * .1)} L${P(x + w * .75, base - h * .1)} L${P(x + w * .3, base - h * .45)} L${P(x + w * .55, base - h * .45)}Z' fill='${color}'/>`;
}
function stars(n, seed, color, ymax = 320, rmax = 1.8) {
  const r = rng(seed); let s = "";
  for (let i = 0; i < n; i++) s += `<circle cx='${f0(uni(r, 0, W))}' cy='${f0(uni(r, 10, ymax))}' r='${uni(r, .6, rmax).toFixed(1)}' fill='${color}' opacity='${uni(r, .4, 1).toFixed(2)}'/>`;
  return s;
}
const blossom = (x, y, s, c) => [0, 1, 2, 3, 4].map(i => { const a = i * 2 * Math.PI / 5; return `<circle cx='${f0(x + Math.cos(a) * s * .55)}' cy='${f0(y + Math.sin(a) * s * .55)}' r='${f0(s * .45)}' fill='${c}'/>`; }).join("") + `<circle cx='${f0(x)}' cy='${f0(y)}' r='${f0(s * .25)}' fill='#FFE38A'/>`;
const clouds = list => list.map(([x, y, rx]) => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${f0(rx * .35)}' fill='#fff' opacity='.85'/>`).join("");
const range = (a, b, step) => { const o = []; for (let x = a; x < b; x += step) o.push(x); return o; };

const LOOKS = {};

// Winter: twilight blue, snowy hills, frosted pines, pale moon (snowflakes stay on)
LOOKS.winter = {
  sky: [[0, "#0F2742"], [55, "#2E5E8C"], [100, "#8DB8DD"]], flakes: true,
  art: stars(60, 1, "#fff", 260) + "<circle cx='1130' cy='130' r='48' fill='#F4F8FF' opacity='.9'/><circle cx='1130' cy='130' r='80' fill='#F4F8FF' opacity='.12'/>"
    + hills(470, 70, "#B9D3EA", 2) + range(60, 1440, 115).map(x => pine(x, 470 + (x % 3) * 6, 70 + (x * 7) % 50, "#2B577F")).join("")
    + hills(530, 50, "#DCEAF6", 3) + range(130, 1440, 260).map(x => pine(x, 540, 90 + (x * 3) % 60, "#1D4466")).join("") + hills(585, 30, "#FFFFFF", 4),
  page: "#0F2742", night2: "#1B3A5C", holly: "#3E7CB1", hollydk: "#2C5F8C", gold: "#CFE3F3", golddk: "#9FC2E0", pine: "#2B577F", frost: "#CFE3F3", font: '"Nunito"',
  h1: "color:#FFFFFF;text-shadow:0 2px 0 #1B3A5C,0 0 24px rgba(207,227,243,.6);font-weight:800;letter-spacing:-.01em", lede: "#E6F1FA",
  prev: "linear-gradient(180deg,#0F2742,#2E5E8C 60%,#DCEAF6 60%)", motif: "❄  ❅  ❄", mcolor: "#FFFFFF"
};

// Spring: soft sky, green hills, blossom branches and drifting petals
{
  const r = rng(5);
  let b = "<circle cx='260' cy='120' r='60' fill='#FFF6C9' opacity='.9'/>" + clouds([[520, 110, 70], [580, 95, 50], [980, 150, 85], [1060, 135, 55]]);
  b += hills(470, 60, "#A6DB8F", 6) + hills(530, 50, "#77C26E", 7) + hills(585, 35, "#4FA55A", 8);
  b += "<path d='M1440 40 C1300 60 1200 120 1080 150 M1250 92 C1230 130 1240 170 1200 200 M1360 55 C1340 90 1350 120 1320 150' stroke='#6B4A3A' stroke-width='9' fill='none' stroke-linecap='round'/>";
  b += "<path d='M0 70 C120 90 210 140 330 170 M140 98 C170 130 160 160 200 190' stroke='#6B4A3A' stroke-width='9' fill='none' stroke-linecap='round'/>";
  for (const [x, y] of [[1090, 148], [1150, 128], [1210, 108], [1300, 72], [1205, 196], [1240, 160], [1325, 146], [1350, 110], [1400, 52], [40, 74], [110, 92], [180, 118], [250, 148], [320, 168], [200, 186], [165, 140]])
    b += blossom(x, y, uni(r, 16, 24), pickR(r, ["#F7A8C4", "#F48FB6", "#FBC4D8"]));
  for (let i = 0; i < 22; i++) { const x = uni(r, 320, 1250), y = uni(r, 200, 430), a = uni(r, 0, 180); b += `<ellipse cx='${f0(x)}' cy='${f0(y)}' rx='6' ry='3.5' fill='#F48FB6' opacity='.85' transform='rotate(${f0(a)} ${f0(x)} ${f0(y)})'/>`; }
  LOOKS.spring = { sky: [[0, "#8ED1F5"], [60, "#CDEBFA"], [100, "#F2FBFF"]], art: b, light: true,
    page: "#1E4A35", night2: "#2A5E45", holly: "#E0568F", hollydk: "#B83E70", gold: "#FFD45C", golddk: "#E0B43A", pine: "#3E8E4E", frost: "#D9F0D2", font: '"Baloo 2"',
    h1: "color:#1E4A35;text-shadow:0 2px 0 #fff,0 0 18px rgba(255,255,255,.9);font-weight:700", lede: "#1E3B2C",
    prev: "linear-gradient(180deg,#8ED1F5,#CDEBFA 55%,#77C26E 55%)", motif: "✿  ❀  ✿", mcolor: "#E0568F" };
}

// Summer: big sun, turquoise sea, waves, warm sand, a striped beach umbrella
{
  let b = "<circle cx='1080' cy='190' r='95' fill='#FFE66D'/><circle cx='1080' cy='190' r='140' fill='#FFE66D' opacity='.25'/>";
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; b += `<line x1='${f0(1080 + Math.cos(a) * 155)}' y1='${f0(190 + Math.sin(a) * 155)}' x2='${f0(1080 + Math.cos(a) * 195)}' y2='${f0(190 + Math.sin(a) * 195)}' stroke='#FFE66D' stroke-width='8' stroke-linecap='round' opacity='.8'/>`; }
  b += "<path d='M0 400 L1440 400 L1440 620 L0 620Z' fill='#16A6B6'/>";
  for (const [y, c] of [[420, "#2BC0CE"], [450, "#13909E"], [480, "#2BC0CE"]]) b += `<path d='M0 ${y} ${"q45 -14 90 0 ".repeat(17)}' stroke='${c}' stroke-width='6' fill='none' opacity='.8'/>`;
  b += hills(545, 25, "#F6D48B", 9) + hills(590, 15, "#EFC26A", 10);
  b += "<path d='M250 560 L265 395' stroke='#7A4A2A' stroke-width='7'/><path d='M170 405 Q265 330 360 405Z' fill='#FF5C5C'/><path d='M205 405 Q265 345 265 330 Q265 345 300 405Z' fill='#fff'/>";
  b += "<path d='M300 405 Q330 360 360 405Z' fill='#FFE066'/><path d='M170 405 Q200 360 230 405Z' fill='#FFE066'/><path d='M620 380 l26 -10 26 10Z' fill='#fff' opacity='.9'/><path d='M640 380 l6 -46 22 46Z' fill='#fff'/>";
  LOOKS.summer = { sky: [[0, "#2EC4F1"], [60, "#9BE3F7"], [100, "#FFF1C2"]], art: b, light: true,
    page: "#0B4F5C", night2: "#0E6474", holly: "#FF7A1A", hollydk: "#D95F05", gold: "#FFE066", golddk: "#E6C13D", pine: "#0FA3B1", frost: "#BFF1F5", font: '"Lilita One"',
    h1: "color:#FFFFFF;text-shadow:0 3px 0 #0B6F7C,0 0 20px rgba(11,79,92,.55);font-weight:400;letter-spacing:.01em", lede: "#06333B",
    prev: "linear-gradient(180deg,#2EC4F1,#9BE3F7 50%,#16A6B6 50%,#16A6B6 78%,#F6D48B 78%)", motif: "☀", mcolor: "#FFE066" };
}

// Autumn: golden evening, copper hills, round trees, falling leaves
{
  const r = rng(11);
  const leaf = (x, y, s, a, c) => `<path d='M${f0(x)} ${f0(y)} q${f0(s * .6)} ${f0(-s * .6)} ${f0(s * 1.2)} 0 q${f0(-s * .6)} ${f0(s * .6)} ${f0(-s * 1.2)} 0Z' fill='${c}' transform='rotate(${f0(a)} ${f0(x)} ${f0(y)})'/>`;
  let b = "<circle cx='360' cy='230' r='80' fill='#FFD27A' opacity='.85'/>" + hills(430, 60, "#9E4A2A", 12, 7, .9);
  for (const x of range(90, 1440, 150)) b += `<circle cx='${x}' cy='${f0(430 - uni(r, 20, 60))}' r='${f0(uni(r, 28, 46))}' fill='${pickR(r, ["#D9642B", "#E9A93B", "#B8401F"])}'/><rect x='${x - 4}' y='${f0(430 - uni(r, 10, 30))}' width='8' height='60' fill='#4A2418'/>`;
  b += hills(510, 45, "#7A3320", 13);
  for (const x of range(170, 1440, 290)) b += `<circle cx='${x}' cy='${f0(510 - uni(r, 30, 70))}' r='${f0(uni(r, 36, 58))}' fill='${pickR(r, ["#C2571A", "#E08A2E", "#9C2F18"])}'/><rect x='${x - 5}' y='${f0(510 - uni(r, 15, 30))}' width='10' height='70' fill='#3A1C12'/>`;
  b += hills(580, 30, "#4E2014", 14);
  for (let i = 0; i < 30; i++) b += leaf(uni(r, 80, 1380), uni(r, 60, 400), uni(r, 10, 18), uni(r, 0, 360), pickR(r, ["#E9A93B", "#D9642B", "#B8401F", "#F2C14E"]));
  LOOKS.autumn = { sky: [[0, "#3B2340"], [45, "#C86B3C"], [100, "#F3B562"]], art: b,
    page: "#2B1A14", night2: "#3D2519", holly: "#C2571A", hollydk: "#9C4212", gold: "#E9A93B", golddk: "#C2871E", pine: "#7A3320", frost: "#F6D9B8", font: '"Fraunces"',
    h1: "color:#FFF4E2;text-shadow:0 2px 0 #4E2014,0 0 22px rgba(78,32,20,.7);font-weight:800", lede: "#FFE9CF",
    prev: "linear-gradient(180deg,#3B2340,#C86B3C 55%,#9E4A2A 55%)", motif: "🍂", mcolor: "#E9A93B" };
}

// New Year: midnight, gold and pink fireworks over a skyline
{
  const r = rng(21);
  const burst = (x, y, rad, c, n = 16) => { let o = ""; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; o += `<line x1='${f0(x + Math.cos(a) * rad * .25)}' y1='${f0(y + Math.sin(a) * rad * .25)}' x2='${f0(x + Math.cos(a) * rad)}' y2='${f0(y + Math.sin(a) * rad)}' stroke='${c}' stroke-width='3' stroke-linecap='round'/><circle cx='${f0(x + Math.cos(a) * rad * 1.12)}' cy='${f0(y + Math.sin(a) * rad * 1.12)}' r='3' fill='${c}'/>`; } return o + `<circle cx='${x}' cy='${y}' r='${f0(rad * .12)}' fill='${c}' opacity='.6'/>`; };
  let b = stars(90, 22, "#fff", 400);
  for (const [x, y, rad, c] of [[230, 150, 95, "#E7C15A"], [520, 90, 60, "#FF5C8A"], [850, 170, 110, "#7FE3FF"], [1180, 110, 85, "#E7C15A"], [1330, 250, 55, "#FF5C8A"], [640, 280, 50, "#E7C15A"]]) b += burst(x, y, rad, c);
  let x = 0;
  while (x < W) {
    const w = uni(r, 50, 110), h = uni(r, 80, 230); b += `<rect x='${f0(x)}' y='${f0(H - h)}' width='${f0(w)}' height='${f0(h)}' fill='#070A22'/>`;
    for (let j = 0; j < Math.floor(h / 18) * 4; j++) if (r() < .22) b += `<rect x='${f0(x + 6 + (j % 4) * (w - 12) / 4)}' y='${f0(H - h + 10 + Math.floor(j / 4) * 18)}' width='5' height='8' fill='#E7C15A'/>`;
    x += w + uni(r, 0, 8);
  }
  LOOKS.newyear = { sky: [[0, "#05071C"], [60, "#121A52"], [100, "#26307A"]], art: b,
    page: "#0B1033", night2: "#161C4D", holly: "#FF5C8A", hollydk: "#D93E6C", gold: "#E7C15A", golddk: "#C29A35", pine: "#3A47A8", frost: "#C9D0FF", font: '"Playfair Display"',
    h1: "color:#FFF6DC;text-shadow:0 0 6px rgba(231,193,90,.9),0 0 30px rgba(231,193,90,.45);font-weight:800", lede: "#E9ECFF",
    prev: "radial-gradient(circle at 30% 35%,#E7C15A 0 3px,transparent 4px),radial-gradient(circle at 70% 30%,#FF5C8A 0 3px,transparent 4px),linear-gradient(180deg,#05071C,#26307A)", motif: "✺   ✹", mcolor: "#E7C15A" };
}

// Lunar New Year: red sky, gold clouds, hanging lanterns, plum blossom
{
  const lantern = (x, y, s) => `<line x1='${x}' y1='0' x2='${x}' y2='${f0(y - s * .7)}' stroke='#F5C542' stroke-width='2'/><rect x='${f0(x - s * .35)}' y='${f0(y - s * .72)}' width='${f0(s * .7)}' height='${f0(s * .14)}' rx='3' fill='#F5C542'/>`
    + `<ellipse cx='${x}' cy='${y}' rx='${f0(s * .62)}' ry='${f0(s * .62)}' fill='#E01F2B'/><ellipse cx='${x}' cy='${y}' rx='${f0(s * .3)}' ry='${f0(s * .62)}' fill='none' stroke='#F5C542' stroke-width='2' opacity='.8'/>`
    + `<rect x='${f0(x - s * .35)}' y='${f0(y + s * .58)}' width='${f0(s * .7)}' height='${f0(s * .14)}' rx='3' fill='#F5C542'/>`
    + `<path d='M${f0(x - s * .12)} ${f0(y + s * .72)} L${f0(x - s * .18)} ${f0(y + s * 1.15)} M${x} ${f0(y + s * .72)} L${x} ${f0(y + s * 1.2)} M${f0(x + s * .12)} ${f0(y + s * .72)} L${f0(x + s * .18)} ${f0(y + s * 1.15)}' stroke='#F5C542' stroke-width='2'/>`;
  const cloud = (x, y, s) => `<path d='M${x} ${y} q${f0(s * .2)} ${f0(-s * .5)} ${f0(s * .5)} ${f0(-s * .2)} q${f0(s * .25)} ${f0(-s * .45)} ${f0(s * .6)} ${f0(-s * .1)} q${f0(s * .45)} ${f0(-s * .15)} ${f0(s * .5)} ${f0(s * .3)}Z' fill='none' stroke='#F5C542' stroke-width='3' opacity='.55'/>`;
  let b = cloud(120, 380, 220) + cloud(900, 330, 260) + cloud(520, 460, 200) + cloud(1150, 470, 230);
  for (const [x, y, s] of [[160, 170, 80], [380, 110, 60], [1060, 120, 64], [1290, 190, 86], [720, 80, 44]]) b += lantern(x, y, s);
  b += "<path d='M560 620 C600 540 640 520 700 500 M640 530 C660 500 690 470 740 460' stroke='#4A1A12' stroke-width='8' fill='none' stroke-linecap='round'/>";
  b += [[700, 500], [740, 460], [670, 515], [610, 560], [720, 480]].map(([x, y]) => blossom(x, y, 14, "#FFD1DC")).join("") + hills(600, 20, "#5A0710", 23);
  LOOKS.lunar = { sky: [[0, "#7A0A16"], [60, "#B3111F"], [100, "#D9343E"]], art: b,
    page: "#5A0710", night2: "#7A0A16", holly: "#D4141F", hollydk: "#A80E17", gold: "#F5C542", golddk: "#D1A021", pine: "#8A1A12", frost: "#FFD9A8", font: '"Yeseva One"',
    h1: "color:#FFE7A8;text-shadow:0 2px 0 #5A0710,0 0 24px rgba(245,197,66,.55);font-weight:400", lede: "#FFF0D6",
    prev: "radial-gradient(circle at 30% 45%,#E01F2B 0 12px,transparent 13px),radial-gradient(circle at 70% 40%,#E01F2B 0 9px,transparent 10px),linear-gradient(180deg,#7A0A16,#D9343E)", motif: "🏮", mcolor: "#F5C542" };
}

// Eid: deep green night, golden crescent and stars, domes and minarets, hanging lanterns
{
  const fanoos = (x, y, s) => `<line x1='${x}' y1='0' x2='${x}' y2='${f0(y - s * .6)}' stroke='#E2B654' stroke-width='2'/>`
    + `<path d='M${x} ${f0(y - s * .65)} L${f0(x - s * .3)} ${f0(y - s * .3)} L${f0(x - s * .3)} ${f0(y + s * .35)} L${x} ${f0(y + s * .65)} L${f0(x + s * .3)} ${f0(y + s * .35)} L${f0(x + s * .3)} ${f0(y - s * .3)}Z' fill='#E2B654'/>`
    + `<path d='M${x} ${f0(y - s * .4)} L${f0(x - s * .16)} ${f0(y - s * .18)} L${f0(x - s * .16)} ${f0(y + s * .25)} L${x} ${f0(y + s * .42)} L${f0(x + s * .16)} ${f0(y + s * .25)} L${f0(x + s * .16)} ${f0(y - s * .18)}Z' fill='#FFE9A6'/>`;
  let b = stars(80, 31, "#FFF3C4", 380, 2.2) + "<circle cx='1080' cy='150' r='78' fill='#E2B654'/><circle cx='1112' cy='128' r='70' fill='#0B3B38'/>";
  for (const [x, y, s] of [[180, 150, 70], [330, 95, 50], [1320, 210, 64]]) b += fanoos(x, y, s);
  b += "<g fill='#062523'><path d='M380 620 L380 470 Q500 340 620 470 L620 620Z'/><rect x='470' y='330' width='14' height='30' rx='7'/><path d='M477 300 l6 30 -12 0Z'/>"
    + "<rect x='300' y='360' width='34' height='260'/><path d='M300 360 Q317 310 334 360Z'/><rect x='312' y='300' width='10' height='20'/>"
    + "<rect x='666' y='380' width='34' height='240'/><path d='M666 380 Q683 330 700 380Z'/><rect x='678' y='320' width='10' height='20'/>"
    + "<path d='M760 620 L760 520 Q830 440 900 520 L900 620Z'/><path d='M0 620 L0 560 L280 560 L280 620Z'/><path d='M900 620 L900 545 L1440 545 L1440 620Z'/>"
    + "<path d='M1000 545 L1000 470 Q1060 400 1120 470 L1120 545Z'/></g>";
  LOOKS.eid = { sky: [[0, "#051F1D"], [60, "#0B3B38"], [100, "#14615A"]], art: b,
    page: "#0B3B38", night2: "#0E4B47", holly: "#127A6E", hollydk: "#0D5E55", gold: "#E2B654", golddk: "#BF9334", pine: "#127A6E", frost: "#CDEDE6", font: '"Amiri"',
    h1: "color:#FFF3D1;text-shadow:0 0 6px rgba(226,182,84,.7),0 0 26px rgba(226,182,84,.35);font-weight:700", lede: "#E8F6F2",
    prev: "radial-gradient(circle at 70% 35%,#E2B654 0 11px,transparent 12px),radial-gradient(circle at 75% 30%,#0B3B38 0 10px,transparent 11px),linear-gradient(180deg,#051F1D,#14615A)", motif: "✦ ☾ ✦", mcolor: "#E2B654" };
}

// Easter: pastel sky, meadow, painted eggs and tulips
{
  const r = rng(41);
  const egg = (x, y, s, c1, c2) => `<ellipse cx='${f0(x)}' cy='${f0(y)}' rx='${f0(s * .72)}' ry='${f0(s)}' fill='${c1}'/>`
    + `<path d='M${f0(x - s * .7)} ${f0(y - s * .1)} q${f0(s * .35)} ${f0(-s * .25)} ${f0(s * .7)} 0 t${f0(s * .7)} 0' stroke='${c2}' stroke-width='${f0(s * .16)}' fill='none'/>`
    + `<path d='M${f0(x - s * .62)} ${f0(y + s * .35)} L${f0(x + s * .62)} ${f0(y + s * .35)}' stroke='${c2}' stroke-width='${f0(s * .1)}' stroke-dasharray='${f0(s * .15)} ${f0(s * .12)}'/>`;
  const tulip = (x, y, c) => `<path d='M${x} ${y} L${x} ${y - 70}' stroke='#4FA55A' stroke-width='5'/><path d='M${x} ${y - 30} q-24 -10 -26 -34 q18 6 26 26' fill='#5FB36A'/><path d='M${x - 16} ${y - 92} L${x - 16} ${y - 66} Q${x} ${y - 52} ${x + 16} ${y - 66} L${x + 16} ${y - 92} L${x + 8} ${y - 80} L${x} ${y - 96} L${x - 8} ${y - 80}Z' fill='${c}'/>`;
  let b = "<circle cx='1180' cy='130' r='62' fill='#FFF3B0' opacity='.95'/>" + clouds([[300, 120, 80], [370, 105, 55], [820, 160, 70]]) + hills(480, 50, "#CFEFC2", 42) + hills(545, 40, "#A9DE97", 43);
  for (const x of range(60, 1440, 120)) b += tulip(x, 560, pickR(r, ["#F48FB6", "#FFD45C", "#B79CF2", "#FF9F7A"]));
  b += hills(600, 22, "#8ACB79", 44);
  for (const [x, s, c1, c2] of [[250, 40, "#B79CF2", "#FFF3B0"], [330, 32, "#FFD45C", "#F48FB6"], [1050, 44, "#8FD3F4", "#FFFFFF"], [1140, 34, "#F48FB6", "#B79CF2"], [1210, 38, "#FFF3B0", "#7BC67E"], [700, 30, "#FF9F7A", "#FFF3B0"]]) b += egg(x, 585 - s * .6, s, c1, c2);
  LOOKS.easter = { sky: [[0, "#CBB8FF"], [60, "#EDE3FF"], [100, "#FFF6E0"]], art: b, light: true,
    page: "#3B2A66", night2: "#4A367D", holly: "#8C6BD6", hollydk: "#6E50B8", gold: "#F7C948", golddk: "#D9A928", pine: "#5FB36A", frost: "#E6DBFF", font: '"Baloo 2"',
    h1: "color:#3B2A66;text-shadow:0 2px 0 #fff,0 0 18px rgba(255,255,255,.9);font-weight:700", lede: "#33245A",
    prev: "linear-gradient(180deg,#CBB8FF,#EDE3FF 55%,#A9DE97 55%)", motif: "🥚 🌷", mcolor: "#8C6BD6" };
}

// Halloween: purple night with an orange horizon, huge moon, bats, a bare tree, grinning pumpkins (spooky, not gory)
{
  const bat = (x, y, s) => `<path d='M${x} ${y} q${f0(-s * .3)} ${f0(-s * .35)} ${f0(-s)} ${f0(-s * .2)} q${f0(s * .25)} ${f0(s * .15)} ${f0(s * .2)} ${f0(s * .45)} q${f0(s * .25)} ${f0(-s * .1)} ${f0(s * .4)} ${f0(s * .05)} q${f0(s * .15)} ${f0(-s * .2)} ${f0(s * .4)} ${f0(-s * .3)} q${f0(s * .25)} ${f0(s * .1)} ${f0(s * .4)} ${f0(s * .3)} q${f0(s * .15)} ${f0(-s * .15)} ${f0(s * .4)} ${f0(-s * .05)} q${f0(-s * .05)} ${f0(-s * .25)} ${f0(s * .2)} ${f0(-s * .45)} q${f0(-s * .7)} ${f0(-s * .05)} ${f0(-s)} ${f0(s * .2)}Z' fill='#0B0414'/>`;
  const pumpkin = (x, y, s) => `<ellipse cx='${f0(x - s * .35)}' cy='${y}' rx='${f0(s * .5)}' ry='${f0(s * .62)}' fill='#E8650F'/><ellipse cx='${f0(x + s * .35)}' cy='${y}' rx='${f0(s * .5)}' ry='${f0(s * .62)}' fill='#E8650F'/>`
    + `<ellipse cx='${x}' cy='${y}' rx='${f0(s * .55)}' ry='${f0(s * .68)}' fill='#FF7A1A'/><rect x='${f0(x - s * .07)}' y='${f0(y - s * .85)}' width='${f0(s * .14)}' height='${f0(s * .25)}' rx='3' fill='#3F6B2A'/>`
    + `<path d='M${f0(x - s * .38)} ${f0(y - s * .15)} l${f0(s * .14)} ${f0(-s * .18)} ${f0(s * .14)} ${f0(s * .18)}Z M${f0(x + s * .1)} ${f0(y - s * .15)} l${f0(s * .14)} ${f0(-s * .18)} ${f0(s * .14)} ${f0(s * .18)}Z' fill='#FFE08A'/>`
    + `<path d='M${f0(x - s * .4)} ${f0(y + s * .15)} Q${x} ${f0(y + s * .5)} ${f0(x + s * .4)} ${f0(y + s * .15)} Q${x} ${f0(y + s * .3)} ${f0(x - s * .4)} ${f0(y + s * .15)}Z' fill='#FFE08A'/>`;
  let b = stars(50, 51, "#fff", 300) + "<circle cx='980' cy='220' r='130' fill='#FFE8A3'/><circle cx='940' cy='190' r='20' fill='#F2D27E' opacity='.6'/><circle cx='1020' cy='260' r='14' fill='#F2D27E' opacity='.6'/>";
  b += [[880, 160, 46], [1080, 120, 38], [300, 140, 34], [420, 90, 26], [1260, 200, 30]].map(([x, y, s]) => bat(x, y, s)).join("");
  b += hills(520, 50, "#2A1240", 52) + "<path d='M210 520 L222 330 M216 420 L160 360 M219 380 L280 320 M218 450 L270 420 M160 360 L140 330 M280 320 L300 300' stroke='#0B0414' stroke-width='12' stroke-linecap='round'/>";
  b += hills(590, 25, "#12081F", 53) + pumpkin(420, 560, 60) + pumpkin(520, 575, 40) + pumpkin(1150, 565, 54) + pumpkin(1240, 580, 34);
  LOOKS.halloween = { sky: [[0, "#12061F"], [55, "#3D1A5C"], [85, "#8A3B6E"], [100, "#F28C28"]], art: b,
    page: "#150A24", night2: "#241238", holly: "#FF7A1A", hollydk: "#D95F05", gold: "#B98CFF", golddk: "#8A5FD8", pine: "#3F6B2A", frost: "#E6D2FF", font: '"Creepster"',
    h1: "color:#FF9A3C;text-shadow:0 3px 0 #12061F,0 0 24px rgba(255,122,26,.6);font-weight:400;letter-spacing:.03em", lede: "#F3E6FF",
    prev: "radial-gradient(circle at 70% 40%,#FFE8A3 0 14px,transparent 15px),linear-gradient(180deg,#12061F,#3D1A5C 70%,#F28C28)", motif: "🎃", mcolor: "#FF7A1A" };
}

// Diwali: deep plum night, marigold garlands, sparkles, a row of glowing diyas, a rangoli
{
  const diya = (x, y, s) => `<ellipse cx='${x}' cy='${f0(y - s * .55)}' rx='${f0(s * .6)}' ry='${f0(s * .8)}' fill='#FFB02E' opacity='.18'/>`
    + `<path d='M${x} ${f0(y - s * .95)} Q${f0(x + s * .18)} ${f0(y - s * .55)} ${x} ${f0(y - s * .3)} Q${f0(x - s * .18)} ${f0(y - s * .55)} ${x} ${f0(y - s * .95)}Z' fill='#FFD45C'/>`
    + `<path d='M${f0(x - s * .55)} ${f0(y - s * .28)} Q${x} ${f0(y + s * .35)} ${f0(x + s * .55)} ${f0(y - s * .28)}Z' fill='#C2410C'/><path d='M${f0(x - s * .55)} ${f0(y - s * .28)} L${f0(x + s * .55)} ${f0(y - s * .28)}' stroke='#FFB02E' stroke-width='3'/>`;
  let b = stars(70, 61, "#FFE9A6", 420, 2.4);
  for (const [k, y0] of [[0, 30], [1, 55]]) { let i = 0; for (let x = 0; x < 1460; x += 22, i++) b += `<circle cx='${x}' cy='${f0(y0 + 40 * Math.sin(x / 1440 * Math.PI * 3 + k))}' r='9' fill='${["#FF9F1C", "#FFB02E", "#E0218A"][(i + k) % 3]}'/>`; }
  b += [[150, "#E0218A", "30 14"], [118, "#FFB02E", "18 10"], [86, "#2EC4B6", "12 10"], [54, "#FFD45C", "8 8"]].map(([rr, c, d]) => `<circle cx='720' cy='600' r='${rr}' fill='none' stroke='${c}' stroke-width='10' stroke-dasharray='${d}' opacity='.9'/>`).join("");
  b += "<rect x='0' y='575' width='1440' height='45' fill='#3A0E3F'/>" + [...range(60, 560, 90), ...range(900, 1440, 90)].map(x => diya(x, 578, 34)).join("");
  b += [[240, 220], [520, 300], [960, 190], [1180, 320], [380, 380], [1300, 140]].map(([x, y]) => `<path d='M${x} ${y - 9} L${x + 2} ${y - 2} L${x + 9} ${y} L${x + 2} ${y + 2} L${x} ${y + 9} L${x - 2} ${y + 2} L${x - 9} ${y} L${x - 2} ${y - 2}Z' fill='#FFE9A6'/>`).join("");
  LOOKS.diwali = { sky: [[0, "#1A0630"], [60, "#3A0E5E"], [100, "#6A1A6E"]], art: b,
    page: "#2A0B45", night2: "#3A1060", holly: "#E0218A", hollydk: "#B5156D", gold: "#FFB02E", golddk: "#DB8B12", pine: "#6A1A6E", frost: "#FFD9EE", font: '"Yatra One"',
    h1: "color:#FFE9A6;text-shadow:0 0 8px rgba(255,176,46,.8),0 0 30px rgba(224,33,138,.45);font-weight:400", lede: "#FFEFF8",
    prev: "radial-gradient(circle at 25% 80%,#FFD45C 0 4px,transparent 5px),radial-gradient(circle at 50% 80%,#FFD45C 0 4px,transparent 5px),radial-gradient(circle at 75% 80%,#FFD45C 0 4px,transparent 5px),linear-gradient(180deg,#1A0630,#6A1A6E)", motif: "✦ ✧ ✦", mcolor: "#FFB02E" };
}

let cached = null;
export function seasonCss() {
  if (cached) return cached;
  const out = [];
  for (const [k, L] of Object.entries(LOOKS)) {
    const S = `[data-skin="${k}"]`, grad = `linear-gradient(180deg,${L.sky.map(([o, c]) => `${c} ${o}%`).join(",")})`;
    out.push(`${S}{--${k}-art:${svg(L.art)};--night:${L.page};--night-2:${L.night2};--holly:${L.holly};--holly-dk:${L.hollydk};--gold:${L.gold};--gold-dk:${L.golddk};--frost:${L.frost};--pine:${L.pine};--page:${L.page};--font-display:${L.font},"Figtree",system-ui,sans-serif}`);
    out.push(`${S} body{background-color:var(--page);background-image:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--holly) 14%,transparent),transparent 60%)}`);
    out.push(`${S} .topbar{background:color-mix(in srgb,var(--page) 90%,transparent);border-bottom:2px solid var(--holly)}`);
    // The sky fills the whole header and the scenery sits along its bottom.
    out.push(`${S} .scene{background:var(--${k}-art) center bottom/max(100%,900px) auto no-repeat,${grad}}`);
    out.push(`${S} .scene svg.sky{display:none}` + (L.flakes ? "" : `${S} .scene .flake{display:none}`));
    out.push(`${S} .scene h1{${L.h1}}`);
    out.push(`${S} .scene .lede,${S} .scene .proof span{color:${L.lede};text-shadow:none}`);
    out.push(`${S} .card.wrapped{border-top:4px solid var(--holly)}${S} .card h2{font-family:var(--font-display)}`);
    out.push(`${S} .btn.gold{background:var(--gold);border-color:var(--gold);color:#1B1B1B}${S} .dash-now{background:linear-gradient(135deg,var(--night-2),var(--holly-dk))}`);
    out.push(`${S} .ss-logo svg [fill="#C0283C"]{fill:var(--holly)}${S} .ld-xmas{font-size:0}${S} .ld-xmas::after{content:"Just a moment…";font-size:1rem}`);
    out.push(`.sk-prev-${k}{background:${L.prev}!important}.sk-prev-${k}::after{content:"${L.motif}";position:absolute;top:6px;left:0;right:0;text-align:center;color:${L.mcolor};font-size:.8rem;letter-spacing:.15em}`);
    // Bright skies: the hero's outline buttons and small print get dark colours.
    if (L.light) out.push(`${S} .scene .hero-jingle,${S} .scene .jingle-btn,${S} .scene .btn.ghost-light{color:#1E2A2C;border-color:rgba(30,42,44,.4);background:rgba(255,255,255,.55)}${S} .scene .proof b{color:var(--holly-dk)}`);
  }
  const keys = Object.keys(LOOKS);
  out.push(".sk-group{margin:1.4rem 0 .1rem;font-size:1rem}");
  // Phones: the landing header is tall (the walk-through and invite box sit inside it); leave room at its foot for the scenery.
  out.push(`@media (max-width:900px){${keys.map(k => `[data-skin="${k}"] .landing .scene .inner`).join(",")}{padding-bottom:300px}}`);
  // Wide screens: the scenery as a 400px band along the foot of the landing header, under the content.
  out.push(`@media (min-width:901px){${keys.map(k => `[data-skin="${k}"] .landing .scene`).join(",")}{background-size:max(100%,1100px) 400px,auto}${keys.map(k => `[data-skin="${k}"] .landing .scene .inner`).join(",")}{padding-bottom:260px}}`);
  cached = out.join("\n") + "\n";
  return cached;
}
