import * as THREE from 'three';
import { PALETTE } from './config.js';
import { hullTexture, scarredHullTexture, stationTexture, stationEmissiveTexture, planetSurfaceTexture, saturnRingTexture, cloudTexture, glowTexture, suitTexture, deriveSurfaceMaps, rockTexture, accretionTexture, photonRingTexture } from './textures.js';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, uniform, uv, texture, positionWorld, cameraPosition, vec3, vec4, mix, float } from 'three/tsl';
const std = (opts) => new THREE.MeshStandardMaterial(opts);
const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.1 });
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 28) {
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
  const collar = cyl(0.34, 0.42, 0.5, std({ color: 0x5a6c82, roughness: 0.5, metalness: 0.7 }), 0, 0.25, 0);
  const cross = box(len * 0.36, 0.09, 0.09, std({ color: 0x9fb2c8, roughness: 0.5, metalness: 0.7 }), 0, len * 0.78, 0);
  const tip = glowSprite(0x37c8ff, 2.2, 0.7); tip.position.y = len;
  g.add(mast, collar, cross, tip); g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addGrille(parent, x, y, z, w = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) g.add(box(w, 0.2, 0.3, std({ color: 0x2c3e52, roughness: 0.6, metalness: 0.6 }), 0, i * 0.36, 0));
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function addPipeRun(parent, points, radius = 0.22, color = 0x8fa4bb) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 10), std({ color, roughness: 0.45, metalness: 0.7 }));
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
  const hullTex = hullTexture();
  const hull = std({ map: hullTex, ...deriveSurfaceMaps(hullTex, 0.5), roughness: 1, metalness: 0.55, envMapIntensity: 0.85 });
  const dark = std({ color: 0x33465e, roughness: 0.5, metalness: 0.7 });
  const glass = std({ color: 0x0e2233, roughness: 0.12, metalness: 0.9, emissive: 0x1c4d6e, emissiveIntensity: 0.7 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.5, 32), hull);
  nose.rotation.x = Math.PI / 2; nose.position.z = 8.2; nose.scale.y = 1; nose.scale.x = 0.82;
  const noseCollar = cyl(2.18, 2.3, 0.7, dark, 0, 0, 4.9, 40); noseCollar.rotation.x = Math.PI / 2;
  const mid = cyl(2.15, 2.3, 7, hull, 0, 0, 2.4, 40); mid.rotation.x = Math.PI / 2;
  const aft = cyl(2.5, 2.2, 5.5, hull, 0, 0, -3.4, 40); aft.rotation.x = Math.PI / 2;
  const aftCollar = cyl(2.52, 2.52, 0.55, dark, 0, 0, -1.1, 40); aftCollar.rotation.x = Math.PI / 2;
  const spine = box(1.1, 0.8, 12, dark, 0, 2.2, 0.5);
  const canopyFrame = box(1.95, 1.0, 3.7, dark, 0, 1.9, 5.15);
  const canopyCross = box(2.0, 0.28, 0.3, dark, 0, 2.42, 5.2);
  const canopy = box(1.7, 0.9, 3.4, glass, 0, 1.95, 5.2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  dome.position.set(0, 2.55, 0.6);
  const domeBase = cyl(0.95, 1.05, 0.35, dark, 0, 2.45, 0.6, 28);
  ship.add(nose, noseCollar, mid, aft, aftCollar, spine, canopyFrame, canopyCross, canopy, dome, domeBase);
  for (const sx of [-1, 1]) for (const zz of [6.8, -5.6]) ship.add(box(0.45, 0.45, 0.7, dark, sx * 2.35, 0.9, zz));
  for (const sx of [-1, 1]) {
    const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12), glass);
    sensor.position.set(sx * 1.9, -1.6, 3.4);
    ship.add(sensor);
    ship.add(box(0.9, 0.5, 1.6, dark, sx * 1.4, 2.35, -3.2));
    ship.add(box(0.6, 0.34, 1.1, dark, sx * 0.9, -2.3, -1.4));
  }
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
    const leadBar = cyl(0.14, 0.14, 4.6, dark, side * 7.9, -0.5, -0.72, 12); leadBar.rotation.z = Math.PI / 2; leadBar.rotation.y = side * -0.1;
    const ribBar1 = box(0.18, 0.4, 3.2, dark, side * 5.6, -0.28, -2.2); ribBar1.rotation.y = side * -0.06;
    const ribBar2 = box(0.18, 0.36, 2.8, dark, side * 8.9, -0.4, -2.55); ribBar2.rotation.y = side * -0.1;
    ship.add(root, midWing, slat, winglet, tip, leadBar, ribBar1, ribBar2);
    ship.add(box(1.7, 0.55, 2.3, dark, side * 3.2, 0.05, -2.6));
    ship.add(box(1.1, 0.4, 1.5, dark, side * 4.6, 0.42, -3.1));
    const tank = cyl(0.55, 0.55, 2.6, dark, side * 5.1, 0.1, -1.2, 24); tank.rotation.x = Math.PI / 2;
    const tankCapA = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 12), dark); tankCapA.position.set(side * 5.1, 0.1, 0.1);
    const tankCapB = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 12), dark); tankCapB.position.set(side * 5.1, 0.1, -2.5);
    ship.add(tank, tankCapA, tankCapB);
    const cannon = cyl(0.16, 0.2, 3.4, dark, side * 8.6, -0.55, 0.4); cannon.rotation.x = Math.PI / 2;
    const cannonShroud = cyl(0.3, 0.36, 1.1, dark, side * 8.6, -0.55, -0.7, 16); cannonShroud.rotation.x = Math.PI / 2;
    ship.add(cannon, cannonShroud);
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
    const nozzle = cyl(1.05, 1.3, 1.8, dark, side * 1.55, 0, -6.6, 40); nozzle.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.16, 12, 40), dark);
    rim.position.set(side * 1.55, 0, -7.5);
    const innerBell = cyl(0.55, 0.9, 1.1, dark, side * 1.55, 0, -7.0, 32); innerBell.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), glowMat(PALETTE.thrustBlue, 3.2));
    disc.position.set(side * 1.55, 0, -7.45); disc.rotation.y = Math.PI;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.05, 11, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x2f6fe8, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.rotation.x = -Math.PI / 2; flame.position.set(side * 1.55, 0, -13);
    const mid = new THREE.Mesh(new THREE.ConeGeometry(0.72, 8.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x6fb7ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mid.rotation.x = -Math.PI / 2; mid.position.set(side * 1.55, 0, -11.6);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.46, 6.5, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    core.rotation.x = -Math.PI / 2; core.position.set(side * 1.55, 0, -10.6);
    const diamondMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const diamonds = [];
    for (let di = 0; di < 3; di++) {
      const dm = new THREE.Mesh(new THREE.CircleGeometry(0.36 - di * 0.08, 20), diamondMat);
      dm.position.set(side * 1.55, 0, -8.4 - di * 1.2); dm.rotation.y = Math.PI;
      ship.add(dm); diamonds.push(dm);
    }
    const halo = glowSprite(0x2f7bff, 5.5, 0.6); halo.position.set(side * 1.55, 0, -8);
    ship.add(nozzle, rim, innerBell, disc, flame, mid, core, halo);
    engines.push({ flame, mid, core, diamonds, diamondMat, halo, disc });
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(10.5, 40, 26),
    new THREE.MeshBasicMaterial({ color: 0x37c8ff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shield.visible = false;
  ship.add(shield);
  ship.userData = { engines, shield, canopy };
  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return ship;
}
function buildRingStation({ ringRadius, ringTube, towerHeight, spires = 0, seed = 23, name = '' }) {
  const st = new THREE.Group();
  const stationTex = stationTexture(seed);
  const ringMat = std({ map: stationTex, ...deriveSurfaceMaps(stationTex, 0.45), emissive: 0xffc37a, emissiveMap: stationEmissiveTexture(seed), emissiveIntensity: 0.85, roughness: 1, metalness: 0.6, envMapIntensity: 0.7 });
  const frame = std({ color: 0x8b9db2, roughness: 0.45, metalness: 0.75 });
  const dark = std({ color: 0x3a4c63, roughness: 0.55, metalness: 0.7 });
  const rings = [];
  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, ringTube, 24, 120), ringMat);
  mainRing.rotation.x = Math.PI / 2;
  st.add(mainRing); rings.push(mainRing);
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, ringTube * 0.32, 10, 120), frame);
  trimRing.rotation.x = Math.PI / 2; trimRing.position.y = ringTube * 0.92;
  st.add(trimRing);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.62, ringTube * 0.55, 20, 96), ringMat);
  innerRing.rotation.x = Math.PI / 2; innerRing.position.y = ringTube * 1.4;
  st.add(innerRing); rings.push(innerRing);
  const tower = cyl(ringTube * 0.8, ringTube * 1.15, towerHeight, frame, 0, towerHeight / 2, 0, 40);
  const towerCollar = cyl(ringTube * 1.3, ringTube * 1.5, ringTube * 0.5, dark, 0, ringTube * 0.25, 0, 40);
  const towerBand = cyl(ringTube * 0.86, ringTube * 0.86, ringTube * 0.35, dark, 0, towerHeight * 0.55, 0, 40);
  st.add(towerCollar, towerBand);
  const towerTop = new THREE.Mesh(new THREE.SphereGeometry(ringTube * 0.95, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xa8c4de, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.75 }));
  towerTop.position.y = towerHeight;
  st.add(tower, towerTop);
  const beaconLight = glowSprite(0xffd98a, ringTube * 3.2, 0.8); beaconLight.position.y = towerHeight + ringTube;
  st.add(beaconLight);
  for (let i = 0; i < spires; i++) {
    const a = (i / spires) * Math.PI * 2 + 0.4;
    const sx = Math.cos(a) * ringRadius * 0.8, sz = Math.sin(a) * ringRadius * 0.8;
    const spireH = towerHeight * (0.4 + (i % 3) * 0.12);
    const spire = cyl(1.5, 3.4, spireH, frame, sx, towerHeight * 0.22, sz, 20);
    const spireCap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.2, 20), dark);
    spireCap.position.set(sx, towerHeight * 0.22 + spireH / 2 + 1.6, sz);
    const lamp = glowSprite(0x37c8ff, 5, 0.7); lamp.position.set(sx, towerHeight * (0.45 + (i % 3) * 0.12), sz);
    st.add(spire, spireCap, lamp);
  }
  const hub = cyl(ringTube * 1.05, ringTube * 1.05, ringTube * 0.8, dark, 0, 0, 0, 36);
  st.add(hub);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const spoke = box(ringRadius * 0.92, ringTube * 0.3, ringTube * 0.3, dark, Math.cos(a) * ringRadius * 0.46, 0, Math.sin(a) * ringRadius * 0.46);
    spoke.rotation.y = -a;
    const spokeTrim = box(ringRadius * 0.92, ringTube * 0.12, ringTube * 0.44, frame, Math.cos(a) * ringRadius * 0.46, ringTube * 0.2, Math.sin(a) * ringRadius * 0.46);
    spokeTrim.rotation.y = -a;
    st.add(spoke, spokeTrim);
  }
  const dockArm = box(ringTube * 0.7, ringTube * 0.7, ringRadius * 0.34, frame, 0, 0, ringRadius + ringRadius * 0.15);
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(ringTube * 0.62, ringTube * 0.14, 10, 28), dark);
  dockRing.position.set(0, 0, ringRadius + ringRadius * 0.32);
  st.add(dockArm, dockRing);
  for (let i = 0; i < 3; i++) st.add(box(ringTube * 0.2, ringTube * 0.2, ringTube * 0.2, glowMat(0x9fe8b0, 1.8), 0, ringTube * 0.5, ringRadius + ringRadius * (0.06 + i * 0.11)));
  addLightStrip(st, 0, ringTube * 0.5, ringRadius + ringRadius * 0.3, ringTube * 0.8, PALETTE.unionGold);
  const crateGeo = new THREE.BoxGeometry(ringTube * 0.55, ringTube * 0.55, ringTube * 0.55);
  const crates = new THREE.InstancedMesh(crateGeo, dark, 44);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (ringRadius + ringTube * 0.9), (i % 3 - 1) * ringTube * 0.4, Math.sin(a) * (ringRadius + ringTube * 0.9));
    dummy.rotation.y = a + i;
    dummy.updateMatrix();
    crates.setMatrixAt(i, dummy.matrix);
  }
  st.add(crates);
  for (let i = 0; i < 8; i++) addAntenna(st, Math.cos(i * 1.7) * ringRadius * 0.5, ringTube, Math.sin(i * 1.7) * ringRadius * 0.5, 7 + i);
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
    const sNose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 14), shuttleMat);
    sNose.rotation.z = -Math.PI / 2; sNose.position.x = 4.8;
    const sFin = box(0.24, 1.8, 1.6, shuttleMat, -3.2, 0.9, 0);
    const sGlow = box(0.3, 0.7, 1.4, glowMat(0x37c8ff, 2.2), -3.6, 0, 0);
    s.add(sNose, sFin, sGlow);
    s.userData.orbit = { r: 250 + (i % 3) * 26, h: -24 + i * 9, speed: 0.05 + i * 0.008, phase: i * 1.1 };
    shuttles.add(s);
  }
  hq.add(shuttles);
  hq.userData.shuttles = shuttles;
  return hq;
}
export function buildFlagship() {
  const fs = new THREE.Group();
  const scarTex = scarredHullTexture();
  const scar = std({ map: scarTex, ...deriveSurfaceMaps(scarTex, 0.65), roughness: 1, metalness: 0.45, envMapIntensity: 0.7 });
  const dark = std({ color: 0x2e2226, roughness: 0.6, metalness: 0.6 });
  const rib = std({ color: 0x6e5a4a, roughness: 0.5, metalness: 0.8 });
  const hullMain = box(26, 13, 74, scar, 0, 0, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(9.5, 26, 20), scar);
  bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 6; bow.position.z = 49; bow.scale.set(1.35, 1, 0.72);
  const stern = box(30, 16, 16, dark, 0, 1, -42);
  fs.add(hullMain, bow, stern);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const bevel = box(1.6, 1.6, 70, dark, sx * 12.6, sy * 6.1, 0);
    bevel.rotation.x = 0; bevel.rotation.z = sx * sy * Math.PI / 4;
    fs.add(bevel);
  }
  fs.add(box(10, 7, 20, scar, -8, 9, -6));
  fs.add(box(6, 4, 12, dark, 9, 8.5, 14));
  fs.add(box(16, 5, 44, scar, 0, 9, -2));
  fs.add(box(3.2, 6, 52, dark, -14.6, -0.5, -2));
  fs.add(box(3.2, 6, 52, dark, 14.6, -0.5, -2));
  fs.add(box(4, 6, 30, dark, 0, -9.5, 6));
  fs.add(box(7, 3, 14, dark, -5, 13.2, 8));
  fs.add(box(5, 2.2, 9, rib, 6, 12.8, -14));
  fs.add(box(9, 1.6, 18, dark, 0, -7.6, -24));
  const winWarm = glowMat(0xffc37a, 1.7);
  const winCyan = glowMat(0x9fe8ff, 1.5);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 13; i++) fs.add(box(0.18, 0.55, 1.15, i % 3 === 2 ? winCyan : winWarm, sx * 13.12, 2.4, -36 + i * 6));
    for (let i = 0; i < 13; i++) fs.add(box(0.18, 0.45, 0.9, i % 4 === 3 ? winCyan : winWarm, sx * 13.12, -1.6, -36 + i * 6));
    for (let i = 0; i < 8; i++) fs.add(box(0.18, 0.5, 1.0, winWarm, sx * 8.12, 10.2, -19 + i * 5.4));
    addLightStrip(fs, sx * 16.3, -3.4, -2, 30, 0xff5a2a).rotation.y = Math.PI / 2;
  }
  for (let i = 0; i < 12; i++) fs.add(box(4 + i * 0.6, 0.4, 5, rib, -10 + i * 1.85, 6.8, -22 + i * 2.3));
  const breach = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.55, 10, 20, Math.PI), rib);
    ribMesh.position.set(0, 0, -8 + i * 2); ribMesh.rotation.y = Math.PI / 2;
    breach.add(ribMesh);
  }
  addPipeRun(breach, [[0, -3, -9], [1.5, -1, -2], [0, -3, 6]], 0.5, 0xb0563a);
  breach.position.set(-16.6, 0, 4);
  fs.add(breach);
  const turrets = [];
  const turretAt = (x, y, z) => {
    const t = new THREE.Group();
    const base = cyl(2.2, 2.6, 1.8, dark, 0, 0, 0, 24);
    const housing = box(3.4, 1.5, 3.2, dark, 0, 1.2, 0.6);
    const b1 = cyl(0.32, 0.32, 8, rib, -0.8, 0.6, 3.4); b1.rotation.x = Math.PI / 2;
    const b2 = cyl(0.32, 0.32, 8, rib, 0.8, 0.6, 3.4); b2.rotation.x = Math.PI / 2;
    const m1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), rib); m1.position.set(-0.8, 0.6, 7.2);
    const m2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), rib); m2.position.set(0.8, 0.6, 7.2);
    t.add(base, housing, b1, b2, m1, m2); t.position.set(x, y, z);
    fs.add(t); turrets.push(t);
  };
  turretAt(0, 7.4, 26); turretAt(-10.5, 7.4, 2); turretAt(7, 12.6, -6); turretAt(-6, -7.4, 10); turretAt(6, -7.4, -18);
  const core = new THREE.Group();
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(4.6, 32, 22), glowMat(0xff5a2a, 3.4));
  const cageA = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 12, 40), rib);
  const cageB = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.5, 12, 40), rib);
  cageB.rotation.x = Math.PI / 2;
  const coreGlow = glowSprite(0xff7a2a, 30, 0.8);
  core.add(coreBall, cageA, cageB, coreGlow);
  core.position.set(0, -2, -14);
  fs.add(core);
  const engines = new THREE.Group();
  for (const dx of [-9, 0, 9]) {
    const nozzle = cyl(2.6, 3.4, 5, dark, dx, 1, -52, 36); nozzle.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.35, 12, 36), dark);
    rim.position.set(dx, 1, -54.6);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), glowMat(0xff8a3a, 2.8));
    disc.position.set(dx, 1, -54.6); disc.rotation.y = Math.PI;
    engines.add(nozzle, rim, disc);
  }
  fs.add(engines);
  const comms = new THREE.Group();
  const mast = cyl(0.4, 0.6, 16, rib, 0, 8, 0, 16);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 3), rib);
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
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 20), paint);
  body.rotation.x = Math.PI / 2; body.position.z = 1;
  const spineF = cyl(0.85, 1.1, 4.6, paint, 0, 0.1, -1.2, 20); spineF.rotation.x = Math.PI / 2;
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark);
  cockpit.position.set(0, 0.55, 0.9); cockpit.scale.set(0.8, 0.75, 1.6);
  const tail = box(1.8, 1.4, 3.4, dark, 0, 0, -2.6);
  const finTop = box(0.18, 1.5, 1.8, paint, 0, 1.2, -3.1);
  const nozzleF = cyl(0.55, 0.8, 0.9, dark, 0, 0, -4.4, 20); nozzleF.rotation.x = Math.PI / 2;
  const wingL = box(6.4, 0.22, 2.2, paint, -3.4, -0.2, -1.8);
  const wingR = box(6.4, 0.22, 2.2, paint, 3.4, -0.2, -1.8);
  const podL = cyl(0.34, 0.34, 2.4, dark, -6.4, -0.2, -1.8, 14); podL.rotation.x = Math.PI / 2;
  const podR = cyl(0.34, 0.34, 2.4, dark, 6.4, -0.2, -1.8, 14); podR.rotation.x = Math.PI / 2;
  const canL = box(2.2, 0.16, 1.1, paint, -1.9, -0.1, 2.2);
  const canR = box(2.2, 0.16, 1.1, paint, 1.9, -0.1, 2.2);
  f.add(canL, canR);
  const glow = glowSprite(0xff4d4d, 5.5, 0.85); glow.position.z = -4.6;
  const gunL = cyl(0.1, 0.1, 2.6, dark, -5.8, -0.2, 0.4); gunL.rotation.x = Math.PI / 2;
  const gunR = cyl(0.1, 0.1, 2.6, dark, 5.8, -0.2, 0.4); gunR.rotation.x = Math.PI / 2;
  f.add(body, spineF, cockpit, tail, finTop, nozzleF, wingL, wingR, podL, podR, glow, gunL, gunR);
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
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 18), std({ color: 0xf2f5f8, roughness: 0.35, metalness: 0.2 }));
  helmet.position.y = 2.62;
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 32, 20, -0.95, 1.9, 1.05, 1.05),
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
  for (const arm of [armL, armR]) {
    arm.add(box(0.34, 0.3, 0.34, dark, 0, -0.62, 0));
    arm.add(box(0.26, 0.34, 0.28, dark, 0, -1.32, 0.02));
    arm.add(box(0.32, 0.14, 0.32, metal, 0, -0.18, 0));
  }
  const legL = limb(0.38, 1.35, suit); legL.position.set(-0.3, 0.85, 0);
  const legR = limb(0.38, 1.35, suit); legR.position.set(0.3, 0.85, 0);
  for (const leg of [legL, legR]) {
    leg.add(box(0.42, 0.3, 0.2, dark, 0, -0.62, 0.14));
    leg.add(box(0.4, 0.5, 0.4, dark, 0, -1.05, -0.02));
  }
  const packValve = cyl(0.09, 0.09, 0.3, metal, 0.3, 2.42, -0.6, 12);
  const packLight = box(0.18, 0.12, 0.06, glowMat(0x9fe8b0, 2.0), -0.25, 2.1, -0.83);
  a.add(packValve, packLight);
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
    const inset = box(arcLen * 0.6, 26, 24.5, darkMetal);
    inset.position.set(Math.cos(a0) * R, Math.sin(a0) * R, 0);
    inset.rotation.z = a0 + Math.PI / 2;
    seg.add(inset);
    for (const rz of [-13.5, 13.5]) {
      const ribG = box(arcLen * 0.84, 4.5, 1.6, darkMetal);
      ribG.position.set(Math.cos(a0) * R, Math.sin(a0) * R, rz);
      ribG.rotation.z = a0 + Math.PI / 2;
      seg.add(ribG);
    }
    const rune = box(arcLen * 0.7, 3, 1.2, glowMat(0x37c8ff, 0.7));
    rune.position.set(Math.cos(a0) * (R - 18), Math.sin(a0) * (R - 18), 0);
    rune.rotation.z = a0 + Math.PI / 2;
    seg.add(rune);
    const runeB = box(arcLen * 0.45, 2, 1.2, glowMat(0xffc84d, 0.55));
    runeB.position.set(Math.cos(a0) * (R + 17), Math.sin(a0) * (R + 17), 0);
    runeB.rotation.z = a0 + Math.PI / 2;
    seg.add(runeB);
    const node = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 14), glowMat(0xffc84d, 0.4));
    node.position.set(Math.cos(a0) * (R + 20), Math.sin(a0) * (R + 20), 0);
    const nub = cyl(2.2, 2.8, 8, darkMetal, Math.cos(a0) * (R + 14), Math.sin(a0) * (R + 14), 0);
    nub.rotation.z = a0 - Math.PI / 2;
    seg.add(node, nub);
    nodeLights.push(node);
    segments.push(seg);
    g.add(seg);
  }
  const gear = new THREE.Group();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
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
  const wreckTex = hullTexture('FARWATCH', '#8fa4bb');
  const hull = std({ map: wreckTex, ...deriveSurfaceMaps(wreckTex, 0.6), roughness: 1, metalness: 0.5, envMapIntensity: 0.6 });
  const dark = std({ color: 0x39485c, roughness: 0.6, metalness: 0.6 });
  const main = cyl(9, 10, 62, hull, 0, 0, 0, 48); main.rotation.x = Math.PI / 2;
  const bridge = box(12, 8, 14, hull, 0, 4, 34);
  const bridgeRoof = box(9, 2.2, 10, dark, 0, 9, 34);
  const engineBlock = box(16, 10, 12, dark, 0, 0, -34);
  w.add(main, bridge, bridgeRoof, engineBlock);
  for (let i = 0; i < 4; i++) w.add(box(1.1, 6.5, 0.5, dark, -6 + i * 4, 0, -28.2));
  const hullBandA = new THREE.Mesh(new THREE.TorusGeometry(9.7, 0.45, 10, 40), dark); hullBandA.position.z = 16;
  const hullBandB = new THREE.Mesh(new THREE.TorusGeometry(10.1, 0.45, 10, 40), dark); hullBandB.position.z = -18;
  w.add(hullBandA, hullBandB);
  const snapRing = new THREE.Mesh(new THREE.TorusGeometry(10.4, 0.8, 12, 40, Math.PI * 1.35), dark);
  snapRing.position.z = -6; snapRing.rotation.z = 0.7;
  const gash = box(7, 3.5, 0.5, std({ color: 0x1a1210, roughness: 0.9, metalness: 0.3, emissive: 0xff8a3a, emissiveIntensity: 0.35 }), 6.5, 5.5, 8);
  gash.rotation.z = 0.5; gash.rotation.y = 0.35;
  w.add(snapRing, gash);
  const cut = new THREE.Mesh(new THREE.CircleGeometry(9.6, 40), std({ color: 0x141c26, roughness: 0.9, metalness: 0.3, emissive: 0xff8a3a, emissiveIntensity: 0.45 }));
  cut.position.z = -40.2; cut.rotation.y = Math.PI;
  w.add(cut);
  for (let i = 0; i < 12; i++) {
    const ribMesh = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.5, 10, 24, Math.PI), dark);
    ribMesh.position.z = -38 + i * 0.6; ribMesh.rotation.z = i * 0.4;
    w.add(ribMesh);
  }
  addPipeRun(w, [[6, -6, -20], [10, -8, -32], [7, -5, -44]], 0.6, 0x8a6a4a);
  addAntenna(w, 4, 8, 28, 12);
  const debris = new THREE.Group();
  const shardGeo = new THREE.ConeGeometry(3, 9, 8);
  for (let i = 0; i < 32; i++) {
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
  const body = cyl(1.6, 2.0, 6, std({ color: 0x9fb2c8, roughness: 0.45, metalness: 0.7 }), 0, 0, 0, 24);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.28, 10, 28), std({ color: 0x5a6c82, roughness: 0.5, metalness: 0.7 }));
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = -2.6;
  const dish = new THREE.Mesh(new THREE.SphereGeometry(3.4, 22, 12, 0, Math.PI * 2, 0, Math.PI / 3), std({ color: 0xc8d6e4, roughness: 0.3, metalness: 0.7 }));
  dish.position.y = 4.4; dish.rotation.x = -Math.PI / 3;
  const panelL = box(3.4, 0.12, 1.8, std({ color: 0x27435f, roughness: 0.35, metalness: 0.6 }), -3.1, 0.8, 0); panelL.rotation.z = 0.35;
  const panelR = box(3.4, 0.12, 1.8, std({ color: 0x27435f, roughness: 0.35, metalness: 0.6 }), 3.1, 0.8, 0); panelR.rotation.z = -0.35;
  const lamp = glowSprite(0xffc84d, 9, 0.9); lamp.position.y = 7.5;
  const can = box(1.6, 2.2, 1.6, glowMat(0xb78cff, 1.8), 2.4, -1, 0);
  b.add(body, baseRing, dish, panelL, panelR, lamp, can);
  b.userData = { lamp };
  return b;
}
export function buildEscapePod() {
  const p = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(3.2, 5, 10, 20), std({ color: 0xd8c9a8, roughness: 0.55, metalness: 0.4 }));
  const band = cyl(3.25, 3.25, 1.1, glowMat(0x9fe8b0, 1.8), 0, 1.4, 0, 36);
  const base = cyl(3.6, 2.8, 1.6, std({ color: 0x4a4238, roughness: 0.6, metalness: 0.5 }), 0, -5, 0, 28);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const port = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18), glowMat(0x9fe8ff, 1.6));
    port.position.set(Math.cos(a) * 3.22, 2.9, Math.sin(a) * 3.22);
    port.lookAt(Math.cos(a) * 8, 2.9, Math.sin(a) * 8);
    p.add(port);
    const fin = box(0.18, 2.2, 1.3, std({ color: 0x4a4238, roughness: 0.6, metalness: 0.5 }), Math.cos(a) * 3.1, -3.4, Math.sin(a) * 3.1);
    fin.rotation.y = -a + Math.PI / 2;
    p.add(fin);
  }
  const lamp = glowSprite(0x9fe8b0, 8, 0.7); lamp.position.y = 6.4;
  p.add(body, band, base, lamp);
  p.userData = { lamp };
  return p;
}
export function buildPlanet({ kind, radius, seed = 7, clouds = false }) {
  const g = new THREE.Group();
  const surf = new THREE.Mesh(new THREE.SphereGeometry(radius, 56, 36), std({ map: planetSurfaceTexture(kind, seed), roughness: 0.85, metalness: 0.05 }));
  g.add(surf);
  if (kind === 'saturn') {
    const inner = radius * 1.35, outer = radius * 2.25;
    const ringGeo = new THREE.RingGeometry(inner, outer, 144, 2);
    const rp = ringGeo.attributes.position, ruv = ringGeo.attributes.uv, rv = new THREE.Vector3();
    for (let i = 0; i < rp.count; i++) { rv.fromBufferAttribute(rp, i); ruv.setXY(i, (rv.length() - inner) / (outer - inner), 1); }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: saturnRingTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2 + 0.32; ring.rotation.y = 0.15;
    g.add(ring);
  }
  const atmoColor = { terra: 0x4da6ff, ice: 0xd8c8a8, lava: 0xe8a83a, mist: 0x9fd4e8, crystal: 0x5a7aff, ember: 0xffa04d, scarred: 0xd8a06a, silent: 0x8a8f98, twin: 0x6fd8b0, jupiter: 0xd8b088, saturn: 0xe8d8a8 }[kind] || 0x4da6ff;
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 56, 36),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: atmoColor, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
  g.add(atmo);
  if (clouds) {
    const cloudLayer = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.02, 48, 30),
      new THREE.MeshStandardMaterial({ map: cloudTexture(seed + 5), transparent: true, roughness: 1, metalness: 0, depthWrite: false }));
    g.add(cloudLayer);
    g.userData.cloudLayer = cloudLayer;
  }
  g.userData.surfaceMesh = surf;
  return g;
}
function displacedRockGeo(seed) {
  const geo = new THREE.IcosahedronGeometry(9, 1);
  const posAttr = geo.attributes.position;
  const v = new THREE.Vector3();
  const craters = [];
  let cs = seed * 7919 + 13;
  const crnd = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Vector3(crnd() * 2 - 1, crnd() * 2 - 1, crnd() * 2 - 1).normalize();
    craters.push({ dir: d, size: 0.35 + crnd() * 0.4, depth: 0.10 + crnd() * 0.09 });
  }
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const n = v.clone().normalize();
    let d = 1
      + 0.15 * Math.sin(n.x * 3.1 + seed * 1.3) * Math.sin(n.y * 2.7 + seed * 2.1)
      + 0.11 * Math.sin(n.z * 3.9 + seed * 0.7) * Math.sin(n.x * 2.3 + seed * 3.7)
      + 0.07 * Math.sin(n.y * 6.1 + seed * 5.3) * Math.sin(n.z * 5.2 + seed * 1.9);
    for (const c of craters) {
      const ang = n.angleTo(c.dir);
      d -= c.depth * Math.exp(-(ang * ang) / (c.size * c.size));
    }
    v.copy(n).multiplyScalar(9 * d);
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildAsteroidBelt(count = 420) {
  const group = new THREE.Group();
  const rockTex = rockTexture();
  const mat = std({ map: rockTex, ...deriveSurfaceMaps(rockTex, 0.85), color: 0xd8d2c8, roughness: 1, metalness: 0.05 });
  const variants = [];
  for (let k = 0; k < 5; k++) variants.push(displacedRockGeo(k + 1));
  const dummy = new THREE.Object3D();
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rocks = [];
  const byVariant = variants.map(() => []);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 260 + rnd() * 1250;
    const pos = new THREE.Vector3(Math.cos(a) * r, (rnd() - 0.5) * 320, Math.sin(a) * r);
    const scale = 0.4 + rnd() * 2.1;
    const rot = new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3);
    const spin = (rnd() - 0.5) * 0.05;
    const variant = Math.floor(rnd() * 5);
    const scaleV = new THREE.Vector3(
      scale * (0.72 + rnd() * 0.62), scale * (0.62 + rnd() * 0.55), scale * (0.78 + rnd() * 0.66));
    const axis = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    const speed = spin * (0.7 + rnd() * 1.6) + (rnd() - 0.5) * 0.03;
    const tb = 0.68 + rnd() * 0.5;
    tint.setRGB(tb * (0.9 + rnd() * 0.2), tb * (0.85 + rnd() * 0.16), tb * (0.76 + rnd() * 0.16));
    const rock = { pos, scale: scaleV, quat: new THREE.Quaternion().setFromEuler(rot), axis, speed, angle: rnd() * Math.PI * 2, tint: tint.clone() };
    rocks.push(rock);
    byVariant[variant].push(rock);
  }
  const meshes = [];
  byVariant.forEach((list, vi) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(variants[vi], mat, list.length);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    list.forEach((rock, j) => {
      dummy.position.copy(rock.pos);
      dummy.quaternion.copy(rock.quat);
      dummy.scale.copy(rock.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(j, dummy.matrix);
      inst.setColorAt(j, rock.tint);
    });
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.userData.list = list;
    group.add(inst);
    meshes.push(inst);
  });
  group.userData = { rocks, dummy, meshes };
  return group;
}

