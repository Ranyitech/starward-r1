// models.js: procedural 3D models, one builder per craft and structure.
// Every model is assembled from primitives with canvas-painted materials and
// a kit of shared "greeble" parts (antennas, grilles, pipe runs, light
// strips) so near shots hold up: panel detail lives in the textures, and
// silhouette detail lives in the greebles. Builders return a THREE.Group and
// stash animated parts in group.userData.

import * as THREE from 'three';
import { PALETTE } from './config.js';
import { hullTexture, scarredHullTexture, stationTexture, stationEmissiveTexture, planetTexture, cloudTexture, glowTexture, suitTexture } from './textures.js';

const std = (opts) => new THREE.MeshStandardMaterial(opts);
const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.1 });

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14) {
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

// Shared greeble kit: small parts reused across ships and stations.
function addAntenna(parent, x, y, z, len = 6) {
  const g = new THREE.Group();
  const mast = cyl(0.12, 0.2, len, std({ color: 0x9fb2c8, roughness: 0.5, metalness: 0.7 }), 0, len / 2, 0);
  const tip = glowSprite(0x37c8ff, 2.2, 0.7); tip.position.y = len;
  g.add(mast, tip); g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addGrille(parent, x, y, z, w = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(box(w, 0.28, 0.3, std({ color: 0x2c3e52, roughness: 0.6, metalness: 0.6 }), 0, i * 0.62, 0));
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addPipeRun(parent, points, radius = 0.22, color = 0x8fa4bb) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 6), std({ color, roughness: 0.45, metalness: 0.7 }));
  parent.add(mesh);
  return mesh;
}
function addLightStrip(parent, x, y, z, len = 6, color = PALETTE.energyCyan) {
  const strip = box(len, 0.22, 0.22, glowMat(color, 2.6), x, y, z);
  parent.add(strip);
  return strip;
}

