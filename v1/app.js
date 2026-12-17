window.M ??= {}; {
const M = window.M;
M['kit.js'] = (() => { 'use strict';
// Shared helpers: Santa, sound, confetti, API.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length-1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- sound: everything is synthesised, nothing to download ---------- */
let ac, master, on = false, timer;
const ctx = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return ac; };
function tone(f, t, d = .9, v = .16, type = 'sine') { const c = ctx(), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(); o.type = type; o.frequency.value = f; o2.frequency.value = f*3.01; g2.gain.value = .22; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t+.008); g.gain.exponentialRampToValueAtTime(.0001, t+d); o.connect(g); o2.connect(g2).connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t+d); o2.stop(t+d); }
const bell = (rate = 1) => { if (on) tone(1046.5*rate, ctx().currentTime, .7, .18); };
const jingle = () => { if (on) { const t = ctx().currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t+i*.09, .8, .15)); } };
// Jingle Bells (J. Pierpont, 1857, public domain): [midi, beats]
const JB = [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]];
function music(play) { on = play; clearTimeout(timer); if (!play) { if (ac) ac.suspend(); return; } const hz = m => 440*2**((m-69)/12), B = .3; (function loop() { let t = ctx().currentTime+.08; JB.forEach(([m, b], i) => { tone(hz(m+12), t, 1.1, .1); if (i % 2 === 0) tone(hz(m-12), t, .9, .05, 'triangle'); t += b*B; }); timer = setTimeout(loop, (t-ctx().currentTime)*1000+900); })(); }
const soundOn = () => on;

/* ---------- confetti of snow, stars and ribbon ---------- */
let cf, parts = [];
function burst(x, y, n = 40) { if (calm) return; if (!cf) { cf = el('canvas'); cf.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'; document.body.append(cf); }
  const r = Math.min(2, devicePixelRatio); if (cf.width !== innerWidth*r) { cf.width = innerWidth*r; cf.height = innerHeight*r; } const idle = !parts.length;
  for (let i = 0; i < n; i++) { const a = Math.random()*6.28, v = 4+Math.random()*11; parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v-6, s: 5+Math.random()*9, c: ['#fff','#FFBE3D','#E8242F','#1FA06C','#fff','#FFE7B0'][i % 6], k: i % 3, r: a, l: 1}); }
  if (idle) requestAnimationFrame(function f() { const g = cf.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); parts = parts.filter(p => p.l > 0 && p.y < innerHeight+30);
    for (const p of parts) { p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += .12; p.l -= .011; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, p.l*2); g.fillStyle = p.c; if (p.k === 0) { g.beginPath(); g.arc(0, 0, p.s/2, 0, 7); g.fill(); } else if (p.k === 1) g.fillRect(-p.s/2, -p.s/5, p.s*1.2, p.s/2.4); else { g.beginPath(); for (let i = 0; i < 10; i++) g.lineTo(Math.sin(i*.628)*p.s*(i % 2 ? .35 : .8), -Math.cos(i*.628)*p.s*(i % 2 ? .35 : .8)); g.fill(); } g.restore(); }
    if (parts.length) requestAnimationFrame(f); else g.clearRect(0, 0, innerWidth, innerHeight); }); }
const burstAt = (node, n) => { const b = node.getBoundingClientRect(); burst(b.left+b.width/2, b.top+b.height*.4, n); };

/* ---------- API ----------
   On santassecret.space set <html data-api="live"> and the forms call the existing endpoints with the existing payloads.
   Anywhere else the site runs as a preview: nothing is sent, nothing is stored on a server. */
const LIVE = document.documentElement.dataset.api === 'live';
async function api(path, body) { if (!LIVE) { await new Promise(r => setTimeout(r, 450)); return {id: 'preview', slug: (body && body.name || 'family-christmas').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'family-christmas'}; }
  const r = await fetch(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}); const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || 'That didn’t work. Try again.'); return d; }
const DEMO = LIVE ? '' : '<span class="demo">Preview only: no email is sent and nothing is saved. Type any 6 digits as the code.</span>';

/* email -> 6-digit code, same two steps as the live site */
function codeFlow(form, next, done) { const note = $('.note', form), btn = $('button[type=submit]', form), mail = $('input[type=email]', form), label = btn.textContent; let sent = false, tick;
  const ask = () => api('/api/auth/request', {email: mail.value, next, lang: document.documentElement.lang});
  const count = line => { let k = 30; clearInterval(tick); const f = () => { if (!line.isConnected) return clearInterval(tick); if (k > 0) line.textContent = `No email? You can resend in ${k--}s`; else { clearInterval(tick); line.innerHTML = 'No email? Check spam, or <button type="button" class="linkbtn">send a new code</button>'; $('button', line).onclick = async () => { try { await ask(); count(line); } catch (x) { note.textContent = x.message; } }; } }; f(); tick = setInterval(f, 1000); };
  form.addEventListener('submit', async e => { e.preventDefault(); note.textContent = ''; btn.disabled = true; if (sent) btn.textContent = 'Checking…';
    try { if (!sent) { await ask(); sent = true; const box = el('div', 'code', `<h3>Check your inbox</h3><p>We sent a 6-digit code to <strong>${esc(mail.value)}</strong></p><label for="${form.id}-c">6-digit code</label><input id="${form.id}-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required><p class="small">It checks itself after the 6th digit. Pasting works too.</p>${DEMO}`);
        const foot = el('p', 'small code-foot', '<span class="rs"></span> · <button type="button" class="linkbtn df">use a different email</button>'); const hide = [mail, $(`label[for="${mail.id}"]`, form)]; hide.forEach(x => x && (x.hidden = true)); btn.before(box); btn.after(foot); count($('.rs', foot)); $('.df', foot).onclick = () => { clearInterval(tick); sent = false; box.remove(); foot.remove(); hide.forEach(x => x && (x.hidden = false)); btn.textContent = label; note.textContent = ''; mail.focus(); };
        const c = $('input', box); c.focus(); bell(1.2); c.addEventListener('input', () => { c.value = c.value.replace(/\D/g, '').slice(0, 6); if (c.value.length === 6) form.requestSubmit(); }); }
      else { await api('/api/auth/code', {email: mail.value, code: $(`#${form.id}-c`).value}); if (done) await done(); else if (LIVE) location.href = next; else { note.className = 'note ok'; note.textContent = 'Preview: on the live site this signs you in.'; } } }
    catch (x) { note.textContent = x.message; } btn.disabled = false; btn.textContent = sent ? 'Continue' : label; }); }
