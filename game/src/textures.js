// Procedural canvas textures. v2's material pass lives here: every hull gets
// painted panel plates with seams, rivets and wear, a matching emissive sheet
// (windows and lamp bands live on their own channel so bloom can find them),
// and a normal map derived from the seam height field — one 1024 canvas does
// the work of thousands of modelled faces.

import * as THREE from 'three';
import { makeRng } from './random.js';

function cnv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Sobel height -> normal conversion for the seam/relief field.
export function heightToNormal(heightCanvas, strength = 2.2) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const [out, g] = cnv(w, h);
  const img = g.createImageData(w, h);
  const hv = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (hv(x - 1, y) - hv(x + 1, y)) * strength;
      const dy = (hv(x, y - 1) - hv(x, y + 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (dx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = inv * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTex(out, false);
}

// Shared painter: panel plates on a base coat. Returns canvases so callers can
// build map/emissive/normal/roughness sets with one drawing pass.
function paintPanels({ base, plate, seed, w = 1024, h = 1024, scars = false, hazard = false }) {
  const rng = makeRng(seed);
  const [mapC, m] = cnv(w, h);
  const [emiC, e] = cnv(w, h);
  const [heiC, hg] = cnv(w, h);
  m.fillStyle = base; m.fillRect(0, 0, w, h);
  e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  const rows = 7;
  for (let r = 0; r < rows; r++) {
    let x = -rng() * 60;
    const y = (r / rows) * h, ph = h / rows;
    while (x < w) {
      const pw = 90 + rng() * 190;
      const tone = (rng() - 0.5) * 0.14;
      m.fillStyle = shade(plate, tone);
      m.fillRect(x + 3, y + 3, pw - 6, ph - 6);
      hg.fillStyle = `rgb(${118 + rng() * 26},0,0)`;
      hg.fillRect(x + 3, y + 3, pw - 6, ph - 6);
      // rivets along the plate's lower seam
      m.fillStyle = 'rgba(10,14,24,0.55)';
      hg.fillStyle = '#3a3a3a';
      for (let rx = x + 12; rx < x + pw - 10; rx += 17) {
        m.fillRect(rx, y + ph - 9, 3, 3);
        hg.fillRect(rx, y + ph - 9, 3, 3);
      }
      // window dots on some plates — emissive sheet only
      if (rng() > 0.55) {
        const wy = y + ph * (0.3 + rng() * 0.3);
        for (let wx = x + 14; wx < x + pw - 16; wx += 21) {
          if (rng() > 0.4) { e.fillStyle = rng() > 0.82 ? '#ffd9a0' : '#bfe6ff'; e.fillRect(wx, wy, 7, 4); }
        }
      }
      x += pw;
    }
  }
  // long lamp bands
  for (let i = 0; i < 4; i++) {
    const y = rng() * h;
    e.fillStyle = 'rgba(120,220,255,0.9)';
    e.fillRect(0, y, w, 3);
  }
  // grime streaks + wear
  for (let i = 0; i < 260; i++) {
    m.fillStyle = `rgba(6,8,14,${0.03 + rng() * 0.07})`;
    m.fillRect(rng() * w, rng() * h, 2 + rng() * 26, 1 + rng() * 3);
  }
  if (hazard) {
    m.save();
    for (let x = 0; x < w; x += 64) {
      m.fillStyle = (x / 64) % 2 ? '#c8a03a' : '#181c26';
      m.beginPath(); m.moveTo(x, h - 42); m.lineTo(x + 32, h - 42); m.lineTo(x + 64, h); m.lineTo(x + 32, h); m.closePath(); m.fill();
    }
    m.restore();
  }
  if (scars) {
    // weld patches, scorch blooms, a faded old registry under new paint
    for (let i = 0; i < 12; i++) {
      const x = rng() * w, y = rng() * h, pw = 40 + rng() * 110, ph = 26 + rng() * 60;
      m.fillStyle = `rgba(${90 + rng() * 40},${60 + rng() * 26},${40 + rng() * 20},0.5)`;
      m.fillRect(x, y, pw, ph);
      m.strokeStyle = 'rgba(30,20,14,0.8)'; m.lineWidth = 3; m.strokeRect(x, y, pw, ph);
      hg.fillStyle = '#9a9a9a'; hg.fillRect(x, y, pw, ph);
    }
    for (let i = 0; i < 9; i++) {
      const x = rng() * w, y = rng() * h, r = 16 + rng() * 46;
      const rg = m.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(8,6,5,0.75)'); rg.addColorStop(1, 'rgba(8,6,5,0)');
      m.fillStyle = rg; m.fillRect(x - r, y - r, r * 2, r * 2);
    }
    m.save();
    m.translate(w * 0.18, h * 0.6); m.rotate(-0.06);
    m.font = 'bold 54px monospace'; m.fillStyle = 'rgba(200,205,215,0.16)';
    m.fillText('YW-017', 0, 0);
    m.font = 'bold 62px monospace'; m.fillStyle = 'rgba(255,110,70,0.75)';
    m.fillText('REDJAW', 6, 4);
    m.restore();
  }
  return { mapC, emiC, heiC };
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function hullMaps({ base = '#5d718f', plate = '#77879f', seed = 7, decal = '', scars = false, hazard = false } = {}) {
  const { mapC, emiC, heiC } = paintPanels({ base, plate, seed, scars, hazard });
  if (decal) {
    const m = mapC.getContext('2d');
    m.save();
    m.translate(70, 130); m.rotate(-0.03);
    m.font = 'bold 44px monospace'; m.fillStyle = 'rgba(225,235,250,0.85)';
    m.fillText(decal, 0, 0);
    m.font = 'bold 30px sans-serif'; m.fillStyle = 'rgba(120,220,255,0.8)';
    m.fillText('SURVEY BUREAU', 2, 42);
    m.restore();
  }
  return {
    map: toTex(mapC),
    emissiveMap: toTex(emiC),
    normalMap: heightToNormal(heiC, 1.6),
  };
}

export function rockMaps(seed = 21) {
  const rng = makeRng(seed);
  const [c, g] = cnv(512, 512);
  const [hc, hg] = cnv(512, 512);
  g.fillStyle = '#4a423a'; g.fillRect(0, 0, 512, 512);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = 52 + rng() * 46;
    g.fillStyle = `rgb(${v + 14},${v},${v - 12})`;
    g.fillRect(rng() * 512, rng() * 512, 2 + rng() * 9, 2 + rng() * 9);
  }
  // craters: bright rim, dark bowl, carved into the height field too
  for (let i = 0; i < 22; i++) {
    const x = rng() * 512, y = rng() * 512, r = 12 + rng() * 42;
    const rg = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    rg.addColorStop(0, 'rgba(20,16,12,0.65)'); rg.addColorStop(0.8, 'rgba(30,25,20,0.25)'); rg.addColorStop(1, 'rgba(140,125,105,0.35)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    const rh = hg.createRadialGradient(x, y, r * 0.2, x, y, r);
    rh.addColorStop(0, 'rgba(30,30,30,0.9)'); rh.addColorStop(1, 'rgba(190,190,190,0.5)');
    hg.fillStyle = rh; hg.beginPath(); hg.arc(x, y, r, 0, 7); hg.fill();
  }
  // ore veins that catch the light
  g.strokeStyle = 'rgba(120,220,255,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    let x = rng() * 512, y = rng() * 512;
    g.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (rng() - 0.5) * 90; y += (rng() - 0.5) * 90; g.lineTo(x, y); }
    g.stroke();
  }
  return { map: toTex(c), normalMap: heightToNormal(hc, 2.4) };
}

export function groundMaps(seed = 33) {
  const rng = makeRng(seed);
  const [c, g] = cnv(512, 512);
  const [hc, hg] = cnv(512, 512);
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#7a4a30'); grad.addColorStop(0.55, '#96603a'); grad.addColorStop(1, '#6b4030');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    const warm = rng() > 0.5;
    g.fillStyle = warm ? `rgba(255,190,120,${0.04 + rng() * 0.08})` : `rgba(40,22,16,${0.05 + rng() * 0.09})`;
    const s = 2 + rng() * 12;
    g.fillRect(rng() * 512, rng() * 512, s, s * 0.6);
    hg.fillStyle = `rgba(${100 + rng() * 80},0,0,0.5)`;
    hg.fillRect(rng() * 512, rng() * 512, s, s * 0.6);
  }
  // wind-scoured gullies
  g.strokeStyle = 'rgba(46,26,18,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    let x = rng() * 512, y = 0;
    g.moveTo(x, y);
    while (y < 512) { y += 30 + rng() * 50; x += (rng() - 0.5) * 44; g.lineTo(x, y); }
    g.stroke();
  }
  // crystal grit sparkling in the dust
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(183,140,255,${0.25 + rng() * 0.5})`;
    g.fillRect(rng() * 512, rng() * 512, 2, 2);
  }
  return { map: toTex(c), normalMap: heightToNormal(hc, 1.8) };
}

export function planetMaps(hue, seed = 5) {
  const rng = makeRng(seed + Math.floor(hue * 100));
  const [c, g] = cnv(512, 256);
  const base = `hsl(${hue * 360}, 42%, 34%)`;
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 46; i++) {
    const y = rng() * 256;
    g.fillStyle = `hsla(${hue * 360 + (rng() - 0.5) * 40}, ${30 + rng() * 30}%, ${22 + rng() * 30}%, 0.35)`;
    g.beginPath(); g.ellipse(rng() * 512, y, 40 + rng() * 130, 6 + rng() * 18, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,255,255,${rng() * 0.05})`;
    g.fillRect(rng() * 512, rng() * 256, 2, 2);
  }
  // polar caps
  const cap = g.createLinearGradient(0, 0, 0, 256);
  cap.addColorStop(0, 'rgba(240,248,255,0.85)'); cap.addColorStop(0.16, 'rgba(240,248,255,0)');
  cap.addColorStop(0.84, 'rgba(240,248,255,0)'); cap.addColorStop(1, 'rgba(240,248,255,0.85)');
  g.fillStyle = cap; g.fillRect(0, 0, 512, 256);
  return { map: toTex(c) };
}