// M1 — the hero ship, SV-KESTREL. Nose points +Z (the game's forward).
export function buildHeroShip() {
  const ship = new THREE.Group();
  const hull = std({ map: hullTexture(), roughness: 0.42, metalness: 0.55 });
  const dark = std({ color: 0x33465e, roughness: 0.5, metalness: 0.7 });
  const glass = std({ color: 0x0e2233, roughness: 0.12, metalness: 0.9, emissive: 0x1c4d6e, emissiveIntensity: 0.7 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.5, 8), hull);
  nose.rotation.x = Math.PI / 2; nose.position.z = 8.2; nose.scale.y = 1; nose.scale.x = 0.82;
  const mid = cyl(2.15, 2.3, 7, hull, 0, 0, 2.4); mid.rotation.x = Math.PI / 2;
  const aft = cyl(2.5, 2.2, 5.5, hull, 0, 0, -3.4); aft.rotation.x = Math.PI / 2;
  const spine = box(1.1, 0.8, 12, dark, 0, 2.2, 0.5);
  const canopy = box(1.7, 0.9, 3.4, glass, 0, 1.95, 5.2);
  ship.add(nose, mid, aft, spine, canopy);

  // Wings with cannon barrels and orange tips.
  const wingGeo = new THREE.BoxGeometry(9.5, 0.35, 3.6);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, hull);
    wing.position.set(side * 5.6, -0.4, -2.2); wing.rotation.z = side * -0.06;
    ship.add(wing);
    const tip = box(0.5, 0.5, 3.4, glowMat(PALETTE.pirateOrange, 1.4), side * 10.2, -0.35, -2.2);
    ship.add(tip);
    const cannon = cyl(0.16, 0.2, 3.4, dark, side * 8.6, -0.4, 0.6); cannon.rotation.x = Math.PI / 2;
    ship.add(cannon);
    addGrille(ship, side * 3.4, 1.4, -3.4, 3);
  }
  addAntenna(ship, 0.8, 2.4, -1.5, 4.5);
  addPipeRun(ship, [[-1.8, 1.2, 3.5], [-2.3, 0.6, 0], [-1.8, 1.0, -3.5]]);
  addPipeRun(ship, [[1.8, 1.2, 3.5], [2.3, 0.6, 0], [1.8, 1.0, -3.5]]);
  addLightStrip(ship, 0, 0.4, 6.4, 2.6);
  addLightStrip(ship, -2.32, 0.9, 0.5, 4, PALETTE.unionGold).rotation.y = Math.PI / 2;
  addLightStrip(ship, 2.32, 0.9, 0.5, 4, PALETTE.unionGold).rotation.y = Math.PI / 2;

  // Twin engines: nozzle rings, inner glow discs and additive flame cones.
  const engines = [];
  for (const side of [-1, 1]) {
    const nozzle = cyl(1.05, 1.3, 1.8, dark, side * 1.55, 0, -6.6); nozzle.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), glowMat(PALETTE.thrustBlue, 3.2));
    disc.position.set(side * 1.55, 0, -7.45); disc.rotation.y = Math.PI;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.85, 7, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4d9fff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.rotation.x = -Math.PI / 2; flame.position.set(side * 1.55, 0, -11);
    const halo = glowSprite(0x2f7bff, 7, 0.75); halo.position.set(side * 1.55, 0, -8);
    ship.add(nozzle, disc, flame, halo);
    engines.push({ flame, halo, disc });
  }
  // Shield bubble (hidden until combat raises it).
  const shield = new THREE.Mesh(new THREE.SphereGeometry(10.5, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x37c8ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shield.visible = false;
  ship.add(shield);
  ship.userData = { engines, shield, canopy };
  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return ship;
}

// Ring station builder shared by the outpost and the headquarters: torus
// rings with lit-window texture, a central tower, domes, docking arms,
// beacon lights and instanced greeble crates/tanks around the rim.
function buildRingStation({ ringRadius, ringTube, towerHeight, spires = 0, seed = 23, name = '' }) {
  const st = new THREE.Group();
  const ringMat = std({ map: stationTexture(seed), emissive: 0xffc37a, emissiveMap: stationEmissiveTexture(seed), emissiveIntensity: 0.85, roughness: 0.55, metalness: 0.6 });
  const frame = std({ color: 0x8b9db2, roughness: 0.45, metalness: 0.75 });
  const dark = std({ color: 0x3a4c63, roughness: 0.55, metalness: 0.7 });

  const rings = [];
  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, ringTube, 12, 64), ringMat);
  mainRing.rotation.x = Math.PI / 2;
  st.add(mainRing); rings.push(mainRing);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.62, ringTube * 0.55, 10, 48), ringMat);
  innerRing.rotation.x = Math.PI / 2; innerRing.position.y = ringTube * 1.4;
  st.add(innerRing); rings.push(innerRing);

  const tower = cyl(ringTube * 0.8, ringTube * 1.15, towerHeight, frame, 0, towerHeight / 2, 0);
  const towerTop = new THREE.Mesh(new THREE.SphereGeometry(ringTube * 0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xa8c4de, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.75 }));
  towerTop.position.y = towerHeight;
  st.add(tower, towerTop);
  const beaconLight = glowSprite(0xffd98a, ringTube * 3.2, 0.8); beaconLight.position.y = towerHeight + ringTube;
  st.add(beaconLight);

  for (let i = 0; i < spires; i++) {
    const a = (i / spires) * Math.PI * 2 + 0.4;
    const sx = Math.cos(a) * ringRadius * 0.8, sz = Math.sin(a) * ringRadius * 0.8;
    const spire = cyl(1.5, 3.4, towerHeight * (0.4 + (i % 3) * 0.12), frame, sx, towerHeight * 0.22, sz);
    const lamp = glowSprite(0x37c8ff, 5, 0.7); lamp.position.set(sx, towerHeight * (0.45 + (i % 3) * 0.12), sz);
    st.add(spire, lamp);
  }
  // Spokes and docking arms.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const spoke = box(ringRadius * 0.92, ringTube * 0.3, ringTube * 0.3, dark, Math.cos(a) * ringRadius * 0.46, 0, Math.sin(a) * ringRadius * 0.46);
    spoke.rotation.y = -a;
    st.add(spoke);
  }
  const dockArm = box(ringTube * 0.7, ringTube * 0.7, ringRadius * 0.34, frame, 0, 0, ringRadius + ringRadius * 0.15);
  st.add(dockArm);
  addLightStrip(st, 0, ringTube * 0.5, ringRadius + ringRadius * 0.3, ringTube * 0.8, PALETTE.unionGold);
  // Rim greebles: crates and tanks, instanced as one draw.
  const crateGeo = new THREE.BoxGeometry(ringTube * 0.55, ringTube * 0.55, ringTube * 0.55);
  const crates = new THREE.InstancedMesh(crateGeo, dark, 26);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (ringRadius + ringTube * 0.9), (i % 3 - 1) * ringTube * 0.4, Math.sin(a) * (ringRadius + ringTube * 0.9));
    dummy.rotation.y = a + i;
    dummy.updateMatrix();
    crates.setMatrixAt(i, dummy.matrix);
  }
  st.add(crates);
  for (let i = 0; i < 5; i++) addAntenna(st, Math.cos(i * 1.7) * ringRadius * 0.5, ringTube, Math.sin(i * 1.7) * ringRadius * 0.5, 7 + i);
  st.userData = { rings, name, beaconLight };
  st.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return st;
}

