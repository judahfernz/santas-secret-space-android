// node build.mjs <gameId...> [--frames=t1,t2] : renders out/<id>.mp4 (1080x1920, 30 fps) with Kokoro narration.
import { createRequire } from "module";
import http from "http"; import fs from "fs"; import path from "path"; import crypto from "crypto";
import { spawn, execFileSync } from "child_process";
const require = createRequire("/home/claude/work/app5/package.json");
const { chromium } = require("playwright");

const ROOT = "/home/claude/vid/r", OUT = "/home/claude/vid/out", VO = "/home/claude/vid/vo", FPS = 30;
const VOICE = process.env.VOICE || "af_heart", SPEED = +(process.env.SPEED || 1.0);
const LEAD = .35, GAP = .8, TAIL = 1.4;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(VO, { recursive: true });
const args = process.argv.slice(2), ids = args.filter(a => !a.startsWith("--"));
const stills = (args.find(a => a.startsWith("--frames=")) || "").slice(9);

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ args: ["--font-render-hinting=none"] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on("pageerror", e => console.error("PAGE ERROR", e.message));

for (const id of ids) {
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/index.html`); await page.waitForFunction("window.ready && window.setup");
  const says = await page.evaluate(id => window.setup(id, [{ start: 0 }]), id);
  // narration, cached by voice + text
  const jobs = says.map(text => ({ text, voice: VOICE, speed: SPEED, out: path.join(VO, crypto.createHash("sha1").update(VOICE + SPEED + text).digest("hex").slice(0, 16) + ".wav") }));
  fs.writeFileSync("/tmp/jobs.json", JSON.stringify(jobs));
  execFileSync("python3", ["/home/claude/vid/tts_batch.py", "/tmp/jobs.json", "/tmp/durs.json"], { stdio: ["ignore", "ignore", "inherit"] });
  const durs = JSON.parse(fs.readFileSync("/tmp/durs.json"));
  let t = 0; const TL = jobs.map((j, i) => { const b = { start: t, voice: t + LEAD, dur: durs[j.out] + LEAD + GAP + (i === jobs.length - 1 ? TAIL : 0), wav: j.out }; t += b.dur; return b; });
  const total = t;
  await page.evaluate(([id, TL]) => window.setup(id, TL), [id, TL]);
  await page.evaluate("document.fonts.ready");
  if (args.includes("--check")) {
    const shots = [];
    for (const [i, b] of TL.entries()) { await page.evaluate(s => window.seek(s), b.start + b.dur * .8); const f = `/tmp/chk-${id}-${i}.jpg`; await page.screenshot({ path: f, type: "jpeg", quality: 80, clip: { x: 60, y: 400, width: 960, height: 1480 } }); shots.push(f); }
    execFileSync("python3", ["-c", `
import sys; from PIL import Image
fs=sys.argv[2:]; ims=[Image.open(f).resize((300,462)) for f in fs]
W=Image.new("RGB",(300*len(ims),462),"black")
for i,im in enumerate(ims): W.paste(im,(i*300,0))
W.save(sys.argv[1],quality=80)`, `${OUT}/chk-${id}.jpg`, ...shots]);
    console.log(id, "checked", total.toFixed(1) + "s"); continue;
  }
  if (stills) {
    for (const s of stills.split(",")) { await page.evaluate(s => window.seek(s), +s); await page.screenshot({ path: `${OUT}/${id}-${s}.jpg`, type: "jpeg", quality: 85 }); }
    console.log(id, "stills", TL.map(b => b.start.toFixed(1)).join(" "), "total", total.toFixed(1)); continue;
  }
  // audio: each line placed at its beat
  fs.writeFileSync("/tmp/tl.json", JSON.stringify({ total, TL }));
  execFileSync("python3", ["-c", `
import json, numpy as np, soundfile as sf
d = json.load(open("/tmp/tl.json")); sr = 24000
mix = np.zeros(int(d["total"] * sr) + sr)
for b in d["TL"]:
    a, r = sf.read(b["wav"]); s = int(b["voice"] * sr); mix[s:s + len(a)] += a
sf.write("/tmp/mix.wav", mix.astype("float32"), sr)`]);
  const tmp = `${OUT}/${id}.tmp.mp4`, n = Math.ceil(total * FPS);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-i", "/tmp/mix.wav",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", tmp], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < n; f++) {
    await page.evaluate(s => window.seek(s), f / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on("close", r));
  if (code === 0) { fs.renameSync(tmp, `${OUT}/${id}.mp4`); console.log(id, "done", total.toFixed(1) + "s", ((Date.now() - t0) / 1000).toFixed(0) + "s to render"); }
  else console.error(id, "ffmpeg failed", code);
}
await browser.close(); server.close();
