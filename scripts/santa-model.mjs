// Builds the 3D Santa for Santa's Naughty List (public/santa/santa.glb) at build time.
//
// The base is "Male_Adult_03" from the Microsoft Rocketbox Avatar Library (MIT licence,
// https://github.com/microsoft/Microsoft-Rocketbox): a realistic older man with 15 Oculus visemes and the 52 ARKit
// face shapes, so his lips follow the words. Here he gets a red Santa coat and white hair; the beard, moustache and
// hat are added in the browser (app/g/games/Santa3D.js).
//
// Steps: download the FBX and textures, convert to glTF (FBX2glTF), name and keep only the face shapes we use,
// recolour and shrink the textures, and write one compact .glb. If anything fails, the build carries on and the
// page shows the drawn Santa instead.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const OUT = path.join(process.cwd(), "public", "santa", "santa.glb");
const BASE = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Avatars/Adults/Male_Adult_03";
const FILES = { fbx: "Export/Male_Adult_03_facial.fbx", body: "Textures/m004_body_color.tga", head: "Textures/m004_head_color.tga", hair: "Textures/m004_opacity_color.tga", headN: "Textures/m004_head_normal.tga", bodyN: "Textures/m004_body_normal.tga" };
// The face shapes Santa uses (by their names in the Rocketbox file).
const KEEP = ["AA_VI_00_Sil", "AA_VI_01_PP", "AA_VI_02_FF", "AA_VI_03_TH", "AA_VI_04_DD", "AA_VI_05_KK", "AA_VI_06_CH", "AA_VI_07_SS", "AA_VI_08_nn", "AA_VI_09_RR", "AA_VI_10_aa", "AA_VI_11_E", "AA_VI_12_I", "AA_VI_13_O", "AA_VI_14_U",
  "AK_03_BrowInnerUp", "AK_04_BrowOuterUpLeft", "AK_05_BrowOuterUpRight", "AK_07_CheekSquintLeft", "AK_08_CheekSquintRight", "AK_09_EyeBlinkLeft", "AK_10_EyeBlinkRight",
  "AK_11_EyeLookDownLeft", "AK_12_EyeLookDownRight", "AK_17_EyeLookUpLeft", "AK_18_EyeLookUpRight", "AK_13_EyeLookInLeft", "AK_14_EyeLookInRight", "AK_15_EyeLookOutLeft", "AK_16_EyeLookOutRight",
  "AK_19_EyeSquintLeft", "AK_20_EyeSquintRight", "AK_25_JawOpen", "AK_44_MouthSmileLeft", "AK_45_MouthSmileRight"];

async function main() {
  if (fs.existsSync(OUT) && fs.statSync(OUT).size > 100000 && !process.env.SANTA_REBUILD) { console.log("santa: model already built"); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "santa-"));
  const get = async (rel) => {
    const r = await fetch(`${BASE}/${rel}`);
    if (!r.ok) throw new Error(`download ${rel}: ${r.status}`);
    const p = path.join(tmp, path.basename(rel));
    fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
    return p;
  };
  const f = {};
  for (const [k, rel] of Object.entries(FILES)) f[k] = await get(rel);
  console.log("santa: downloaded");

  // Shape names, in order, straight from the FBX (FBX2glTF keeps the order but drops the names).
  const fbx = fs.readFileSync(f.fbx);
  const names = [...fbx.toString("latin1").matchAll(/([A-Za-z0-9_.\- ]{2,60})\x00\x01SubDeformer/g)].map(m => m[1].replace(/^blendShape1\./, ""));

  const bin = path.join(process.cwd(), "node_modules", "fbx2gltf", "bin", os.platform() === "darwin" ? "Darwin" : "Linux", "FBX2glTF");
  fs.chmodSync(bin, 0o755);
  execFileSync(bin, ["--binary", "--blend-shape-normals", "--input", f.fbx, "--output", path.join(tmp, "raw")], { stdio: "ignore" });
  const rawGlb = path.join(tmp, "raw.glb");

  const { NodeIO } = await import("@gltf-transform/core");
  const { prune, dedup } = await import("@gltf-transform/functions");
  const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
  const sharp = (await import("sharp")).default;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(rawGlb);
  const root = doc.getRoot();
  const keepIdx = KEEP.map(n => names.indexOf(n)).filter(i => i >= 0);
  if (keepIdx.length < 20) throw new Error("face shapes not found");
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const targets = prim.listTargets();
      targets.forEach((t, i) => { if (!keepIdx.includes(i)) { prim.removeTarget(t); } });
      // Keep them in our order.
      for (const t of prim.listTargets()) prim.removeTarget(t);
      for (const i of keepIdx) prim.addTarget(targets[i]);
    }
    mesh.setExtras({ targetNames: keepIdx.map(i => names[i]) });
    mesh.setWeights(keepIdx.map(() => 0));
  }

  // Textures: decode the TGAs, recolour, shrink to 1024 and store as JPEG (PNG with alpha for the hair).
  const tga = p => readTga(fs.readFileSync(p));
  const body = recolourCoat(tga(f.body));
  const head = whitenHair(tga(f.head));
  const hair = whiteHairCards(tga(f.hair));
  const enc = async (img, { alpha = false, size = 1024 } = {}) => {
    const s = sharp(Buffer.from(img.data), { raw: { width: img.w, height: img.h, channels: 4 } }).resize(size, Math.round(size * img.h / img.w));
    return alpha ? s.png({ compressionLevel: 9, palette: false }).toBuffer() : s.jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  };
  const imgs = { m004_body: [await enc(body), "image/jpeg", await enc(tga(f.bodyN), { size: 1024 })], m004_head: [await enc(head), "image/jpeg", await enc(tga(f.headN), { size: 1024 })], m004_opacity: [await enc(hair, { alpha: true, size: 1024 }), "image/png"] };
  for (const mat of root.listMaterials()) {
    const set = imgs[mat.getName()];
    if (!set) continue;
    const tex = doc.createTexture(mat.getName()).setImage(set[0]).setMimeType(set[1]);
    mat.setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(mat.getName() === "m004_body" ? 0.85 : 0.6).setMetallicFactor(0);
    if (set[2]) mat.setNormalTexture(doc.createTexture(mat.getName() + "_n").setImage(set[2]).setMimeType("image/jpeg"));
    else mat.setNormalTexture(null);
    if (mat.getName() === "m004_opacity") mat.setAlphaMode("MASK").setAlphaCutoff(0.35).setDoubleSided(true);
  }
  await doc.transform(prune(), dedup());
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await io.write(OUT, doc);
  console.log(`santa: wrote ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB, ${keepIdx.length} face shapes)`);
}