export function buildOutpost() {
  const st = buildRingStation({ ringRadius: 105, ringTube: 13, towerHeight: 95, spires: 0, seed: 29, name: 'Meridian Anchorage' });
  const sign = glowSprite(0xffd98a, 42, 0.5); sign.position.set(0, 30, 128);
  st.add(sign);
  return st;
}

export function buildHeadquarters() {
  const hq = buildRingStation({ ringRadius: 215, ringTube: 22, towerHeight: 210, spires: 5, seed: 41, name: 'Helios Citadel' });
  // Traffic: small shuttle silhouettes circling the citadel.
  const shuttles = new THREE.Group();
  const shuttleMat = std({ color: 0xaec6dd, roughness: 0.4, metalness: 0.6, emissive: 0x37c8ff, emissiveIntensity: 0.4 });
  for (let i = 0; i < 6; i++) {
    const s = box(7, 1.6, 2.4, shuttleMat);
    s.userData.orbit = { r: 250 + (i % 3) * 26, h: -24 + i * 9, speed: 0.05 + i * 0.008, phase: i * 1.1 };
    shuttles.add(s);
  }
  hq.add(shuttles);
  hq.userData.shuttles = shuttles;
  return hq;
}

// M4 — the Redjaw flagship: scarred asymmetric hull, five turrets, exposed
// ribcage breach, and the caged pulsing core that is its weak point. Engines
// and the comms mast are separate targetable parts (userData).
export function buildFlagship() {
  const fs = new THREE.Group();
  const scar = std({ map: scarredHullTexture(), roughness: 0.62, metalness: 0.45 });
  const dark = std({ color: 0x2e2226, roughness: 0.6, metalness: 0.6 });
  const rib = std({ color: 0x6e5a4a, roughness: 0.5, metalness: 0.8 });

  const hullMain = box(26, 13, 74, scar, 0, 0, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(9.5, 26, 6), scar);
  bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 6; bow.position.z = 49; bow.scale.set(1.35, 1, 0.72);
  const stern = box(30, 16, 16, dark, 0, 1, -42);
  fs.add(hullMain, bow, stern);
  // Asymmetric superstructure and weld patches.
  fs.add(box(10, 7, 20, scar, -8, 9, -6));
  fs.add(box(6, 4, 12, dark, 9, 8.5, 14));
  for (let i = 0; i < 7; i++) fs.add(box(4 + i, 0.4, 5, rib, -10 + i * 3.2, 6.8, -22 + i * 4));
  // Exposed breach: ribs and an inner pipe bundle on the port side.
  const breach = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.55, 6, 12, Math.PI), rib);
    ribMesh.position.set(0, 0, -8 + i * 4); ribMesh.rotation.y = Math.PI / 2;
    breach.add(ribMesh);
  }
  addPipeRun(breach, [[0, -3, -9], [1.5, -1, -2], [0, -3, 6]], 0.5, 0xb0563a);
  breach.position.set(-13.5, 0, 4);
  fs.add(breach);
  // Five turrets (dorsal three, ventral two), each a base + twin barrels.
  const turrets = [];
  const turretAt = (x, y, z) => {
    const t = new THREE.Group();
    const base = cyl(2.2, 2.6, 1.8, dark, 0, 0, 0);
    const b1 = cyl(0.32, 0.32, 8, rib, -0.8, 0.6, 3.4); b1.rotation.x = Math.PI / 2;
    const b2 = cyl(0.32, 0.32, 8, rib, 0.8, 0.6, 3.4); b2.rotation.x = Math.PI / 2;
    t.add(base, b1, b2); t.position.set(x, y, z);
    fs.add(t); turrets.push(t);
  };
  turretAt(0, 7.4, 26); turretAt(-7, 7.4, 2); turretAt(7, 12.6, -6); turretAt(-6, -7.4, 10); turretAt(6, -7.4, -18);
  // The caged core: emissive sphere behind rotating cage rings — the weak point.
  const core = new THREE.Group();
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 14), glowMat(0xff5a2a, 3.4));
  const cageA = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 8, 24), rib);
  const cageB = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 8, 24), rib);
  cageB.rotation.x = Math.PI / 2;
  const coreGlow = glowSprite(0xff7a2a, 30, 0.8);
  core.add(coreBall, cageA, cageB, coreGlow);
  core.position.set(0, -2, -14);
  fs.add(core);
  // Engines (targetable): three big nozzles at the stern.
  const engines = new THREE.Group();
  for (const dx of [-9, 0, 9]) {
    const nozzle = cyl(2.6, 3.4, 5, dark, dx, 1, -52); nozzle.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 14), glowMat(0xff8a3a, 2.8));
    disc.position.set(dx, 1, -54.6); disc.rotation.y = Math.PI;
    engines.add(nozzle, disc);
  }
  fs.add(engines);
  // Comms mast (targetable).
  const comms = new THREE.Group();
  const mast = cyl(0.4, 0.6, 16, rib, 0, 8, 0);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 3), rib);
  dish.position.y = 16; dish.rotation.x = Math.PI / 2.4;
  const commGlow = glowSprite(0xff4d4d, 9, 0.8); commGlow.position.y = 16;
  comms.add(mast, dish, commGlow);
  comms.position.set(9, 10, -20);
  fs.add(comms);
  fs.userData = { turrets, core, coreBall, cageA, cageB, engines, comms, breach };
  fs.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return fs;
}

