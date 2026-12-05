
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { hullTexture, scarredHullTexture, stationTexture, stationEmissiveTexture, planetSurfaceTexture, saturnRingTexture, cloudTexture, glowTexture, suitTexture } from './textures.js';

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

export function buildHeroShip() {
  const ship = new THREE.Group();
  const hull = std({ map: hullTexture(), roughness: 0.42, metalness: 0.55 });
  const dark = std({ color: 0x33465e, roughness: 0.5, metalness: 0.7 });
  const glass = std({ color: 0x0e2233, roughness: 0.12, metalness: 0.9, emissive: 0x1c4d6e, emissiveIntensity: 0.7 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.5, 16), hull);
  nose.rotation.x = Math.PI / 2; nose.position.z = 8.2; nose.scale.y = 1; nose.scale.x = 0.82;
  const mid = cyl(2.15, 2.3, 7, hull, 0, 0, 2.4, 24); mid.rotation.x = Math.PI / 2;
  const aft = cyl(2.5, 2.2, 5.5, hull, 0, 0, -3.4, 24); aft.rotation.x = Math.PI / 2;
  const spine = box(1.1, 0.8, 12, dark, 0, 2.2, 0.5);
  const canopyFrame = box(1.95, 1.0, 3.7, dark, 0, 1.9, 5.15);
  const canopy = box(1.7, 0.9, 3.4, glass, 0, 1.95, 5.2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  dome.position.set(0, 2.55, 0.6);
  ship.add(nose, mid, aft, spine, canopyFrame, canopy, dome);
  for (const sx of [-1, 1]) for (const zz of [6.8, -5.6]) ship.add(box(0.45, 0.45, 0.7, dark, sx * 2.35, 0.9, zz));

  for (const side of [-1, 1]) {
    const root = box(5.4, 0.44, 4.5, hull, side * 3.6, -0.4, -1.9);
    root.rotation.z = side * -0.05;
    const midWing = box(4.8, 0.32, 3.5, hull, side * 7.9, -0.55, -2.5);
    midWing.rotation.y = side * -0.1; midWing.rotation.z = side * -0.05;
    const slat = box(4.4, 0.16, 0.7, dark, side * 7.7, -0.42, -0.85);
    slat.rotation.y = side * -0.1;
    const winglet = box(0.3, 1.7, 3.1, dark, side * 10.25, 0.25, -2.7);
    winglet.rotation.z = side * -0.12;
    const tip = box(0.36, 0.5, 3.0, glowMat(PALETTE.pirateOrange, 1.4), side * 10.25, -0.5, -2.7);
    ship.add(root, midWing, slat, winglet, tip);
    ship.add(box(1.7, 0.55, 2.3, dark, side * 3.2, 0.05, -2.6));
    const tank = cyl(0.55, 0.55, 2.6, dark, side * 5.1, 0.1, -1.2, 12); tank.rotation.x = Math.PI / 2;
    ship.add(tank);
    const cannon = cyl(0.16, 0.2, 3.4, dark, side * 8.6, -0.55, 0.4); cannon.rotation.x = Math.PI / 2;
    ship.add(cannon);
    addGrille(ship, side * 3.4, 1.4, -3.4, 3);
    const fin = box(0.3, 2.7, 3.1, hull, side * 2.55, 1.7, -5.1);
    fin.rotation.z = side * -0.18; fin.rotation.x = -0.12;
    const finTip = box(0.36, 0.4, 2.6, glowMat(PALETTE.pirateOrange, 1.2), side * 2.85, 3.0, -5.3);
    finTip.rotation.z = side * -0.18; finTip.rotation.x = -0.12;
    ship.add(fin, finTip);
  }
  addAntenna(ship, 0.8, 2.4, -1.5, 4.5);
  addPipeRun(ship, [[-1.8, 1.2, 3.5], [-2.3, 0.6, 0], [-1.8, 1.0, -3.5]]);
  addPipeRun(ship, [[1.8, 1.2, 3.5], [2.3, 0.6, 0], [1.8, 1.0, -3.5]]);
  addLightStrip(ship, 0, 0.4, 6.4, 2.6);
  addLightStrip(ship, -2.32, 0.9, 0.5, 4, PALETTE.unionGold).rotation.y = Math.PI / 2;
  addLightStrip(ship, 2.32, 0.9, 0.5, 4, PALETTE.unionGold).rotation.y = Math.PI / 2;

  const engines = [];
  for (const side of [-1, 1]) {
    const nozzle = cyl(1.05, 1.3, 1.8, dark, side * 1.55, 0, -6.6, 24); nozzle.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 8, 24), dark);
    rim.position.set(side * 1.55, 0, -7.5);
    const innerBell = cyl(0.55, 0.9, 1.1, dark, side * 1.55, 0, -7.0, 18); innerBell.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), glowMat(PALETTE.thrustBlue, 3.2));
    disc.position.set(side * 1.55, 0, -7.45); disc.rotation.y = Math.PI;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.85, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4d9fff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.rotation.x = -Math.PI / 2; flame.position.set(side * 1.55, 0, -11);
    const halo = glowSprite(0x2f7bff, 5.5, 0.6); halo.position.set(side * 1.55, 0, -8);
    ship.add(nozzle, rim, innerBell, disc, flame, halo);
    engines.push({ flame, halo, disc });
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(10.5, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x37c8ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shield.visible = false;
  ship.add(shield);
  ship.userData = { engines, shield, canopy };
  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return ship;
}