export function buildBlackHole() {
  const g = new THREE.Group();
  const R = 85;
  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(R, 40, 28),
    new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
  );
  const uCenter = uniform(new THREE.Vector3());
  const uAxis = uniform(new THREE.Vector3(0, 1, 0));
  const diskTex = accretionTexture();
  const diskMat = new MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  diskMat.colorNode = Fn(() => {
    const base = texture(diskTex, uv());
    const rel = positionWorld.sub(uCenter);
    const tang = uAxis.cross(rel).normalize();
    const viewDir = cameraPosition.sub(positionWorld).normalize();
    const dop = tang.dot(viewDir);
    const boost = float(1).add(dop.mul(1.25));
    const tint = mix(vec3(1.3, 0.6, 0.4), vec3(0.7, 0.85, 1.3), dop.mul(0.5).add(0.5));
    return vec4(base.rgb.mul(boost).mul(tint).mul(2.1), base.a);
  })();
  const spinner = new THREE.Group();
  spinner.rotation.x = -Math.PI / 2;
  const disk = new THREE.Mesh(new THREE.RingGeometry(R * 1.5, R * 4.2, 160, 1), diskMat);
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(R * 1.31, 2.6, 10, 96),
    new THREE.MeshBasicMaterial({ color: 0xffe9c4, fog: false })
  );
  spinner.add(disk, torus);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: photonRingTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sprite.scale.setScalar(R * 3.3);
  g.add(horizon, spinner, sprite);
  g.rotation.set(0.34, 0, 0.4);
  uAxis.value.set(0, 1, 0).applyQuaternion(g.quaternion);
  g.userData = { disk, sprite, uCenter, radius: R };
  return g;
}