// M5 — pirate fighter: stubby wings, red drive glow, scarlet paint.
export function buildFighter() {
  const f = new THREE.Group();
  const paint = std({ color: 0x8e2f22, roughness: 0.5, metalness: 0.5 });
  const dark = std({ color: 0x33262a, roughness: 0.55, metalness: 0.65 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 6), paint);
  body.rotation.x = Math.PI / 2; body.position.z = 1;
  const tail = box(1.8, 1.4, 3.4, dark, 0, 0, -2.6);
  const wingL = box(6.4, 0.22, 2.2, paint, -3.4, -0.2, -1.8);
  const wingR = box(6.4, 0.22, 2.2, paint, 3.4, -0.2, -1.8);
  const glow = glowSprite(0xff4d4d, 5.5, 0.85); glow.position.z = -4.6;
  const gunL = cyl(0.1, 0.1, 2.6, dark, -5.8, -0.2, 0.4); gunL.rotation.x = Math.PI / 2;
  const gunR = cyl(0.1, 0.1, 2.6, dark, 5.8, -0.2, 0.4); gunR.rotation.x = Math.PI / 2;
  f.add(body, tail, wingL, wingR, glow, gunL, gunR);
  f.userData = { glow };
  return f;
}

// M6 — the astronaut: helmet with gold visor, life-support backpack with two
// hose tubes, chest lights, and limbs the surface controller swings.
export function buildAstronaut() {
  const a = new THREE.Group();
  const suit = std({ map: suitTexture(), roughness: 0.8, metalness: 0.05 });
  const dark = std({ color: 0x44536a, roughness: 0.6, metalness: 0.4 });
  const metal = std({ color: 0xb9c8d8, roughness: 0.3, metalness: 0.8 });
  const torso = box(1.15, 1.5, 0.68, suit, 0, 1.55, 0);
  const pack = box(0.95, 1.35, 0.5, dark, 0, 1.6, -0.55);
  const tankA = cyl(0.16, 0.16, 1.1, metal, -0.26, 1.75, -0.85);
  const tankB = cyl(0.16, 0.16, 1.1, metal, 0.26, 1.75, -0.85);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), std({ color: 0xf2f5f8, roughness: 0.35, metalness: 0.2 }));
  helmet.position.y = 2.62;
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 18, 12, -0.95, 1.9, 1.05, 1.05),
    std({ color: 0xd88f2a, roughness: 0.08, metalness: 1.0, emissive: 0x5a3405, emissiveIntensity: 0.5 }));
  visor.position.y = 2.62;
  const lamp = glowSprite(0xcfe8ff, 1.6, 0.8); lamp.position.set(0.4, 2.75, 0.4);
  const chestLightA = box(0.16, 0.16, 0.06, glowMat(0x37c8ff, 2.4), -0.25, 1.85, 0.37);
  const chestLightB = box(0.16, 0.16, 0.06, glowMat(0x9fe8b0, 2.0), 0.05, 1.85, 0.37);
  const chestLightC = box(0.16, 0.16, 0.06, glowMat(0xffd98a, 1.6), 0.35, 1.85, 0.37);
  a.add(torso, pack, tankA, tankB, helmet, visor, lamp, chestLightA, chestLightB, chestLightC);
  // Life-support hoses: two tube curves from pack to helmet sides.
  addPipeRun(a, [[-0.3, 2.1, -0.8], [-0.62, 2.3, -0.3], [-0.45, 2.55, 0.1]], 0.07, 0x707e90);
  addPipeRun(a, [[0.3, 2.1, -0.8], [0.62, 2.3, -0.3], [0.45, 2.55, 0.1]], 0.07, 0x707e90);
  // Jet nozzles on the pack.
  const jetL = cyl(0.09, 0.13, 0.4, dark, -0.28, 0.82, -0.6);
  const jetR = cyl(0.09, 0.13, 0.4, dark, 0.28, 0.82, -0.6);
  const jetGlowL = glowSprite(0x7ad7ff, 1.1, 0); jetGlowL.position.set(-0.28, 0.5, -0.6);
  const jetGlowR = glowSprite(0x7ad7ff, 1.1, 0); jetGlowR.position.set(0.28, 0.5, -0.6);
  a.add(jetL, jetR, jetGlowL, jetGlowR);
  // Limbs: pivot groups at shoulders and hips so the controller can swing them.
  const limb = (w, h, mat) => {
    const pivot = new THREE.Group();
    const mesh = box(w, h, w, mat, 0, -h / 2, 0);
    pivot.add(mesh);
    return pivot;
  };
  const armL = limb(0.3, 1.25, suit); armL.position.set(-0.75, 2.2, 0);
  const armR = limb(0.3, 1.25, suit); armR.position.set(0.75, 2.2, 0);
  const legL = limb(0.38, 1.35, suit); legL.position.set(-0.3, 0.85, 0);
  const legR = limb(0.38, 1.35, suit); legR.position.set(0.3, 0.85, 0);
  const bootL = box(0.4, 0.22, 0.62, dark, -0.3, 0.12, 0.08);
  const bootR = box(0.4, 0.22, 0.62, dark, 0.3, 0.12, 0.08);
  // Boots ride with the leg pivots: re-parent them at the pivot feet.
  bootL.position.set(0, -1.3, 0.08); legL.add(bootL);
  bootR.position.set(0, -1.3, 0.08); legR.add(bootR);
  a.add(armL, armR, legL, legR);
  a.userData = { armL, armR, legL, legR, jetGlowL, jetGlowR, visor };
  a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return a;
}

