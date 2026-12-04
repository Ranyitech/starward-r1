// combat.js: the Redjaw ambush. One flagship with three targetable systems
// (the caged core — the weak point — the engines, and the comms mast), five
// turrets that fire telegraphed volleys, and three fighters that strafe.
// The fight has three real resolutions: destroy the core, disable engines
// AND comms, or negotiate (unlocked by story flags — see main.js). A fourth
// emergency exit exists: survive while the jump drive charges and run.

import * as THREE from 'three';
import { COMBAT_TUNING } from './config.js';
import { buildFlagship, buildFighter, glowSprite } from './models.js';
import { held } from './input.js';
import { Sfx } from './audio.js';
import { toast, setBossBar, flashVignette } from './hud.js';

export const Combat = {
  active: false,
  resolved: null, // 'destroyed' | 'disabled' | 'negotiated' | 'escaped'
  flagship: null,
  fighters: [],
  boss: null,
  bolts: [],
  missiles: [],
  tracers: [],
  lockTarget: null,
  lockProgress: 0,
  cannonTimer: 0,
  missileTimer: 0,
  volleyTimer: 5,
  volleyWarning: 0,
  jumpCharge: 0,
  time: 0,
};

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export function startAmbush(scene, ambushPos, shipPos) {
  const fs = buildFlagship();
  fs.position.copy(ambushPos);
  fs.lookAt(shipPos.x, ambushPos.y, shipPos.z);
  scene.add(fs);
  Combat.flagship = fs;
  Combat.boss = {
    hull: COMBAT_TUNING.flagshipHull,
    core: COMBAT_TUNING.flagshipHull * COMBAT_TUNING.flagshipCoreShare,
    engines: COMBAT_TUNING.engineHealth,
    comms: COMBAT_TUNING.commsHealth,
    maxHull: COMBAT_TUNING.flagshipHull,
    maxCore: COMBAT_TUNING.flagshipHull * COMBAT_TUNING.flagshipCoreShare,
    maxEngines: COMBAT_TUNING.engineHealth,
    maxComms: COMBAT_TUNING.commsHealth,
  };
  Combat.fighters = [];
  for (let i = 0; i < 3; i++) {
    const f = buildFighter();
    f.position.copy(ambushPos).add(_v.set(Math.cos(i * 2.1) * 130, 24 - i * 14, Math.sin(i * 2.1) * 130));
    scene.add(f);
    Combat.fighters.push({ group: f, hp: COMBAT_TUNING.fighterHealth, angle: i * 2.1, fireTimer: 2 + i * 1.3, alive: true });
  }
  Combat.active = true;
  Combat.resolved = null;
  Combat.jumpCharge = 0;
  Combat.volleyTimer = 6;
  Combat.volleyWarning = 0;
  Combat.time = 0;
  setBossBar(true, bossFractions());
  return Combat;
}

function bossFractions() {
  const b = Combat.boss;
  return { hull: b.hull / b.maxHull, core: b.core / b.maxCore, engines: b.engines / b.maxEngines, comms: b.comms / b.maxComms };
}

export function negotiationAvailable(state) {
  return state.flags.decodedPrivately && state.fragments.size >= COMBAT_TUNING.negotiateMinFragments;
}

export function resolveNegotiated() {
  if (!Combat.active || Combat.resolved) return;
  Combat.resolved = 'negotiated';
  Combat.active = false;
  setBossBar(false);
  toast('Redjaw stands down. The corridor holds — for now.', 4);
}

export function cleanupCombat(scene) {
  if (Combat.flagship) { scene.remove(Combat.flagship); Combat.flagship = null; }
  for (const f of Combat.fighters) scene.remove(f.group);
  Combat.fighters = [];
  for (const b of Combat.bolts) scene.remove(b.mesh);
  for (const m of Combat.missiles) scene.remove(m.mesh);
  for (const t of Combat.tracers) scene.remove(t.mesh);
  Combat.bolts = []; Combat.missiles = []; Combat.tracers = [];
  setBossBar(false);
}