export function buildFreighter(livery = 'HAULER', tint = '#37c8ff', seed = 5) {
  const g = new THREE.Group();
  const tex = hullTexture(livery, tint);
  const hullMat = std({ map: tex, ...deriveSurfaceMaps(tex, 0.5), roughness: 1, metalness: 0.62, envMapIntensity: 0.8 });
  const darkMat = std({ color: 0x2c3646, roughness: 0.55, metalness: 0.7 });
  const frameMat = std({ color: 0x8fa4bb, roughness: 0.42, metalness: 0.78 });
  let fs = seed * 331 + 7;
  const frnd = () => { fs = (fs * 1664525 + 1013904223) >>> 0; return fs / 4294967296; };
  g.add(box(7.5, 4.6, 36, hullMat, 0, 0, 1));
  g.add(box(6.2, 3.4, 8, hullMat, 0, 0.4, 20.5));
  const nose = cyl(0.6, 3.1, 5, darkMat, 0, 0.4, 26.5, 20); nose.rotation.x = Math.PI / 2; g.add(nose);
  const bridge = box(5.4, 3.2, 5, darkMat, 0, 3.6, 16);
  const winMat = glowMat(0xbfe8ff, 1.6);
  for (let i = 0; i < 5; i++) g.add(box(0.72, 0.5, 0.2, winMat, -1.9 + i * 0.95, 4.1, 18.55));
  g.add(bridge);
  addGrille(g, 0, -2.5, 6, 5); addGrille(g, 0, -2.5, -4, 5);
  const cargoCols = [0x9a5b3c, 0x4d6b8a, 0x6b7d4f, 0x8a4d5e, 0x707a88, 0x77683c];
  for (let sIdx = 0; sIdx < 3; sIdx++) {
    for (let cIdx = 0; cIdx < 2; cIdx++) {
      const cm = std({ color: cargoCols[(sIdx * 2 + cIdx + seed) % 6], roughness: 0.8, metalness: 0.35 });
      const pod = box(5.6, 3.1, 6.4, cm, 0, 4.4 + (frnd() > 0.6 ? 3.2 : 0), 6 - sIdx * 8.5 + cIdx * 0.2);
      g.add(pod);
      g.add(box(5.8, 0.35, 6.6, frameMat, 0, pod.position.y - 1.7, pod.position.z));
    }
  }
  addPipeRun(g, [[-4.1, 1.8, 14], [-4.1, 1.8, -12]], 0.2);
  addPipeRun(g, [[4.1, 1.8, 14], [4.1, 1.8, -12]], 0.2);
  const block = box(8.6, 5.6, 6, darkMat, 0, 0, -19); g.add(block);
  const engineGlow = glowSprite(0x37c8ff, 13, 0.6); engineGlow.position.set(0, 0, -24.5); g.add(engineGlow);
  for (const ex of [-2.6, 0, 2.6]) {
    const noz = cyl(1.15, 1.6, 3.4, frameMat, ex, 0, -23, 18); noz.rotation.x = Math.PI / 2; g.add(noz);
    const disc = cyl(1.05, 1.05, 0.3, glowMat(0x9fdcff, 3), ex, 0, -24.4, 18); disc.rotation.x = Math.PI / 2; g.add(disc);
  }
  addAntenna(g, 2.6, 5.2, 15, 7);
  const navL = glowSprite(0xff4d4d, 3.4, 0.8); navL.position.set(-4.6, 0.5, 8); g.add(navL);
  const navR = glowSprite(0x51ff7a, 3.4, 0.8); navR.position.set(4.6, 0.5, 8); g.add(navR);
  const strobe = glowSprite(0xffffff, 4.2, 0.1); strobe.position.set(0, 6.4, -6); g.add(strobe);
  g.userData = { strobe, engineGlow };
  return g;
}

