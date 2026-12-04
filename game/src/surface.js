// surface.js: the Vesper crystal fields on foot. Third-person astronaut
// with WASD movement and a jetpack hop, the resonance puzzle (the three core
// clusters light in sequence — collect them in the order they sing), loose
// black-box shards, wandering beasts that startle, and the crystal-storm
// escape that ends the act: when the third core is taken the field exhales,
// and the pilot has one storm window to get back to the lander.

import * as THREE from 'three';
import { SURFACE_TUNING } from './config.js';
import { buildAstronaut } from './models.js';
import { held, axis, updateInteract } from './input.js';
import { Sfx } from './audio.js';
import { toast } from './hud.js';

export const Surface = {
  active: false,
  astronaut: null,
  pos: new THREE.Vector3(0, 0, 14),
  velY: 0,
  facing: Math.PI, // face -Z (toward the field from the lander)
  walkPhase: 0,
  coresCollected: 0,
  resonanceIndex: 0,
  storm: { active: false, timeLeft: 0, warned: false },
  collectHold: 0,
  time: 0,
};

const _camTarget = new THREE.Vector3();
// Must match the surface group's offset in world.js.
export const SURFACE_OFFSET_Y = -9000;

export function enterSurface(scene, parts) {
  if (!Surface.astronaut) {
    Surface.astronaut = buildAstronaut();
    scene.add(Surface.astronaut);
  }
  Surface.astronaut.visible = true;
  Surface.active = true;
  Surface.pos.set(0, parts.heightAt(0, 14), 14);
  Surface.facing = Math.PI;
  Surface.coresCollected = 0;
  Surface.resonanceIndex = 0;
  Surface.storm.active = false;
  Surface.time = 0;
  return Surface;
}

export function exitSurface() {
  Surface.active = false;
  if (Surface.astronaut) Surface.astronaut.visible = false;
}

// The currently-lit core cluster (resonance order is fixed 0,1,2 — the
// sequence the field "sings"). Returns null when all three are collected.
export function currentCore(parts) {
  if (Surface.resonanceIndex >= parts.cores.length) return null;
  return parts.cores[Surface.resonanceIndex];
}