// Damage one part of the flagship; returns the resolution if the hit ends it.
function damageBoss(part, amount, events) {
  const b = Combat.boss;
  if (!b || Combat.resolved) return;
  if (part === 'core') { b.core -= amount; b.hull -= amount * 0.7; }
  else if (part === 'engines') { b.engines -= amount; b.hull -= amount * 0.3; }
  else if (part === 'comms') { b.comms -= amount; b.hull -= amount * 0.3; }
  else { b.hull -= amount; }
  if (Combat.flagship) {
    const coreBall = Combat.flagship.userData.coreBall;
    if (coreBall) coreBall.material.emissiveIntensity = 1.2 + Math.max(0, b.core / b.maxCore) * 2.4;
  }
  setBossBar(true, bossFractions());
  if (b.core <= 0 || b.hull <= 0) {
    Combat.resolved = 'destroyed';
    Combat.active = false;
    Sfx.explosion(true);
    events.onFlagshipDestroyed();
  } else if (b.engines <= 0 && b.comms <= 0) {
    Combat.resolved = 'disabled';
    Combat.active = false;
    Sfx.explosion(false);
    events.onFlagshipDisabled();
  }
}

// Pick what the cannon is pointing at: nearest part within a narrow cone.
function aimTarget(shipGroup, forward) {
  const origin = shipGroup.position;
  let best = null;
  const consider = (name, worldPos, radius, ref) => {
    _v.copy(worldPos).sub(origin);
    const dist = _v.length();
    if (dist > 1100) return;
    const ang = _v.normalize().angleTo(forward);
    if (ang < 0.11 + Math.atan2(radius, dist) && (!best || dist < best.dist)) {
      best = { part: name, dist, ref, point: worldPos };
    }
  };
  if (Combat.flagship && !Combat.resolved) {
    const fs = Combat.flagship;
    consider('hull', fs.position, 46, null);
    const corePos = fs.localToWorld(new THREE.Vector3(0, -2, -14));
    consider('core', corePos, 9, null);
    consider('engines', fs.localToWorld(new THREE.Vector3(0, 1, -52)), 13, null);
    consider('comms', fs.localToWorld(new THREE.Vector3(9, 24, -20)), 8, null);
  }
  for (const f of Combat.fighters) {
    if (f.alive) consider('fighter', f.group.position, 7, f);
  }
  return best;
}

function spawnTracer(scene, from, to, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const mesh = new THREE.Line(geo, mat);
  scene.add(mesh);
  Combat.tracers.push({ mesh, life: 0.09 });
}

function spawnBolt(scene, from, dir, speed, friendly = false) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(friendly ? 0.9 : 1.3, 8, 6),
    new THREE.MeshBasicMaterial({ color: friendly ? 0x7ad7ff : 0xff6a3a }));
  mesh.position.copy(from);
  const halo = glowSprite(friendly ? 0x37c8ff : 0xff7a2a, friendly ? 4 : 6, 0.7);
  mesh.add(halo);
  scene.add(mesh);
  Combat.bolts.push({ mesh, vel: dir.clone().multiplyScalar(speed), life: 3.2, friendly });
}

function spawnExplosion(scene, pos, scale = 1) {
  const flash = glowSprite(0xffa03a, 26 * scale, 0.95);
  flash.position.copy(pos);
  scene.add(flash);
  Combat.tracers.push({ mesh: flash, life: 0.5, fadeSprite: true });
  Sfx.explosion(scale > 1.2);
}

