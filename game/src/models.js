// Procedural models, built one at a time (M1–M9 + the gate + the wreck).
// v2 detailing rule: silhouettes stay readable, density comes from a shared
// greeble kit — antennae, grille slats, pipe runs, lamp bands, cargo pods —
// instanced or cloned across models, plus the painted panel/normal/emissive
// sheets from textures.js. No custom shaders anywhere: every material is a
// standard PBR material so both render backends draw the same scene.

import * as THREE from 'three';
import { hullMaps, rockMaps, glyphBandMaps, glowSprite } from './textures.js';
import { makeRng } from './random.js';
import { COLORS } from './config.js';

const std = (opts) => new THREE.MeshStandardMaterial(opts);
export const MAT = {
  dark: std({ color: 0x232c40, metalness: 0.6, roughness: 0.55 }),
  darker: std({ color: 0x12182a, metalness: 0.5, roughness: 0.7 }),
  accent: std({ color: COLORS.thrust, metalness: 0.4, roughness: 0.35, emissive: 0x1a3a7d, emissiveIntensity: 0.7 }),
  gold: std({ color: COLORS.gold, metalness: 0.85, roughness: 0.3 }),
  white: std({ color: 0xe8eef7, metalness: 0.25, roughness: 0.5 }),
};

export function hullMat(opts = {}) {
  const maps = hullMaps(opts);
  return std({
    map: maps.map, emissiveMap: maps.emissiveMap, normalMap: maps.normalMap,
    emissive: 0xcfe6ff, emissiveIntensity: 0.55,
    metalness: 0.72, roughness: 0.46, normalScale: new THREE.Vector2(0.7, 0.7),
  });
}
export function glowMat(color, intensity = 3.2) {
  return std({ color: 0x0a0d14, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0 });
}
export function glowSpriteMesh(color, size, opacity = 0.85) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowSprite(color), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  m.scale.setScalar(size);
  return m;
}

// ---- the shared greeble kit -------------------------------------------------
const G = {
  antenna(len = 6, r = 0.09) {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.4, len, 5), MAT.dark);
    rod.position.y = len / 2;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(r * 2.6, 8, 6), glowMat(0xff5a4c, 2.4));
    tip.position.y = len;
    g.add(rod, tip);
    return g;
  },
  dish(r = 2.2) {
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3), MAT.white);
    d.rotation.x = Math.PI;
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, r * 0.8, 5), MAT.dark);
    feed.position.y = r * 0.35;
    g.add(d, feed);
    return g;
  },
  grille(w = 4, h = 2.2) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), MAT.darker);
    g.add(box);
    for (let i = 0; i < 5; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.16, 0.2), MAT.dark);
      slat.position.set(0, -h / 2 + (i + 0.5) * (h / 5), 0.3);
      g.add(slat);
    }
    return g;
  },
  pipeRun(len = 8, r = 0.16, color = 0x8a97ad) {
    const mat = std({ color, metalness: 0.8, roughness: 0.35 });
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
      p.rotation.z = Math.PI / 2;
      p.position.set(0, i * r * 2.4, (i % 2) * r * 1.2);
      g.add(p);
    }
    return g;
  },
  lampBand(len = 6, color = 0x37c8ff) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.22), glowMat(color, 2.6));
    return m;
  },
  pod(r = 1.6, len = 5, color = 0x707d94) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), std({ color, metalness: 0.6, roughness: 0.5 }));
    body.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), MAT.dark);
    cap.position.x = len / 2;
    const cap2 = cap.clone(); cap2.position.x = -len / 2;
    g.add(body, cap, cap2);
    return g;
  },
};