// The Farwatch Gate: a vast segmented ring with rune bands, energy conduits,
// node lights that wake segment by segment, geared inner ring and one broken
// segment with cables hanging from it.
export function buildGate() {
  const g = new THREE.Group();
  const stone = std({ color: 0x5d6d80, roughness: 0.6, metalness: 0.65 });
  const darkMetal = std({ color: 0x2c3a4c, roughness: 0.5, metalness: 0.8 });
  const R = 330;
  const segments = [];
  const nodeLights = [];
  const SEGMENTS = 14;
  for (let i = 0; i < SEGMENTS; i++) {
    const a0 = (i / SEGMENTS) * Math.PI * 2;
    const seg = new THREE.Group();
    const arcLen = (Math.PI * 2 * R) / SEGMENTS;
    const block = box(arcLen * 0.82, 34, 22, i === 9 ? darkMetal : stone);
    block.position.set(Math.cos(a0) * R, Math.sin(a0) * R, 0);
    block.rotation.z = a0 + Math.PI / 2;
    if (i === 9) { block.position.multiplyScalar(1.03); block.rotation.z += 0.05; } // the broken segment, shifted
    seg.add(block);
    // Rune band: a thin emissive strip along the inner face.
    const rune = box(arcLen * 0.7, 3, 1.2, glowMat(0x37c8ff, 0.7));
    rune.position.set(Math.cos(a0) * (R - 18), Math.sin(a0) * (R - 18), 0);
    rune.rotation.z = a0 + Math.PI / 2;
    seg.add(rune);
    // Node light + conduit nub on the outer face.
    const node = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 8), glowMat(0xffc84d, 0.4));
    node.position.set(Math.cos(a0) * (R + 20), Math.sin(a0) * (R + 20), 0);
    const nub = cyl(2.2, 2.8, 8, darkMetal, Math.cos(a0) * (R + 14), Math.sin(a0) * (R + 14), 0);
    nub.rotation.z = a0 - Math.PI / 2;
    seg.add(node, nub);
    nodeLights.push(node);
    segments.push(seg);
    g.add(seg);
  }
  // Geared inner ring: tooth blocks on a slowly rotating group.
  const gear = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const tooth = box(16, 12, 10, darkMetal, Math.cos(a) * (R - 42), Math.sin(a) * (R - 42), 0);
    tooth.rotation.z = a + Math.PI / 2;
    gear.add(tooth);
  }
  g.add(gear);
  // Hanging cables from the broken segment.
  addPipeRun(g, [[Math.cos(9 / SEGMENTS * Math.PI * 2) * R, Math.sin(9 / SEGMENTS * Math.PI * 2) * R, 6],
    [Math.cos(9.3 / SEGMENTS * Math.PI * 2) * (R - 40), Math.sin(9.3 / SEGMENTS * Math.PI * 2) * (R - 40), 10],
    [Math.cos(9.5 / SEGMENTS * Math.PI * 2) * (R - 95), Math.sin(9.5 / SEGMENTS * Math.PI * 2) * (R - 95), 4]], 1.1, 0x1c2836);
  const gateGlow = glowSprite(0x37c8ff, 260, 0.16);
  g.add(gateGlow);
  g.userData = { segments, nodeLights, gear, gateGlow };
  return g;
}

