// textures.js: every texture in the game is painted procedurally on a canvas
// at boot — panel lines and rivets for hulls, lit windows for stations,
// banded gas giants, cratered ice, lava cracks, nebula wisps and glow sprites.
// No image files are loaded; the game stays fully offline.

import * as THREE from 'three';

function canvasTexture(width, height, painter, options = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  painter(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  if (options.repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(options.repeat[0], options.repeat[1]); }
  if (options.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Deterministic pseudo-random helper so every build paints the same worlds.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Ship hull: pale plating, panel seams, rivet rows, registry lettering and
// the orange wing stripe of the Kestrel.
export function hullTexture(registry = 'SV-KESTREL', accent = '#ff7a2a') {
  return canvasTexture(512, 256, (ctx, w, h) => {
    const rnd = seeded(11);
    ctx.fillStyle = '#cfdce8'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = `rgba(${120 + rnd() * 60 | 0},${140 + rnd() * 50 | 0},${165 + rnd() * 45 | 0},0.20)`;
      ctx.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 90, 12 + rnd() * 40);
    }
    ctx.strokeStyle = 'rgba(40,58,78,0.55)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 52) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(30,44,62,0.8)';
    for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 52) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    ctx.fillStyle = accent; ctx.fillRect(0, h - 42, w, 16);
    ctx.fillStyle = '#22344a'; ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(registry, 26, 52);
    ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = 'rgba(34,52,74,0.75)';
    ctx.fillText('UNION SURVEY', 28, 78);
  }, { repeat: [1, 1] });
}

// Dark scarred plating for the Redjaw flagship: weld patches, scorch marks,
// a faded old registry half-painted over with the pirate mark.
export function scarredHullTexture() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    const rnd = seeded(47);
    ctx.fillStyle = '#4a3a38'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${60 + rnd() * 50 | 0},${40 + rnd() * 30 | 0},${34 + rnd() * 24 | 0},0.5)`;
      ctx.fillRect(rnd() * w, rnd() * h, 14 + rnd() * 80, 10 + rnd() * 36);
    }
    for (let i = 0; i < 22; i++) { // scorch blooms
      const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 30;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(8,6,6,0.85)'); g.addColorStop(1, 'rgba(8,6,6,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(16,12,12,0.7)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 52) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.fillStyle = 'rgba(230,220,205,0.35)'; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('FARWATCH', 30, 50);
    ctx.fillStyle = '#c33d21'; ctx.fillRect(24, 58, 210, 10); // painted over
    ctx.fillStyle = '#ff5a2a'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('REDJAW', 300, 220);
  });
}

// Station ring texture: dark metal with rows of warm lit windows. Used both
// as colour and (brightened) as the emissive map so unlit faces never go black.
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

// Planet surfaces by kind. Each painter gets the full canvas; equirect wrap.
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
  return canvasTexture(512, 256, (ctx, w, h) => painter(ctx, w, h, seeded(seed)));
}

export function cloudTexture(seed = 31) {
  return canvasTexture(512, 256, (ctx, w, h) => {
    const rnd = seeded(seed);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 46, `rgba(255,255,255,${0.05 + rnd() * 0.16})`, rnd); }
  });
}

// Soft radial glow sprite — the workhorse for engine glows, beacons, star
// glints and the golden quest beacon.
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)')); g.addColorStop(1, outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { srgb: true });
}

// Nebula wisp used for the skybox sprites and the PMREM environment scene.
export function nebulaTexture(hueA = '#1c4d8f', hueB = '#7a4fd0', seed = 53) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rnd = seeded(seed);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      // Keep blob centres inside the canvas with a margin of at least
      // half the blob's radius, so fewer blobs are clipped by an edge.
      const r = 30 + rnd() * 90;
      const m = r * 0.5;
      const x = m + rnd() * (w - 2 * m), y = m + rnd() * (h - 2 * m);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const col = rnd() < 0.5 ? hueA : hueB;
      g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    // Edge falloff: erase alpha radially so the texture converges to
    // fully transparent at the canvas borders — a nebula sprite must
    // never show its square quad outline against the sky.
    const mask = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.65, 'rgba(0,0,0,0)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = mask; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}

// Surface ground for the Vesper fields: violet rock, dust drifts, crystal grit.
export function groundTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rnd = seeded(97);
    ctx.fillStyle = '#4c3862'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(${90 + rnd() * 70 | 0},${64 + rnd() * 50 | 0},${120 + rnd() * 60 | 0},0.35)`;
      ctx.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 30, 2 + rnd() * 12);
    }
    for (let i = 0; i < 130; i++) { ctx.fillStyle = `rgba(215,175,255,${0.25 + rnd() * 0.5})`; ctx.fillRect(rnd() * w, rnd() * h, 2, 2); }
    for (let i = 0; i < 26; i++) { blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 36, 'rgba(255,180,130,0.13)', rnd); }
  }, { repeat: [10, 10] });
}

// Astronaut suit fabric: white with orange trim blocks and seam lines.
export function suitTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rnd = seeded(3);
    ctx.fillStyle = '#e8edf2'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,105,125,0.5)'; ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(150,165,185,0.25)'; ctx.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 30, 5 + rnd() * 14); }
    ctx.fillStyle = '#ff7a2a'; ctx.fillRect(0, 96, w, 18);
    ctx.fillStyle = '#22344a'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillText('C. HALE', 18, 66);
  });
}