// M1 — the hero ship, the Skylark SV-KESTREL.
export function buildStarship() {
  const g = new THREE.Group();
  const hull = hullMat({ seed: 7, decal: 'SV-KESTREL', plate: '#7d8ea9' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.9, 13, 10), hull);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.5, 10), hull);
  nose.rotation.x = Math.PI / 2; nose.position.z = 9.6;
  g.add(nose);
  // cockpit window band — its own emissive strip so it reads at screenshot range
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.16, 2.16, 1.1, 10, 1, true), glowMat(0x9fd8ff, 1.6));
  band.rotation.x = Math.PI / 2; band.position.z = 5.6;
  g.add(band);
  // sensor spine + whip antennae on the nose
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 7), MAT.dark);
  spine.position.set(0, 2.2, 3); g.add(spine);
  for (const [x, z, len] of [[-0.8, 6.4, 5], [0.7, 5.2, 3.6], [0, 1.2, 4.4]]) {
    const a = G.antenna(len);
    a.position.set(x, 2.4, z); a.rotation.z = x * 0.2;
    g.add(a);
  }
  const dish = G.dish(1.5); dish.position.set(1.6, 1.8, -1); dish.rotation.z = -0.7; g.add(dish);
  // wings with root grilles and tip lamps
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 4.6), hull);
    wing.position.set(s * 4.6, -0.3, -2.6); wing.rotation.z = s * -0.1;
    g.add(wing);
    const grille = G.grille(3.4, 1.6);
    grille.position.set(s * 2.9, -0.75, -2.2); grille.rotation.y = s * Math.PI / 2;
    g.add(grille);
    const lamp = G.lampBand(3.6, 0x37c8ff);
    lamp.position.set(s * 8.1, -0.3, -2.6);
    g.add(lamp);
    const pipes = G.pipeRun(6.4, 0.13);
    pipes.position.set(s * 1.4, -1.6, -0.6); pipes.rotation.y = Math.PI / 2;
    g.add(pipes);
  }
  // twin engines: nozzle rings inside the bells, glow sprites outside
  const engines = [];
  for (const s of [-1, 1]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.25, 3.4, 12, 1, true), MAT.dark);
    bell.rotation.x = Math.PI / 2; bell.position.set(s * 2.6, 0, -7.6);
    g.add(bell);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55 - i * 0.22, 0.12, 6, 14), MAT.gold);
      ring.position.set(s * 2.6, 0, -6.6 - i * 0.7);
      g.add(ring);
    }
    const glow = glowSpriteMesh('#5fb2ff', 7.5);
    glow.position.set(s * 2.6, 0, -9.6);
    g.add(glow);
    engines.push(glow);
  }
  // dorsal cannon turret
  const turret = new THREE.Group();
  const tbase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.8, 8), MAT.dark);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.6, 6), MAT.darker);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.5, 2);
  turret.add(tbase, barrel);
  turret.position.set(0, 2.6, -0.5);
  g.add(turret);
  g.userData = { engines, turret, nozzleZ: -9.6 };
  return g;
}

// M2 — Meridian Anchorage: rings, tower, docking arm with joints, antenna farm, pods.
export function buildOutpost() {
  const g = new THREE.Group();
  const skin = hullMat({ seed: 12, plate: '#6d7f9c', hazard: true });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 64, 12), skin);
  g.add(spine);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(23 - i * 3.4, 2.6, 10, 36), skin);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -18 + i * 17;
    g.add(ring); rings.push(ring);
    // lamp band riding each ring
    const lamps = new THREE.Mesh(new THREE.TorusGeometry(23 - i * 3.4, 0.32, 6, 36), glowMat(0x37c8ff, 2));
    lamps.rotation.x = Math.PI / 2; lamps.position.y = ring.position.y + 2.4;
    g.add(lamps);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5, 22, 8), skin);
  tower.position.y = 42; g.add(tower);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    std({ color: 0x9fd0ff, metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.5, emissive: 0x2a5a8d, emissiveIntensity: 0.6 }));
  dome.position.y = 52; g.add(dome);
  // antenna farm on the tower crown
  const farm = new THREE.Group();
  farm.position.y = 53;
  for (let i = 0; i < 5; i++) {
    const a = G.antenna(5 + (i % 3) * 2.4);
    const ang = (i / 5) * Math.PI * 2;
    a.position.set(Math.cos(ang) * 3.4, 0, Math.sin(ang) * 3.4);
    farm.add(a);
  }
  const bigDish = G.dish(4.4); bigDish.position.set(0, 3, 0); bigDish.rotation.x = 0.5;
  farm.add(bigDish);
  g.add(farm);
  // docking arm: three jointed segments reaching out +Y side, beacon at the tip
  const arm = new THREE.Group();
  let parent = arm;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 6 : 13, i === 0 ? 8 : 0, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13, 2.2, 2.2), skin);
    beam.position.x = 6.5;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(2, 10, 8), MAT.gold);
    const pipes = G.pipeRun(11, 0.2, 0xc86a3a);
    pipes.position.set(6.5, -1.8, 0);
    seg.add(beam, joint, pipes);
    seg.rotation.z = i * 0.14 - 0.1;
    parent.add(seg); parent = seg;
  }
  const beacon = glowSpriteMesh('#ffc86b', 10);
  beacon.position.set(13.5, 0, 0);
  parent.add(beacon);
  g.add(arm);
  // cargo pods + fuel tanks clustered at the base
  const pods = new THREE.Group();
  const rng = makeRng(41);
  for (let i = 0; i < 9; i++) {
    const p = G.pod(1.8, 6 + rng() * 3, i % 3 ? 0x707d94 : 0xc86a3a);
    const ang = rng() * Math.PI * 2;
    p.position.set(Math.cos(ang) * 13, -30 + rng() * 8, Math.sin(ang) * 13);
    p.rotation.y = rng() * 3;
    pods.add(p);
  }
  g.add(pods);
  const beaconTop = glowSpriteMesh('#ff5a4c', 8);
  beaconTop.position.y = 58; g.add(beaconTop);
  g.userData = { rings, beacon };
  return g;
}

