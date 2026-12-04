// The space scene: sky, planets with atmosphere shells, the belt, stations,
// the wreck, the derelicts and the dormant gate — plus the per-act lighting
// rigs from the plan (each act gets its own key colour, fog and exposure).

import * as THREE from 'three';
import { WORLD, ACT_RIGS } from './config.js';
import { makeRng } from './random.js';
import { planetMaps, glowSprite } from './textures.js';
import { buildOutpost, buildCitadel, buildGate, buildWreck, buildDerelict, rockMaterial, glowSpriteMesh } from './models.js';
import { makeEnvironment } from './render.js';

function nebulaSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#030a1e'); grad.addColorStop(0.55, '#071a3e'); grad.addColorStop(1, '#02060f');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  const rng = makeRng(7);
  const blob = (x, y, r, col) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(220, 150, 210, 'rgba(38,90,180,0.5)');
  blob(760, 300, 260, 'rgba(90,50,160,0.42)');
  blob(520, 110, 130, 'rgba(30,140,190,0.4)');
  blob(880, 90, 120, 'rgba(190,110,50,0.28)');
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + rng() * 0.75})`;
    const s = rng() > 0.97 ? 2.2 : 1.2;
    g.fillRect(rng() * 1024, rng() * 512, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSpaceScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04122e);
  scene.fog = new THREE.FogExp2(0x0a1c40, 0.000055);
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.55;

  const key = new THREE.DirectionalLight(0xbfd9ff, 2.6);
  key.position.set(1200, 1800, 700);
  scene.add(key);
  const amb = new THREE.HemisphereLight(0x35507e, 0x0a0f1e, 0.7);
  scene.add(amb);

  // sky dome (background texture on a far sphere — follows the camera in main)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(26000, 32, 18),
    new THREE.MeshBasicMaterial({ map: nebulaSkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(sky);

  // star dust: two point shells, one far and static, one near that drifts
  const mkPoints = (n, spread, size, color, opacity) => {
    const pos = new Float32Array(n * 3);
    const rng = makeRng(n * 3 + spread);
    for (let i = 0; i < n; i++) {
      const r = spread * (0.35 + rng() * 0.65);
      const th = rng() * Math.PI * 2, ph = Math.acos(2 * rng() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size, color, transparent: true, opacity, sizeAttenuation: true, fog: false, depthWrite: false,
      map: glowSprite('#ffffff'), blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    return pts;
  };
  const farStars = mkPoints(900, 15000, 30, 0xcfe0ff, 0.85);
  const dust = mkPoints(420, 1500, 1.15, 0x9fd0ff, 0.34);

  const refs = { key, amb, sky, farStars, dust };

  // planets: lit sphere + atmosphere shell + halo sprite
  refs.planets = [];
  const planetDefs = [
    { def: WORLD.ailriss, hue: 0.07, landable: true },
    { def: WORLD.terra, hue: 0.58 },
    ...WORLD.planets.map((p) => ({ def: p, hue: p.hue })),
  ];
  for (const { def, hue } of planetDefs) {
    const grp = new THREE.Group();
    grp.position.fromArray(def.pos);
    const maps = planetMaps(hue, def.pos[0] | 0);
    const surf = new THREE.Mesh(
      new THREE.SphereGeometry(def.r, 36, 24),
      new THREE.MeshStandardMaterial({ map: maps.map, roughness: 0.85, metalness: 0.05 }),
    );
    grp.add(surf);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(def.r * 1.045, 36, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hue, 0.75, 0.6), transparent: true, opacity: 0.13, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    grp.add(shell);
    const halo = glowSpriteMesh('#7fb8ff', def.r * 3.4, 0.32);
    grp.add(halo);
    // slow cloud band
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(def.r * 1.02, 28, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, roughness: 1 }),
    );
    grp.add(clouds);
    scene.add(grp);
    refs.planets.push({ group: grp, surf, clouds, def });
  }

  // asteroid belt — one instanced draw for all 420 rocks
  {
    const geo = new THREE.IcosahedronGeometry(9, 0);
    const inst = new THREE.InstancedMesh(geo, rockMaterial(), WORLD.belt.rocks);
    const rng = makeRng(1234);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const spins = [];
    for (let i = 0; i < WORLD.belt.rocks; i++) {
      const a = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * WORLD.belt.r;
      v.set(WORLD.belt.center[0] + Math.cos(a) * rad, WORLD.belt.center[1] + (rng() - 0.5) * 260, WORLD.belt.center[2] + Math.sin(a) * rad * 0.72);
      e.set(rng() * 3, rng() * 3, rng() * 3); q.setFromEuler(e);
      const sc = 0.4 + rng() * 2.3;
      s.set(sc * (0.7 + rng() * 0.7), sc * (0.7 + rng() * 0.7), sc * (0.7 + rng() * 0.7));
      m4.compose(v, q, s);
      inst.setMatrixAt(i, m4);
      spins.push({ pos: v.clone(), quat: q.clone(), scale: s.clone(), axis: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), spd: (rng() - 0.5) * 0.14 });
    }
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(inst);
    refs.belt = { inst, spins };
  }

  // stations, wreck, derelicts, gate
  refs.citadel = buildCitadel();
  refs.citadel.position.fromArray(WORLD.citadel.pos);
  scene.add(refs.citadel);
  refs.outpost = buildOutpost();
  refs.outpost.position.fromArray(WORLD.outpost.pos);
  scene.add(refs.outpost);
  refs.wreck = buildWreck();
  refs.wreck.position.fromArray(WORLD.wreck.pos);
  refs.wreck.rotation.y = 0.7;
  scene.add(refs.wreck);
  refs.derelicts = WORLD.derelicts.map((d, i) => {
    const m = buildDerelict(83 + i * 17);
    m.position.fromArray(d.pos);
    m.rotation.set(0.4 * i, i * 1.7, 0.3);
    scene.add(m);
    return m;
  });
  refs.gate = buildGate();
  refs.gate.position.fromArray(WORLD.gate.pos);
  refs.gate.lookAt(0, 0, 0);
  scene.add(refs.gate);

  let rigIndex = -1;
  function applyRig(i, exposureSink) {
    if (i === rigIndex) return;
    rigIndex = i;
    const rig = ACT_RIGS[i];
    key.color.setHex(rig.key); key.intensity = rig.keyI;
    scene.fog.color.setHex(rig.fog); scene.fog.density = rig.fogD;
    scene.environmentIntensity = rig.env;
    amb.color.setHex(rig.amb);
    if (exposureSink) { exposureSink.exp = rig.exp; exposureSink.bloom = rig.bloom; }
  }

  const tmpQ = new THREE.Quaternion();
  function update(dt, t, focus) {
    for (const s of refs.citadel.userData.skiffs) {
      s.userData.ang += dt * s.userData.spd;
      s.position.set(Math.cos(s.userData.ang) * s.userData.rad, s.userData.h + Math.sin(t * 0.4 + s.userData.rad) * 2, Math.sin(s.userData.ang) * s.userData.rad);
      s.rotation.y = -s.userData.ang;
    }
    refs.citadel.userData.halo.rotation.z = t * 0.05;
    for (const r of refs.outpost.userData.rings) r.rotation.z = t * 0.07;
    for (const p of refs.planets) { p.surf.rotation.y = t * 0.004; p.clouds.rotation.y = t * 0.006; }
    // belt rocks tumble slowly in place
    const { inst, spins } = refs.belt;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < spins.length; i++) {
      const sp = spins[i];
      tmpQ.setFromAxisAngle(sp.axis, sp.spd * t + i);
      const q = sp.quat.clone().multiply(tmpQ);
      m4.compose(sp.pos, q, sp.scale);
      inst.setMatrixAt(i, m4);
    }
    inst.instanceMatrix.needsUpdate = true;
    for (const d of refs.wreck.userData.debris) {
      d.rotation.x += dt * d.userData.spin; d.rotation.y += dt * d.userData.spin * 0.7;
      d.position.y += Math.sin(t * 0.5 + d.userData.bob) * dt * 0.7;
    }
    refs.wreck.userData.distress.material.opacity = 0.45 + 0.4 * Math.sin(t * 2.4);
    refs.gate.userData.inner.rotation.z = t * 0.03;
    // sky and dust follow the camera focus so the world never feels bounded
    sky.position.copy(focus);
    dust.position.copy(focus);
    farStars.position.copy(focus);
  }

  return { scene, refs, applyRig, update };
}
