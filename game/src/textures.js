import * as THREE from 'three';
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
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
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
export function stationTexture(seedBase = 23) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    const rnd = seeded(seedBase);
    ctx.fillStyle = '#77879c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${90 + rnd() * 50 | 0},${105 + rnd() * 45 | 0},${125 + rnd() * 40 | 0},0.35)`;
      ctx.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 120, 10 + rnd() * 30);
    }
    ctx.strokeStyle = 'rgba(35,48,66,0.6)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 85) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 26; y < h; y += 34) {
      for (let x = 8; x < w; x += 18) {
        if (rnd() < 0.42) continue;
        const warm = rnd();
        ctx.fillStyle = warm < 0.75 ? 'rgba(255,214,140,0.95)' : 'rgba(140,225,255,0.9)';
        ctx.fillRect(x, y, 9, 5);
      }
    }
    ctx.fillStyle = 'rgba(255,190,90,0.9)'; ctx.fillRect(0, h - 14, w, 5);
  }, { repeat: [6, 1] });
}
export function stationEmissiveTexture(seedBase = 23) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    const rnd = seeded(seedBase);
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
    for (let y = 26; y < h; y += 34) {
      for (let x = 8; x < w; x += 18) {
        if (rnd() < 0.42) continue;
        const warm = rnd();
        ctx.fillStyle = warm < 0.75 ? 'rgba(255,190,100,1)' : 'rgba(110,210,255,1)';
        ctx.fillRect(x, y, 9, 5);
      }
    }
    ctx.fillStyle = 'rgba(255,170,70,1)'; ctx.fillRect(0, h - 14, w, 5);
  }, { repeat: [6, 1] });
}
const PLANET_PAINTERS = {
  terra(ctx, w, h, rnd) {
    ctx.fillStyle = '#1d5f9e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3f9e5f';
    for (let i = 0; i < 26; i++) { blob(ctx, rnd() * w, rnd() * h, 20 + rnd() * 90, '#3f9e5f', rnd); }
    for (let i = 0; i < 18; i++) { blob(ctx, rnd() * w, rnd() * h, 14 + rnd() * 60, '#7a9e4a', rnd); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) { blob(ctx, rnd() * w, rnd() * h * 0.5, 8 + rnd() * 42, 'rgba(255,255,255,0.5)', rnd); }
    ctx.fillStyle = 'rgba(240,248,255,0.9)'; ctx.fillRect(0, 0, w, 16); ctx.fillRect(0, h - 16, w, 16);
  },
  ice(ctx, w, h, rnd) {
    ctx.fillStyle = '#bcd9ea'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) { ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.3})`; ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 26, 1 + rnd() * 3); }
    for (let i = 0; i < 26; i++) { ctx.strokeStyle = 'rgba(70,130,170,0.5)'; ctx.beginPath(); const x = rnd() * w, y = rnd() * h; ctx.moveTo(x, y); ctx.lineTo(x + 20 - rnd() * 40, y + 14 + rnd() * 30); ctx.stroke(); }
    for (let i = 0; i < 14; i++) { blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 22, 'rgba(120,170,205,0.55)', rnd); }
  },
  scarred(ctx, w, h, rnd) {
    ctx.fillStyle = '#7a5a48'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 60, `rgba(${90 + rnd() * 60 | 0},${60 + rnd() * 40 | 0},${40 + rnd() * 30 | 0},0.5)`, rnd); }
    blob(ctx, w * 0.62, h * 0.42, 90, 'rgba(30,20,16,0.85)', rnd); // the inward scar
    blob(ctx, w * 0.62, h * 0.42, 55, 'rgba(12,8,8,0.9)', rnd);
    for (let i = 0; i < 30; i++) { blob(ctx, rnd() * w, rnd() * h, 4 + rnd() * 16, 'rgba(40,28,22,0.6)', rnd); }
  },
  lava(ctx, w, h, rnd) {
    ctx.fillStyle = '#2b2320'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = `rgba(255,${90 + rnd() * 80 | 0},30,${0.55 + rnd() * 0.4})`; ctx.lineWidth = 1.5 + rnd() * 3;
      ctx.beginPath(); let x = rnd() * w, y = rnd() * h; ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += 24 - rnd() * 48; y += 14 - rnd() * 28; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 16; i++) { blob(ctx, rnd() * w, rnd() * h, 5 + rnd() * 18, 'rgba(255,120,30,0.75)', rnd); }
  },
  mist(ctx, w, h, rnd) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5f7d8c'); g.addColorStop(0.5, '#87a7ad'); g.addColorStop(1, '#54707e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { blob(ctx, rnd() * w, rnd() * h, 16 + rnd() * 70, 'rgba(230,242,240,0.20)', rnd); }
  },
  silent(ctx, w, h, rnd) {
    ctx.fillStyle = '#8b93a5'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { blob(ctx, rnd() * w, rnd() * h, 8 + rnd() * 40, 'rgba(160,168,185,0.5)', rnd); }
    for (let i = 0; i < 12; i++) { blob(ctx, rnd() * w, rnd() * h, 3 + rnd() * 10, 'rgba(90,98,115,0.6)', rnd); }
  },
  twin(ctx, w, h, rnd) {
    ctx.fillStyle = '#4a7d6e'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) { blob(ctx, rnd() * w, rnd() * h, 12 + rnd() * 55, 'rgba(110,170,140,0.5)', rnd); }
    for (let i = 0; i < 20; i++) { blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 26, 'rgba(215,190,120,0.35)', rnd); }
  },
  ember(ctx, w, h, rnd) {
    ctx.fillStyle = '#6e4434'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i++) { blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 50, 'rgba(150,90,55,0.5)', rnd); }
    for (let i = 0; i < 26; i++) { blob(ctx, rnd() * w, rnd() * h, 2 + rnd() * 7, 'rgba(255,170,80,0.8)', rnd); }
  },
  crystal(ctx, w, h, rnd) {
    ctx.fillStyle = '#4a3566'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { blob(ctx, rnd() * w, rnd() * h, 12 + rnd() * 60, 'rgba(110,80,160,0.5)', rnd); }
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(200,160,255,${0.3 + rnd() * 0.5})`; ctx.fillRect(rnd() * w, rnd() * h, 2, 2 + rnd() * 5); }
    for (let i = 0; i < 18; i++) { blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 26, 'rgba(255,170,120,0.30)', rnd); }
  },
};
function blob(ctx, x, y, r, style, rnd) {
  ctx.fillStyle = style;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.65 + rnd() * 0.55);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.62;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.fill();
}
export function planetTexture(kind, seed = 7) {
  const painter = PLANET_PAINTERS[kind] || PLANET_PAINTERS.terra;
  return canvasTexture(1024, 512, (ctx, w, h) => painter(ctx, w, h, seeded(seed)));
}
const photoLoader = new THREE.TextureLoader();
export function photoSwap(tex, url) {
  photoLoader.load(url, (loaded) => { tex.image = loaded.image; tex.needsUpdate = true; }, undefined, () => {});
  return tex;
}
const PLANET_PHOTOS = { terra: 'earth', ice: 'pluto', scarred: 'mars', lava: 'venus_surface', mist: 'uranus', silent: 'mercury', twin: 'jupiter', jupiter: 'jupiter', saturn: 'saturn', ember: 'venus_atmosphere', crystal: 'neptune' };
export function planetSurfaceTexture(kind, seed = 7) {
  const fallbackKind = (kind === 'jupiter' || kind === 'saturn') ? 'twin' : kind;
  const tex = planetTexture(fallbackKind, seed);
  tex.wrapS = THREE.RepeatWrapping;
  const name = PLANET_PHOTOS[kind];
  if (name) photoSwap(tex, `assets/${name}.jpg`);
  return tex;
}
export function saturnRingTexture() {
  const tex = canvasTexture(1024, 64, (ctx, w, h) => {
    const rnd = seeded(19);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const a = t < 0.12 ? (t / 0.12) * 0.25 : 0.35 + 0.5 * Math.abs(Math.sin(t * 22 + rnd() * 0.4));
      ctx.fillStyle = `rgba(216,200,168,${Math.min(a, 0.85)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
  return photoSwap(tex, 'assets/saturn_ring.png');
}
export function starfieldTexture() {
  const tex = canvasTexture(2048, 1024, (ctx, w, h) => {
    const rnd = seeded(1234);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#040814'); g.addColorStop(0.5, '#060d1f'); g.addColorStop(1, '#03060f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.42); ctx.translate(-w / 2, -h / 2);
    for (let i = 0; i < 130; i++) {
      const x = rnd() * w * 1.4 - w * 0.2, y = h * 0.5 + (rnd() - 0.5) * 190;
      const r = 30 + rnd() * 130;
      const gr = ctx.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, rnd() < 0.4 ? 'rgba(190,170,150,0.05)' : 'rgba(140,170,220,0.05)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.restore();
    for (let i = 0; i < 2800; i++) {
      const x = rnd() * w, y = rnd() * h;
      const b = 0.25 + rnd() * 0.75;
      const warm = rnd();
      ctx.fillStyle = warm < 0.62 ? `rgba(255,255,255,${b})` : (warm < 0.82 ? `rgba(170,200,255,${b})` : `rgba(255,225,180,${b})`);
      const s = rnd() < 0.92 ? 1.3 : 2.4;
      ctx.fillRect(x, y, s, s);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return photoSwap(tex, 'assets/stars.jpg');
}
export function cloudTexture(seed = 31) {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const rnd = seeded(seed);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { blob(ctx, rnd() * w, rnd() * h, 16 + rnd() * 80, `rgba(255,255,255,${0.05 + rnd() * 0.16})`, rnd); }
  });
}
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)')); g.addColorStop(1, outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { srgb: true });
}
export function nebulaTexture(hueA = '#1c4d8f', hueB = '#7a4fd0', seed = 53) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rnd = seeded(seed);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const r = 30 + rnd() * 90;
      const m = r * 0.5;
      const x = m + rnd() * (w - 2 * m), y = m + rnd() * (h - 2 * m);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const col = rnd() < 0.5 ? hueA : hueB;
      g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    const mask = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.65, 'rgba(0,0,0,0)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = mask; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}
export function rockTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rnd = seeded(271);
    ctx.fillStyle = '#877a6b'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(${100 + rnd() * 70 | 0},${88 + rnd() * 58 | 0},${70 + rnd() * 46 | 0},0.32)`;
      ctx.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 42, 2 + rnd() * 20);
    }
    for (let i = 0; i < 46; i++) { blob(ctx, rnd() * w, rnd() * h, 12 + rnd() * 44, `rgba(52,44,36,${0.10 + rnd() * 0.16})`, rnd); }
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w, y = rnd() * h, r = 5 + rnd() * 17;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, 'rgba(28,22,17,0.55)');
      g.addColorStop(0.75, 'rgba(40,33,26,0.28)');
      g.addColorStop(0.92, 'rgba(196,178,152,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = `rgba(${140 + rnd() * 90 | 0},${125 + rnd() * 75 | 0},${100 + rnd() * 60 | 0},${0.15 + rnd() * 0.3})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
    }
  }, { repeat: [1, 1] });
}