/* Santa hides his eyes while you type anything secret, and gets curious when you pause */

return {$, calm, clamp, el, esc, shuffle, bell, jingle, music, soundOn, burst, burstAt, LIVE, api, DEMO, codeFlow, $$}; })();
M['snow.js'] = (() => { 'use strict';
// Snow that falls, lands on letters, buttons and cards, piles up, slides off and can be brushed away.
// Each surface is a height field: top[] is the outline of the thing, h[] is the snow lying on it.
const {$, $$, calm, clamp} = M['kit.js'];
const STEP = 2, SEL = '.btn, h1, h2, .letter, .card, .slot, .car .sign, .gh-sign, .stamp, .count b', SKIP = '[data-toy], .menu, .scenes, [hidden]';
const ptr = {x: -999, y: -999, vx: 0, vy: 0, t: 0}, hosts = new Map(), live = new Set(); let bits = [], flakes = [], W = 0, H = 0, g;
const rnd = (a, b) => a+Math.random()*(b-a);

/* ---------- surfaces ---------- */
const pad = document.createElement('canvas'), pc = calm ? null : pad.getContext('2d', {willReadFrequently: true});
function wordRects(node) { // every word of a heading, with the place it is painted
  const out = [], w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); let n; const r = document.createRange();
  const add = (n, a, b) => { r.setStart(n, a); r.setEnd(n, b); const q = [...r.getClientRects()].filter(c => c.width > 1); if (q.length > 1 && b-a > 1) { for (let i = a; i < b; i++) add(n, i, i+1); } else if (q[0]) out.push({s: n.nodeValue.slice(a, b), r: q[0], el: n.parentElement}); };
  while (n = w.nextNode()) for (const m of n.nodeValue.matchAll(/\S+/g)) add(n, m.index, m.index+m[0].length);
  return out; }
function textLines(host) {
  const lines = []; for (const w of wordRects(host)) { const l = lines.find(l => Math.abs(l.y-w.r.top) < w.r.height*.4); l ? l.ws.push(w) : lines.push({y: w.r.top, ws: [w]}); }
  return lines.map(({ws}) => { const x0 = Math.min(...ws.map(w => w.r.left))-4, x1 = Math.max(...ws.map(w => w.r.right))+4, y0 = Math.min(...ws.map(w => w.r.top))-6, y1 = Math.max(...ws.map(w => w.r.bottom))+6, w = Math.ceil(x1-x0), h = Math.ceil(y1-y0); if (w < 20 || w > 4000) return null;
    pad.width = w; pad.height = h; let fs = 16; pc.textAlign = 'left'; pc.textBaseline = 'alphabetic';
    for (const q of ws) { const c = getComputedStyle(q.el); fs = parseFloat(c.fontSize); pc.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; if ('letterSpacing' in pc) pc.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing; pc.direction = c.direction; const m = pc.measureText(q.s), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; pc.fillText(c.textTransform === 'uppercase' ? q.s.toUpperCase() : q.s, q.r.left-x0, q.r.top-y0+(q.r.height-a-d)/2+a); }
    const px = pc.getImageData(0, 0, w, h).data, n = Math.floor(w/STEP), top = new Float32Array(n).fill(Infinity);
    for (let i = 0; i < n; i++) { const x = i*STEP; for (let y = 0; y < h; y++) if (px[(y*w+x)*4+3] > 120) { top[i] = y; break; } }
    return {x: x0, y: y0, top, cap: clamp(fs*(fs < 48 ? .1 : .15), 3.5, 21)}; }).filter(Boolean); }
function boxTop(node) { const b = node.getBoundingClientRect(), n = Math.floor(b.width/STEP), top = new Float32Array(n), c = getComputedStyle(node), m = Math.min(b.width, b.height)/2, rl = Math.min(parseFloat(c.borderTopLeftRadius) || 0, m), rr = Math.min(parseFloat(c.borderTopRightRadius) || 0, m);
  for (let i = 0; i < n; i++) { const x = (i+.5)*STEP, l = rl-x, r = x-(b.width-rr); top[i] = l > 0 ? rl-Math.sqrt(Math.max(0, rl*rl-l*l)) : r > 0 ? rr-Math.sqrt(Math.max(0, rr*rr-r*r)) : 0; if (top[i] > Math.max(rl, rr)*.62) top[i] = Infinity; }
  return [{x: b.left, y: b.top, top, cap: node.matches('.btn') ? (b.height > 56 ? 15 : 9) : node.matches('.count b') ? 8 : node.matches('.gh-sign') ? 10 : 19}]; }

class Pile {
  constructor(host, s, base) { const n = s.top.length; this.host = host; this.top = s.top; this.cap = s.cap; this.n = n; this.h = new Float32Array(n); this.lim = new Float32Array(n); this.spill = 0; this.dirty = true; this.next = performance.now()+rnd(9000, 20000); this.seed = Math.random()*9; this.py = null;
    let a = 1e9, b = 0; for (const t of s.top) if (t < 1e9) { a = Math.min(a, t); b = Math.max(b, t); } this.a = a; this.b = b;
    // how much each column can carry: nothing on steep strokes, rounded off towards every edge
    const edge = i => i < 0 || i >= n || s.top[i] === Infinity, d = new Float32Array(n).fill(1e6); for (let i = 0, k = 0; i < n; i++) { k = edge(i) ? 0 : (edge(i-1) || s.top[i-1]-s.top[i] > 5 ? .5 : k+1); d[i] = k; } for (let i = n-1, k = 0; i >= 0; i--) { k = edge(i) ? 0 : (edge(i+1) || s.top[i+1]-s.top[i] > 5 ? .5 : k+1); d[i] = Math.min(d[i], k); }
    for (let i = 0; i < n; i++) { if (edge(i)) continue; const t = Math.min(1, d[i]*STEP/(s.cap*1.05)), l = edge(i-1) ? s.top[i] : s.top[i-1], r = edge(i+1) ? s.top[i] : s.top[i+1], sl = Math.abs(l-r)/(2*STEP), k = sl > 2 ? .12 : 1-clamp((sl-.5)/1.5)*.88; this.lim[i] = s.cap*Math.sqrt(1-(1-t)**2)*k*(.86+.14*Math.sin(i*.11+this.seed)); }
    for (let i = 0; i < n;) { let j = i; while (j+1 < n && !edge(j) && !edge(j+1) && Math.abs(s.top[j+1]-s.top[j]) <= 5) j++; if (j-i < 8) this.lim.fill(0, i, j+1); i = j+1; }
    this.ox = s.x-base.left; this.oy = s.y-base.top; this.up = s.cap+10; this.cw = n*STEP; this.ch = b-a+this.up+s.cap+8;
    const c = this.c = document.createElement('canvas'); c.className = 'pile'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${this.ox-host.clientLeft}px;top:${this.oy-host.clientTop+a-this.up}px;width:${this.cw}px;height:${this.ch}px`; host.append(c); this.g = null;
    const k = rnd(.12, .3); for (let i = 0; i < n; i++) this.h[i] = this.lim[i]*k*(.7+.3*Math.sin(i*.07+this.seed*3)); }
  place(b) { this.px = this.x; this.ly = this.y; this.x = b.left+this.ox; this.y = b.top+this.oy; if (this.ly === undefined) this.ly = this.y; }
  add(x, area) { const c = (x-this.x)/STEP, s = Math.max(1.6, Math.sqrt(area)*.32), m = Math.ceil(s*2.5), k = area/(s*2.5*STEP); for (let i = Math.max(0, Math.floor(c-m)); i <= Math.min(this.n-1, c+m); i++) if (this.lim[i]) this.h[i] += k*Math.exp(-((i-c)**2)/(2*s*s)); this.dirty = true; }
  // take snow off between two columns and throw it
  shed(i0, i1, keep, vx, vy, spread = 1) { let a = 0; i0 = Math.max(0, i0|0); i1 = Math.min(this.n-1, i1|0); for (let i = i0; i <= i1; i++) { const q = this.h[i]*(1-keep); if (q < .4) continue; this.h[i] -= q; a += q*STEP; if (a > 34) { throwBit(this.x+i*STEP, this.y+this.top[i]-q*.5, Math.sqrt(a)*rnd(.3, .5), vx+rnd(-1.2, 1.2)*spread, vy+rnd(-1.6, .4)*spread, this); a = 0; } } this.dirty = true; }
  // tilted: the whole layer creeps downhill and pours off the low end
  slide(lean) { const {h, lim, top, n} = this, f = Math.abs(lean)-.1; if (f <= 0) return; const dir = lean > 0 ? 1 : -1; let v = Math.min(7, f*9*Math.max(1, n/170));
    for (; v > 0; v--) { const k = Math.min(1, v); let pour = 0; for (let q = 0; q < n; q++) { const i = dir > 0 ? n-1-q : q, j = i+dir; if (h[i] <= 0) continue; const m = h[i]*k, off = j < 0 || j >= n || !lim[j] || Math.abs(top[j]-top[i]) > 5; h[i] -= m; if (!off) { h[j] += m; continue; } pour += m*STEP; if (pour > 16) { throwBit(this.x+i*STEP+dir*2, this.y+top[i]-rnd(1, 5), Math.min(4.2, Math.sqrt(pour)*rnd(.34, .5)), dir*(.6+f*3)+rnd(-.3, .5), rnd(-.7, .2), this); pour = 0; } } }
    if (f > .12 && Math.random() < f*.5) { const w = rnd(12, 34), i = rnd(0, n); this.shed(i, i+w, .3, dir*(1+f*4), -.8, .6); } this.dirty = true; }
  step(now, dt) { const {h, lim, top, n} = this; let over = 0, sum = 0, cap = 0;
    for (let i = 0; i < n-1; i++) { const a = h[i], b = h[i+1]; if (!lim[i] || !lim[i+1]) continue; const jump = top[i+1]-top[i]; if (Math.abs(jump) > 5) continue; const d = (a-b)-(-jump)*.35, m = .95; if (d > m && a > 0) { const q = Math.min(a, (d-m)*.3); h[i] -= q; h[i+1] += q; this.dirty = true; } else if (d < -m && b > 0) { const q = Math.min(b, (-d-m)*.3); h[i+1] -= q; h[i] += q; this.dirty = true; } }
    if (this.dirty) for (let i = 1; i < n-1; i++) { if (!lim[i-1] || !lim[i] || !lim[i+1] || Math.abs(top[i+1]-top[i-1]) > 8) continue; const u = k => h[k]-top[k], q = ((u(i-1)+u(i+1))/2-u(i))*.22; if (q < 0) { const m = Math.min(h[i], -q); h[i] -= m; h[i-1] += m/2; h[i+1] += m/2; } }
    for (let i = 0; i < n; i++) { if (h[i] > lim[i]) { const q = (h[i]-lim[i])*.2; h[i] -= q; over += q*STEP; this.spill += q*STEP; if (this.spill > 46) { this.spill = 0; throwBit(this.x+i*STEP, this.y+top[i]-h[i]*.4, rnd(1.6, 3), rnd(-.5, .5), .2, this); } } sum += h[i]; cap += lim[i]; }
    this.full = cap ? sum/cap : 0; if (this.full > .9 && now > this.next) { this.next = now+rnd(6000, 14000); const w = rnd(26, 60), i = rnd(0, n-w); this.shed(i, i+w, .12, 0, .3, .5); } }
  draw() { this.dirty = false; const r = Math.min(2, devicePixelRatio); if (!this.g) { this.c.width = this.cw*r; this.c.height = this.ch*r; this.g = this.c.getContext('2d'); } const c = this.g, {h, top, n, up, a, seed} = this; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, this.cw, this.ch); const sm = i => (h[Math.max(0, i-1)]*(h[i-1] > 0 ? 1 : 0)+h[i]*2+h[Math.min(n-1, i+1)])/(3+(h[i-1] > 0 ? 1 : 0)), Y = i => top[i]-a+up;
    const shape = (low, dy) => { c.beginPath(); let i = 0; while (i < n) { if (h[i] < .35) { i++; continue; } let j = i; while (j+1 < n && h[j+1] >= .35 && Math.abs(top[j+1]-top[j]) < 7) j++; if (j-i > 1) { c.moveTo(i*STEP, Y(i)+dy); for (let k = i; k <= j; k++) c.lineTo(k*STEP+1, Y(k)-sm(k)+dy); c.lineTo(j*STEP+2, Y(j)+dy); for (let k = j; k >= i; k--) { const e = Math.min(1, (k-i+1)/4, (j-k+1)/4); c.lineTo(k*STEP+1, Y(k)+dy+e*(low+Math.min(6, h[k]*.42)*(.55+.45*Math.sin(k*.21+seed))*(low > 0 ? 1 : .45))); } c.closePath(); } i = j+1; } };
    c.shadowColor = 'rgb(40 60 120/.34)'; c.shadowBlur = 3*r; c.shadowOffsetY = 1.5*r; shape(1.6, 0); c.fillStyle = '#A9C8EA'; c.fill(); c.shadowColor = 'transparent'; shape(-.6, -.4); c.fillStyle = '#E9F3FD'; c.fill(); shape(-3.2, -.6); c.fillStyle = '#fff'; c.fill(); }
}
const throwBit = (x, y, r, vx, vy, from) => { if (bits.length < 320) bits.push({x, y, py: y, r, vx, vy, from, t: 0}); };

/* ---------- which things are on the page right now ---------- */
const io = calm ? null : new IntersectionObserver(es => es.forEach(e => { const r = hosts.get(e.target); if (!r) return; r.on = e.isIntersecting; if (r.on) live.add(r); else live.delete(r); }), {rootMargin: '60px'});
const ro = calm ? null : new ResizeObserver(() => later());
function build(host) { const r = hosts.get(host) || {host, piles: [], on: false, key: ''}; const b = host.getBoundingClientRect(); if (b.width < 24) return; const isText = /^H\d$/.test(host.tagName), key = (isText ? host.textContent : '')+Math.round(b.width)+'x'+(isText ? Math.round(b.height) : ''); if (r.key === key && r.piles.every(p => p.c.isConnected)) return; const same = r.key === key ? r.piles : null; r.piles.forEach(p => p.c.remove());
  const cs = getComputedStyle(host); if (cs.position === 'static') host.style.position = 'relative'; const s = host.matches('.count b') ? boxTop($('i', host)) : isText ? textLines(host) : boxTop(host); if (host.matches('.count b')) s[0].cap = 8;
  r.key = key; r.piles = s.filter(q => q.top.some(t => t < 1e9)).map(q => new Pile(host, q, b)); if (same && same.length === r.piles.length) r.piles.forEach((p, i) => { if (p.n === same[i].n) p.h.set(same[i].h); }); if (!hosts.has(host)) { hosts.set(host, r); io.observe(host); ro.observe(host); } }
const moving = n => { for (let a = n; a && a !== document.body; a = a.parentElement) if (a.getAnimations?.().some(x => { const t = x.effect?.getComputedTiming(); return t && t.endTime !== Infinity && x.playState === 'running'; })) return true; return false; };
function scan() { for (const [h, r] of hosts) if (!h.isConnected) { io.unobserve(h); ro.unobserve(h); live.delete(r); hosts.delete(h); }
  let wait = false; for (const n of $$(SEL)) { if (n.closest(SKIP)) continue; const c = getComputedStyle(n); if (c.visibility === 'hidden' || (c.maskImage || c.webkitMaskImage || 'none') !== 'none' || c.overflowX === 'hidden') continue; if (moving(n) || n.getAnimations({subtree: true}).some(x => x.playState === 'running' && x.effect?.getComputedTiming().endTime !== Infinity && !x.effect.target?.closest('[data-u]'))) { wait = true; continue; } build(n); } if (wait) later(400); }
let timer = 0; function later(ms = 180) { if (!timer) timer = setTimeout(() => { timer = 0; scan(); }, ms); }

/* ---------- the weather ---------- */
const tilt = {lean: 0, sensor: 0, win: 0};
function shake(power = 1) { if (calm) return; for (const r of live) for (const p of r.piles) p.shed(0, p.n, 1-.85*power, rnd(-2, 2)*power, -2.4*power, 2.2); }
if (!calm) { const c = $('#snow'); g = c.getContext('2d'); const size = () => { const r = Math.min(2, devicePixelRatio); W = innerWidth; H = innerHeight; c.width = W*r; c.height = H*r; g.setTransform(r, 0, 0, r, 0, 0); flakes = Array.from({length: clamp(W/9, 64, 170)|0}, () => born({}, true)); };
  const born = (f, any) => { const near = !any && Math.random() < .5 && live.size ? [...live][Math.random()*live.size|0].piles : null, p = near?.[Math.random()*near.length|0]; f.r = .9+Math.random()**2*2.9; f.x = p && p.x !== undefined ? p.x+Math.random()*p.cw : Math.random()*W; f.y = f.py = any ? Math.random()*H : rnd(-60, -6); f.s = .75+f.r*.32+Math.random()*.5; f.p = Math.random()*7; f.dx = f.dy = 0; f.far = Math.random() < .3; f.pass = null; return f; };
  size(); addEventListener('resize', () => { size(); later(); });
  addEventListener('pointermove', e => { const n = performance.now(), k = Math.max(8, n-ptr.t)/16; ptr.vx = clamp((e.clientX-ptr.x)/k, -26, 26); ptr.vy = clamp((e.clientY-ptr.y)/k, -26, 26); if (ptr.x > -900 && n-ptr.t < 120) brush(ptr.x, ptr.y, e.clientX, e.clientY); ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = n; }, {passive: true});
  // sweep it away with the pointer
  const brush = (x0, y0, x1, y1) => { const a = Math.min(x0, x1)-13, b = Math.max(x0, x1)+13; for (const r of live) for (const p of r.piles) { if (p.x === undefined || b < p.x || a > p.x+p.cw || Math.max(y0, y1) < p.y+p.a-p.cap-10 || Math.min(y0, y1) > p.y+p.b+16) continue; const i0 = Math.max(0, (a-p.x)/STEP|0), i1 = Math.min(p.n-1, (b-p.x)/STEP|0); for (let i = i0; i <= i1; i += 6) { const t = p.top[Math.min(i+3, p.n-1)]; if (t < 1e9 && Math.max(y0, y1) > p.y+t-p.h[i]-12 && Math.min(y0, y1) < p.y+t+16) p.shed(i, i+5, .05, ptr.vx*.3, -Math.abs(ptr.vx)*.1+ptr.vy*.18, 1); } } };
  // a press knocks everything off
  addEventListener('pointerdown', e => { const h = e.target.closest?.(SEL), r = h && hosts.get(h); if (r) r.piles.forEach(p => p.shed(0, p.n, .04, 0, -2.2, 1.8)); }, {passive: true}); addEventListener('snowshake', () => shake());
  const land = (f, y0, dt) => { for (const r of live) for (const p of r.piles) { if (p === f.from && f.t < 26 || p.x === undefined || f.x < p.x || f.x >= p.x+p.cw) continue; const i = (f.x-p.x)/STEP|0, t = p.top[i]; if (t === Infinity || !p.lim[i]) continue; const s = t-p.h[i]; if (y0-p.ly <= s+1 && f.y-p.y >= s && f.y-p.y < s+40) { if (p.lim[i] < 1.5 || p.h[i] > p.lim[i]*1.15) { if (f.vx !== undefined) f.vx += rnd(-.6, .6); continue; } return p; } } return null; };
  /* tilt: phones, tablets and laptops with a motion sensor */
  let base = null, basY = null, heard = false, hot = 0, gx0 = null; const knock = p => { const n = performance.now(); if (n < hot) return; hot = n+450; shake(p); };
  const onTilt = e => { if (e.beta === null || e.gamma === null) return; const R = Math.PI/180, b = e.beta*R, c = e.gamma*R, x = Math.cos(b)*Math.sin(c), y = Math.sin(b), o = (screen.orientation?.angle ?? window.orientation ?? 0)*R;
    const gx = x*Math.cos(o)+y*Math.sin(o), gy = y*Math.cos(o)-x*Math.sin(o); // which way is down, across and along the screen
    if (base === null) { base = clamp(gx, -.35, .35); basY = gy; } base += (gx-base)*.0012; basY += (gy-basY)*.02; tilt.sensor = clamp((gx-base)*1.25, -1, 1);
    if (gy < -.3 || Math.abs(gy-basY) > .5) { knock(1); basY = gy; } if (!heard) { heard = true; offer('tilt'); } };
  const onMotion = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; const v = [a.x, a.y, a.z]; if (!gx0) gx0 = v; const d = Math.hypot(v[0]-gx0[0], v[1]-gx0[1], v[2]-gx0[2]); gx0 = gx0.map((g, i) => g+(v[i]-g)*.12); if (d > 11) knock(clamp(d/22, .5, 1)); };
  const listen = () => { removeEventListener('deviceorientation', onTilt); removeEventListener('devicemotion', onMotion); addEventListener('deviceorientation', onTilt); addEventListener('devicemotion', onMotion); };
  const turned = () => { base = basY = gx0 = null; tilt.sensor = 0; }; screen.orientation?.addEventListener?.('change', turned); addEventListener('orientationchange', turned); document.addEventListener('visibilitychange', turned);
  const mem = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  const WORDS = {en: {ask: 'Tilt to slide the snow off', tilt: 'Tilt your device to slide the snow off', win: 'Shake this window to knock the snow off', no: 'Motion is blocked here. Sweep the snow with your finger instead.', x: 'Close'}, nb: {ask: 'Vipp for å få snøen til å rase', tilt: 'Vipp enheten så raser snøen av', win: 'Rist dette vinduet så faller snøen av', no: 'Bevegelse er blokkert her. Børst snøen vekk med fingeren i stedet.', x: 'Lukk'}};
  let tip = null; const offer = (kind, act) => { const w = WORDS[document.documentElement.lang.slice(0, 2)] || WORDS.en; if (!act && kind !== 'no') { if (mem('snow-tip-'+kind)) return; mem('snow-tip-'+kind, '1'); } tip?.remove(); const t = tip = document.createElement('div'); t.className = 'snow-tip'; t.setAttribute('role', 'status'); const m = document.createElement(act ? 'button' : 'span'); m.textContent = w[kind]; if (act) { m.type = 'button'; m.onclick = act; } const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', w.x); x.onclick = () => { t.remove(); if (act) mem('snow-motion', 'off'); }; t.append(m, x); document.body.append(t); if (!act) setTimeout(() => t.remove(), 7000); };
  listen(); const touch = navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches, ask = window.DeviceOrientationEvent?.requestPermission; // iPhone and iPad only allow motion after a tap; everything else is already listening
  if (ask && touch) { const go = () => ask.call(DeviceOrientationEvent).then(r => { if (r !== 'granted') throw 0; mem('snow-motion', 'on'); tip?.remove(); listen(); }); const state = mem('snow-motion'); if (state === 'on') addEventListener('click', () => go().catch(() => mem('snow-motion', '')), {once: true}); else if (state !== 'off') setTimeout(() => heard || offer('ask', () => go().catch(() => { offer('no'); mem('snow-motion', 'off'); })), 5000); }
  /* laptops without a sensor: the browser window itself can be shaken */
  let wx = screenX, wy = screenY, wv = 0, wvy = 0, rough = 0; const windowMove = dt => { const dx = screenX-wx, dy = screenY-wy; wx = screenX; wy = screenY; if (Math.abs(dx) > 600 || Math.abs(dy) > 600) return; const v = wv+(dx/dt-wv)*.35, vy = wvy+(dy/dt-wvy)*.35, ax = v-wv, ay = vy-wvy; wv = v; wvy = vy; tilt.win = clamp(tilt.win*.93-ax*.045, -.9, .9); if (Math.abs(tilt.win) < .004) tilt.win = 0; rough = rough*.95+Math.abs(ax)+Math.abs(ay); if (rough > 42) { rough = 0; knock(.8); } };
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) setTimeout(() => { if (!heard) offer('win'); }, 14000);
  let last = performance.now(), sy = scrollY, jolt = 0, tick = 0;
  const frame = now => { const dt = clamp((now-last)/16.7, .2, 2.2); last = now; tick++; windowMove(dt); tilt.lean += (clamp(tilt.sensor+tilt.win, -1, 1)-tilt.lean)*Math.min(1, .16*dt); if (Math.abs(tilt.lean) < .002) tilt.lean = 0; const ds = scrollY-sy; sy = scrollY; g.clearRect(0, 0, W, H); g.fillStyle = '#fff';
    for (const r of live) { const b = r.host.getBoundingClientRect(); for (const p of r.piles) p.place(b); }
    if (Math.abs(ds) > 55 && now > jolt) { jolt = now+260; for (const r of live) for (const p of r.piles) if (Math.random() < .6) { const w = rnd(14, 40), i = rnd(0, p.n); p.shed(i, i+w, .25, 0, ds > 0 ? -1.5 : 1, 1); } }
    for (const f of flakes) { const dx = f.x-ptr.x, dy = f.y-ptr.y, d = dx*dx+dy*dy; if (d < 14000) { f.dx += (ptr.vx*.012+dx/(d+300)*7)*dt; f.dy += dy/(d+300)*7*dt; } f.dx *= .95; f.dy *= .95; f.p += .012*dt; const y0 = f.y; f.x += (Math.sin(f.p)*.35+f.dx+tilt.lean*3.2*(.5+f.s*.4))*dt; f.y += (f.s+f.dy)*dt-clamp(ds, -60, 60)*.12*f.s*.5; const p = f.far ? null : land(f, y0, dt); if (p) { p.add(f.x, f.r*f.r*3.1416*5.2); born(f); continue; } if (f.y > H+8 || f.y < -90) born(f); if (f.x > W+8) f.x = -8; if (f.x < -8) f.x = W; g.globalAlpha = f.far ? .45 : .85; g.beginPath(); g.arc(f.x, f.y, f.far ? f.r*.7 : f.r, 0, 7); g.fill(); }
    ptr.vx *= .9; ptr.vy *= .9; g.globalAlpha = .96; bits = bits.filter(b => { b.t += dt; b.vy += .2*dt; b.vx = b.vx*.985+tilt.lean*.16*dt; const y0 = b.y; b.x += b.vx*dt; b.y += b.vy*dt-ds; const p = b.vy > 0 && b.t > 8 ? land(b, y0-ds, dt) : null; if (p) { p.add(b.x, b.r*b.r*3.1416*1.6); if (b.vy > 5 && b.r > 2) { throwBit(b.x-2, b.y-3, b.r*.45, -rnd(.4, 1.4), -b.vy*.22, p); throwBit(b.x+2, b.y-3, b.r*.45, rnd(.4, 1.4), -b.vy*.22, p); } return false; } g.fillStyle = '#DCEBFA'; g.beginPath(); g.arc(b.x, b.y+.8, b.r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, b.r*.92, 0, 7); g.fill(); return b.y < H+20; });
    if (tick % 2 === 0) for (const r of live) for (const p of r.piles) { p.slide(tilt.lean); p.step(now, dt); if (p.dirty || !p.g) p.draw(); }
    if (document.hidden) document.addEventListener('visibilitychange', () => { last = performance.now(); requestAnimationFrame(frame); }, {once: true}); else requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  (document.fonts?.ready || Promise.resolve()).then(() => { scan(); new MutationObserver(ms => { if (ms.some(m => !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest?.('[data-u], [data-toy], .wins') && ![...m.addedNodes, ...m.removedNodes].every(n => n.className === 'pile' && m.addedNodes.length+m.removedNodes.length))) later(); }).observe(document.body, {childList: true, subtree: true, characterData: true}); });
}

return {shake}; })();
M['app.js'] = (() => { 'use strict';
const {$, $$, calm, clamp, el, bell, jingle, music, soundOn, burst, burstAt, codeFlow} = M['kit.js'];
const {shake} = M['snow.js'];
/* header, menu, sound */
const top = $('.top'), menu = $('#menu'), burger = $('.burger'); const head = () => top.classList.toggle('on', scrollY > 40); head();
burger.onclick = () => { const o = menu.hidden; menu.hidden = !o; burger.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; }; menu.onclick = e => { if (e.target.closest('a')) burger.click(); }; addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) burger.click(); });
const toggle = () => { const o = !soundOn(), t = o ? 'Turn sound off' : 'Turn sound on'; music(o); $('#music').setAttribute('aria-pressed', o); $('#music').setAttribute('aria-label', t); $('[data-music] span').textContent = t; }; $('#music').onclick = $('[data-music]').onclick = toggle;


/* countdown: same rule as the live site */
const cd = $$('[data-count]'); if (cd.length) { const tick = () => { const n = new Date(); let t = new Date(n.getFullYear(), 11, 25); if (n >= new Date(n.getFullYear(), 11, 26)) t = new Date(n.getFullYear()+1, 11, 25); const a = Math.max(0, t-n), v = {days: Math.floor(a/864e5), hrs: Math.floor(a/36e5) % 24, min: Math.floor(a/6e4) % 60, sec: Math.floor(a/1e3) % 60}; cd.forEach(c => $$('[data-u]', c).forEach(i => { const s = String(v[i.dataset.u]).padStart(2, '0'); if (i.textContent !== s) { i.textContent = s; i.classList.remove('tick'); void i.offsetWidth; i.classList.add('tick'); } })); }; tick(); setInterval(tick, 1000); }

/* hero: the train loops the village, layers drift with the pointer, the star rings */
const hero = $('.hero'); if (hero) { const L = $$('[data-depth]', hero); let mx = 0, my = 0, x = 0, y = 0, on = false, seen = true; const step = () => { x += (mx-x)*.07; y += (my-y)*.07; const s = Math.min(scrollY, innerHeight); L.forEach(n => { const d = +n.dataset.depth; n.style.transform = `translate3d(${(-x*d*22).toFixed(1)}px,${(-y*d*8+s*(1-d)*.22).toFixed(1)}px,0)`; }); if (seen && (Math.abs(mx-x) > .002 || Math.abs(my-y) > .002)) requestAnimationFrame(step); else on = false; }; const go = () => { if (!on && !calm) { on = true; requestAnimationFrame(step); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; hero.classList.toggle('off', !seen); }).observe(hero); addEventListener('scroll', go, {passive: true}); hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX/innerWidth*2-1; my = e.clientY/innerHeight*2-1; go(); } });
  $('.h-star', hero).onclick = e => { const b = e.currentTarget.getBoundingClientRect(); jingle(); burst(b.left+b.width/2, b.top+b.height/2, 60); shake(); }; }

/* the gift nobody may open: the lid lifts as you scroll, then snaps shut */
const gift = $('.peek-gift canvas'); let lid = -1, want = 0, lidOn = false; const lids = []; if (gift) { const g = gift.getContext('2d'), first = $('.peek-gift img'); const draw = i => { const m = lids[i]; if (!m?.complete || !m.naturalWidth) return; g.clearRect(0, 0, gift.width, gift.height); g.drawImage(m, 0, 0, gift.width, gift.height); lid = i; gift.parentNode.classList.add('ready'); };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); for (let i = 0; i < 13; i++) { const m = new Image(); m.onload = () => { if (i === Math.round(want)) draw(i); }; m.src = `${window.BASE}art/v1/scene/gift-${i}.webp`; lids.push(m); } } }, {rootMargin: '900px'}).observe(gift);
  let cur = 0; gift.setLid = t => { want = t; if (lidOn) return; lidOn = true; requestAnimationFrame(function f() { const shut = want < cur-3; cur += (want-cur)*(shut ? .34 : .2); if (Math.abs(want-cur) < .05) cur = want; const i = Math.round(cur); if (i !== lid) { draw(i); if (i === 0 && shut) { bell(.45); gift.parentNode.classList.remove('thud'); void gift.offsetWidth; gift.parentNode.classList.add('thud'); } } if (cur !== want) requestAnimationFrame(f); else lidOn = false; }); }; }

/* scroll scenes */
const tr = $('[data-p=train]'), pk = $('[data-p=peek]'), yr = $('[data-p=year]'); const prog = s => { const b = s.getBoundingClientRect(); return clamp(-b.top/(b.height-innerHeight)); };
const yb = yr ? $$('.bulbs i', yr) : []; let chugged = 0;
function scenes() { head();
  if (tr) { const t = $('.train', tr), w = t.scrollWidth, vw = innerWidth, p = calm ? 1 : prog(tr); const end = w < vw ? (vw-w)/2 : vw-w-vw*.04; t.style.transform = `translate3d(${(vw*.96+(end-vw*.96)*Math.min(1, p*1.12)).toFixed(1)}px,0,0)`; const q = Math.floor(p*9); if (q !== chugged) { chugged = q; bell(.5+q*.04); } }
  if (pk && !calm) { const p = prog(pk); gift.setLid(p > .74 ? 0 : clamp((p-.08)/.5)*12); pk.classList.toggle('shut', p > .74); }
  if (yr) { const b = yr.getBoundingClientRect(), p = clamp((innerHeight*.8-b.top)/(innerHeight*.75)); yb.forEach((i, k) => i.classList.toggle('on', k/yb.length < p || calm)); } }
let q = false; addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(() => { q = false; scenes(); }); } }, {passive: true}); addEventListener('resize', scenes); addEventListener('load', scenes); scenes();

/* village: drag, wheel sideways, arrows, parallax */
$$('[data-village]').forEach(v => { const s = $('.v-scroll', v), far = $('.v-far', v), moon = $('.moon', v); let d = null, mv = 0, vel = 0; const par = () => { far.style.transform = `translate3d(${-s.scrollLeft*.09}px,0,0)`; moon.style.transform = `translate3d(${-s.scrollLeft*.03}px,0,0)`; }; s.addEventListener('scroll', par, {passive: true});
  s.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; d = {x: e.clientX, l: s.scrollLeft}; mv = vel = 0; }); addEventListener('pointermove', e => { if (!d) return; const n = e.clientX-d.x; vel = n-mv; mv = n; if (Math.abs(n) > 6) s.classList.add('drag'); s.scrollLeft = d.l-n; }); addEventListener('pointerup', () => { if (!d) return; d = null; setTimeout(() => s.classList.remove('drag'), 30); (function glide() { if (Math.abs(vel) < .5 || d) return; s.scrollLeft -= vel; vel *= .94; requestAnimationFrame(glide); })(); });
  s.addEventListener('dragstart', e => e.preventDefault()); s.addEventListener('click', e => { if (s.classList.contains('drag')) { e.preventDefault(); e.stopPropagation(); } }, true); $$('[data-dir]', v).forEach(b => b.onclick = () => { s.scrollBy({left: b.dataset.dir*innerWidth*.6, behavior: calm ? 'auto' : 'smooth'}); bell(b.dataset.dir > 0 ? 1.2 : .9); });
  $$('.gh', v).forEach((a, i) => a.addEventListener('pointerenter', () => bell(.8+i*.07))); });

/* faq, tabs, sign-in */
$$('[data-more]').forEach(b => b.onclick = () => { $$('.more', b.parentNode).forEach(d => d.hidden = false); b.remove(); bell(1.1); });
$$('.tabs').forEach(t => { const bs = $$('button', t), root = t.parentNode; const set = k => { bs.forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k)); $$('[data-panel]', root).forEach(p => p.hidden = p.dataset.panel !== k); }; bs.forEach(b => b.onclick = () => { set(b.dataset.tab); bell(1.3); }); const u = navigator.userAgent; set(/iphone|ipad|ipod/i.test(u) ? 'ios' : /android/i.test(u) ? 'android' : 'desktop'); });
$$('form[data-sign]').forEach(f => codeFlow(f, f.dataset.sign));

/* how-it-works story */
$$('[data-story]').forEach(st => { const D = [5, 4.5, 5, 5.5, 5.5, 5, 5.5, 4], sc = $$('.scene', st), sg = $$('.seg', st), pb = $('[data-play]', st); let i = 0, t = 0, play = !calm, last = performance.now(), vis = false; const show = n => { i = (n+sc.length) % sc.length; t = 0; sc.forEach((s, k) => s.classList.toggle('on', k === i)); if (i === 7) burstAt($('.stage', st), 40); bell(.8+i*.1); }; const ui = () => { pb.textContent = play ? '❚❚' : '▶'; pb.setAttribute('aria-label', play ? 'Pause' : 'Play'); }; ui(); pb.onclick = () => { play = !play; ui(); }; sg.forEach((b, k) => b.onclick = () => show(k)); new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(st);
  (function f(n) { const dt = Math.min(.1, (n-last)/1000); last = n; if (play && vis) { t += dt; if (t > D[i]) show(i+1); } sg.forEach((b, k) => b.firstChild.style.setProperty('--f', k < i ? 1 : k === i ? t/D[i] : 0)); requestAnimationFrame(f); })(last); });

/* languages: the live site's own dictionaries, matched on exact text */
const orig = new WeakMap(); let dict = null; const tr1 = n => { if (!orig.has(n)) orig.set(n, n.nodeValue); const o = orig.get(n), k = o.trim(); if (k) { const v = dict ? o.replace(k, dict[k] || k) : o; if (n.nodeValue !== v) n.nodeValue = v; } };
const trAll = r => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement.closest('script,style,.notranslate,[data-u],.hero-h,.chips span,.tag b,.plaque,.wins,.inv b,.tiles,.wgrid,.keys') ? 2 : 1}); let n; while (n = w.nextNode()) tr1(n); $$('[placeholder]', r).forEach(i => { i.dataset.ph ??= i.placeholder; i.placeholder = dict && dict[i.dataset.ph] || i.dataset.ph; }); };
const mo = new MutationObserver(ms => { if (dict) for (const m of ms) m.addedNodes.forEach(n => n.nodeType === 1 ? trAll(n) : n.nodeType === 3 && n.parentElement && !n.parentElement.closest('.notranslate,[data-u],.hero-h,.chips span,.tag b,.plaque,.wins,.inv b,.tiles,.wgrid,.keys') && tr1(n)); });
async function lang(c, save) { const pageLang = document.documentElement.dataset.base ||= document.documentElement.lang; if (save) localStorage.setItem('ss-lang', c); if (c === 'nb') { if (save) location.href = window.BASE+'no'; return; } try { dict = c === 'en' ? null : await new Promise((ok, no) => { const w = window.I18N ??= {}; if (w[c]) return ok(w[c]); const t = document.createElement('script'); t.src = `${window.BASE}v1/i18n/${c}.js`; t.onload = () => ok(w[c]); t.onerror = no; document.head.append(t); }); } catch { dict = null; } document.documentElement.lang = c === 'en' ? pageLang : c; document.documentElement.dir = c === 'ar' ? 'rtl' : 'ltr'; trAll(document.body); $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === c)); scenes(); }
$$('[data-lang]').forEach(b => b.onclick = () => lang(b.dataset.lang, true)); mo.observe(document.body, {childList: true, subtree: true}); const sv = localStorage.getItem('ss-lang'); if (sv && sv !== 'en' && sv !== 'nb') lang(sv);

return {}; })();
}
