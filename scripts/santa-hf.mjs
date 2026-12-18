// Brings Santa's Higgsfield look into the app at build time (Santa's Naughty List), 8 Dec 2026.
//
// Uses only what is already in our Higgsfield library (made once on 7 Dec; no new generations, no credits):
//   - the 3D mascot image (job 888a69e2…), cropped to a head-and-shoulders portrait for the talking Santa, and
//   - five short gesture clips that start from that same image: wink, gift, laugh, point, thumbs up.
// The portrait is drawn on a canvas in the browser and his beard and jaw move with the voice (SantaPhoto.js), so any
// line Claude writes is lip-synced live. The clips play as reactions between lines.
// If a download fails, the build carries on and the page uses the 3D Santa (Santa3D.js) instead.
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "public", "santa", "hf");
const CDN = "https://d8j0ntlcm91z4.cloudfront.net/user_3N9ccEaW4nLx2yrEi95ux8i05RI";
const IMAGE = `${CDN}/hf_20261207_170847_888a69e2-e728-44ad-9b4e-b441a63796cc.png`;
const CLIPS = {
  wink: "hf_20261207_172951_9d763053-73e8-4538-9fcb-bd677c191f6b.mp4",
  gift: "hf_20261207_172951_1411d921-ab92-4533-9c4b-041bcbbab221.mp4",
  laugh: "hf_20261207_172952_b65b180e-7563-4f57-ad69-a26965d4f597.mp4",
  point: "hf_20261207_172953_aa71316d-4640-4e73-9905-426858b307f4.mp4",
  thumbs: "hf_20261207_172954_ffdacb7a-73c0-40be-8e3f-6900c65f2e05.mp4"
};
// The portrait crop, in the mascot image's pixels (1536 x 2752). SantaPhoto.js uses the same numbers.
export const CROP = { x: 371, y: 820, w: 900, h: 990, outW: 600, outH: 660 };

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url.split("/").pop()}`);
  return Buffer.from(await r.arrayBuffer());
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const done = { portrait: false, clips: [] };
  try {
    const png = await get(IMAGE);
    const sharp = (await import("sharp")).default;
    await sharp(png).extract({ left: CROP.x, top: CROP.y, width: CROP.w, height: CROP.h }).resize(CROP.outW, CROP.outH)
      .webp({ quality: 86 }).toFile(path.join(OUT, "portrait.webp"));
    // A small first frame for the clips' poster, so a clip never flashes black while it loads.
    await sharp(png).resize(360).jpeg({ quality: 78 }).toFile(path.join(OUT, "poster.jpg"));
    done.portrait = true;
  } catch (e) { console.log("santa-hf: portrait skipped:", e.message); }
  for (const [k, f] of Object.entries(CLIPS)) {
    try { fs.writeFileSync(path.join(OUT, `${k}.mp4`), await get(`${CDN}/${f}`)); done.clips.push(k); }
    catch (e) { console.log(`santa-hf: clip ${k} skipped:`, e.message); }
  }
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ ...done, crop: CROP, at: new Date().toISOString() }));
  console.log("santa-hf:", JSON.stringify(done));
}

main().catch(e => console.log("santa-hf: skipped:", e.message));
