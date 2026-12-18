"use client";
import { useEffect, useRef, useState } from "react";

// The 3D talking Santa: a realistic older man (Microsoft Rocketbox, MIT; built by scripts/santa-model.mjs) with a
// snowy beard, moustache, fur-trimmed hat and red coat collar added here, lit like a cosy evening. His lips follow
// his voice: while Santa speaks, the sound is analysed every frame and turned into mouth shapes (visemes); with the
// phone's own voice, which can't be analysed, the mouth moves in time with each word instead. He blinks, looks
// around, smiles and nods on his own. If WebGL or the model isn't available, onFail() lets the page show the drawn
// Santa instead.
const VIS = ["AA_VI_00_Sil", "AA_VI_01_PP", "AA_VI_02_FF", "AA_VI_03_TH", "AA_VI_04_DD", "AA_VI_05_KK", "AA_VI_06_CH", "AA_VI_07_SS", "AA_VI_08_nn", "AA_VI_09_RR", "AA_VI_10_aa", "AA_VI_11_E", "AA_VI_12_I", "AA_VI_13_O", "AA_VI_14_U"];

export default function Santa3D({ state, driver, onFail, onReady }) {
  const box = useRef(null);
  const st = useRef({ state });
  st.current.state = state;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let dead = false, cleanup = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        if (dead) return;
        const el = box.current;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
        el.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
        scene.environmentIntensity = 0.55;
        const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
        // Warm firelight from the side, a cool moonlit rim, soft fill.
        const key = new THREE.DirectionalLight(0xffd2a6, 2.4); key.position.set(-1.2, 1.6, 2.2); scene.add(key);
        const rim = new THREE.DirectionalLight(0xa9c8ff, 1.6); rim.position.set(1.6, 1.4, -1.5); scene.add(rim);
        scene.add(new THREE.HemisphereLight(0xfff1e0, 0x2a1a14, 0.55));

        const gltf = await new GLTFLoader().loadAsync("/santa/santa.glb");
        if (dead) return;
        const model = gltf.scene;
        const rig = new THREE.Group(); rig.add(model); scene.add(rig);
        scene.updateMatrixWorld(true);
        const meshes = [];
        let headMesh = null, hairTex = null;
        model.traverse(o => {
          if (!o.isMesh) return;
          o.frustumCulled = false;
          if (o.morphTargetDictionary) meshes.push(o);
          const n = o.material && o.material.name;
          if (n === "m004_head") { headMesh = o; o.material.roughness = 0.55; }
          if (n === "m004_opacity") { hairTex = o.material.map; o.material.color.set(0xffffff); }
          if (n === "m004_body") { o.material.roughness = 0.9; o.material.sheen = 1; }
        });
        if (!headMesh) throw new Error("no head");
        // Where the face is (the head mesh's bounding box, in model space).
        const hb = new THREE.Box3().setFromObject(headMesh, true);
        const H = hb.max.y - hb.min.y;            // head + neck height
        const top = hb.max.y, cx = (hb.min.x + hb.max.x) / 2;
        const front = hb.max.z, back = hb.min.z, depth = front - back;
        const L = H * 0.72;                       // crown to chin (the rest is neck)
        const faceY = top - L * 0.62;             // under the nose
        const mouthY = top - L * 0.76, chinY = top - L * 0.93;
        const midZ = back + depth * 0.42;
        

        // ---- Beard, moustache and eyebrows: thousands of white hair cards using the model's own strand texture ----
        const pos = headMesh.geometry.attributes.position, nor = headMesh.geometry.attributes.normal;
        const v = new THREE.Vector3(), nv = new THREE.Vector3();
        const beardRoots = [], tashRoots = [], browRoots = [];
        const browY = top - L * 0.4;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(headMesh.matrixWorld);
          nv.fromBufferAttribute(nor, i).transformDirection(headMesh.matrixWorld);
          const rel = (v.z - back) / depth, dx = Math.abs(v.x - cx);
          if (rel < 0.38 || nv.z < -0.2) continue;
          const mouthZone = dx < L * 0.3 && v.y > mouthY - L * 0.08 && v.y < mouthY + L * 0.045;
          if (dx < L * 0.3 && v.y >= mouthY + L * 0.03 && v.y < faceY + L * 0.015 && nv.z > 0.25) tashRoots.push([v.clone(), nv.clone()]);
          else if (!mouthZone && v.y < faceY - L * 0.02 && v.y > chinY - L * 0.16 && (v.y < mouthY - L * 0.06 || dx > L * 0.3)) beardRoots.push([v.clone(), nv.clone()]);
          if (v.y > browY - L * 0.035 && v.y < browY + L * 0.04 && dx > L * 0.05 && dx < L * 0.42 && nv.z > 0.3) browRoots.push([v.clone(), nv.clone()]);
        }
        const hairMat = new THREE.MeshStandardMaterial({ map: hairTex, vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.7 });
        const jawU = { value: 0 };
        hairMat.onBeforeCompile = sh => {
          sh.uniforms.uJaw = jawU;
          sh.vertexShader = "attribute float aJaw;\nuniform float uJaw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.y -= uJaw * aJaw * " + (L * 0.09).toFixed(4) + ";\n transformed.z += uJaw * aJaw * " + (L * 0.015).toFixed(4) + ";");
        };
        // Strand regions of the hair texture (u0, v0, u1, v1): long locks for the beard, short ones for moustache and brows.
        const LONG = [[0.19, 0.42, 0.47, 0.76], [0.33, 0.8, 0.58, 0.98], [0.13, 0.17, 0.47, 0.38]], SHORT = [[0.49, 0.2, 0.66, 0.33], [0.24, 0.06, 0.7, 0.14]];
        const P = [], U = [], J = [], C = [], I = [];
        const rnd = (a, b) => a + Math.random() * (b - a);
        const pick = a => a[Math.floor(Math.random() * a.length)];
        const card = (root, dir, len, wid, set, jaw, curl, shade) => {
          const t0 = pick(set), uw = rnd(0.035, 0.08), uu = rnd(t0[0], t0[2] - uw), uv = [uu, t0[1], uu + uw, t0[3]];
          const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
          if (side.lengthSq() < 0.01) side.set(1, 0, 0);
          side.normalize().applyAxisAngle(dir, rnd(-0.7, 0.7));
          const segs = 5, base = P.length / 3;
          for (let s = 0; s <= segs; s++) {
            const t = s / segs;
            const c = root.clone().addScaledVector(dir, len * t).add(new THREE.Vector3(curl.x * t * t, -Math.abs(curl.y) * t * t, curl.z * t * t));
            const w = wid * (1 - t * 0.5);
            for (const k of [-1, 1]) {
              const p = c.clone().addScaledVector(side, k * w / 2);
              P.push(p.x, p.y, p.z);
              U.push(k < 0 ? uv[0] : uv[2], uv[3] - (uv[3] - uv[1]) * t);
              J.push(jaw * Math.min(1, t * 2 + 0.3));
              const g = shade * (0.86 + 0.14 * t);   // a little darker at the roots
              C.push(g, g * 0.985, g * 0.96);
            }
          }
          for (let s = 0; s < segs; s++) { const q = base + s * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        };
        // Beard: full and soft, falling from cheeks, jaw and chin in layers, curling out a little; the mouth stays clear.
        for (let n = 0; beardRoots.length && n < 1700; n++) {
          const [r0, nr] = pick(beardRoots);
          const sideK = Math.sign(r0.x - cx) || 1, low = (mouthY - r0.y) / L;
          const r = r0.clone().addScaledVector(nr, rnd(0.004, 0.03) * L);
          const dir = new THREE.Vector3(nr.x * 0.3, -1, Math.max(0.1, nr.z) * 0.5).normalize();
          const len = L * rnd(0.32, 0.62) * (1 + Math.max(0, low) * 0.9);
          card(r, dir, len, L * rnd(0.06, 0.11), LONG, low > 0 ? 1 : 0.35, { x: sideK * L * rnd(0.02, 0.12), y: L * rnd(0.02, 0.08), z: L * rnd(0, 0.08) }, rnd(0.82, 1));
        }
        // Moustache: thick, sweeping out and down over the corners of the mouth.
        for (let n = 0; tashRoots.length && n < 420; n++) {
          const [r0, nr] = pick(tashRoots);
          const sideK = Math.sign(r0.x - cx) || (Math.random() < 0.5 ? -1 : 1);
          const r = r0.clone().addScaledVector(nr, rnd(0.004, 0.02) * L);
          const dir = new THREE.Vector3(sideK * rnd(0.55, 0.95), -rnd(0.3, 0.7), rnd(0.1, 0.3)).normalize();
          card(r, dir, L * rnd(0.14, 0.28), L * rnd(0.05, 0.08), SHORT, 0, { x: sideK * L * 0.04, y: L * 0.06, z: 0 }, rnd(0.88, 1));
        }
        // Bushy white eyebrows.
        for (let n = 0; browRoots.length && n < 160; n++) {
          const [r0, nr] = pick(browRoots);
          const sideK = Math.sign(r0.x - cx) || 1;
          const r = r0.clone().addScaledVector(nr, L * 0.008);
          const dir = new THREE.Vector3(sideK * rnd(0.7, 1), rnd(0.15, 0.45), rnd(0.2, 0.4)).normalize();
          card(r, dir, L * rnd(0.07, 0.13), L * rnd(0.035, 0.05), SHORT, 0, { x: 0, y: L * 0.015, z: 0 }, rnd(0.9, 1));
        }
        if (P.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
          g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
          g.setAttribute("aJaw", new THREE.Float32BufferAttribute(J, 1));
          g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
          g.setIndex(I); g.computeVertexNormals();
          const beard = new THREE.Mesh(g, hairMat); beard.frustumCulled = false;
          rig.add(beard);
        }

        // ---- Hat: red velvet, flopping to one side, with a white fur band and bobble ----
        const velvet = new THREE.MeshPhysicalMaterial({ color: 0xb3121f, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(0xff5a5a), sheenRoughness: 0.5 });
        const fur = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.9 });
        const furNoise = (geo, amt) => { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const k = (Math.sin(i * 12.9898) * 43758.5453) % 1; const d = amt * (0.5 + Math.abs(k)); p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } geo.computeVertexNormals(); return geo; };
        const hat = new THREE.Group();
        const R = L * 0.44, HH = L * 1.15;
        const cone = new THREE.ConeGeometry(R, HH, 48, 32, true);
        const cp = cone.attributes.position;
        for (let i = 0; i < cp.count; i++) {   // the tip flops over to one side and hangs down
          const y = cp.getY(i), t = (y + HH / 2) / HH;
          cp.setX(i, cp.getX(i) + Math.pow(t, 2) * L * 0.62); cp.setY(i, y - Math.pow(t, 2.6) * L * 0.62); cp.setZ(i, cp.getZ(i) - Math.pow(t, 2) * L * 0.12);
        }
        cone.computeVertexNormals();
        const coneM = new THREE.Mesh(cone, velvet); coneM.position.y = HH / 2 - L * 0.02; hat.add(coneM);
        const band = new THREE.Mesh(furNoise(new THREE.TorusGeometry(R * 1.02, L * 0.085, 24, 96), L * 0.02), fur); band.rotation.x = Math.PI / 2; hat.add(band);
        const bob = new THREE.Mesh(furNoise(new THREE.SphereGeometry(L * 0.13, 32, 24), L * 0.025), fur); bob.position.set(L * 0.62 + R * 0.2, HH - L * 0.66, -L * 0.12); hat.add(bob);
        hat.position.set(cx, top - L * 0.3, midZ - depth * 0.02); hat.rotation.set(-0.18, 0, -0.05); hat.scale.set(1, 1, 1.15);
        rig.add(hat);
        // Fur collar where the coat meets the neck.
        const collar = new THREE.Mesh(furNoise(new THREE.TorusGeometry(L * 0.4, L * 0.09, 20, 80), L * 0.02), fur);
        collar.rotation.x = Math.PI / 2 + 0.25; collar.position.set(cx, hb.min.y - L * 0.02, midZ - depth * 0.08); collar.scale.set(1.3, 1.05, 1);
        rig.add(collar);

        // Frame head and shoulders.
        const target = new THREE.Vector3(cx, top - H * 0.5, (front + back) / 2);
        camera.position.set(cx, target.y + H * 0.05, front + H * 3.6);
        camera.lookAt(target);
        const size = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
        size();
        const ro = new ResizeObserver(size); ro.observe(el);

        // ---- Face animation ----
        const idx = name => meshes.map(m => m.morphTargetDictionary[name]);
        const ids = Object.fromEntries([...VIS, "AK_09_EyeBlinkLeft", "AK_10_EyeBlinkRight", "AK_25_JawOpen", "AK_44_MouthSmileLeft", "AK_45_MouthSmileRight", "AK_03_BrowInnerUp", "AK_04_BrowOuterUpLeft", "AK_05_BrowOuterUpRight", "AK_07_CheekSquintLeft", "AK_08_CheekSquintRight", "AK_17_EyeLookUpLeft", "AK_18_EyeLookUpRight", "AK_13_EyeLookInLeft", "AK_14_EyeLookInRight", "AK_15_EyeLookOutLeft", "AK_16_EyeLookOutRight", "AK_11_EyeLookDownLeft", "AK_12_EyeLookDownRight"].map(n => [n, idx(n)]));
        const cur = {};
        const set = (name, val, speed, dt) => {
          const c = cur[name] ?? 0, n = c + (val - c) * Math.min(1, dt * speed);
          cur[name] = n;
          const list = ids[name]; if (!list) return;
          meshes.forEach((m, k) => { const i = list[k]; if (i != null) m.morphTargetInfluences[i] = n; });
        };
        let blinkAt = 1.5, blinkT = -1, lookT = 0, look = [0, 0];
        const clock = new THREE.Timer();
        const tick = () => {
          clock.update(); const dt = Math.min(0.05, clock.getDelta()), t = clock.getElapsed(), s = st.current.state;
          // Mouth: from the voice (visemes), or idle.
          const d = driver && driver.current ? driver.current() : null;
          const want = Object.fromEntries(VIS.map(n => [n, 0]));
          let jaw = 0;
          if (d && d.level > 0.02) {
            jaw = Math.min(1, d.level * 1.6);
            const lo = d.low || 0, mid = d.mid || 0, hi = d.high || 0, sum = lo + mid + hi + 1e-6;
            want.AA_VI_10_aa = jaw * (lo / sum) * 1.3; want.AA_VI_13_O = jaw * (mid / sum) * 0.9; want.AA_VI_11_E = jaw * (hi / sum) * 0.8;
            want.AA_VI_14_U = jaw * 0.15; want.AA_VI_07_SS = Math.max(0, hi / sum - 0.45) * 1.2; want.AA_VI_08_nn = 0.15;
          } else if (d && d.closing) want.AA_VI_01_PP = 0.6;
          for (const n of VIS) set(n, Math.min(1, want[n]), 22, dt);
          set("AK_25_JawOpen", jaw * 0.35, 20, dt);
          jawU.value = cur.AK_25_JawOpen + (cur.AA_VI_10_aa || 0) * 0.6 + (cur.AA_VI_13_O || 0) * 0.4;
          // Jolly: a warm smile and twinkling cheeks; brows lift while listening, eyes up while thinking.
          const smile = s === "talking" ? 0.25 : s === "listening" ? 0.45 : 0.35;
          set("AK_44_MouthSmileLeft", smile, 3, dt); set("AK_45_MouthSmileRight", smile, 3, dt);
          set("AK_07_CheekSquintLeft", smile * 0.7, 3, dt); set("AK_08_CheekSquintRight", smile * 0.7, 3, dt);
          set("AK_03_BrowInnerUp", s === "listening" ? 0.45 : 0.1, 4, dt);
          set("AK_04_BrowOuterUpLeft", s === "listening" ? 0.35 : 0.05, 4, dt); set("AK_05_BrowOuterUpRight", s === "listening" ? 0.35 : 0.05, 4, dt);
          // Eyes: wander a little; look up while thinking.
          if (t > lookT) { lookT = t + 1 + Math.random() * 2.5; look = s === "thinking" ? [0.6, (Math.random() - 0.5) * 0.6] : [(Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.35]; }
          const up = Math.max(0, look[0]), down = Math.max(0, -look[0]), lr = look[1];
          set("AK_17_EyeLookUpLeft", up, 8, dt); set("AK_18_EyeLookUpRight", up, 8, dt);
          set("AK_11_EyeLookDownLeft", down, 8, dt); set("AK_12_EyeLookDownRight", down, 8, dt);
          set("AK_15_EyeLookOutLeft", Math.max(0, lr), 8, dt); set("AK_14_EyeLookInRight", Math.max(0, lr), 8, dt);
          set("AK_13_EyeLookInLeft", Math.max(0, -lr), 8, dt); set("AK_16_EyeLookOutRight", Math.max(0, -lr), 8, dt);
          // Blinks.
          if (t > blinkAt && blinkT < 0) blinkT = 0;
          let b = 0;
          if (blinkT >= 0) { blinkT += dt; b = blinkT < 0.08 ? blinkT / 0.08 : blinkT < 0.18 ? 1 - (blinkT - 0.08) / 0.1 : 0; if (blinkT > 0.2) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; } }
          set("AK_09_EyeBlinkLeft", b, 60, dt); set("AK_10_EyeBlinkRight", b, 60, dt);
          // Head and shoulders: breathing, and a gentle nod while he talks.
          rig.rotation.y = Math.sin(t * 0.35) * 0.06 + (s === "listening" ? 0.04 : 0);
          rig.rotation.x = Math.sin(t * 0.5) * 0.012 + (s === "talking" ? Math.sin(t * 3.1) * 0.012 * (1 + jaw) : 0) + (s === "listening" ? 0.03 : 0);
          rig.rotation.z = Math.sin(t * 0.27) * 0.015 + (s === "listening" ? 0.035 : 0);
          rig.position.y = Math.sin(t * 1.2) * H * 0.004;
          renderer.render(scene, camera);
          raf = requestAnimationFrame(tick);
        };
        let raf = requestAnimationFrame(tick);
        setReady(true); onReady && onReady();
        cleanup = () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); pmrem.dispose(); el.innerHTML = ""; };
      } catch (e) {
        console.warn("santa3d", e);
        if (!dead) onFail && onFail(e);
      }
    })();
    return () => { dead = true; cleanup(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className={"sn-3d" + (ready ? " on" : "")} aria-hidden="true" />;
}
