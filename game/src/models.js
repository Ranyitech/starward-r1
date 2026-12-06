import * as THREE from 'three';
import { PALETTE } from './config.js';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, uniform, uv, texture, positionWorld, cameraPosition, vec3, vec4, mix, float } from 'three/tsl';
function canvasTexture(width, height, painter, options = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  painter(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  if (options.repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(options.repeat[0], options.repeat[1]); }
  if (options.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const derivedCache = new WeakMap();
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function deriveSurfaceMaps(tex, strength = 0.55) {
  const hit = derivedCache.get(tex);
  if (hit) return hit;
  const src = tex.image;
  const w = src.width, h = src.height;
  const sctx = src.getContext('2d');
  const data = sctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = (data[i * 4] * 0.35 + data[i * 4 + 1] * 0.45 + data[i * 4 + 2] * 0.2) / 255;
  const nCanvas = document.createElement('canvas'); nCanvas.width = w; nCanvas.height = h;
  const nctx = nCanvas.getContext('2d');
  const nImg = nctx.createImageData(w, h);
  const rCanvas = document.createElement('canvas'); rCanvas.width = w; rCanvas.height = h;
  const rctx = rCanvas.getContext('2d');
  const rImg = rctx.createImageData(w, h);
  const at = (x, y) => lum[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength * 2.2;
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength * 2.2;
    const inv = 1 / Math.hypot(dx, dy, 1);
    const o = (y * w + x) * 4;
    nImg.data[o] = (dx * inv * 0.5 + 0.5) * 255;
    nImg.data[o + 1] = (dy * inv * 0.5 + 0.5) * 255;
    nImg.data[o + 2] = inv * 255;
    nImg.data[o + 3] = 255;
    const rough = Math.max(70, Math.min(245, 232 - lum[y * w + x] * 130));
    rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rough;
    rImg.data[o + 3] = 255;
  }
  nctx.putImageData(nImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  const mk = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
    t.repeat.copy(tex.repeat);
    t.anisotropy = 8;
    return t;
  };
  const out = { normalMap: mk(nCanvas), roughnessMap: mk(rCanvas), normalScale: new THREE.Vector2(strength, strength) };
  derivedCache.set(tex, out);
  return out;
}
export function hullTexture(registry = 'SV-KESTREL', accent = '#ff7a2a') {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const rnd = seeded(11);
    ctx.fillStyle = '#ccd9e6'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${120 + rnd() * 60 | 0},${140 + rnd() * 50 | 0},${165 + rnd() * 45 | 0},0.16)`;
      ctx.fillRect(rnd() * w, rnd() * h, 40 + rnd() * 160, 24 + rnd() * 80);
    }
    for (let i = 0; i < 26; i++) {
      const px = (rnd() * 8 | 0) * 128, py = (rnd() * 4 | 0) * 128;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(52,72,96,0.13)';
      ctx.fillRect(px, py, 128, 128);
    }
    ctx.strokeStyle = 'rgba(40,58,78,0.62)'; ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(40,58,78,0.32)'; ctx.lineWidth = 1.5;
    for (let x = 64; x < w; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 64; y < h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(30,44,62,0.7)';
    for (let y = 128; y < h; y += 128) for (let x = 12; x < w; x += 24) { ctx.beginPath(); ctx.arc(x, y - 7, 2, 0, 7); ctx.fill(); }
    ctx.fillStyle = accent; ctx.fillRect(0, h - 84, w, 30);
    ctx.save(); ctx.beginPath(); ctx.rect(768, h - 150, 180, 40); ctx.clip();
    for (let x = 750; x < 980; x += 24) { ctx.fillStyle = (x / 24) % 2 ? '#22344a' : '#e8b13a'; ctx.beginPath(); ctx.moveTo(x, h - 110); ctx.lineTo(x + 12, h - 150); ctx.lineTo(x + 24, h - 150); ctx.lineTo(x + 12, h - 110); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#22344a'; ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(registry, 44, 92);
    ctx.font = '27px system-ui, sans-serif'; ctx.fillStyle = 'rgba(34,52,74,0.78)';
    ctx.fillText('UNION SURVEY', 46, 132);
    ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = 'rgba(34,52,74,0.6)';
    ctx.fillText('NO STEP', 560, 300);
    ctx.fillText('RESCUE →', 120, 420);
    ctx.font = 'bold 64px system-ui, sans-serif'; ctx.fillStyle = 'rgba(34,52,74,0.35)';
    ctx.fillText('07', 880, 240);
  }, { repeat: [1, 1] });
}
export function scarredHullTexture() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const rnd = seeded(47);
    ctx.fillStyle = '#58443d'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(${70 + rnd() * 55 | 0},${48 + rnd() * 34 | 0},${40 + rnd() * 26 | 0},0.5)`;
      ctx.fillRect(rnd() * w, rnd() * h, 28 + rnd() * 150, 20 + rnd() * 70);
    }
    for (let i = 0; i < 22; i++) {
      const x = rnd() * w, y = rnd() * h, r = 16 + rnd() * 56;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(8,6,6,0.85)'); g.addColorStop(1, 'rgba(8,6,6,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(16,12,12,0.7)'; ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 104) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 104) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(140,120,105,0.35)'; ctx.fillRect(0, 300, w, 46);
    ctx.strokeStyle = 'rgba(20,14,14,0.8)'; ctx.strokeRect(0, 300, w, 46);
    for (let x = 40; x < w - 30; x += 62) {
      ctx.fillStyle = rnd() < 0.3 ? 'rgba(20,16,14,0.9)' : 'rgba(255,196,120,0.5)';
      ctx.fillRect(x, 190, 26, 9);
    }
    ctx.fillStyle = 'rgba(230,220,205,0.4)'; ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('FARWATCH', 56, 92);
    ctx.fillStyle = '#c33d21'; ctx.fillRect(48, 106, 400, 18); // painted over
    ctx.fillStyle = 'rgba(230,220,205,0.28)'; ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText('17', 830, 470);
    ctx.fillStyle = '#ff5a2a'; ctx.font = 'bold 62px system-ui, sans-serif';
    ctx.fillText('REDJAW', 560, 420);
  });
}
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)')); g.addColorStop(1, outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { srgb: true });
}
export function suitTexture() {
  return canvasTexture(512, 512, (rawCtx, w, h) => {
    const ctx = rawCtx;
    ctx.scale(2, 2);
    w = 256; h = 256;
    const rnd = seeded(3);
    ctx.fillStyle = '#e8edf2'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,105,125,0.5)'; ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(150,165,185,0.25)'; ctx.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 30, 5 + rnd() * 14); }
    ctx.fillStyle = '#ff7a2a'; ctx.fillRect(0, 96, w, 18);
    ctx.fillStyle = '#22344a'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillText('C. HALE', 18, 66);
    ctx.fillStyle = 'rgba(38,52,72,0.9)'; ctx.fillRect(86, 128, 84, 62);
    ctx.fillStyle = 'rgba(120,220,255,0.85)'; ctx.fillRect(96, 138, 30, 20);
    ctx.fillStyle = 'rgba(255,200,90,0.9)'; ctx.fillRect(134, 138, 12, 12);
    ctx.fillStyle = 'rgba(160,240,170,0.9)'; ctx.fillRect(134, 156, 12, 12);
    ctx.fillStyle = 'rgba(255,122,42,0.9)'; ctx.beginPath(); ctx.arc(216, 150, 17, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillText('V', 211, 156);
  });
}

