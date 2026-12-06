import * as THREE from 'three';
import { Quality } from './config.js';
import { P } from './pools.js';
const _c = new THREE.Color();
function scaled(n) { return Math.max(1, Math.round(n * Quality.scale)); }
export function burst(pos, { count = 26, color = 0xffa03a, color2 = null, speed = 26, life = 0.7, drag = 1.6, grav = 0, up = 0 } = {}) {
  if (!P.burst || !pos) return;
  _c.setHex(color);
  const c2 = color2 != null ? new THREE.Color(color2) : _c;
  const n = scaled(count);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    const sp = speed * (0.3 + Math.random() * 0.9);
    const mix = Math.random();
    P.burst.spawn(
      pos.x, pos.y, pos.z,
      Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + up, Math.sin(ph) * Math.sin(th) * sp,
      life * (0.5 + Math.random() * 0.8),
      _c.r + (c2.r - _c.r) * mix, _c.g + (c2.g - _c.g) * mix, _c.b + (c2.b - _c.b) * mix,
      drag, grav);
  }
}
export function ringFX(pos, opts = {}) {
  if (!pos) return;
  if (opts.surface) { if (P.surfaceRings) P.surfaceRings.spawn(pos, opts); }
  else if (P.spaceRings) P.spaceRings.spawn(pos, opts);
}
export function collectFX(pos, { surface = false, color = 0xb78cff } = {}) {
  if (!pos) return;
  const pool = surface ? P.surface : P.burst;
  if (!pool) return;
  _c.setHex(color);
  const R = surface ? 5 : 11;
  const n = scaled(26);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    const sx = pos.x + Math.sin(ph) * Math.cos(th) * R, sy = pos.y + Math.cos(ph) * R, sz = pos.z + Math.sin(ph) * Math.sin(th) * R;
    const pull = surface ? 9 : 20;
    pool.spawn(sx, sy, sz, (pos.x - sx) * pull / R, (pos.y - sy) * pull / R + 1.5, (pos.z - sz) * pull / R,
      0.55 + Math.random() * 0.2, _c.r, _c.g, _c.b, 0.4, 0);
  }
  ringFX(pos, { surface, color, maxR: surface ? 9 : 30, life: 0.9, flat: surface });
}