function buildRingStation({ ringRadius, ringTube, towerHeight, spires = 0, seed = 23, name = '' }) {
  const st = new THREE.Group();
  const ringMat = std({ map: stationTexture(seed), emissive: 0xffc37a, emissiveMap: stationEmissiveTexture(seed), emissiveIntensity: 0.85, roughness: 0.55, metalness: 0.6 });
  const frame = std({ color: 0x8b9db2, roughness: 0.45, metalness: 0.75 });
  const dark = std({ color: 0x3a4c63, roughness: 0.55, metalness: 0.7 });

  const rings = [];
  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, ringTube, 16, 72), ringMat);
  mainRing.rotation.x = Math.PI / 2;
  st.add(mainRing); rings.push(mainRing);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.62, ringTube * 0.55, 12, 56), ringMat);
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
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const spoke = box(ringRadius * 0.92, ringTube * 0.3, ringTube * 0.3, dark, Math.cos(a) * ringRadius * 0.46, 0, Math.sin(a) * ringRadius * 0.46);
    spoke.rotation.y = -a;
    st.add(spoke);
  }
  const dockArm = box(ringTube * 0.7, ringTube * 0.7, ringRadius * 0.34, frame, 0, 0, ringRadius + ringRadius * 0.15);
  st.add(dockArm);
  addLightStrip(st, 0, ringTube * 0.5, ringRadius + ringRadius * 0.3, ringTube * 0.8, PALETTE.unionGold);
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