// Uncompressed 24/32-bit TGA → RGBA.
function readTga(b) {
  const idLen = b[0], type = b[2], w = b.readUInt16LE(12), h = b.readUInt16LE(14), bpp = b[16], desc = b[17];
  if (type !== 2) throw new Error("only uncompressed TGA");
  const n = bpp / 8, top = (desc & 0x20) !== 0, out = new Uint8ClampedArray(w * h * 4);
  let o = 18 + idLen;
  for (let y = 0; y < h; y++) {
    const row = top ? y : h - 1 - y;
    for (let x = 0; x < w; x++, o += n) {
      const i = (row * w + x) * 4;
      out[i] = b[o + 2]; out[i + 1] = b[o + 1]; out[i + 2] = b[o]; out[i + 3] = n === 4 ? b[o + 3] : 255;
    }
  }
  return { w, h, data: out };
}
const lum = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
const isSkin = (r, g, b) => r > 95 && g > 40 && b > 20 && r > g && r > b && r - Math.min(g, b) > 15 && Math.abs(r - g) > 15 && lum(r, g, b) > 0.38;
// The tweed jacket, shirt and jumper become deep red velvet; hands (skin) and shoes stay as they are.
function recolourCoat(img) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (isSkin(r, g, b)) continue;
    const l = Math.min(1, lum(r, g, b) * 1.6 + 0.12);
    d[i] = Math.round(70 + 150 * l); d[i + 1] = Math.round(8 + 22 * l); d[i + 2] = Math.round(14 + 26 * l);
  }
  return img;
}
// Grey hair on the scalp texture → snowy white (only hair-coloured, low-saturation, light pixels in the top part).
function whitenHair(img) {
  const d = img.data, w = img.w;
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.floor(i / 4 / w) / img.h;
    if (y > 0.5) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, l = lum(r, g, b);
    if (sat < 0.28 && l > 0.32 && !isSkin(r, g, b)) {
      const t = Math.min(1, (0.28 - sat) / 0.2);
      const v = 200 + 50 * Math.min(1, l * 1.2);
      d[i] = Math.round(r + (v - r) * t); d[i + 1] = Math.round(g + (v - g) * t); d[i + 2] = Math.round(b + (v - 2 - b) * t);
    }
  }
  return img;
}
function whiteHairCards(img) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const l = lum(d[i], d[i + 1], d[i + 2]); const v = Math.round(215 + 40 * l); d[i] = v; d[i + 1] = v; d[i + 2] = v - 4; }
  return img;
}

main().catch(e => { console.warn("santa: model not built (" + e.message + "); the drawn Santa will be used."); });