// The Farwatch wreck: half a ring station's sibling — a torn survey ship
// built from the same visual family as Meridian Anchorage, with a clean-cut
// break, exposed ribs, drifting doors and cargo pods.
export function buildWreck() {
  const w = new THREE.Group();
  const hull = std({ map: hullTexture('FARWATCH', '#8fa4bb'), roughness: 0.6, metalness: 0.5 });
  const dark = std({ color: 0x39485c, roughness: 0.6, metalness: 0.6 });
  const main = cyl(9, 10, 62, hull, 0, 0, 0); main.rotation.x = Math.PI / 2;
  const bridge = box(12, 8, 14, hull, 0, 4, 34);
  const engineBlock = box(16, 10, 12, dark, 0, 0, -34);
  w.add(main, bridge, engineBlock);
  // The cut: a bright-rimmed disc cap where the ship simply ends.
  const cut = new THREE.Mesh(new THREE.CircleGeometry(9.6, 24), std({ color: 0x141c26, roughness: 0.9, metalness: 0.3, emissive: 0xff8a3a, emissiveIntensity: 0.25 }));
  cut.position.z = -40.2; cut.rotation.y = Math.PI;
  w.add(cut);
  for (let i = 0; i < 6; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.5, 6, 14, Math.PI), dark);
    ribMesh.position.z = -38 + i * 1.2; ribMesh.rotation.z = i * 0.4;
    w.add(ribMesh);
  }
  addPipeRun(w, [[6, -6, -20], [10, -8, -32], [7, -5, -44]], 0.6, 0x8a6a4a);
  addAntenna(w, 4, 8, 28, 12);
  // Drifting debris: doors, crates, a cargo pod, hull shards.
  const debris = new THREE.Group();
  const shardGeo = new THREE.ConeGeometry(3, 9, 4);
  for (let i = 0; i < 16; i++) {
    const isDoor = i % 4 === 0;
    const piece = isDoor ? box(5, 7, 0.5, dark) : new THREE.Mesh(shardGeo, hull);
    const ang = i * 2.4, rad = 42 + (i % 5) * 17;
    piece.position.set(Math.cos(ang) * rad, Math.sin(ang * 1.3) * 26, Math.sin(ang) * rad - 10);
    piece.rotation.set(i * 0.7, i * 1.1, i * 0.3);
    piece.userData.spin = { x: 0.05 + (i % 3) * 0.03, y: 0.04 + (i % 4) * 0.02 };
    debris.add(piece);
  }
  w.add(debris);
  w.userData = { debris };
  return w;
}