export function buildShuttleCraft(livery = 'FERRY', tint = '#ffc37a') {
  const g = new THREE.Group();
  const tex = hullTexture(livery, tint);
  const hullMat = std({ map: tex, ...deriveSurfaceMaps(tex, 0.45), roughness: 1, metalness: 0.6, envMapIntensity: 0.85 });
  const darkMat = std({ color: 0x232d3d, roughness: 0.3, metalness: 0.75 });
  const fus = cyl(1.7, 2.3, 13, hullMat, 0, 0, 0, 22); fus.rotation.x = Math.PI / 2; g.add(fus);
  const nose = cyl(0.25, 1.7, 4.6, hullMat, 0, 0.1, 8.8, 22); nose.rotation.x = Math.PI / 2; g.add(nose);
  g.add(box(2.6, 0.9, 3.4, darkMat, 0, 1.35, 5.6));
  for (const side of [-1, 1]) {
    const wing = box(6.4, 0.28, 3.6, hullMat, side * 4.4, -0.5, -2.4);
    wing.rotation.z = side * -0.14; wing.rotation.y = side * 0.35; g.add(wing);
    g.add(box(0.5, 1.5, 2, darkMat, side * 7.2, 0.1, -3.6));
    const tip = glowSprite(side < 0 ? 0xff4d4d : 0x51ff7a, 2.4, 0.8); tip.position.set(side * 7.5, 0.2, -3.4); g.add(tip);
  }
  const fin = box(0.3, 2.6, 2.8, hullMat, 0, 1.7, -5.6); fin.rotation.x = -0.25; g.add(fin);
  const engineGlow = glowSprite(0x37c8ff, 7.5, 0.6); engineGlow.position.set(0, 0, -8.6); g.add(engineGlow);
  for (const ex of [-1.1, 1.1]) {
    const noz = cyl(0.62, 0.9, 2, darkMat, ex, 0, -7.2, 16); noz.rotation.x = Math.PI / 2; g.add(noz);
    const disc = cyl(0.55, 0.55, 0.25, glowMat(0x9fdcff, 3), ex, 0, -8.2, 16); disc.rotation.x = Math.PI / 2; g.add(disc);
  }
  addLightStrip(g, 0, -1.9, 1.5, 7);
  const strobe = glowSprite(0xffffff, 3, 0.1); strobe.position.set(0, 2.6, -5.4); g.add(strobe);
  g.userData = { strobe, engineGlow };
  return g;
}