export function buildFlagship() {
  const fs = new THREE.Group();
  const scar = std({ map: scarredHullTexture(), roughness: 0.62, metalness: 0.45 });
  const dark = std({ color: 0x2e2226, roughness: 0.6, metalness: 0.6 });
  const rib = std({ color: 0x6e5a4a, roughness: 0.5, metalness: 0.8 });

  const hullMain = box(26, 13, 74, scar, 0, 0, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(9.5, 26, 10), scar);
  bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 6; bow.position.z = 49; bow.scale.set(1.35, 1, 0.72);
  const stern = box(30, 16, 16, dark, 0, 1, -42);
  fs.add(hullMain, bow, stern);
  fs.add(box(10, 7, 20, scar, -8, 9, -6));
  fs.add(box(6, 4, 12, dark, 9, 8.5, 14));
  fs.add(box(16, 5, 44, scar, 0, 9, -2));
  fs.add(box(3.2, 6, 52, dark, -14.6, -0.5, -2));
  fs.add(box(3.2, 6, 52, dark, 14.6, -0.5, -2));
  fs.add(box(4, 6, 30, dark, 0, -9.5, 6));
  const winWarm = glowMat(0xffc37a, 1.7);
  const winCyan = glowMat(0x9fe8ff, 1.5);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 9; i++) fs.add(box(0.18, 0.55, 1.15, i % 3 === 2 ? winCyan : winWarm, sx * 13.12, 2.4, -28 + i * 7));
    for (let i = 0; i < 5; i++) fs.add(box(0.18, 0.5, 1.0, winWarm, sx * 8.12, 10.2, -18 + i * 8));
    addLightStrip(fs, sx * 16.3, -3.4, -2, 30, 0xff5a2a).rotation.y = Math.PI / 2;
  }
  for (let i = 0; i < 7; i++) fs.add(box(4 + i, 0.4, 5, rib, -10 + i * 3.2, 6.8, -22 + i * 4));
  const breach = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.55, 6, 12, Math.PI), rib);
    ribMesh.position.set(0, 0, -8 + i * 4); ribMesh.rotation.y = Math.PI / 2;
    breach.add(ribMesh);
  }
  addPipeRun(breach, [[0, -3, -9], [1.5, -1, -2], [0, -3, 6]], 0.5, 0xb0563a);
  breach.position.set(-16.6, 0, 4);
  fs.add(breach);
  const turrets = [];
  const turretAt = (x, y, z) => {
    const t = new THREE.Group();
    const base = cyl(2.2, 2.6, 1.8, dark, 0, 0, 0);
    const b1 = cyl(0.32, 0.32, 8, rib, -0.8, 0.6, 3.4); b1.rotation.x = Math.PI / 2;
    const b2 = cyl(0.32, 0.32, 8, rib, 0.8, 0.6, 3.4); b2.rotation.x = Math.PI / 2;
    t.add(base, b1, b2); t.position.set(x, y, z);
    fs.add(t); turrets.push(t);
  };
  turretAt(0, 7.4, 26); turretAt(-10.5, 7.4, 2); turretAt(7, 12.6, -6); turretAt(-6, -7.4, 10); turretAt(6, -7.4, -18);
  const core = new THREE.Group();
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 14), glowMat(0xff5a2a, 3.4));
  const cageA = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 8, 24), rib);
  const cageB = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 8, 24), rib);
  cageB.rotation.x = Math.PI / 2;
  const coreGlow = glowSprite(0xff7a2a, 30, 0.8);
  core.add(coreBall, cageA, cageB, coreGlow);
  core.position.set(0, -2, -14);
  fs.add(core);
  const engines = new THREE.Group();
  for (const dx of [-9, 0, 9]) {
    const nozzle = cyl(2.6, 3.4, 5, dark, dx, 1, -52, 20); nozzle.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.35, 8, 20), dark);
    rim.position.set(dx, 1, -54.6);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 18), glowMat(0xff8a3a, 2.8));
    disc.position.set(dx, 1, -54.6); disc.rotation.y = Math.PI;
    engines.add(nozzle, rim, disc);
  }
  fs.add(engines);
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