// A small signal buoy: mast, dish, blinking lamp and a fragment canister.
export function buildBuoy() {
  const b = new THREE.Group();
  const body = cyl(1.6, 2.0, 6, std({ color: 0x9fb2c8, roughness: 0.45, metalness: 0.7 }), 0, 0, 0);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3), std({ color: 0xc8d6e4, roughness: 0.3, metalness: 0.7 }));
  dish.position.y = 4.4; dish.rotation.x = -Math.PI / 3;
  const lamp = glowSprite(0xffc84d, 9, 0.9); lamp.position.y = 7.5;
  const can = box(1.6, 2.2, 1.6, glowMat(0xb78cff, 1.8), 2.4, -1, 0);
  b.add(body, dish, lamp, can);
  b.userData = { lamp };
  return b;
}

// Escape pod: a stubborn little capsule with a lit window band.
export function buildEscapePod() {
  const p = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(3.2, 5, 6, 12), std({ color: 0xd8c9a8, roughness: 0.55, metalness: 0.4 }));
  const band = cyl(3.25, 3.25, 1.1, glowMat(0x9fe8b0, 1.8), 0, 1.4, 0);
  const base = cyl(3.6, 2.8, 1.6, std({ color: 0x4a4238, roughness: 0.6, metalness: 0.5 }), 0, -5, 0);
  const lamp = glowSprite(0x9fe8b0, 8, 0.7); lamp.position.y = 6.4;
  p.add(body, band, base, lamp);
  p.userData = { lamp };
  return p;
}

// A planet with atmosphere shell and (for terra kinds) a cloud layer.
export function buildPlanet({ kind, radius, seed = 7, clouds = false }) {
  const g = new THREE.Group();
  const surf = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 26), std({ map: planetTexture(kind, seed), roughness: 0.85, metalness: 0.05 }));
  g.add(surf);
  const atmoColor = { terra: 0x4da6ff, ice: 0x9fd4ff, lava: 0xff7a3a, mist: 0xa8c8c0, crystal: 0xb78cff, ember: 0xffa04d, scarred: 0xd8a06a, silent: 0xaab4c8, twin: 0x6fd8b0 }[kind] || 0x4da6ff;
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 40, 26),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: atmoColor, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  g.add(atmo);
  if (clouds) {
    const cloudLayer = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.02, 36, 22),
      new THREE.MeshStandardMaterial({ map: cloudTexture(seed + 5), transparent: true, roughness: 1, metalness: 0, depthWrite: false }));
    g.add(cloudLayer);
    g.userData.cloudLayer = cloudLayer;
  }
  g.userData.surfaceMesh = surf;
  return g;
}

// Instanced asteroid belt: three rock shapes merged into one instanced mesh.
export function buildAsteroidBelt(count = 420) {
  const geo = new THREE.IcosahedronGeometry(9, 0);
  const mat = std({ color: 0x6d6258, roughness: 0.95, metalness: 0.08 });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rocks = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 260 + rnd() * 1250;
    const pos = new THREE.Vector3(Math.cos(a) * r, (rnd() - 0.5) * 320, Math.sin(a) * r);
    const scale = 0.4 + rnd() * 2.1;
    rocks.push({ pos, scale, rot: new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3), spin: (rnd() - 0.5) * 0.05 });
    dummy.position.copy(pos);
    dummy.rotation.copy(rocks[i].rot);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.userData = { rocks, dummy };
  return inst;
}

// A floating black-box fragment canister with a violet data glow.
export function buildFragmentCanister() {
  const g = new THREE.Group();
  const body = box(2.2, 2.2, 2.2, std({ color: 0x2c3646, roughness: 0.4, metalness: 0.7 }));
  const core = box(1.2, 1.2, 1.2, glowMat(0xb78cff, 2.6), 0, 0, 0);
  const halo = glowSprite(0xb78cff, 8, 0.75);
  g.add(body, core, halo);
  g.userData = { core, halo };
  return g;
}

