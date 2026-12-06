import * as THREE from 'three';
import { ANCHORS, PLANETS, PALETTE, Quality } from './config.js';
import { glowSprite, deriveSurfaceMaps } from './models.js';
import {
  buildHeroShip, buildOutpost, buildHeadquarters, buildPlanet, buildAsteroidBelt,
  buildBuoy, buildEscapePod, buildWreck, buildGate, buildFragmentCanister,
  buildLander, buildCrystalCluster, buildFlora, buildBeast, updateBelt, buildBlackHole,
  buildFreighter, buildShuttleCraft, buildAmbientRingStation, buildSpindleStation,
} from './scenery.js';
import { groundTexture } from './textures.js';
import { makeEngineLight, makeGateLight, makeCrystalLight, makeRimLight } from './lights.js';
import { buildSkybox, setLensTarget } from './render.js';
export const World = {
  scene: null,
  space: null,
  surface: null,
  ship: null,
  planets: [],
  obstacles: [],
  surveyObjects: [],
  hq: null, outpost: null, wreck: null, gate: null, belt: null,
  surfaceParts: null,
};
const v3 = (arr) => new THREE.Vector3(arr[0], arr[1], arr[2]);
export function buildWorld(scene) {
  World.scene = scene;
  const space = new THREE.Group();
  const surface = new THREE.Group();
  surface.position.set(0, -9000, 0);
  surface.visible = false;
  scene.add(space, surface);
  World.space = space;
  World.surface = surface;
  scene.add(buildSkybox());
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(4000, 2600, 1800);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
  sun.shadow.camera.far = 3000;
  scene.add(sun);
  scene.add(sun.target);
  scene.add(makeRimLight());
  scene.add(new THREE.AmbientLight(0x33507a, 0.85));
  const hemi = new THREE.HemisphereLight(0x8fb8e8, 0x1a2436, 0.5);
  scene.add(hemi);
  World.sun = sun;
  const hq = buildHeadquarters();
  hq.position.copy(v3(ANCHORS.headquarters.position));
  space.add(hq); World.hq = hq;
  const outpost = buildOutpost();
  outpost.position.copy(v3(ANCHORS.outpost.position));
  space.add(outpost); World.outpost = outpost;
  World.obstacles.push(
    { position: hq.position, radius: ANCHORS.headquarters.radius * 0.82, name: 'Helios Citadel' },
    { position: outpost.position, radius: ANCHORS.outpost.radius * 0.8, name: 'Meridian Anchorage' },
  );
  for (const def of PLANETS) {
    const pkind = def.id === 'twin-prime' ? 'jupiter' : def.id === 'twin-second' ? 'saturn' : def.kind;
    const group = buildPlanet({ kind: pkind, radius: def.radius, seed: def.id.length * 13 + def.radius, clouds: def.kind === 'terra' });
    group.position.copy(v3(def.position));
    space.add(group);
    const entry = { def, group, surveyedSurface: false, surveyedDeep: false };
    World.planets.push(entry);
    World.obstacles.push({ position: group.position, radius: def.radius + 4, name: def.name });
  }
  const vesper = buildPlanet({ kind: 'crystal', radius: ANCHORS.vesper.radius, seed: 77, clouds: false });
  vesper.position.copy(v3(ANCHORS.vesper.position));
  space.add(vesper);
  World.vesper = { def: { id: 'vesper', name: 'Vesper', radius: ANCHORS.vesper.radius }, group: vesper, surveyedSurface: false, surveyedDeep: false };
  World.obstacles.push({ position: vesper.position, radius: ANCHORS.vesper.radius + 4, name: 'Vesper' });
  const nova = buildPlanet({ kind: 'terra', radius: ANCHORS.novaTerra.radius, seed: 99, clouds: true });
  nova.position.copy(v3(ANCHORS.novaTerra.position));
  space.add(nova);
  World.novaTerra = nova;
  const belt = buildAsteroidBelt(ANCHORS.asteroidBelt.count);
  belt.position.copy(v3(ANCHORS.asteroidBelt.position));
  space.add(belt); World.belt = belt;
  const blackHole = buildBlackHole();
  blackHole.position.set(6389, 2235, -6347);
  space.add(blackHole); World.blackHole = blackHole;
  blackHole.userData.uCenter.value.copy(blackHole.position);
  setLensTarget(blackHole, blackHole.userData.radius);
  const traffic = new THREE.Group();
  space.add(traffic); World.traffic = traffic; World.trafficItems = [];
  const addTraffic = (obj, opts) => { Object.assign(obj.userData, opts); traffic.add(obj); World.trafficItems.push(obj); return obj; };
  addTraffic(buildFreighter('HAULER', '#37c8ff', 5), { route: { cx: 300, cy: 90, cz: -1400, rx: 1500, rz: 1100 }, speed: 0.010, phase: 0.4, strobePhase: 0.1 });
  addTraffic(buildFreighter('LONGHAUL', '#ffc37a', 11), { route: { cx: -600, cy: 720, cz: -1800, rx: 3400, rz: 2400 }, speed: 0.006, phase: 2.2, far: true, strobePhase: 0.45 });
  addTraffic(buildFreighter('SALVAGE', '#b78cff', 23), { route: { cx: -2950, cy: 760, cz: -2450, rx: 950, rz: 720 }, speed: 0.012, phase: 4.0, strobePhase: 0.7 });
  addTraffic(buildShuttleCraft('FERRY', '#ffc37a'), { route: { cx: 3900, cy: 640, cz: 2900, rx: 640, rz: 640 }, speed: 0.020, phase: 1.0, strobePhase: 0.3 });
  addTraffic(buildShuttleCraft('COURIER', '#37c8ff'), { route: { cx: 5400, cy: 560, cz: -3800, rx: 820, rz: 560 }, speed: 0.016, phase: 3.1, far: true, strobePhase: 0.85 });
  const kestrel = addTraffic(buildAmbientRingStation(), { spin: 0.008, strobePhase: 0.2 });
  kestrel.position.set(-1250, 430, -2950);
  const spindle = addTraffic(buildSpindleStation(), { spin: 0.006, strobePhase: 0.55 });
  spindle.position.set(3500, -320, -5450);
  const buoy = buildBuoy();
  buoy.position.copy(v3(ANCHORS.signalBuoy.position));
  space.add(buoy);
  World.surveyObjects.push({ id: 'buoy', kind: 'buoy', group: buoy, position: buoy.position, radius: 90, name: 'Signal Buoy', done: false });
  const wreck = buildWreck();
  wreck.position.copy(v3(ANCHORS.wreck.position));
  wreck.rotation.set(0.12, 0.7, 0.08);
  space.add(wreck); World.wreck = wreck;
  World.obstacles.push({ position: wreck.position, radius: 55, name: 'Farwatch Wreck' });
  const canOffsets = [[70, 24, 30], [-58, -30, 64], [12, 44, -72]];
  canOffsets.forEach((off, i) => {
    const can = buildFragmentCanister();
    can.position.copy(wreck.position).add(v3(off));
    space.add(can);
    World.surveyObjects.push({ id: `blackbox-${i + 1}`, kind: 'blackbox', group: can, position: can.position, radius: 80, name: `Black Box Fragment ${i + 1}`, done: false });
  });
  const pod = buildEscapePod();
  pod.position.copy(v3(ANCHORS.escapePod.position));
  pod.rotation.z = 0.5;
  space.add(pod);
  World.surveyObjects.push({ id: 'pod', kind: 'pod', group: pod, position: pod.position, radius: 85, name: 'Escape Pod', done: false });
  const gate = buildGate();
  gate.position.copy(v3(ANCHORS.gate.position));
  gate.rotation.set(0.3, -0.5, 0.15);
  gate.add(makeGateLight());
  space.add(gate); World.gate = gate;
  const ship = buildHeroShip();
  ship.add(makeEngineLight());
  space.add(ship);
  World.ship = ship;
  buildSurface(surface);
  return World;
}
function buildSurface(surface) {
  surface.add(makeCrystalLight());
  const size = 420, segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  const posAttr = geo.attributes.position;
  let s = 4242;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const heightAt = (x, z) => {
    const d = Math.hypot(x, z);
    let h = Math.sin(x * 0.045) * 2.2 + Math.cos(z * 0.05) * 2.0 + Math.sin((x + z) * 0.021) * 3.4;
    h *= Math.min(1, d / 60);
    if (d > 170) h += (d - 170) * 0.22;
    return h;
  };
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i);
    posAttr.setZ(i, heightAt(x, -y));
  }
  geo.computeVertexNormals();
  const groundTex = groundTexture();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: groundTex, ...deriveSurfaceMaps(groundTex, 0.7), roughness: 1, metalness: 0.02 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  surface.add(ground);
  const sister = glowSprite(0xd8b4ff, 300, 0.35);
  sister.position.set(-160, 190, -320);
  surface.add(sister);
  const sunGlow = glowSprite(0xffc37a, 380, 0.4);
  sunGlow.position.set(240, 150, -280);
  surface.add(sunGlow);
  const lander = buildLander();
  lander.position.set(0, heightAt(0, 26) + 1.6, 26);
  surface.add(lander);
  const cores = [];
  const coreDefs = [
    { pos: [-38, -52], scale: 1.25 },
    { pos: [46, -88], scale: 1.45 },
    { pos: [-6, -132], scale: 1.7 },
  ];
  for (const def of coreDefs) {
    const cluster = buildCrystalCluster(def.scale);
    cluster.position.set(def.pos[0], heightAt(def.pos[0], def.pos[1]), def.pos[1]);
    surface.add(cluster);
    cores.push({ group: cluster, collected: false });
  }
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * 330, z = (rnd() - 0.5) * 330;
    if (Math.hypot(x, z - 26) < 16) continue;
    const c = buildCrystalCluster(0.4 + rnd() * 0.7);
    c.position.set(x, heightAt(x, z), z);
    c.rotation.y = rnd() * 3;
    surface.add(c);
  }
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 300;
    const f = buildFlora(0.8 + rnd() * 1.1);
    f.position.set(x, heightAt(x, z), z);
    surface.add(f);
  }
  const islets = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(7 + rnd() * 9, 10 + rnd() * 10, 7),
      new THREE.MeshStandardMaterial({ color: 0x5a4670, roughness: 0.95 }));
    rock.rotation.x = Math.PI;
    rock.position.set((rnd() - 0.5) * 320, 34 + rnd() * 40, (rnd() - 0.5) * 320);
    const curtain = glowSprite(0x9fe8ff, 16, 0.3);
    curtain.position.copy(rock.position).y -= 12;
    islets.add(rock, curtain);
  }
  surface.add(islets);
  const beasts = [];
  for (let i = 0; i < 3; i++) {
    const beast = buildBeast();
    const bx = -70 + i * 60, bz = -60 - i * 26;
    beast.position.set(bx, heightAt(bx, bz), bz);
    surface.add(beast);
    beasts.push({ group: beast, home: new THREE.Vector3(bx, 0, bz), angle: i * 2.1, state: 'amble', fleeTime: 0 });
  }
  const shards = [];
  const shardDefs = [[24, -30], [-58, -104], [66, -140]];
  for (const [x, z] of shardDefs) {
    const can = buildFragmentCanister();
    can.scale.setScalar(0.8);
    can.position.set(x, heightAt(x, z) + 1.4, z);
    surface.add(can);
    shards.push({ group: can, collected: false, position: can.position });
  }
  World.surfaceParts = { heightAt, lander, cores, beasts, shards, islets, ground };
  return World.surfaceParts;
}
const _sunDir = new THREE.Vector3();
let _sunRadius = 0;
export function updateSunShadow(focus, radius = 260) {
  const sun = World.sun;
  if (!sun || !focus) return;
  _sunDir.copy(sun.position).sub(sun.target.position).normalize();
  const fx = Math.round(focus.x / 8) * 8, fy = Math.round(focus.y / 8) * 8, fz = Math.round(focus.z / 8) * 8;
  sun.target.position.set(fx, fy, fz);
  sun.position.set(fx + _sunDir.x * 1500, fy + _sunDir.y * 1500, fz + _sunDir.z * 1500);
  sun.target.updateMatrixWorld();
  if (radius !== _sunRadius) {
    _sunRadius = radius;
    const c = sun.shadow.camera;
    c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.far = 3400;
    c.updateProjectionMatrix();
  }
}
const _trafficLook = new THREE.Vector3();
export function animateWorld(dt, t) {
  if (World.hq) {
    World.hq.rotation.y += dt * 0.014;
    const shuttles = World.hq.userData.shuttles;
    if (shuttles) for (const s of shuttles.children) {
      const o = s.userData.orbit;
      const a = t * o.speed + o.phase;
      s.position.set(Math.cos(a) * o.r, o.h, Math.sin(a) * o.r);
      s.rotation.y = -a;
    }
  }
  if (World.outpost) World.outpost.rotation.y += dt * 0.02;
  if (World.wreck) {
    World.wreck.rotation.z += dt * 0.004;
    const debris = World.wreck.userData.debris;
    if (debris) for (const piece of debris.children) {
      piece.rotation.x += piece.userData.spin.x * dt;
      piece.rotation.y += piece.userData.spin.y * dt;
    }
  }
  for (const p of World.planets) {
    p.group.rotation.y += dt * 0.01;
    if (p.group.userData.cloudLayer) p.group.userData.cloudLayer.rotation.y += dt * 0.006;
  }
  if (World.vesper) World.vesper.group.rotation.y += dt * 0.008;
  if (World.belt) updateBelt(World.belt, dt);
  if (World.blackHole) {
    World.blackHole.userData.disk.rotation.z += dt * 0.06;
    World.blackHole.userData.sprite.material.opacity = 0.88 + Math.sin(t * 1.7) * 0.08;
  }
  if (World.trafficItems) {
    const lowQ = Quality.tier === 'low';
    for (const o of World.trafficItems) {
      const u = o.userData;
      if (u.far) o.visible = !lowQ;
      if (lowQ) continue;
      if (u.strobe) {
        const ph = (t * 1.3 + (u.strobePhase || 0)) % 1;
        u.strobe.material.opacity = ph < 0.06 || (ph > 0.16 && ph < 0.22) ? 0.95 : 0.04;
      }
      if (u.engineGlow) u.engineGlow.material.opacity = 0.55 + Math.sin(t * 9 + (u.strobePhase || 0) * 20) * 0.09;
      if (u.route) {
        u.phase = (u.phase || 0) + dt * u.speed;
        const rt = u.route, p = u.phase;
        o.position.set(rt.cx + Math.cos(p) * rt.rx, rt.cy + Math.sin(p * 2.3) * 22, rt.cz + Math.sin(p) * rt.rz);
        _trafficLook.set(rt.cx + Math.cos(p + 0.02) * rt.rx, o.position.y, rt.cz + Math.sin(p + 0.02) * rt.rz);
        o.lookAt(_trafficLook);
      } else if (u.spin) o.rotation.y += dt * u.spin;
    }
  }
  if (World.gate) World.gate.userData.gear.rotation.z += dt * 0.01;
  for (const o of World.surveyObjects) {
    if (o.group) { o.group.rotation.y += dt * 0.4; o.group.position.y += Math.sin(t * 1.3 + o.position.x) * dt * 1.2; }
  }
}