export function buildFighter() {
  const f = new THREE.Group();
  const paint = std({ color: 0x8e2f22, roughness: 0.5, metalness: 0.5 });
  const dark = std({ color: 0x33262a, roughness: 0.55, metalness: 0.65 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 10), paint);
  body.rotation.x = Math.PI / 2; body.position.z = 1;
  const tail = box(1.8, 1.4, 3.4, dark, 0, 0, -2.6);
  const wingL = box(6.4, 0.22, 2.2, paint, -3.4, -0.2, -1.8);
  const wingR = box(6.4, 0.22, 2.2, paint, 3.4, -0.2, -1.8);
  const canL = box(2.2, 0.16, 1.1, paint, -1.9, -0.1, 2.2);
  const canR = box(2.2, 0.16, 1.1, paint, 1.9, -0.1, 2.2);
  f.add(canL, canR);
  const glow = glowSprite(0xff4d4d, 5.5, 0.85); glow.position.z = -4.6;
  const gunL = cyl(0.1, 0.1, 2.6, dark, -5.8, -0.2, 0.4); gunL.rotation.x = Math.PI / 2;
  const gunR = cyl(0.1, 0.1, 2.6, dark, 5.8, -0.2, 0.4); gunR.rotation.x = Math.PI / 2;
  f.add(body, tail, wingL, wingR, glow, gunL, gunR);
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
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), std({ color: 0xf2f5f8, roughness: 0.35, metalness: 0.2 }));
  helmet.position.y = 2.62;
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 18, 12, -0.95, 1.9, 1.05, 1.05),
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
  const legL = limb(0.38, 1.35, suit); legL.position.set(-0.3, 0.85, 0);
  const legR = limb(0.38, 1.35, suit); legR.position.set(0.3, 0.85, 0);
  const bootL = box(0.4, 0.22, 0.62, dark, -0.3, 0.12, 0.08);
  const bootR = box(0.4, 0.22, 0.62, dark, 0.3, 0.12, 0.08);
  bootL.position.set(0, -1.3, 0.08); legL.add(bootL);
  bootR.position.set(0, -1.3, 0.08); legR.add(bootR);
  a.add(armL, armR, legL, legR);
  a.userData = { armL, armR, legL, legR, jetGlowL, jetGlowR, visor };
  a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return a;
}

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
    if (i === 9) { block.position.multiplyScalar(1.03); block.rotation.z += 0.05; }
    seg.add(block);
    const rune = box(arcLen * 0.7, 3, 1.2, glowMat(0x37c8ff, 0.7));
    rune.position.set(Math.cos(a0) * (R - 18), Math.sin(a0) * (R - 18), 0);
    rune.rotation.z = a0 + Math.PI / 2;
    seg.add(rune);
    const node = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 8), glowMat(0xffc84d, 0.4));
    node.position.set(Math.cos(a0) * (R + 20), Math.sin(a0) * (R + 20), 0);
    const nub = cyl(2.2, 2.8, 8, darkMetal, Math.cos(a0) * (R + 14), Math.sin(a0) * (R + 14), 0);
    nub.rotation.z = a0 - Math.PI / 2;
    seg.add(node, nub);
    nodeLights.push(node);
    segments.push(seg);
    g.add(seg);
  }
  const gear = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const tooth = box(16, 12, 10, darkMetal, Math.cos(a) * (R - 42), Math.sin(a) * (R - 42), 0);
    tooth.rotation.z = a + Math.PI / 2;
    gear.add(tooth);
  }
  g.add(gear);
  addPipeRun(g, [[Math.cos(9 / SEGMENTS * Math.PI * 2) * R, Math.sin(9 / SEGMENTS * Math.PI * 2) * R, 6],
    [Math.cos(9.3 / SEGMENTS * Math.PI * 2) * (R - 40), Math.sin(9.3 / SEGMENTS * Math.PI * 2) * (R - 40), 10],
    [Math.cos(9.5 / SEGMENTS * Math.PI * 2) * (R - 95), Math.sin(9.5 / SEGMENTS * Math.PI * 2) * (R - 95), 4]], 1.1, 0x1c2836);
  const gateGlow = glowSprite(0x37c8ff, 260, 0.16);
  g.add(gateGlow);
  g.userData = { segments, nodeLights, gear, gateGlow };
  return g;
}