export function accretionTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rnd = seeded(7331);
    const cx = 256, cy = 256;
    const g = ctx.createRadialGradient(cx, cy, 86, cx, cy, 252);
    g.addColorStop(0, 'rgba(255,238,205,0.98)');
    g.addColorStop(0.22, 'rgba(255,198,112,0.82)');
    g.addColorStop(0.52, 'rgba(233,122,52,0.55)');
    g.addColorStop(0.82, 'rgba(146,56,30,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 230; i++) {
      const r0 = 92 + rnd() * 152;
      const a0 = rnd() * Math.PI * 2;
      const sweep = 0.3 + rnd() * 1.1;
      const heat = 1 - (r0 - 92) / 158;
      const cr = 255, cg = 170 + heat * 70 | 0, cb = 70 + heat * 130 | 0;
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.10 + rnd() * 0.30})`;
      ctx.lineWidth = 0.8 + rnd() * 3.4;
      ctx.beginPath(); ctx.arc(cx, cy, r0, a0, a0 + sweep); ctx.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const r0 = 96 + rnd() * 140;
      const a0 = rnd() * Math.PI * 2;
      ctx.strokeStyle = `rgba(60,26,14,${0.10 + rnd() * 0.22})`;
      ctx.lineWidth = 1 + rnd() * 4;
      ctx.beginPath(); ctx.arc(cx, cy, r0, a0, a0 + 0.4 + rnd() * 0.8); ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      const ang = rnd() * Math.PI * 2, rr = 92 + rnd() * 156;
      ctx.fillStyle = `rgba(255,${190 + rnd() * 60 | 0},${120 + rnd() * 100 | 0},${0.12 + rnd() * 0.3})`;
      ctx.fillRect(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 1.6, 1.6);
    }
    ctx.strokeStyle = 'rgba(255,246,224,0.95)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 92, 0, 7); ctx.stroke();
  });
}

export function photonRingTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const cx = 128, cy = 128;
    const ring = (r, lw, style) => { ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); };
    ring(96, 30, 'rgba(255,196,110,0.10)');
    ring(96, 15, 'rgba(255,220,160,0.28)');
    ring(96, 6, 'rgba(255,246,226,0.95)');
    ring(96, 2, 'rgba(255,255,255,1)');
  });
}

export function groundTexture() {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    const rnd = seeded(97);
    ctx.fillStyle = '#4c3862'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(${90 + rnd() * 70 | 0},${64 + rnd() * 50 | 0},${120 + rnd() * 60 | 0},0.35)`;
      ctx.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 46, 3 + rnd() * 18);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${120 + rnd() * 90 | 0},${90 + rnd() * 70 | 0},${160 + rnd() * 70 | 0},${0.12 + rnd() * 0.25})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
    }
    for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(215,175,255,${0.25 + rnd() * 0.5})`; ctx.fillRect(rnd() * w, rnd() * h, 2.4, 2.4); }
    for (let i = 0; i < 40; i++) { blob(ctx, rnd() * w, rnd() * h, 14 + rnd() * 52, 'rgba(255,180,130,0.13)', rnd); }
    for (let i = 0; i < 60; i++) { blob(ctx, rnd() * w, rnd() * h, 3 + rnd() * 9, 'rgba(30,20,48,0.28)', rnd); }
  }, { repeat: [10, 10] });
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