export function buildAmbientRingStation() {
  return buildRingStation({ ringRadius: 62, ringTube: 8, towerHeight: 110, spires: 2, seed: 97, name: 'KESTREL' });
}

export function buildSpindleStation() {
  const st = new THREE.Group();
  const stTex = stationTexture(131);
  const habMat = std({ map: stTex, ...deriveSurfaceMaps(stTex, 0.45), emissive: 0xffc37a, emissiveMap: stationEmissiveTexture(131), emissiveIntensity: 0.85, roughness: 1, metalness: 0.6, envMapIntensity: 0.7 });
  const frameMat = std({ color: 0x8b9db2, roughness: 0.45, metalness: 0.75 });
  const darkMat = std({ color: 0x3a4c63, roughness: 0.55, metalness: 0.7 });
  st.add(cyl(3.2, 3.2, 128, frameMat, 0, 0, 0, 20));
  for (const hy of [-30, 26]) {
    st.add(cyl(30, 30, 10, habMat, 0, hy, 0, 40));
    st.add(cyl(31.5, 31.5, 1.6, darkMat, 0, hy + 5.6, 0, 40));
    st.add(cyl(31.5, 31.5, 1.6, darkMat, 0, hy - 5.6, 0, 40));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      st.add(box(1.2, 9, 1.2, frameMat, Math.cos(a) * 16, hy, Math.sin(a) * 16));
    }
  }
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(13, 2.6, 12, 48), darkMat);
  dockRing.rotation.x = Math.PI / 2; dockRing.position.y = 70; st.add(dockRing);
  st.add(cyl(5, 6.5, 10, darkMat, 0, 62, 0, 20));
  st.add(box(2, 26, 2, frameMat, 20, 0, 0));
  const claw = box(9, 2.4, 5, darkMat, 26, 12, 0); st.add(claw);
  for (const side of [-1, 1]) {
    const panelMat = std({ color: 0x1c3d6e, roughness: 0.32, metalness: 0.85 });
    const panel = box(40, 0.5, 13, panelMat, side * 26, -2, 0);
    st.add(panel);
    for (let i = 0; i < 5; i++) st.add(box(0.4, 0.7, 12.6, frameMat, side * 26 - 16 + i * 8, -2, 0));
  }
  addAntenna(st, 0, 74, 0, 12);
  const strobe = glowSprite(0xffd98a, 10, 0.6); strobe.position.set(0, 88, 0); st.add(strobe);
  st.userData = { strobe };
  return st;
}