export function buildWreck() {
  const w = new THREE.Group();
  const hull = std({ map: hullTexture('FARWATCH', '#8fa4bb'), roughness: 0.6, metalness: 0.5 });
  const dark = std({ color: 0x39485c, roughness: 0.6, metalness: 0.6 });
  const main = cyl(9, 10, 62, hull, 0, 0, 0, 24); main.rotation.x = Math.PI / 2;
  const bridge = box(12, 8, 14, hull, 0, 4, 34);
  const engineBlock = box(16, 10, 12, dark, 0, 0, -34);
  w.add(main, bridge, engineBlock);
  const snapRing = new THREE.Mesh(new THREE.TorusGeometry(10.4, 0.8, 8, 24, Math.PI * 1.35), dark);
  snapRing.position.z = -6; snapRing.rotation.z = 0.7;
  const gash = box(7, 3.5, 0.5, std({ color: 0x1a1210, roughness: 0.9, metalness: 0.3, emissive: 0xff8a3a, emissiveIntensity: 0.35 }), 6.5, 5.5, 8);
  gash.rotation.z = 0.5; gash.rotation.y = 0.35;
  w.add(snapRing, gash);
  const cut = new THREE.Mesh(new THREE.CircleGeometry(9.6, 24), std({ color: 0x141c26, roughness: 0.9, metalness: 0.3, emissive: 0xff8a3a, emissiveIntensity: 0.45 }));
  cut.position.z = -40.2; cut.rotation.y = Math.PI;
  w.add(cut);
  for (let i = 0; i < 6; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.5, 6, 14, Math.PI), dark);
    ribMesh.position.z = -38 + i * 1.2; ribMesh.rotation.z = i * 0.4;
    w.add(ribMesh);
  }
  addPipeRun(w, [[6, -6, -20], [10, -8, -32], [7, -5, -44]], 0.6, 0x8a6a4a);
  addAntenna(w, 4, 8, 28, 12);
  const debris = new THREE.Group();
  const shardGeo = new THREE.ConeGeometry(3, 9, 4);
  for (let i = 0; i < 20; i++) {
    const isDoor = i % 4 === 0;
    const piece = isDoor ? box(5, 7, 0.5, dark) : (i % 5 === 3 ? box(8, 5, 0.6, hull) : new THREE.Mesh(shardGeo, hull));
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

export function buildPlanet({ kind, radius, seed = 7, clouds = false }) {
  const g = new THREE.Group();
  const surf = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 26), std({ map: planetSurfaceTexture(kind, seed), roughness: 0.85, metalness: 0.05 }));
  g.add(surf);
  if (kind === 'saturn') {
    const inner = radius * 1.35, outer = radius * 2.25;
    const ringGeo = new THREE.RingGeometry(inner, outer, 72, 1);
    const rp = ringGeo.attributes.position, ruv = ringGeo.attributes.uv, rv = new THREE.Vector3();
    for (let i = 0; i < rp.count; i++) { rv.fromBufferAttribute(rp, i); ruv.setXY(i, (rv.length() - inner) / (outer - inner), 1); }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: saturnRingTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2 + 0.32; ring.rotation.y = 0.15;
    g.add(ring);
  }
  const atmoColor = { terra: 0x4da6ff, ice: 0xd8c8a8, lava: 0xe8a83a, mist: 0x9fd4e8, crystal: 0x5a7aff, ember: 0xffa04d, scarred: 0xd8a06a, silent: 0x8a8f98, twin: 0x6fd8b0, jupiter: 0xd8b088, saturn: 0xe8d8a8 }[kind] || 0x4da6ff;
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

export function buildFragmentCanister() {
  const g = new THREE.Group();
  const body = box(2.2, 2.2, 2.2, std({ color: 0x2c3646, roughness: 0.4, metalness: 0.7 }));
  const core = box(1.2, 1.2, 1.2, glowMat(0xb78cff, 2.6), 0, 0, 0);
  const halo = glowSprite(0xb78cff, 8, 0.75);
  g.add(body, core, halo);
  g.userData = { core, halo };
  return g;
}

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

export function buildCrystalCluster(scale = 1) {
  const g = new THREE.Group();
  const mat = std({ color: 0x8a6adf, roughness: 0.15, metalness: 0.1, emissive: 0x7a4fd0, emissiveIntensity: 0.85, transparent: true, opacity: 0.94 });
  const shards = [];
  const defs = [[0, 0, 0, 7.5, 0], [-1.8, 0, 0.8, 4.6, 0.35], [1.7, 0, -0.6, 5.4, -0.3], [0.6, 0, 1.9, 3.4, 0.2]];
  for (const [x, y, z, hgt, tilt] of defs) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(1.05, hgt, 8), mat);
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