// M3 — Helios Citadel: ring city, spires, dome, traffic skiffs.
export function buildCitadel() {
  const g = new THREE.Group();
  const skin = hullMat({ seed: 23, base: '#6d7f9c', plate: '#8798b5' });
  const city = new THREE.Mesh(new THREE.TorusGeometry(120, 17, 12, 56), skin);
  city.rotation.x = Math.PI / 2;
  g.add(city);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(74, 8, 10, 44), skin);
  inner.rotation.x = Math.PI / 2; inner.position.y = 12;
  g.add(inner);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(9, 74, 6), skin);
    spire.position.set(Math.cos(a) * 120, 40, Math.sin(a) * 120);
    g.add(spire);
    const tip = glowSpriteMesh('#ffd9a0', 13);
    tip.position.set(Math.cos(a) * 120, 80, Math.sin(a) * 120);
    g.add(tip);
    const dish = G.dish(5);
    dish.position.set(Math.cos(a) * 96, 18, Math.sin(a) * 96);
    dish.lookAt(0, 60, 0);
    g.add(dish);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    std({ color: 0xaad4ff, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.42, emissive: 0x2a5a8d, emissiveIntensity: 0.7 }));
  dome.position.y = 6;
  g.add(dome);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(15, 19, 44, 12), skin);
  g.add(core);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(30, 1.1, 8, 40), glowMat(0xf5c86b, 2.2));
  halo.rotation.x = Math.PI / 2; halo.position.y = 26;
  g.add(halo);
  const skiffs = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group();
    const b = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 6), MAT.white);
    b.rotation.x = Math.PI / 2;
    const gl = glowSpriteMesh('#7fd0ff', 4.5); gl.position.z = -3.6;
    s.add(b, gl);
    s.userData = { ang: (i / 4) * Math.PI * 2, rad: 92 + i * 9, h: 16 + i * 7, spd: 0.05 + i * 0.013 };
    g.add(s); skiffs.push(s);
  }
  g.userData = { skiffs, halo };
  return g;
}