const std = (opts) => new THREE.MeshStandardMaterial(opts);
const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.1 });
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 28) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
function glowSprite(color, scale, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  return s;
}
function addAntenna(parent, x, y, z, len = 6) {
  const g = new THREE.Group();
  const mast = cyl(0.12, 0.2, len, std({ color: 0x9fb2c8, roughness: 0.5, metalness: 0.7 }), 0, len / 2, 0);
  const collar = cyl(0.34, 0.42, 0.5, std({ color: 0x5a6c82, roughness: 0.5, metalness: 0.7 }), 0, 0.25, 0);
  const cross = box(len * 0.36, 0.09, 0.09, std({ color: 0x9fb2c8, roughness: 0.5, metalness: 0.7 }), 0, len * 0.78, 0);
  const tip = glowSprite(0x37c8ff, 2.2, 0.7); tip.position.y = len;
  g.add(mast, collar, cross, tip); g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addGrille(parent, x, y, z, w = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) g.add(box(w, 0.2, 0.3, std({ color: 0x2c3e52, roughness: 0.6, metalness: 0.6 }), 0, i * 0.36, 0));
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addPipeRun(parent, points, radius = 0.22, color = 0x8fa4bb) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 10), std({ color, roughness: 0.45, metalness: 0.7 }));
  parent.add(mesh);
  return mesh;
}
function addLightStrip(parent, x, y, z, len = 6, color = PALETTE.energyCyan) {
  const strip = box(len, 0.22, 0.22, glowMat(color, 2.6), x, y, z);
  parent.add(strip);
  return strip;
}
export function buildFlagship() {
  const fs = new THREE.Group();
  const scarTex = scarredHullTexture();
  const scar = std({ map: scarTex, ...deriveSurfaceMaps(scarTex, 0.65), roughness: 1, metalness: 0.45, envMapIntensity: 0.7 });
  const dark = std({ color: 0x2e2226, roughness: 0.6, metalness: 0.6 });
  const rib = std({ color: 0x6e5a4a, roughness: 0.5, metalness: 0.8 });
  const hullMain = box(26, 13, 74, scar, 0, 0, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(9.5, 26, 20), scar);
  bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 6; bow.position.z = 49; bow.scale.set(1.35, 1, 0.72);
  const stern = box(30, 16, 16, dark, 0, 1, -42);
  fs.add(hullMain, bow, stern);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const bevel = box(1.6, 1.6, 70, dark, sx * 12.6, sy * 6.1, 0);
    bevel.rotation.x = 0; bevel.rotation.z = sx * sy * Math.PI / 4;
    fs.add(bevel);
  }
  fs.add(box(10, 7, 20, scar, -8, 9, -6));
  fs.add(box(6, 4, 12, dark, 9, 8.5, 14));
  fs.add(box(16, 5, 44, scar, 0, 9, -2));
  fs.add(box(3.2, 6, 52, dark, -14.6, -0.5, -2));
  fs.add(box(3.2, 6, 52, dark, 14.6, -0.5, -2));
  fs.add(box(4, 6, 30, dark, 0, -9.5, 6));
  fs.add(box(7, 3, 14, dark, -5, 13.2, 8));
  fs.add(box(5, 2.2, 9, rib, 6, 12.8, -14));
  fs.add(box(9, 1.6, 18, dark, 0, -7.6, -24));
  const winWarm = glowMat(0xffc37a, 1.7);
  const winCyan = glowMat(0x9fe8ff, 1.5);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 13; i++) fs.add(box(0.18, 0.55, 1.15, i % 3 === 2 ? winCyan : winWarm, sx * 13.12, 2.4, -36 + i * 6));
    for (let i = 0; i < 13; i++) fs.add(box(0.18, 0.45, 0.9, i % 4 === 3 ? winCyan : winWarm, sx * 13.12, -1.6, -36 + i * 6));
    for (let i = 0; i < 8; i++) fs.add(box(0.18, 0.5, 1.0, winWarm, sx * 8.12, 10.2, -19 + i * 5.4));
    addLightStrip(fs, sx * 16.3, -3.4, -2, 30, 0xff5a2a).rotation.y = Math.PI / 2;
  }
  for (let i = 0; i < 12; i++) fs.add(box(4 + i * 0.6, 0.4, 5, rib, -10 + i * 1.85, 6.8, -22 + i * 2.3));
  const breach = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.55, 10, 20, Math.PI), rib);
    ribMesh.position.set(0, 0, -8 + i * 2); ribMesh.rotation.y = Math.PI / 2;
    breach.add(ribMesh);
  }
  addPipeRun(breach, [[0, -3, -9], [1.5, -1, -2], [0, -3, 6]], 0.5, 0xb0563a);
  breach.position.set(-16.6, 0, 4);
  fs.add(breach);
  const turrets = [];
  const turretAt = (x, y, z) => {
    const t = new THREE.Group();
    const base = cyl(2.2, 2.6, 1.8, dark, 0, 0, 0, 24);
    const housing = box(3.4, 1.5, 3.2, dark, 0, 1.2, 0.6);
    const b1 = cyl(0.32, 0.32, 8, rib, -0.8, 0.6, 3.4); b1.rotation.x = Math.PI / 2;
    const b2 = cyl(0.32, 0.32, 8, rib, 0.8, 0.6, 3.4); b2.rotation.x = Math.PI / 2;
    const m1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), rib); m1.position.set(-0.8, 0.6, 7.2);
    const m2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), rib); m2.position.set(0.8, 0.6, 7.2);
    t.add(base, housing, b1, b2, m1, m2); t.position.set(x, y, z);
    fs.add(t); turrets.push(t);
  };
  turretAt(0, 7.4, 26); turretAt(-10.5, 7.4, 2); turretAt(7, 12.6, -6); turretAt(-6, -7.4, 10); turretAt(6, -7.4, -18);
  const core = new THREE.Group();
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(4.6, 32, 22), glowMat(0xff5a2a, 3.4));
  const cageA = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 12, 40), rib);
  const cageB = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 12, 40), rib);
  cageB.rotation.x = Math.PI / 2;
  const coreGlow = glowSprite(0xff7a2a, 30, 0.8);
  core.add(coreBall, cageA, cageB, coreGlow);
  core.position.set(0, -2, -14);
  fs.add(core);
  const engines = new THREE.Group();
  for (const dx of [-9, 0, 9]) {
    const nozzle = cyl(2.6, 3.4, 5, dark, dx, 1, -52, 36); nozzle.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.35, 12, 36), dark);
    rim.position.set(dx, 1, -54.6);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), glowMat(0xff8a3a, 2.8));
    disc.position.set(dx, 1, -54.6); disc.rotation.y = Math.PI;
    engines.add(nozzle, rim, disc);
  }
  fs.add(engines);
  const comms = new THREE.Group();
  const mast = cyl(0.4, 0.6, 16, rib, 0, 8, 0, 16);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 3), rib);
  dish.position.y = 16; dish.rotation.x = Math.PI / 2.4;
  const commGlow = glowSprite(0xff4d4d, 9, 0.8); commGlow.position.y = 16;
  comms.add(mast, dish, commGlow);
  comms.position.set(9, 10, -20);
  fs.add(comms);
  fs.userData = { turrets, core, coreBall, cageA, cageB, engines, comms, breach };
  fs.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return fs;
}
export function buildFighter() {
  const f = new THREE.Group();
  const paint = std({ color: 0x8e2f22, roughness: 0.5, metalness: 0.5 });
  const dark = std({ color: 0x33262a, roughness: 0.55, metalness: 0.65 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 20), paint);
  body.rotation.x = Math.PI / 2; body.position.z = 1;
  const spineF = cyl(0.85, 1.1, 4.6, paint, 0, 0.1, -1.2, 20); spineF.rotation.x = Math.PI / 2;
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark);
  cockpit.position.set(0, 0.55, 0.9); cockpit.scale.set(0.8, 0.75, 1.6);
  const tail = box(1.8, 1.4, 3.4, dark, 0, 0, -2.6);
  const finTop = box(0.18, 1.5, 1.8, paint, 0, 1.2, -3.1);
  const nozzleF = cyl(0.55, 0.8, 0.9, dark, 0, 0, -4.4, 20); nozzleF.rotation.x = Math.PI / 2;
  const wingL = box(6.4, 0.22, 2.2, paint, -3.4, -0.2, -1.8);
  const wingR = box(6.4, 0.22, 2.2, paint, 3.4, -0.2, -1.8);
  const podL = cyl(0.34, 0.34, 2.4, dark, -6.4, -0.2, -1.8, 14); podL.rotation.x = Math.PI / 2;
  const podR = cyl(0.34, 0.34, 2.4, dark, 6.4, -0.2, -1.8, 14); podR.rotation.x = Math.PI / 2;
  const canL = box(2.2, 0.16, 1.1, paint, -1.9, -0.1, 2.2);
  const canR = box(2.2, 0.16, 1.1, paint, 1.9, -0.1, 2.2);
  f.add(canL, canR);
  const glow = glowSprite(0xff4d4d, 5.5, 0.85); glow.position.z = -4.6;
  const gunL = cyl(0.1, 0.1, 2.6, dark, -5.8, -0.2, 0.4); gunL.rotation.x = Math.PI / 2;
  const gunR = cyl(0.1, 0.1, 2.6, dark, 5.8, -0.2, 0.4); gunR.rotation.x = Math.PI / 2;
  f.add(body, spineF, cockpit, tail, finTop, nozzleF, wingL, wingR, podL, podR, glow, gunL, gunR);
  f.userData = { glow };
  return f;
}
export function buildAstronaut() {
  const a = new THREE.Group();
  const suit = std({ map: suitTexture(), roughness: 0.8, metalness: 0.05 });
  const dark = std({ color: 0x44536a, roughness: 0.6, metalness: 0.4 });
  const metal = std({ color: 0xb9c8d8, roughness: 0.3, metalness: 0.8 });
  const torso = box(1.15, 1.5, 0.68, suit, 0, 1.55, 0);
  const pack = box(0.95, 1.35, 0.5, dark, 0, 1.6, -0.55);
  const tankA = cyl(0.16, 0.16, 1.1, metal, -0.26, 1.75, -0.85);
  const tankB = cyl(0.16, 0.16, 1.1, metal, 0.26, 1.75, -0.85);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 18), std({ color: 0xf2f5f8, roughness: 0.35, metalness: 0.2 }));
  helmet.position.y = 2.62;
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 32, 20, -0.95, 1.9, 1.05, 1.05),
    std({ color: 0xd88f2a, roughness: 0.08, metalness: 1.0, emissive: 0x5a3405, emissiveIntensity: 0.5 }));
  visor.position.y = 2.62;
  const lamp = glowSprite(0xcfe8ff, 1.6, 0.8); lamp.position.set(0.4, 2.75, 0.4);
  const chestUnit = box(0.72, 0.52, 0.2, dark, 0, 1.42, 0.4);
  const chestScreen = box(0.42, 0.3, 0.06, glowMat(0x37c8ff, 1.8), -0.08, 1.45, 0.52);
  a.add(chestUnit, chestScreen);
  const chestLightA = box(0.16, 0.16, 0.06, glowMat(0x37c8ff, 2.4), -0.25, 1.85, 0.37);
  const chestLightB = box(0.16, 0.16, 0.06, glowMat(0x9fe8b0, 2.0), 0.05, 1.85, 0.37);
  const chestLightC = box(0.16, 0.16, 0.06, glowMat(0xffd98a, 1.6), 0.35, 1.85, 0.37);
  a.add(torso, pack, tankA, tankB, helmet, visor, lamp, chestLightA, chestLightB, chestLightC);
  addPipeRun(a, [[-0.3, 2.1, -0.8], [-0.62, 2.3, -0.3], [-0.45, 2.55, 0.1]], 0.07, 0x707e90);
  addPipeRun(a, [[0.3, 2.1, -0.8], [0.62, 2.3, -0.3], [0.45, 2.55, 0.1]], 0.07, 0x707e90);
  const jetL = cyl(0.09, 0.13, 0.4, dark, -0.28, 0.82, -0.6);
  const jetR = cyl(0.09, 0.13, 0.4, dark, 0.28, 0.82, -0.6);
  const jetGlowL = glowSprite(0x7ad7ff, 1.1, 0); jetGlowL.position.set(-0.28, 0.5, -0.6);
  const jetGlowR = glowSprite(0x7ad7ff, 1.1, 0); jetGlowR.position.set(0.28, 0.5, -0.6);
  a.add(jetL, jetR, jetGlowL, jetGlowR);
  const limb = (w, h, mat) => {
    const pivot = new THREE.Group();
    const mesh = box(w, h, w, mat, 0, -h / 2, 0);
    pivot.add(mesh);
    return pivot;
  };
  const armL = limb(0.3, 1.25, suit); armL.position.set(-0.75, 2.2, 0);
  const armR = limb(0.3, 1.25, suit); armR.position.set(0.75, 2.2, 0);
  for (const arm of [armL, armR]) {
    arm.add(box(0.34, 0.3, 0.34, dark, 0, -0.62, 0));
    arm.add(box(0.26, 0.34, 0.28, dark, 0, -1.32, 0.02));
    arm.add(box(0.32, 0.14, 0.32, metal, 0, -0.18, 0));
  }
  const legL = limb(0.38, 1.35, suit); legL.position.set(-0.3, 0.85, 0);
  const legR = limb(0.38, 1.35, suit); legR.position.set(0.3, 0.85, 0);
  for (const leg of [legL, legR]) {
    leg.add(box(0.42, 0.3, 0.2, dark, 0, -0.62, 0.14));
    leg.add(box(0.4, 0.5, 0.4, dark, 0, -1.05, -0.02));
  }
  const packValve = cyl(0.09, 0.09, 0.3, metal, 0.3, 2.42, -0.6, 12);
  const packLight = box(0.18, 0.12, 0.06, glowMat(0x9fe8b0, 2.0), -0.25, 2.1, -0.83);
  a.add(packValve, packLight);
  const bootL = box(0.4, 0.22, 0.62, dark, -0.3, 0.12, 0.08);
  const bootR = box(0.4, 0.22, 0.62, dark, 0.3, 0.12, 0.08);
  bootL.position.set(0, -1.3, 0.08); legL.add(bootL);
  bootR.position.set(0, -1.3, 0.08); legR.add(bootR);
  a.add(armL, armR, legL, legR);
  a.userData = { armL, armR, legL, legR, jetGlowL, jetGlowR, visor };
  a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return a;
}
export { glowSprite, std, glowMat, box, cyl, addAntenna, addGrille, addPipeRun, addLightStrip };