// Main per-frame combat update. events: onPlayerDamage(n), onFlagship*,
// onLockState(text) for the HUD weapon slot.
export function updateCombat(dt, scene, shipGroup, forward, state, events) {
  if (!Combat.flagship) return;
  Combat.time += dt;
  const shipPos = shipGroup.position;

  // Tracers and explosions fade.
  for (let i = Combat.tracers.length - 1; i >= 0; i--) {
    const t = Combat.tracers[i];
    t.life -= dt;
    if (t.mesh.material) t.mesh.material.opacity = Math.max(0, t.life / (t.fadeSprite ? 0.5 : 0.09));
    if (t.life <= 0) { scene.remove(t.mesh); Combat.tracers.splice(i, 1); }
  }
  if (!Combat.active) return;

  const fs = Combat.flagship;
  // Flagship keeps a fighting distance and turns to face the Kestrel.
  _v.copy(shipPos).sub(fs.position); _v.y *= 0.4;
  const distToShip = _v.length();
  const desiredYaw = Math.atan2(_v.x, _v.z);
  fs.rotation.y += clampAngle(desiredYaw - fs.rotation.y) * Math.min(1, dt * 0.5);
  if (distToShip > 620) fs.position.addScaledVector(_v.normalize(), dt * 26);
  if (distToShip < 340) fs.position.addScaledVector(_v.normalize(), -dt * 18);
  fs.userData.cageA.rotation.x += dt * 0.8;
  fs.userData.cageB.rotation.y += dt * 0.6;
  const corePulse = 1 + Math.sin(Combat.time * 3.2) * 0.08;
  fs.userData.core.scale.setScalar(corePulse);

  // --- Player cannon (J or mouse) -------------------------------------------
  Combat.cannonTimer -= dt;
  if ((held('KeyJ')) && Combat.cannonTimer <= 0) {
    Combat.cannonTimer = state.tuning.cannonCooldown;
    Sfx.laser();
    const muzzle = shipPos.clone().addScaledVector(forward, 12);
    const hit = aimTarget(shipGroup, forward);
    if (hit) {
      spawnTracer(scene, muzzle, hit.point.clone(), 0x7ad7ff);
      if (hit.part === 'fighter') {
        hit.ref.hp -= state.tuning.cannonDamage;
        if (hit.ref.hp <= 0) { hit.ref.alive = false; spawnExplosion(scene, hit.ref.group.position, 0.8); scene.remove(hit.ref.group); events.onFighterDown(hit.ref); }
      } else {
        damageBoss(hit.part, state.tuning.cannonDamage, events);
      }
    } else {
      spawnTracer(scene, muzzle, muzzle.clone().addScaledVector(forward, 500), 0x2f7bff);
    }
  }

  // --- Missiles (K): lock takes missileLockSeconds of steady aim -----------
  Combat.missileTimer -= dt;
  const aim = aimTarget(shipGroup, forward);
  if (aim && (aim.part !== 'hull')) {
    if (Combat.lockTarget !== aim.ref && Combat.lockTarget !== aim.part) { Combat.lockTarget = aim.part === 'fighter' ? aim.ref : aim.part; Combat.lockProgress = 0; }
    Combat.lockProgress += dt;
    if (Math.floor(Combat.lockProgress * 6) !== Math.floor((Combat.lockProgress - dt) * 6)) Sfx.lockTick();
    if (Combat.lockProgress >= state.tuning.missileLockSeconds) events.onLockState('LOCKED');
    else events.onLockState(`LOCK ${Math.round((Combat.lockProgress / state.tuning.missileLockSeconds) * 100)}%`);
  } else {
    Combat.lockProgress = Math.max(0, Combat.lockProgress - dt * 2);
    if (Combat.lockProgress <= 0) Combat.lockTarget = null;
    events.onLockState('');
  }
  if (held('KeyK') && Combat.missileTimer <= 0 && Combat.lockTarget && Combat.lockProgress >= state.tuning.missileLockSeconds && state.missiles > 0) {
    Combat.missileTimer = COMBAT_TUNING.missileCooldown;
    state.missiles -= 1;
    Sfx.missile(); Sfx.locked();
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0xd8e4f0, roughness: 0.4, metalness: 0.6 }));
    mesh.position.copy(shipPos).addScaledVector(forward, 10);
    scene.add(mesh);
    Combat.missiles.push({ mesh, target: Combat.lockTarget, speed: 130, life: 6 });
    Combat.lockProgress = 0; Combat.lockTarget = null;
  }
  for (let i = Combat.missiles.length - 1; i >= 0; i--) {
    const m = Combat.missiles[i];
    m.life -= dt;
    let targetPos = null; let part = null; let fighterRef = null;
    if (typeof m.target === 'string') {
      part = m.target;
      targetPos = part === 'core' ? fs.localToWorld(new THREE.Vector3(0, -2, -14))
        : part === 'engines' ? fs.localToWorld(new THREE.Vector3(0, 1, -52))
        : fs.localToWorld(new THREE.Vector3(9, 24, -20));
    } else if (m.target && m.target.alive) { fighterRef = m.target; targetPos = m.target.group.position; }
    if (!targetPos || m.life <= 0) { scene.remove(m.mesh); Combat.missiles.splice(i, 1); continue; }
    _v.copy(targetPos).sub(m.mesh.position);
    const d = _v.length();
    if (d < 12) {
      spawnExplosion(scene, targetPos, 1);
      if (fighterRef) { fighterRef.hp -= COMBAT_TUNING.missileDamage; if (fighterRef.hp <= 0) { fighterRef.alive = false; scene.remove(fighterRef.group); events.onFighterDown(fighterRef); } }
      else damageBoss(part, COMBAT_TUNING.missileDamage, events);
      scene.remove(m.mesh); Combat.missiles.splice(i, 1);
      continue;
    }
    m.speed = Math.min(340, m.speed + dt * 260);
    m.mesh.position.addScaledVector(_v.normalize(), m.speed * dt);
    m.mesh.lookAt(targetPos);
    m.mesh.rotateX(Math.PI / 2);
  }

  // --- Fighters: orbit and strafe -------------------------------------------
  for (const f of Combat.fighters) {
    if (!f.alive) continue;
    f.angle += dt * 0.55;
    const orbitR = 120 + Math.sin(Combat.time * 0.7 + f.angle) * 36;
    _v.set(Math.cos(f.angle) * orbitR, Math.sin(f.angle * 1.7) * 26, Math.sin(f.angle) * orbitR).add(shipPos);
    f.group.position.lerp(_v, 1 - Math.exp(-dt * 1.6));
    f.group.lookAt(shipPos);
    f.fireTimer -= dt;
    if (f.fireTimer <= 0 && f.group.position.distanceTo(shipPos) < 300) {
      f.fireTimer = 1.6 + Math.random() * 1.2;
      Sfx.enemyLaser();
      _v2.copy(shipPos).sub(f.group.position).normalize();
      spawnBolt(scene, f.group.position.clone(), _v2, 260);
    }
  }

  // --- Flagship turret volleys: warn, then fire ------------------------------
  if (Combat.volleyWarning > 0) {
    Combat.volleyWarning -= dt;
    if (Combat.volleyWarning <= 0) {
      for (const t of fs.userData.turrets) {
        const wp = t.getWorldPosition(new THREE.Vector3());
        for (let k = 0; k < 3; k++) {
          _v2.copy(shipPos).addScaledVector(events.shipVelocity, 0.35 * k).sub(wp).normalize();
          spawnBolt(scene, wp.clone(), _v2, 300);
        }
      }
      Sfx.enemyLaser();
    }
  } else {
    Combat.volleyTimer -= dt;
    if (Combat.volleyTimer <= 0) {
      Combat.volleyTimer = 6.5;
      Combat.volleyWarning = COMBAT_TUNING.volleyWarningSeconds;
      Sfx.alarm();
      toast('REDJAW VOLLEY INCOMING — break hard!', 2);
      events.onVolleyWarning();
    }
  }

  // --- Bolts ------------------------------------------------------------------
  for (let i = Combat.bolts.length - 1; i >= 0; i--) {
    const b = Combat.bolts[i];
    b.life -= dt;
    b.mesh.position.addScaledVector(b.vel, dt);
    if (b.life <= 0) { scene.remove(b.mesh); Combat.bolts.splice(i, 1); continue; }
    if (!b.friendly && b.mesh.position.distanceTo(shipPos) < 13) {
      scene.remove(b.mesh); Combat.bolts.splice(i, 1);
      flashVignette();
      events.onPlayerDamage(4.5, 'bolt');
    }
  }

  // --- Jump-charge escape ------------------------------------------------------
  Combat.jumpCharge += dt;
  if (Combat.jumpCharge >= COMBAT_TUNING.jumpChargeSeconds && !Combat.resolved) {
    Combat.resolved = 'escaped';
    Combat.active = false;
    setBossBar(false);
    events.onJumpReady();
  }
}

function clampAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
