import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { Quality } from './render.js';
const _c = new THREE.Color();
class Pool {
  constructor(cap, size, parent) {
    this.cap = cap;
    this.cursor = 0;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3);
    this.base = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.maxLife = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    for (let i = 0; i < cap; i++) this.pos[i * 3 + 1] = -99999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size, map: glowTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    parent.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, r, g, b, drag = 1.2, grav = 0) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.base.set([r, g, b], i * 3);
    this.life[i] = life; this.maxLife[i] = life;
    this.drag[i] = drag; this.grav[i] = grav;
  }
  update(dt) {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const o = i * 3;
      if (this.life[i] <= 0) { this.col[o] = this.col[o + 1] = this.col[o + 2] = 0; this.pos[o + 1] = -99999; continue; }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[o] *= d; this.vel[o + 2] *= d;
      this.vel[o + 1] = this.vel[o + 1] * d + this.grav[i] * dt;
      this.pos[o] += this.vel[o] * dt;
      this.pos[o + 1] += this.vel[o + 1] * dt;
      this.pos[o + 2] += this.vel[o + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      const fade = f < 0.6 ? f / 0.6 : 1;
      this.col[o] = this.base[o] * fade;
      this.col[o + 1] = this.base[o + 1] * fade;
      this.col[o + 2] = this.base[o + 2] * fade;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
class RingPool {
  constructor(cap, parent) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.86, 1, 48);
    for (let i = 0; i < cap; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      mesh.visible = false;
      parent.add(mesh);
      this.items.push({ mesh, life: 0, maxLife: 1, maxR: 10, flat: false });
    }
    this.cursor = 0;
  }
  spawn(pos, { color = 0xffc84d, maxR = 26, life = 1, flat = false } = {}) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.mesh.position.copy(pos);
    it.mesh.material.color.setHex(color);
    it.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    it.life = life; it.maxLife = life; it.maxR = maxR; it.flat = flat;
    it.mesh.visible = true;
  }
  update(dt, camera) {
    for (const it of this.items) {
      if (it.life <= 0) continue;
      it.life -= dt;
      if (it.life <= 0) { it.mesh.visible = false; it.mesh.material.opacity = 0; continue; }
      const f = 1 - it.life / it.maxLife;
      it.mesh.scale.setScalar(0.2 + f * it.maxR);
      it.mesh.material.opacity = 0.75 * (1 - f);
      if (!it.flat && camera) it.mesh.quaternion.copy(camera.quaternion);
    }
  }
}
let burstPool, trailPool, surfacePool, spaceRings, surfaceRings, gateFlow, ambient = [];
let streakGroup = null, streakMat = null, streakPos = null, streakCol = null;
const streakData = [];
const STREAK_N = 200;
function respawnStreak(d, near) {
  const a = Math.random() * Math.PI * 2;
  const r = 6 + Math.random() * 79;
  d.x = Math.cos(a) * r;
  d.y = Math.sin(a) * r;
  d.z = near ? -30 - Math.random() * 290 : -240 - Math.random() * 90;
  d.rand = Math.random();
}
let streakCam = null;
export function attachStreakCamera(scene, camera) {
  if (streakGroup) return;
  streakCam = camera;
  streakPos = new Float32Array(STREAK_N * 9 * 3);
  streakCol = new Float32Array(STREAK_N * 9 * 3);
  for (let i = 0; i < STREAK_N; i++) { const d = {}; respawnStreak(d, true); streakData.push(d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(streakCol, 3));
  const idx = new Uint32Array(STREAK_N * 24);
  for (let i = 0; i < STREAK_N; i++) {
    const v = i * 9;
    let w = i * 24;
    for (let s = 0; s < 2; s++) {
      for (let a = 0; a < 2; a++) {
        const t0 = v + s * 3 + a, t1 = t0 + 1, t2 = t0 + 3, t3 = t0 + 4;
        idx[w++] = t0; idx[w++] = t1; idx[w++] = t2;
        idx[w++] = t1; idx[w++] = t3; idx[w++] = t2;
      }
    }
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  streakMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  streakGroup = new THREE.Mesh(geo, streakMat);
  streakGroup.visible = false;
  streakGroup.frustumCulled = false;
  scene.add(streakGroup);
}
let trailAcc = 0, rippleTimer = 0;
const missileAcc = new Map();
export function initParticles(scene, surfaceGroup, gateGroup) {
  burstPool = new Pool(560, 7, scene);
  trailPool = new Pool(340, 5, scene);
  surfacePool = new Pool(380, 1.5, surfaceGroup);
  spaceRings = new RingPool(10, scene);
  surfaceRings = new RingPool(8, surfaceGroup);
  if (gateGroup) {
    const n = 240;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const strand = i % 3 === 0 ? 12 : (i % 3 === 1 ? -12 : 0);
      const r = 330 + (i % 5 - 2) * 2.5;
      pos.set([Math.cos(a) * r, Math.sin(a) * r, strand], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gateFlow = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 8.5, map: glowTexture(), color: 0x54d8ff, transparent: true, opacity: 0.65,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    gateFlow.frustumCulled = false;
    gateGroup.add(gateFlow);
  }
  const layerDefs = [
    { n: 240, box: 1500, size: 2.1, opacity: 0.4, speed: 3.2 },
    { n: 280, box: 2600, size: 3.8, opacity: 0.3, speed: 2.1 },
    { n: 220, box: 4200, size: 6.5, opacity: 0.22, speed: 1.2 },
  ];
  let seed = 1357;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const def of layerDefs) {
    const pos = new Float32Array(def.n * 3);
    for (let i = 0; i < def.n; i++) pos.set([(rnd() - 0.5) * def.box, (rnd() - 0.5) * def.box * 0.5, (rnd() - 0.5) * def.box], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size: def.size, map: glowTexture(), color: 0xaaccee, transparent: true, opacity: def.opacity,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    pts.frustumCulled = false;
    scene.add(pts);
    ambient.push({ pts, ...def });
  }
}
function scaled(n) { return Math.max(1, Math.round(n * Quality.scale)); }
export function burst(pos, { count = 26, color = 0xffa03a, color2 = null, speed = 26, life = 0.7, drag = 1.6, grav = 0, up = 0 } = {}) {
  if (!burstPool || !pos) return;
  _c.setHex(color);
  const c2 = color2 != null ? new THREE.Color(color2) : _c;
  const n = scaled(count);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    const sp = speed * (0.3 + Math.random() * 0.9);
    const mix = Math.random();
    burstPool.spawn(
      pos.x, pos.y, pos.z,
      Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp + up, Math.sin(ph) * Math.sin(th) * sp,
      life * (0.5 + Math.random() * 0.8),
      _c.r + (c2.r - _c.r) * mix, _c.g + (c2.g - _c.g) * mix, _c.b + (c2.b - _c.b) * mix,
      drag, grav);
  }
}
export function ringFX(pos, opts = {}) {
  if (!pos) return;
  if (opts.surface) { if (surfaceRings) surfaceRings.spawn(pos, opts); }
  else if (spaceRings) spaceRings.spawn(pos, opts);
}
export function collectFX(pos, { surface = false, color = 0xb78cff } = {}) {
  if (!pos) return;
  const pool = surface ? surfacePool : burstPool;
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
export function updateParticles(dt, ctx = {}) {
  if (!burstPool) return;
  burstPool.update(dt);
  trailPool.update(dt);
  surfacePool.update(dt);
  spaceRings.update(dt, ctx.camera);
  surfaceRings.update(dt, ctx.camera);
  if (gateFlow) {
    gateFlow.rotation.z += dt * 0.055;
    gateFlow.material.opacity = 0.5 + Math.sin(performance.now() / 900) * 0.18;
  }
  const focus = ctx.focus;
  for (const layer of ambient) {
    const arr = layer.pts.geometry.attributes.position.array;
    const half = layer.box / 2;
    for (let i = 0; i < layer.n; i++) {
      const o = i * 3;
      arr[o] += layer.speed * dt * 0.6;
      arr[o + 1] += Math.sin(performance.now() / 2400 + i) * dt * 0.35;
      if (focus) {
        if (arr[o] - focus.x > half) arr[o] -= layer.box; else if (arr[o] - focus.x < -half) arr[o] += layer.box;
        if (arr[o + 2] - focus.z > half) arr[o + 2] -= layer.box; else if (arr[o + 2] - focus.z < -half) arr[o + 2] += layer.box;
        const hy = layer.box * 0.25;
        if (arr[o + 1] - focus.y > hy) arr[o + 1] -= hy * 2; else if (arr[o + 1] - focus.y < -hy) arr[o + 1] += hy * 2;
      }
    }
    layer.pts.geometry.attributes.position.needsUpdate = true;
  }
  if (ctx.spaceMode && ctx.nozzles && ctx.throttle01 > 0.03) {
    const bst = ctx.boost || 0;
    trailAcc += dt * (26 + ctx.throttle01 * 120 + bst * 150) * Quality.scale;
    while (trailAcc >= 1) {
      trailAcc -= 1;
      for (const nz of ctx.nozzles) {
        const back = 12 + ctx.throttle01 * 30 + bst * 78;
        const spread = 0.8 + bst * 1.8;
        trailPool.spawn(
          nz.x + (Math.random() - 0.5) * spread, nz.y + (Math.random() - 0.5) * spread, nz.z + (Math.random() - 0.5) * spread,
          ctx.backward.x * back + (Math.random() - 0.5) * 3 + (ctx.shipVel ? ctx.shipVel.x * 0.3 : 0),
          ctx.backward.y * back + (Math.random() - 0.5) * 3 + (ctx.shipVel ? ctx.shipVel.y * 0.3 : 0),
          ctx.backward.z * back + (Math.random() - 0.5) * 3 + (ctx.shipVel ? ctx.shipVel.z * 0.3 : 0),
          0.45 + Math.random() * 0.5 + bst * (0.9 + Math.random() * 0.6),
          (0.45 + Math.random() * 0.3) + bst * 0.4, (0.65 + Math.random() * 0.25) + bst * 0.3, 1,
          1.4 + bst * 1.3, 0);
      }
    }
  }
  if (ctx.missiles) {
    for (const m of ctx.missiles) {
      const key = m.mesh.id;
      let acc = (missileAcc.get(key) || 0) + dt * 26 * Quality.scale;
      while (acc >= 1) {
        acc -= 1;
        const p = m.mesh.position;
        trailPool.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6,
          0.7 + Math.random() * 0.6, 0.5, 0.53, 0.58, 0.7, 0);
      }
      missileAcc.set(key, acc);
    }
  }
  if (ctx.scanning && ctx.scanPos) {
    rippleTimer -= dt;
    if (rippleTimer <= 0) {
      rippleTimer = 0.42;
      ringFX(ctx.scanPos, { color: 0xffc84d, maxR: 30, life: 1.05 });
      burst(ctx.scanPos, { count: 5, color: 0xffd98a, speed: 5, life: 1.1, drag: 0.3, up: 7 });
    }
  }
  if (streakGroup) {
    const speedNow = ctx.shipVel ? ctx.shipVel.length() : 0;
    const sf = Math.min(1, Math.max((ctx.boost || 0) * 1.15, (speedNow - 150) / 220));
    const active = ctx.spaceMode && sf > 0.02;
    streakGroup.visible = active;
    if (active) {
      if (streakCam) {
        streakGroup.position.copy(streakCam.position);
        streakGroup.quaternion.copy(streakCam.quaternion);
      }
      streakMat.opacity = 0.55 * sf * (Quality.tier === 'low' ? 0.6 : 1);
      const advance = (speedNow + 30) * dt;
      const len = 4 + sf * 22;
      const secFrac = [0, 0.45, 1];
      const secBright = [0.55, 1, 0];
      const acrossBright = [0.12, 1, 0.12];
      for (let i = 0; i < STREAK_N; i++) {
        const d = streakData[i];
        d.z += advance * (0.85 + d.rand * 0.3);
        if (d.z > -14) respawnStreak(d, false);
        const rl = Math.hypot(d.x, d.y) || 1;
        const ux = d.x / rl, uy = d.y / rl;
        const proxFade = Math.min(1, Math.max(0, (-d.z - 14) / 26));
        const b = (0.5 + 0.5 * (1 - Math.min(1, -d.z / 240))) * (0.7 + d.rand * 0.7) * proxFade;
        const o = i * 27;
        for (let s = 0; s < 3; s++) {
          const cz = d.z - len * secFrac[s];
          const wHalf = (0.085 - cz * 0.00095) * (0.8 + d.rand * 0.5);
          const px = uy * wHalf, py = -ux * wHalf;
          const sb = b * secBright[s];
          for (let a = 0; a < 3; a++) {
            const off = a - 1;
            const vo = o + (s * 3 + a) * 3;
            streakPos[vo] = d.x + px * off; streakPos[vo + 1] = d.y + py * off; streakPos[vo + 2] = cz;
            const cb = sb * acrossBright[a];
            streakCol[vo] = 0.55 * cb; streakCol[vo + 1] = 0.8 * cb; streakCol[vo + 2] = 1.25 * cb;
          }
        }
      }
      streakGroup.geometry.attributes.position.needsUpdate = true;
      streakGroup.geometry.attributes.color.needsUpdate = true;
    }
  }
}