// M4 — the Redjaw: scarred flagship with a breach, cage core and three targetable
// subsystems (core / engine block / comms array) for the three boss solutions.
export function buildFlagship() {
  const g = new THREE.Group();
  const skin = hullMat({ seed: 31, base: '#5d4a42', plate: '#77604f', scars: true });
  const hullM = new THREE.Mesh(new THREE.CylinderGeometry(9, 13, 62, 12), skin);
  hullM.rotation.x = Math.PI / 2;
  g.add(hullM);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(9, 22, 10), skin);
  prow.rotation.x = Math.PI / 2; prow.position.z = 41;
  g.add(prow);
  // the breach: dark mouth + exposed ribs and pipe guts on the port flank
  const breach = new THREE.Group();
  breach.position.set(-10.5, 2, 6); breach.rotation.z = 0.5;
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(6.4, 12), std({ color: 0x060505, roughness: 1 }));
  mouth.rotation.y = -Math.PI / 2;
  breach.add(mouth);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(5.6 - i * 0.7, 0.4, 6, 14, Math.PI * 1.2), MAT.gold);
    rib.rotation.y = Math.PI / 2; rib.rotation.z = i * 0.5;
    rib.position.x = -0.6 - i * 0.5;
    breach.add(rib);
  }
  const guts = G.pipeRun(7, 0.3, 0xb0502e);
  guts.rotation.z = 0.4; guts.position.set(-1.6, -1, 0);
  breach.add(guts);
  const breachGlow = glowSpriteMesh('#ff7a3c', 12, 0.5);
  breachGlow.position.x = -2;
  breach.add(breachGlow);
  g.add(breach);
  // cage core amidships — the weak point, pulsing inside its frame
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, -8, -2);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(6.4, 0), new THREE.MeshStandardMaterial({
    color: 0x3a2c22, metalness: 0.8, roughness: 0.4, wireframe: true,
  }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 1), glowMat(0xff8a4c, 3.6));
  core.userData.part = 'core';
  coreGroup.add(cage, core);
  g.add(coreGroup);
  // engine block (disable target) — three bells at the stern
  const engines = [];
  for (let i = -1; i <= 1; i++) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.1, 7, 10, 1, true), MAT.dark);
    bell.rotation.x = Math.PI / 2; bell.position.set(i * 6.4, 0, -34);
    bell.userData.part = 'engine';
    g.add(bell);
    const gl = glowSpriteMesh('#ff9a5c', 11);
    gl.position.set(i * 6.4, 0, -38.5);
    g.add(gl);
    engines.push(bell);
  }
  // comms array (disable target) — mast + dishes on the dorsal line
  const comms = new THREE.Group();
  comms.position.set(0, 11, 10);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 9, 6), MAT.dark);
  mast.position.y = 4;
  comms.add(mast);
  const cdish = G.dish(3.6); cdish.position.y = 9.4; cdish.rotation.x = 0.4;
  comms.add(cdish);
  const cant = G.antenna(7); cant.position.set(2.4, 6, 0);
  comms.add(cant);
  comms.traverse((o) => { o.userData.part = 'comms'; });
  g.add(comms);
  // five asymmetric turrets
  const turrets = [];
  const spots = [[6, 6, 22], [-7, 4, 12], [5, -7, -6], [-6, -6, -18], [0, 9, -24]];
  for (const [x, y, z] of spots) {
    const t = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 1.6, 8), MAT.darker);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 8, 6), MAT.dark);
    b1.rotation.x = Math.PI / 2; b1.position.set(0.7, 0.8, 3.4);
    const b2 = b1.clone(); b2.position.x = -0.7;
    t.add(base, b1, b2);
    t.position.set(x, y, z);
    g.add(t); turrets.push(t);
  }
  g.userData = { core, coreGroup, engines, comms, turrets, breachGlow };
  return g;
}

// M5 — pirate fighter.
export function buildFighter() {
  const g = new THREE.Group();
  const skin = hullMat({ seed: 47, base: '#4c423e', plate: '#63564d', scars: true });
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.7, 8.6, 6), skin);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 2.6), skin);
    wing.position.set(s * 2.8, 0, -2.2); wing.rotation.z = s * 0.24;
    g.add(wing);
  }
  const gl = glowSpriteMesh('#ff8a5c', 5);
  gl.position.z = -4.8;
  g.add(gl);
  return g;
}

