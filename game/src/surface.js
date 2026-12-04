// Vesper surface: third-person on-foot segment. Warm sunset key light with
// real shadows, rumpled heightfield ground (the mesh is displaced by the same
// groundHeight() the walker stands on), floating islands, crystal clusters,
// alien flora and the wandering beast the story calls a star-whale calf.

import * as THREE from 'three';
import { groundMaps, glowSprite } from './textures.js';
import { buildAstronaut, glowSpriteMesh, MAT } from './models.js';
import { makeRng } from './random.js';

export function groundHeight(x, z) {
  return Math.sin(x * 0.045) * 1.7 + Math.cos(z * 0.055) * 1.5 + Math.sin((x + z) * 0.021) * 2.4;
}

const CRYSTAL_SPOTS = [
  { x: 26, z: -18, quest: true },
  { x: -34, z: -30, quest: true },
  { x: 8, z: -52, quest: true },
  { x: 48, z: 22, quest: false },
  { x: -52, z: 14, quest: false },
];

export function createSurface(events = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x54331c, 0.0038);

  // gradient sky dome with a ringed sister world hanging in it
  {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1c2f5e'); grad.addColorStop(0.45, '#7a4a6e'); grad.addColorStop(0.75, '#d97e4a'); grad.addColorStop(1, '#3a2418');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 14), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
    scene.add(sky);
    const sister = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(46, 24, 18), new THREE.MeshBasicMaterial({ color: 0x8fb6e8, fog: false }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(74, 3.4, 6, 40), new THREE.MeshBasicMaterial({ color: 0xd9c8ff, transparent: true, opacity: 0.65, fog: false }));
    ring.rotation.x = Math.PI / 2.4;
    sister.add(orb, ring);
    sister.position.set(-320, 300, -620);
    scene.add(sister);
  }

  const sun = new THREE.DirectionalLight(0xffb36b, 2.9);
  sun.position.set(120, 150, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -110; sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110; sun.shadow.camera.bottom = -110;
  sun.shadow.camera.far = 480;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8a6a9e, 0x2e1c10, 0.75));

  // ground
  const gmaps = groundMaps(33);
  gmaps.map.repeat.set(9, 9); gmaps.normalMap.repeat.set(9, 9);
  const groundGeo = new THREE.PlaneGeometry(460, 460, 96, 96);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
    groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
    map: gmaps.map, normalMap: gmaps.normalMap, roughness: 0.94, metalness: 0.02,
  }));
  ground.receiveShadow = true;
  scene.add(ground);

  const rng = makeRng(2024);
  // floating islands
  for (let i = 0; i < 7; i++) {
    const isl = new THREE.Mesh(new THREE.ConeGeometry(7 + rng() * 9, 10 + rng() * 8, 7),
      new THREE.MeshStandardMaterial({ map: gmaps.map, roughness: 0.95 }));
    isl.position.set((rng() - 0.5) * 320, 34 + rng() * 42, (rng() - 0.5) * 320);
    isl.rotation.x = Math.PI;
    scene.add(isl);
  }
  // flora: glowing fronds
  const floraMat = new THREE.MeshStandardMaterial({ color: 0x3f7a52, roughness: 0.8, emissive: 0x1d5c38, emissiveIntensity: 0.5 });
  for (let i = 0; i < 60; i++) {
    const x = (rng() - 0.5) * 380, z = (rng() - 0.5) * 380;
    if (Math.hypot(x - 10, z - 14) < 12) continue;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.5 + rng() * 0.7, 2.6 + rng() * 3.4, 5), floraMat);
    f.position.set(x, groundHeight(x, z) + 1.4, z);
    f.rotation.z = (rng() - 0.5) * 0.5;
    scene.add(f);
  }
  // glowing moss patches
  for (let i = 0; i < 26; i++) {
    const x = (rng() - 0.5) * 340, z = (rng() - 0.5) * 340;
    const m = glowSpriteMesh('#7dffb0', 3 + rng() * 4, 0.3);
    m.position.set(x, groundHeight(x, z) + 0.5, z);
    scene.add(m);
  }

  // crystal clusters: instanced shards per cluster + a hero crystal
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x8a5cff, emissive: 0x7a3cff, emissiveIntensity: 1.5,
    roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.94,
  });
  const clusters = CRYSTAL_SPOTS.map((spot) => {
    const grp = new THREE.Group();
    const n = 9;
    const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), crystalMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rad = i === 0 ? 0 : 1.6 + rng() * 1.6;
      const sx = spot.x + Math.cos(a) * rad, sz = spot.z + Math.sin(a) * rad;
      const s = i === 0 ? 3.4 : 1 + rng() * 1.8;
      e.set((rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(sx, groundHeight(sx, sz) + s * 0.7, sz), q, new THREE.Vector3(0.55, s, 0.55));
      inst.setMatrixAt(i, m4);
    }
    inst.castShadow = true;
    grp.add(inst);
    const halo = glowSpriteMesh('#b78cff', 13, 0.5);
    halo.position.set(spot.x, groundHeight(spot.x, spot.z) + 3.4, spot.z);
    grp.add(halo);
    scene.add(grp);
    return { ...spot, group: grp, taken: false, halo };
  });

  // the lander (your way back up)
  const lander = new THREE.Group();
  {
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 4.6, 8), MAT.white);
    bodyM.position.y = 3.6; bodyM.castShadow = true;
    lander.add(bodyM);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.4, 6), MAT.dark);
      leg.position.set(Math.cos(a) * 2.6, 1.6, Math.sin(a) * 2.6);
      leg.rotation.z = Math.cos(a) * 0.5; leg.rotation.x = -Math.sin(a) * 0.5;
      lander.add(leg);
    }
    const lampM = glowSpriteMesh('#37c8ff', 6);
    lampM.position.y = 6.6;
    lander.add(lampM);
  }
  lander.position.set(10, groundHeight(10, 14), 14);
  scene.add(lander);

  // the beast: a star-whale calf grazing the crystal fields
  const beast = new THREE.Group();
  {
    const hide = new THREE.MeshStandardMaterial({ color: 0x5e4a6e, roughness: 0.85 });
    const bodyB = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 5.4, 4, 10), hide);
    bodyB.rotation.z = Math.PI / 2; bodyB.position.y = 3.4; bodyB.castShadow = true;
    beast.add(bodyB);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), hide);
    head.position.set(4.6, 3.9, 0);
    beast.add(head);
    for (const [x, z] of [[-2.4, 1.4], [-2.4, -1.4], [2.2, 1.4], [2.2, -1.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 3.2, 6), hide);
      leg.position.set(x, 1.6, z);
      beast.add(leg);
    }
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), crystalMat);
      fin.position.set(-1.6 + i * 1.1, 5.9, 0);
      beast.add(fin);
    }
    const eye = glowSpriteMesh('#ffd9a0', 1.6);
    eye.position.set(5.6, 4.3, 1.2);
    beast.add(eye);
  }
  beast.position.set(-70, 0, -60);
  scene.add(beast);

  // the walker
  const astro = buildAstronaut();
  scene.add(astro);
  const state = {
    active: false,
    pos: new THREE.Vector3(14, 0, 20),
    yaw: 2.6, vy: 0, jetFuel: 100,
    walkPhase: 0, crystals: 0,
    beastScanned: false, beastAngle: 0,
    camPos: new THREE.Vector3(20, 8, 34),
  };
  astro.position.copy(state.pos);

  function reset() {
    state.pos.set(14, groundHeight(14, 20), 20);
    state.yaw = 2.6; state.vy = 0; state.jetFuel = 100;
    for (const c of clusters) { c.taken = false; c.group.visible = true; }
    state.crystals = 0;
    state.beastScanned = false;
  }

  // input: {f,b,l,r,jet,interact} booleans; returns events via callbacks.
  function update(dt, input, t) {
    if (!state.active) return;
    const speed = 11;
    if (input.l) state.yaw += 2.3 * dt;
    if (input.r) state.yaw -= 2.3 * dt;
    let mf = 0;
    if (input.f) mf += 1;
    if (input.b) mf -= 0.55;
    const moving = mf !== 0;
    if (moving) {
      state.pos.x += Math.sin(state.yaw) * speed * mf * dt;
      state.pos.z += Math.cos(state.yaw) * speed * mf * dt;
      state.walkPhase += dt * 8 * Math.abs(mf);
    }
    state.pos.x = Math.max(-190, Math.min(190, state.pos.x));
    state.pos.z = Math.max(-190, Math.min(190, state.pos.z));
    const gy = groundHeight(state.pos.x, state.pos.z);
    if (input.jet && state.jetFuel > 0 && state.pos.y <= gy + 0.01) {
      state.vy = 9; state.jetFuel = Math.max(0, state.jetFuel - 26 * dt);
    } else if (!input.jet) {
      state.jetFuel = Math.min(100, state.jetFuel + 12 * dt);
    }
    state.vy -= 22 * dt;
    state.pos.y += state.vy * dt;
    if (state.pos.y < gy) { state.pos.y = gy; state.vy = 0; }
    astro.position.copy(state.pos);
    astro.rotation.y = state.yaw;
    const swing = moving && state.pos.y <= gy + 0.05 ? Math.sin(state.walkPhase) * 0.55 : 0;
    astro.userData.armL.rotation.x = swing;
    astro.userData.armR.rotation.x = -swing;
    astro.userData.legL.rotation.x = -swing;
    astro.userData.legR.rotation.x = swing;
    astro.position.y += moving && state.pos.y <= gy + 0.05 ? Math.abs(Math.sin(state.walkPhase)) * 0.14 : 0;

    // beast ambles a slow circuit of the fields
    state.beastAngle += dt * 0.03;
    const bx = Math.cos(state.beastAngle) * 74, bz = Math.sin(state.beastAngle) * 64 - 8;
    beast.position.set(bx, groundHeight(bx, bz), bz);
    beast.rotation.y = -state.beastAngle - Math.PI / 2 + Math.PI;
    beast.position.y += Math.sin(t * 1.1) * 0.14;

    // interactions
    let hint = '';
    for (const c of clusters) {
      if (c.taken) continue;
      const d = Math.hypot(state.pos.x - c.x, state.pos.z - c.z);
      if (d < 6) {
        hint = 'Press E to gather the resonance crystal';
        if (input.interact) {
          c.taken = true; c.group.visible = false;
          state.crystals++;
          if (events.onCrystal) events.onCrystal(state.crystals, c.quest);
        }
      }
    }
    const bd = beast.position.distanceTo(state.pos);
    if (bd < 11 && !state.beastScanned) {
      hint = hint || 'Press E to scan this creature';
      if (input.interact) {
        state.beastScanned = true;
        if (events.onBeast) events.onBeast();
      }
    }
    const ld = Math.hypot(state.pos.x - 10, state.pos.z - 14);
    if (ld < 7) hint = 'Hold F to return to orbit';
    state.hint = hint;
    state.nearLander = ld < 7;

    // third-person camera: behind the walker's facing, smoothed
    const want = new THREE.Vector3(
      state.pos.x - Math.sin(state.yaw) * 11,
      state.pos.y + 5.2,
      state.pos.z - Math.cos(state.yaw) * 11,
    );
    state.camPos.lerp(want, Math.min(1, dt * 4));
    state.camPos.y = Math.max(state.camPos.y, groundHeight(state.camPos.x, state.camPos.z) + 2.2);
    state.lookTarget = new THREE.Vector3(state.pos.x, state.pos.y + 2.1, state.pos.z);
    return state;
  }

  return { scene, state, clusters, beast, lander, astro, reset, update, groundHeight };
}