export function updateSurface(dt, camera, parts, state, events) {
  if (!Surface.active || !Surface.astronaut) return;
  Surface.time += dt;
  const T = SURFACE_TUNING;
  const a = Surface.astronaut;

  // Movement: WASD in field space (the camera looks toward -Z over the
  // field), astronaut turns to face the movement direction.
  const mx = axis(['KeyA'], ['KeyD']);
  const mz = axis(['KeyW'], ['KeyS']); // W gives mz=-1: forward on the field is -Z
  const moving = mx !== 0 || mz !== 0;
  if (moving) {
    const targetFacing = Math.atan2(mx, mz);
    let diff = targetFacing - Surface.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    Surface.facing += diff * Math.min(1, dt * 10);
    const len = Math.hypot(mx, mz);
    Surface.pos.x += (mx / len) * T.walkSpeed * dt;
    Surface.pos.z += (mz / len) * T.walkSpeed * dt;
    Surface.walkPhase += dt * 9;
  }
  // Jetpack hop.
  const groundY = parts.heightAt(Surface.pos.x, Surface.pos.z);
  if (held('Space') && Surface.pos.y <= groundY + 0.05) {
    Surface.velY = T.jetSpeed;
    Sfx.jet();
  }
  Surface.velY += T.gravity * dt;
  Surface.pos.y += Surface.velY * dt;
  if (Surface.pos.y < groundY) { Surface.pos.y = groundY; Surface.velY = 0; }
  // Keep the pilot inside the field bowl.
  const rr = Math.hypot(Surface.pos.x, Surface.pos.z);
  if (rr > 195) { Surface.pos.x *= 195 / rr; Surface.pos.z *= 195 / rr; }

  // The astronaut is a child of the surface group, so local field
  // coordinates are correct here; the camera (scene root) needs the offset.
  a.position.set(Surface.pos.x, Surface.pos.y, Surface.pos.z);
  a.rotation.y = Surface.facing;
  // Procedural limb swing.
  const swing = moving ? Math.sin(Surface.walkPhase) * 0.55 : 0;
  a.userData.armL.rotation.x = swing;
  a.userData.armR.rotation.x = -swing;
  a.userData.legL.rotation.x = -swing * 0.9;
  a.userData.legR.rotation.x = swing * 0.9;
  const jetting = Surface.pos.y > groundY + 0.1;
  a.userData.jetGlowL.material.opacity = jetting ? 0.8 : 0;
  a.userData.jetGlowR.material.opacity = jetting ? 0.8 : 0;

  // Camera: third person, south of the pilot looking north over the field
  // (the surface group sits at y = SURFACE_OFFSET_Y in the world).
  _camTarget.set(Surface.pos.x, Surface.pos.y + SURFACE_OFFSET_Y + 6.5, Surface.pos.z + 13.5);
  camera.position.lerp(_camTarget, 1 - Math.exp(-dt * 4.5));
  camera.lookAt(Surface.pos.x, Surface.pos.y + SURFACE_OFFSET_Y + 2.4, Surface.pos.z - 10);

  // Resonance cores: only the lit cluster can be collected; it pulses hard.
  const core = currentCore(parts);
  parts.cores.forEach((c, i) => {
    const isLit = i === Surface.resonanceIndex && !c.collected;
    const pulse = isLit ? 1.6 + Math.sin(Surface.time * 4) * 0.5 : 0.5;
    c.group.userData.mat.emissiveIntensity = c.collected ? 0.08 : pulse;
    c.group.userData.halo.material.opacity = c.collected ? 0.05 : (isLit ? 0.85 : 0.35);
  });
  if (core && !core.collected) {
    const d = horizontalDist(Surface.pos, core.group.position);
    if (d < T.collectRange + 4) {
      events.onNearCore(core);
      if (held('KeyE')) {
        Surface.collectHold += dt;
        if (Surface.collectHold > 0.8) {
          Surface.collectHold = 0;
          core.collected = true;
          Surface.coresCollected += 1;
          Surface.resonanceIndex += 1;
          Sfx.collect();
          events.onCrystalCollected(Surface.coresCollected);
          if (Surface.coresCollected >= 3 && !Surface.storm.active) {
            Surface.storm.active = true;
            Surface.storm.timeLeft = T.stormEscapeSeconds;
            events.onStormStart();
          }
        }
      } else Surface.collectHold = 0;
    }
  }

  // Loose shards: walk close and press E.
  for (const shard of parts.shards) {
    if (shard.collected) continue;
    shard.group.rotation.y += dt * 0.8;
    if (horizontalDist(Surface.pos, shard.group.position) < T.collectRange && held('KeyE')) {
      shard.collected = true;
      shard.group.visible = false;
      Sfx.collect();
      events.onShardCollected(shard);
    }
  }

  // Beasts amble in circles at home; a close pilot startles them off.
  for (const beast of parts.beasts) {
    const b = beast.group;
    if (beast.state === 'amble') {
      beast.angle += dt * 0.12;
      const hx = beast.home.x + Math.cos(beast.angle) * 14;
      const hz = beast.home.z + Math.sin(beast.angle) * 14;
      b.position.x = hx; b.position.z = hz;
      b.position.y = parts.heightAt(hx, hz);
      b.rotation.y = -beast.angle;
      const legSwing = Math.sin(Surface.time * 5 + beast.angle * 3) * 0.3;
      b.userData.legs.forEach((l, i) => { l.rotation.x = i % 2 ? legSwing : -legSwing; });
      if (horizontalDist(Surface.pos, b.position) < 10) { beast.state = 'flee'; beast.fleeTime = 2.4; Sfx.alarm(); }
    } else {
      beast.fleeTime -= dt;
      const away = Math.atan2(b.position.x - Surface.pos.x, b.position.z - Surface.pos.z);
      b.position.x += Math.sin(away) * 34 * dt;
      b.position.z += Math.cos(away) * 34 * dt;
      b.position.y = parts.heightAt(b.position.x, b.position.z);
      b.rotation.y = away;
      if (beast.fleeTime <= 0) { beast.state = 'amble'; beast.home.set(b.position.x, 0, b.position.z); }
    }
  }

  // Storm: the escape clock.
  if (Surface.storm.active) {
    Surface.storm.timeLeft -= dt;
    events.onStormTick(Surface.storm.timeLeft);
    if (Surface.storm.timeLeft <= 0) {
      // The storm catches the pilot at the lander doorstep regardless — it
      // costs time and composure, never the run (demo-friendly failure).
      Surface.storm.active = false;
      Surface.storm.timeLeft = T.stormEscapeSeconds;
      toast('The storm breaks over the field — Beacon hauls you up by winch, dignity unrecovered.', 4);
      events.onStormCaught();
    }
  }

  // Lander return: hold F at the lander once the cores are in (or any time
  // to abort the landing and return to orbit).
  const landerPos = parts.lander.position;
  const nearLander = horizontalDist(Surface.pos, landerPos) < 11;
  if (nearLander) {
    const res = updateInteract(dt, true);
    events.onNearLander(res.progress);
    if (res.fired) events.onReturnToOrbit();
  } else {
    updateInteract(dt, false);
  }
}

function horizontalDist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