// M6 — the astronaut, Clara Hale: swinging limbs, backpack plumbing, visor shell.
export function buildAstronaut() {
  const g = new THREE.Group();
  const suit = std({ color: 0xdfe6f2, metalness: 0.15, roughness: 0.6 });
  const fabric = std({ color: 0xb9c4d6, metalness: 0.05, roughness: 0.85 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.7, 4, 10), suit);
  torso.position.y = 1.55;
  g.add(torso);
  // chest status lights
  for (let i = 0; i < 3; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), glowMat([0x5ee8a0, 0x37c8ff, 0xf5c86b][i], 2.2));
    dot.position.set(-0.16 + i * 0.16, 1.78, 0.6);
    g.add(dot);
  }
  const helmet = new THREE.Group();
  helmet.position.y = 2.62;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), suit);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12, -0.7, 1.4, 1.1, 1.1),
    std({ color: 0x1a2c4a, metalness: 0.9, roughness: 0.06, emissive: 0x2a4a7d, emissiveIntensity: 0.35 }));
  visor.position.z = 0.08;
  helmet.add(shell, visor);
  g.add(helmet);
  // backpack with two hose runs curving to the chest
  const pack = new THREE.Group();
  pack.position.set(0, 1.72, -0.52);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.42), MAT.white);
  pack.add(box);
  for (const s of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 8), MAT.gold);
    tank.position.set(s * 0.26, 0.06, -0.3);
    pack.add(tank);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.3, 0.42, -0.2),
      new THREE.Vector3(s * 0.62, 0.2, -0.42),
      new THREE.Vector3(s * 0.55, -0.3, 0.1),
      new THREE.Vector3(s * 0.3, -0.52, 0.52),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.05, 6), fabric);
    pack.add(hose);
  }
  const packLamp = glowSpriteMesh('#5ee8a0', 0.8);
  packLamp.position.set(0, 0.66, -0.2);
  pack.add(packLamp);
  g.add(pack);
  const limb = (mat) => {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.62, 3, 8), mat);
    m.position.y = -0.45;
    grp.add(m);
    return grp;
  };
  const armL = limb(fabric); armL.position.set(-0.78, 2.05, 0);
  const armR = limb(fabric); armR.position.set(0.78, 2.05, 0);
  const legL = limb(fabric); legL.position.set(-0.3, 0.95, 0);
  const legR = limb(fabric); legR.position.set(0.3, 0.95, 0);
  // boots
  for (const [leg, s] of [[legL, -1], [legR, 1]]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.52), MAT.darker);
    boot.position.set(0, -0.92, 0.08);
    leg.add(boot);
  }
  g.add(armL, armR, legL, legR);
  g.userData = { armL, armR, legL, legR, helmet };
  return g;
}

// M9a — the dormant stargate: segmented glyph ring, node lamps, one broken
// segment with dangling cables. Node lamps ignite in sequence in act five.
export function buildGate() {
  const g = new THREE.Group();
  const glyph = glyphBandMaps();
  const ringMat = std({
    map: glyph.map, emissiveMap: glyph.emissiveMap, emissive: 0x9fd8ff, emissiveIntensity: 0.95,
    metalness: 0.45, roughness: 0.5,
  });
  const R = 120;
  const nodes = [];
  const nodeGlows = [];
  const segs = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (i === 7) continue; // the broken segment
    const seg = new THREE.Mesh(new THREE.TorusGeometry(R, 5.2, 8, 10, Math.PI * 2 / 12 - 0.03), ringMat);
    seg.rotation.z = a;
    g.add(seg); segs.push(seg);
    const nodeLamp = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), glowMat(0x37c8ff, 0.25));
    nodeLamp.position.set(Math.cos(a + Math.PI / 12) * R, Math.sin(a + Math.PI / 12) * R, 0);
    g.add(nodeLamp); nodes.push(nodeLamp);
    const ng = glowSpriteMesh('#37c8ff', 15, 0);
    ng.position.copy(nodeLamp.position);
    g.add(ng); nodeGlows.push(ng);
    const conduit = G.pipeRun(16, 0.5, 0x5a6c8a);
    conduit.position.set(Math.cos(a + Math.PI / 12) * (R + 6.4), Math.sin(a + Math.PI / 12) * (R + 6.4), 0);
    conduit.rotation.z = a + Math.PI / 12 + Math.PI / 2;
    g.add(conduit);
  }
  // broken segment: two stubs + hanging cables
  for (const s of [0, 1]) {
    const a = ((7 + s * 0.82) / 12) * Math.PI * 2;
    const stub = new THREE.Mesh(new THREE.TorusGeometry(R, 5.2, 8, 4, 0.16), ringMat);
    stub.rotation.z = a;
    g.add(stub);
  }
  const rng = makeRng(63);
  for (let i = 0; i < 5; i++) {
    const a = ((7.15 + i * 0.16) / 12) * Math.PI * 2;
    const len = 8 + rng() * 12;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.2, len, 5), MAT.darker);
    cable.position.set(Math.cos(a) * R, Math.sin(a) * R - len / 2, (rng() - 0.5) * 4);
    cable.rotation.z = (rng() - 0.5) * 0.4;
    g.add(cable);
  }
  // inner rotating toothed ring
  const inner = new THREE.Group();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7, 3), MAT.dark);
    tooth.position.set(Math.cos(a) * (R - 9), Math.sin(a) * (R - 9), 0);
    tooth.rotation.z = a + Math.PI / 2;
    inner.add(tooth);
  }
  g.add(inner);
  const heart = glowSpriteMesh('#37c8ff', 30, 0.0);
  g.add(heart);
  g.userData = { nodes, nodeGlows, inner, heart, segs };
  return g;
}