const _tq = new THREE.Quaternion();
export function updateBelt(belt, dt) {
  if (!belt || !belt.userData.meshes) return;
  const dummy = belt.userData.dummy;
  for (const inst of belt.userData.meshes) {
    const list = inst.userData.list;
    for (let j = 0; j < list.length; j++) {
      const rock = list[j];
      rock.angle += rock.speed * dt;
      _tq.setFromAxisAngle(rock.axis, rock.angle);
      dummy.position.copy(rock.pos);
      dummy.quaternion.copy(_tq).multiply(rock.quat);
      dummy.scale.copy(rock.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(j, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }
}
export function buildFragmentCanister() {
  const g = new THREE.Group();
  const body = box(2.2, 2.2, 2.2, std({ color: 0x2c3646, roughness: 0.4, metalness: 0.7 }));
  const core = box(1.2, 1.2, 1.2, glowMat(0xb78cff, 2.6), 0, 0, 0);
  const halo = glowSprite(0xb78cff, 8, 0.75);
  g.add(body, core, halo);
  const postMat = std({ color: 0x8fa4bb, roughness: 0.4, metalness: 0.8 });
  for (const px of [-1.05, 1.05]) for (const pz of [-1.05, 1.05]) g.add(box(0.22, 2.5, 0.22, postMat, px, 0, pz));
  const bandT = cyl(1.62, 1.62, 0.24, postMat, 0, 1.05, 0, 4); bandT.rotation.y = Math.PI / 4;
  const bandB = cyl(1.62, 1.62, 0.24, postMat, 0, -1.05, 0, 4); bandB.rotation.y = Math.PI / 4;
  g.add(bandT, bandB);
  g.userData = { core, halo };
  return g;
}
export function buildLander() {
  const l = new THREE.Group();
  const landerTex = hullTexture('LANDER', '#37c8ff');
  const bodyMat = std({ map: landerTex, ...deriveSurfaceMaps(landerTex, 0.5), roughness: 1, metalness: 0.6, envMapIntensity: 0.8 });
  const dark = std({ color: 0x39485c, roughness: 0.55, metalness: 0.65 });
  const cabin = box(7, 4.2, 6, bodyMat, 0, 3.6, 0);
  const cabinTrim = box(7.3, 0.35, 6.3, dark, 0, 1.65, 0);
  const windowBand = box(7.1, 0.9, 6.1, glowMat(0x9fe8ff, 1.7), 0, 4.4, 0);
  const skirt = cyl(4.4, 5.4, 1.8, dark, 0, 1.2, 0, 36);
  const roofDish = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 3), dark);
  roofDish.position.set(-1.8, 6.1, -1.2); roofDish.rotation.x = Math.PI / 5;
  const roofBox = box(2.2, 0.9, 1.8, dark, 1.9, 6.1, 1.1);
  const sideTank = cyl(0.75, 0.75, 3.2, dark, 3.9, 3.4, -1.6, 20); sideTank.rotation.x = 0;
  l.add(cabin, cabinTrim, windowBand, skirt, roofDish, roofBox, sideTank);
  for (const [x, z] of [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]]) {
    const leg = cyl(0.28, 0.28, 3.4, dark, x, 0.4, z, 14);
    leg.rotation.z = x > 0 ? 0.4 : -0.4;
    const strut = cyl(0.13, 0.13, 2.6, dark, x * 0.82, 0.9, z * 0.82, 10);
    strut.rotation.z = x > 0 ? 0.75 : -0.75;
    const foot = box(1.8, 0.3, 1.8, dark, x * 1.25, -1.1, z * 1.2);
    l.add(leg, strut, foot);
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
  const defs = [[0, 0, 0, 7.5, 0], [-1.8, 0, 0.8, 4.6, 0.35], [1.7, 0, -0.6, 5.4, -0.3], [0.6, 0, 1.9, 3.4, 0.2],
    [-0.9, 0, -1.7, 2.8, -0.18], [2.6, 0, 1.2, 2.4, 0.42], [-2.7, 0, -1.1, 3.1, 0.25]];
  for (const [x, y, z, hgt, tilt] of defs) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(1.05, hgt, 14), mat);
    shard.position.set(x, hgt / 2, z);
    shard.rotation.z = tilt;
    shard.castShadow = true;
    g.add(shard); shards.push(shard);
  }
  const rockMat = std({ color: 0x3d3454, roughness: 0.95, metalness: 0.05 });
  for (const [rx, rz, rs] of [[-1.4, 1.6, 1.1], [2.2, -1.4, 0.9], [0.4, -2.3, 1.3], [-2.9, 0.4, 0.8]]) {
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(rs, 1), rockMat);
    rock.position.set(rx, rs * 0.4, rz);
    rock.rotation.set(rx * 2, rz * 3, rx);
    g.add(rock);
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
  const stem = cyl(0.13, 0.2, 2.2, frondMat, 0, 1.1, 0, 10);
  g.add(stem);
  for (let i = 0; i < 10; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.6, 8), i % 2 ? pinkMat : frondMat);
    const a = (i / 10) * Math.PI * 2;
    frond.position.set(Math.cos(a) * 0.7, 1.5, Math.sin(a) * 0.7);
    frond.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    g.add(frond);
  }
  const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), glowMat(0xff9ad2, 2.2));
  for (const ba of [0.9, 2.8, 4.9]) {
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), glowMat(0xff9ad2, 1.7));
    bud.position.set(Math.cos(ba) * 0.85, 1.15, Math.sin(ba) * 0.85);
    g.add(bud);
  }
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
  const belly = box(3.0, 0.7, 1.6, hide, 0, 1.15, 0);
  const head = box(1.3, 1.1, 1.2, hide, 2.1, 2.3, 0);
  const jaw = box(0.95, 0.32, 1.0, hide, 2.3, 1.7, 0);
  const eyeL = box(0.14, 0.14, 0.14, glowMat(0xffc84d, 2.2), 2.72, 2.5, 0.35);
  const eyeR = box(0.14, 0.14, 0.14, glowMat(0xffc84d, 2.2), 2.72, 2.5, -0.35);
  b.add(jaw, eyeL, eyeR);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.6, 10), glowMat(0xb78cff, 1.6));
  crest.position.set(0.4, 3.4, 0);
  const crestB = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 10), glowMat(0xb78cff, 1.4));
  crestB.position.set(-0.75, 3.25, 0);
  const crestC = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 10), glowMat(0xb78cff, 1.2));
  crestC.position.set(-1.7, 3.1, 0);
  b.add(body, belly, head, crest, crestB, crestC);
  const legs = [];
  for (const [x, z] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) {
    const pivot = new THREE.Group();
    const leg = box(0.42, 1.7, 0.42, hide, 0, -0.85, 0);
    const foot = box(0.55, 0.24, 0.6, hide, 0.06, -1.68, 0);
    pivot.add(leg, foot); pivot.position.set(x, 1.6, z);
    b.add(pivot); legs.push(pivot);
  }
  const tail = box(1.8, 0.3, 0.3, hide, -2.3, 2.2, 0); tail.rotation.z = 0.5;
  const tailTip = box(1.1, 0.2, 0.2, hide, -3.6, 2.75, 0); tailTip.rotation.z = 0.85;
  const tailGlow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), glowMat(0xb78cff, 1.8));
  tailGlow.position.set(-4.05, 3.2, 0);
  b.add(tail, tailTip, tailGlow);
  b.userData = { legs, head };
  b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return b;
}
export { glowSprite, std, glowMat };