export function glyphBandMaps() {
  const [c, g] = cnv(1024, 128);
  const [ec, e] = cnv(1024, 128);
  g.fillStyle = '#46587a'; g.fillRect(0, 0, 1024, 128);
  e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 128);
  const rng = makeRng(99);
  g.strokeStyle = 'rgba(200,225,255,0.9)'; g.lineWidth = 2.6;
  e.fillStyle = '#39c8ff';
  for (let x = 8; x < 1024; x += 42) {
    // pseudo-glyphs: little geometric runes, half of them wired to glow nodes
    const cx = x + 14, cy = 64;
    g.beginPath();
    if (rng() > 0.5) { g.arc(cx, cy, 11, rng() * 3, rng() * 3 + 4); } else { g.rect(cx - 10, cy - 10, 20, 20); }
    g.stroke();
    g.beginPath(); g.moveTo(cx - 14, cy); g.lineTo(cx + 14, cy); g.stroke();
    if (rng() > 0.45) e.fillRect(cx - 3, cy - 3, 6, 6);
  }
  return { map: toTex(c), emissiveMap: toTex(ec) };
}

export function glowSprite(color = '#ffffff') {
  const [c, g] = cnv(128, 128);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, color); rg.addColorStop(0.25, color + 'cc'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function chixiaoPortrait() {
  // Stylised comm portrait for the flagship captain: ember visor over shadow.
  const [c, g] = cnv(96, 96);
  const grad = g.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#2a140d'); grad.addColorStop(1, '#120806');
  g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
  g.fillStyle = '#0c0c10';
  g.beginPath(); g.ellipse(48, 44, 21, 26, 0, 0, 7); g.fill(); // hood/head mass
  g.fillRect(30, 62, 36, 30); // shoulders
  const vg = g.createLinearGradient(28, 38, 68, 38);
  vg.addColorStop(0, '#ff5a2e'); vg.addColorStop(0.5, '#ffb36b'); vg.addColorStop(1, '#ff5a2e');
  g.fillStyle = vg; g.fillRect(28, 38, 40, 7); // visor slit
  g.fillStyle = 'rgba(255,150,90,0.85)';
  g.fillRect(33, 56, 30, 3); // scar stitch under the visor
  g.strokeStyle = 'rgba(255,120,70,0.5)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(48, 70); g.lineTo(48, 92); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
