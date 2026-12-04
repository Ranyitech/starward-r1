// world.js: assembles the two places the game happens — the Nova lanes in
// space (stations, planets, belt, wreck, gate, the Kestrel) and the Vesper
// crystal fields on the surface. Both live in one scene graph under two
// groups that main.js toggles; the surface sits far below the lanes so the
// skybox and lights serve both.

import * as THREE from 'three';
import { ANCHORS, PLANETS, PALETTE } from './config.js';
import {
  buildHeroShip, buildOutpost, buildHeadquarters, buildPlanet, buildAsteroidBelt,
  buildBuoy, buildEscapePod, buildWreck, buildGate, buildFragmentCanister,
  buildLander, buildCrystalCluster, buildFlora, buildBeast, glowSprite,
} from './models.js';
import { groundTexture } from './textures.js';
import { buildSkybox } from './render.js';

export const World = {
  scene: null,
  space: null,
  surface: null,
  ship: null,
  planets: [], // { def, group, surveyedSurface, surveyedDeep }
  obstacles: [],
  surveyObjects: [], // floating scannables: buoy, pod, wreck canisters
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

  // Key light (the system's star) + cool ambient fill.
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(4000, 2600, 1800);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
  sun.shadow.camera.far = 3000;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x33507a, 0.85));
  const hemi = new THREE.HemisphereLight(0x8fb8e8, 0x1a2436, 0.5);
  scene.add(hemi);
  World.sun = sun;

  // --- Stations ------------------------------------------------------------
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

  // --- Planets --------------------------------------------------------------
  for (const def of PLANETS) {
    const group = buildPlanet({ kind: def.kind === 'twin' ? 'twin' : def.kind, radius: def.radius, seed: def.id.length * 13 + def.radius, clouds: def.kind === 'terra' });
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

  // --- Belt, buoy, wreck, pod, gate ----------------------------------------
  const belt = buildAsteroidBelt(ANCHORS.asteroidBelt.count);
  belt.position.copy(v3(ANCHORS.asteroidBelt.position));
  space.add(belt); World.belt = belt;

  const buoy = buildBuoy();
  buoy.position.copy(v3(ANCHORS.signalBuoy.position));
  space.add(buoy);
  World.surveyObjects.push({ id: 'buoy', kind: 'buoy', group: buoy, position: buoy.position, radius: 90, name: 'Signal Buoy', done: false });

  const wreck = buildWreck();
  wreck.position.copy(v3(ANCHORS.wreck.position));
  wreck.rotation.set(0.12, 0.7, 0.08);
  space.add(wreck); World.wreck = wreck;
  World.obstacles.push({ position: wreck.position, radius: 55, name: 'Farwatch Wreck' });
  // Three black-box canisters drift in the debris field.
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
  space.add(gate); World.gate = gate;

  // --- The Kestrel -----------------------------------------------------------
  const ship = buildHeroShip();
  space.add(ship);
  World.ship = ship;

  buildSurface(surface);
  return World;
}

// The Vesper crystal fields: rolling violet terrain, three core crystal
// clusters (the resonance puzzle), decorative clusters, flora, floating
// islets, the lander, and beasts that wander the field.
function buildSurface(surface) {
  const size = 420, segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  const posAttr = geo.attributes.position;
  let s = 4242;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const heightAt = (x, z) => {
    const d = Math.hypot(x, z);
    let h = Math.sin(x * 0.045) * 2.2 + Math.cos(z * 0.05) * 2.0 + Math.sin((x + z) * 0.021) * 3.4;
    h *= Math.min(1, d / 60); // flatten the play bowl near spawn
    if (d > 170) h += (d - 170) * 0.22; // rim rises into crystal hills
    return h;
  };
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i);
    posAttr.setZ(i, heightAt(x, -y));
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.95, metalness: 0.02 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  surface.add(ground);

  // Ringed planet + warm sky glow for the surface backdrop: a big glow
  // sprite high over the field reads as Vesper's sister world.
  const sister = glowSprite(0xd8b4ff, 300, 0.35);
  sister.position.set(-160, 190, -320);
  surface.add(sister);
  const sunGlow = glowSprite(0xffc37a, 380, 0.4);
  sunGlow.position.set(240, 150, -280);
  surface.add(sunGlow);

  const lander = buildLander();
  lander.position.set(0, heightAt(0, 26) + 1.6, 26);
  surface.add(lander);

  // Core clusters: the resonance puzzle. Positions form a loose triangle.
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
  // Decorative clusters and flora scattered by the seeded walk.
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
  // Floating islets with light-curtain falls.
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
  // Beasts.
  const beasts = [];
  for (let i = 0; i < 3; i++) {
    const beast = buildBeast();
    const bx = -70 + i * 60, bz = -60 - i * 26;
    beast.position.set(bx, heightAt(bx, bz), bz);
    surface.add(beast);
    beasts.push({ group: beast, home: new THREE.Vector3(bx, 0, bz), angle: i * 2.1, state: 'amble', fleeTime: 0 });
  }
  // Loose fragment shards on the ground (the three field fragments).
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

// Slow ambient animation for the space scene: station rings turn, shuttles
// orbit, planets spin, debris tumbles, the gate's gear creeps.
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
  if (World.gate) World.gate.userData.gear.rotation.z += dt * 0.01;
  for (const o of World.surveyObjects) {
    if (o.group) { o.group.rotation.y += dt * 0.4; o.group.position.y += Math.sin(t * 1.3 + o.position.x) * dt * 1.2; }
  }
}