// The Farwatch wreck: a same-generation survey ship torn in two — station-kit
// parts reused on purpose, so the family resemblance reads in one glance.
export function buildWreck() {
  const g = new THREE.Group();
  const skin = hullMat({ seed: 53, base: '#4e5a70', plate: '#5f6d85', scars: true });
  const fore = new THREE.Group();
  const fb = new THREE.Mesh(new THREE.CylinderGeometry(5, 6.4, 26, 10), skin);
  fb.rotation.x = Math.PI / 2;
  fore.add(fb);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(5, 12, 10), skin);
  nose.rotation.x = Math.PI / 2; nose.position.z = 18;
  fore.add(nose);
  fore.position.set(-16, 4, 0); fore.rotation.set(0.2, 0.4, 0.12);
  g.add(fore);
  const aft = new THREE.Group();
  const ab = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.6, 20, 10), skin);
  ab.rotation.x = Math.PI / 2;
  aft.add(ab);
  aft.position.set(18, -6, 6); aft.rotation.set(-0.3, -0.2, 0.5);
  g.add(aft);
  // exposed rib arcs where the hull tore
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(6.2 - i * 0.3, 0.34, 6, 14, Math.PI * 1.25), MAT.gold);
    rib.position.set(-3 + i * 2.4, 0, 2 - i);
    rib.rotation.set(0.4, 0.8, i * 0.4);
    g.add(rib);
  }
  const debris = [];
  const rng = makeRng(71);
  for (let i = 0; i < 7; i++) {
    const d = i % 2
      ? new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 4.6), skin)
      : G.pod(1.1, 3.6, 0x707d94);
    d.position.set((rng() - 0.5) * 60, (rng() - 0.5) * 26, (rng() - 0.5) * 40);
    d.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    d.userData = { spin: (rng() - 0.5) * 0.4, bob: rng() * 6.28 };
    g.add(d); debris.push(d);
  }
  const distress = glowSpriteMesh('#ff5a4c', 7);
  distress.position.set(-16, 12, 4);
  g.add(distress);
  g.userData = { debris, distress };
  return g;
}

// A generic derelict for the two minor salvage sites.
export function buildDerelict(seed = 83) {
  const g = new THREE.Group();
  const skin = hullMat({ seed, base: '#4a5468', plate: '#596579', scars: true });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 22, 8), skin);
  body.rotation.x = Math.PI / 2; body.rotation.z = 0.4;
  g.add(body);
  const rib = new THREE.Mesh(new THREE.TorusGeometry(5, 0.3, 6, 12, Math.PI), MAT.gold);
  rib.position.z = 2; rib.rotation.y = 0.7;
  g.add(rib);
  const gl = glowSpriteMesh('#ffb36b', 6, 0.6);
  gl.position.set(3, 4, 0);
  g.add(gl);
  return g;
}

export function rockMaterial() {
  const maps = rockMaps(21);
  return std({ map: maps.map, normalMap: maps.normalMap, roughness: 0.95, metalness: 0.05, normalScale: new THREE.Vector2(1.1, 1.1) });
}
