import * as THREE from 'three';
import { glowTexture } from './models.js';
export class Pool {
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
export class RingPool {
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
export const P = { burst: null, trail: null, surface: null, spaceRings: null, surfaceRings: null, gateFlow: null, ambient: [] };