// The surface lander: squat legs, a lit cabin and a ramp — the way home.
export function buildLander() {
  const l = new THREE.Group();
  const bodyMat = std({ map: hullTexture('LANDER', '#37c8ff'), roughness: 0.5, metalness: 0.6 });
  const dark = std({ color: 0x39485c, roughness: 0.55, metalness: 0.65 });
  const cabin = box(7, 4.2, 6, bodyMat, 0, 3.6, 0);
  const windowBand = box(7.1, 0.9, 6.1, glowMat(0x9fe8ff, 1.7), 0, 4.4, 0);
  const skirt = cyl(4.4, 5.4, 1.8, dark, 0, 1.2, 0);
  l.add(cabin, windowBand, skirt);
  for (const [x, z] of [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]]) {
    const leg = cyl(0.28, 0.28, 3.4, dark, x, 0.4, z);
    leg.rotation.z = x > 0 ? 0.4 : -0.4;
    const foot = box(1.8, 0.3, 1.8, dark, x * 1.25, -1.1, z * 1.2);
    l.add(leg, foot);
  }
  const lamp = glowSprite(0x37c8ff, 10, 0.6); lamp.position.y = 7;
  l.add(lamp);
  l.userData = { lamp };
  l.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return l;
}

// One crystal cluster for the Vesper fields: three tapered shards, an
// emissive heart and a glow sprite. Resonance order lights them in sequence.
export function buildCrystalCluster(scale = 1) {
  const g = new THREE.Group();
  const mat = std({ color: 0x8a6adf, roughness: 0.15, metalness: 0.1, emissive: 0x7a4fd0, emissiveIntensity: 0.85, transparent: true, opacity: 0.94 });
  const shards = [];
  const defs = [[0, 0, 0, 7.5, 0], [-1.8, 0, 0.8, 4.6, 0.35], [1.7, 0, -0.6, 5.4, -0.3], [0.6, 0, 1.9, 3.4, 0.2]];
  for (const [x, y, z, hgt, tilt] of defs) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(1.05, hgt, 6), mat);
    shard.position.set(x, hgt / 2, z);
    shard.rotation.z = tilt;
    shard.castShadow = true;
    g.add(shard); shards.push(shard);
  }
  const halo = glowSprite(0xb78cff, 13, 0.55); halo.position.y = 3.4;
  g.add(halo);
  g.scale.setScalar(scale);
  g.userData = { shards, halo, mat };
  return g;
}

// Alien flora for the surface: frond fans in pink and violet, glow blossoms.
export function buildFlora(scale = 1) {
  const g = new THREE.Group();
  const frondMat = std({ color: 0x7a4fd0, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  const pinkMat = std({ color: 0xd86fb0, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.6, 4), i % 2 ? pinkMat : frondMat);
    const a = (i / 6) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 0.7, 1.5, Math.sin(a) * 0.7);
    frond.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    g.add(frond);
  }
  const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), glowMat(0xff9ad2, 2.2));
  blossom.position.y = 2.6;
  const halo = glowSprite(0xd86fb0, 3.4, 0.5); halo.position.y = 2.6;
  g.add(blossom, halo);
  g.scale.setScalar(scale);
  return g;
}

// A wandering surface beast: low quadruped with a crystal crest. It ambles,
// and startles away when the astronaut gets close.
export function buildBeast() {
  const b = new THREE.Group();
  const hide = std({ color: 0x5d5470, roughness: 0.9, metalness: 0.02 });
  const body = box(3.4, 1.7, 1.9, hide, 0, 1.9, 0);
  const head = box(1.3, 1.1, 1.2, hide, 2.1, 2.3, 0);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.6, 5), glowMat(0xb78cff, 1.6));
  crest.position.set(0.4, 3.4, 0);
  b.add(body, head, crest);
  const legs = [];
  for (const [x, z] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) {
    const pivot = new THREE.Group();
    const leg = box(0.42, 1.7, 0.42, hide, 0, -0.85, 0);
    pivot.add(leg); pivot.position.set(x, 1.6, z);
    b.add(pivot); legs.push(pivot);
  }
  const tail = box(1.8, 0.3, 0.3, hide, -2.3, 2.2, 0); tail.rotation.z = 0.5;
  b.add(tail);
  b.userData = { legs, head };
  b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return b;
}

export { glowSprite, std, glowMat };

