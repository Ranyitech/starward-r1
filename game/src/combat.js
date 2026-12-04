// Combat: cannon bolts with heat, homing lock-on missiles, pirate fighters,
// and the Red Maw flagship — a boss with three solutions. Destroy it (hull to
// zero), disable it (shoot out all three engine bells AND the comms array so
// it powers down), or talk it down (the story module opens a parley window at
// half hull when the player has earned the intel). Subsystem hits are real
// geometry: the bells and the comms mast carry userData.part tags.

import * as THREE from 'three';
import { buildFlagship, buildFighter, glowSpriteMesh } from './models.js';
import { shipForward, tryFireCannon } from './ship.js';
import { SHIP_TUNING } from './config.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export function createCombat(scene, hooks = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const bolts = [];       // {mesh, vel, life, hostile, dmg}
  const missiles = [];    // {mesh, target, life}
  const booms = [];       // {sprite, t}
  const fighters = [];    // {group, hp, orbit, fireT}
  let flagship = null;
  let parleyOffered = false;

  const boltGeo = new THREE.SphereGeometry(0.85, 8, 6);
  const boltMatP = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
  const boltMatH = new THREE.MeshBasicMaterial({ color: 0xffa03c });

  function spawnBolt(from, dir, speed, hostile, dmg) {
    const mesh = new THREE.Mesh(boltGeo, hostile ? boltMatH : boltMatP);
    mesh.position.copy(from);
    const glow = glowSpriteMesh(hostile ? '#ff9a5c' : '#7fd0ff', 4.2, 0.8);
    mesh.add(glow);
    group.add(mesh);
    bolts.push({ mesh, vel: dir.clone().multiplyScalar(speed), life: 2.6, hostile, dmg });
  }
  function boom(pos, scale = 16, color = '#ffb36b') {
    const s = glowSpriteMesh(color, scale, 0.95);
    s.position.copy(pos);
    group.add(s);
    booms.push({ sprite: s, t: 0, scale });
    if (hooks.onBoom) hooks.onBoom(pos);
  }

  function spawnAmbush(anchorPos, forwardHint) {
    flagship = {
      group: buildFlagship(),
      hp: 420, maxHp: 420,
      enginesAlive: 3, commsAlive: true,
      resolved: null, fireT: 1.6, parleyDone: false,
    };
    flagship.group.position.copy(anchorPos).add(_v.set(forwardHint.x * 620, 60, forwardHint.z * 620));
    flagship.group.lookAt(anchorPos);
    group.add(flagship.group);
    for (let i = 0; i < 6; i++) spawnFighter(anchorPos, i);
    parleyOffered = false;
    return flagship;
  }
  function spawnFighter(anchorPos, i) {
    const f = buildFighter();
    const a = (i / 6) * Math.PI * 2;
    f.position.set(anchorPos.x + Math.cos(a) * 420, anchorPos.y + (i % 3 - 1) * 60, anchorPos.z + Math.sin(a) * 420);
    group.add(f);
    fighters.push({ group: f, hp: 30, orbit: a, fireT: 1 + i * 0.5, seed: i * 1.7 });
  }

  function flagshipPartHit(pos) {
    // returns 'core' | 'engine' | 'comms' | 'hull' by proximity to the parts
    if (!flagship) return null;
    const u = flagship.group.userData;
    u.core.getWorldPosition(_v2);
    if (pos.distanceTo(_v2) < 11) return 'core';
    for (const b of u.engines) { b.getWorldPosition(_v2); if (pos.distanceTo(_v2) < 10) return 'engine'; }
    u.comms.getWorldPosition(_v2);
    if (pos.distanceTo(_v2) < 12 && flagship.commsAlive) return 'comms';
    flagship.group.getWorldPosition(_v2);
    if (pos.distanceTo(_v2) < 58) return 'hull';
    return null;
  }

  function damageFlagship(part, dmg, hitPos) {
    if (!flagship || flagship.resolved) return;
    const u = flagship.group.userData;
    if (part === 'engine') {
      // engine bells take focused damage; each bell has its own pool tracked
      // by distance falloff — simplified: chip the engine pool
      flagship.enginePool = (flagship.enginePool ?? 120) - dmg;
      boom(hitPos, 8, '#ffb36b');
      if (flagship.enginePool <= 0 && flagship.enginesAlive > 0) {
        flagship.enginesAlive = 0;
        for (const b of u.engines) b.material = b.material.clone(), b.material.color?.setHex?.(0x1a1a1a);
        if (hooks.onSubsystem) hooks.onSubsystem('engines');
        checkDisabled();
      }
      flagship.hp -= dmg * 0.35;
    } else if (part === 'comms') {
      flagship.commsPool = (flagship.commsPool ?? 55) - dmg;
      boom(hitPos, 8, '#ffd9a0');
      if (flagship.commsPool <= 0 && flagship.commsAlive) {
        flagship.commsAlive = false;
        u.comms.visible = false;
        if (hooks.onSubsystem) hooks.onSubsystem('comms');
        checkDisabled();
      }
      flagship.hp -= dmg * 0.35;
    } else {
      flagship.hp -= part === 'core' ? dmg * 1.6 : dmg;
      boom(hitPos, part === 'core' ? 12 : 8, part === 'core' ? '#ff8a4c' : '#ffb36b');
    }
    if (flagship.hp <= flagship.maxHp * 0.5 && !parleyOffered) {
      parleyOffered = true;
      if (hooks.onParleyWindow) hooks.onParleyWindow();
    }
    if (flagship.hp <= 0 && !flagship.resolved) {
      flagship.resolved = 'destroyed';
      flagship.hp = 0;
      boom(flagship.group.position, 90, '#ff9a5c');
      boom(flagship.group.position, 50, '#ffe2b0');
      flagship.group.visible = false;
      if (hooks.onResolved) hooks.onResolved('destroyed');
    }
  }
  function checkDisabled() {
    if (flagship && !flagship.resolved && flagship.enginesAlive === 0 && !flagship.commsAlive) {
      flagship.resolved = 'disabled';
      if (hooks.onResolved) hooks.onResolved('disabled');
    }
  }
  function parley() {
    if (flagship && !flagship.resolved) {
      flagship.resolved = 'parley';
      if (hooks.onResolved) hooks.onResolved('parley');
    }
  }

  function nearestHostile(pos, coneDir, maxDist = 1500) {
    let best = null, bestScore = -1;
    const consider = (obj, p, kind) => {
      const d = pos.distanceTo(p);
      if (d > maxDist) return;
      _v.copy(p).sub(pos).normalize();
      const dot = coneDir ? _v.dot(coneDir) : 1;
      if (coneDir && dot < 0.55) return;
      const score = dot * 2 - d / maxDist;
      if (score > bestScore) { bestScore = score; best = { obj, pos: p.clone(), kind, dist: d }; }
    };
    for (const f of fighters) consider(f, f.group.position, 'fighter');
    if (flagship && !flagship.resolved) {
      flagship.group.userData.core.getWorldPosition(_v2);
      consider(flagship, _v2, 'flagship');
    }
    return best;
  }

  const lockState = { target: null, progress: 0 };
  function updateLock(dt, shipState, wantLock) {
    shipForward(shipState, _v);
    const found = nearestHostile(shipState.pos, _v);
    if (wantLock && found && (!lockState.target || lockState.target.obj === found.obj)) {
      lockState.target = found;
      lockState.progress += dt / SHIP_TUNING.lockTime;
    } else if (found && !lockState.target) {
      lockState.target = found; lockState.progress = 0;
    } else if (!found) {
      lockState.target = null; lockState.progress = 0;
    } else if (lockState.target && lockState.target.obj !== found.obj) {
      lockState.target = found; lockState.progress = 0;
    }
    if (lockState.target) {
      // refresh position
      if (lockState.target.kind === 'fighter') lockState.target.pos.copy(lockState.target.obj.group.position);
      else flagship.group.userData.core.getWorldPosition(lockState.target.pos);
    }
    lockState.progress = Math.min(1, lockState.progress);
    return lockState;
  }

  function fireMissile(shipState) {
    if (!lockState.target || lockState.progress < 1 || shipState.missiles <= 0) return false;
    shipState.missiles--;
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    mesh.add(glowSpriteMesh('#ffb36b', 5, 0.85));
    shipForward(shipState, _v);
    mesh.position.copy(shipState.pos).addScaledVector(_v, 10);
    group.add(mesh);
    missiles.push({ mesh, target: lockState.target, life: 7, vel: _v.clone().multiplyScalar(120) });
    lockState.progress = 0;
    if (hooks.onMissile) hooks.onMissile();
    return true;
  }

  function fireCannon(shipState) {
    if (!tryFireCannon(shipState)) return false;
    shipForward(shipState, _v);
    const from = shipState.pos.clone().addScaledVector(_v, 12);
    from.y -= 0.6;
    spawnBolt(from, _v.clone(), 620, false, 7);
    if (hooks.onCannon) hooks.onCannon();
    return true;
  }

  function update(dt, shipState, t) {
    const alive = shipState.alive;
    // fighters: spiral strafes around the player
    for (let i = fighters.length - 1; i >= 0; i--) {
      const f = fighters[i];
      f.orbit += dt * 0.55;
      const rad = 150 + Math.sin(t * 0.6 + f.seed) * 46;
      _v.set(
        shipState.pos.x + Math.cos(f.orbit) * rad,
        shipState.pos.y + Math.sin(t * 0.9 + f.seed * 2) * 36,
        shipState.pos.z + Math.sin(f.orbit) * rad,
      );
      f.group.position.lerp(_v, Math.min(1, dt * 1.7));
      f.group.lookAt(shipState.pos);
      f.fireT -= dt;
      if (f.fireT <= 0 && alive && f.group.position.distanceTo(shipState.pos) < 330) {
        f.fireT = 2.3 + (f.seed % 1) * 0.9;
        _v.copy(shipState.pos).sub(f.group.position).normalize();
        spawnBolt(f.group.position.clone(), _v.clone(), 300, true, 5);
      }
    }
    // flagship: holds a 560–780 band, turrets volley
    if (flagship && !flagship.resolved) {
      const fg = flagship.group;
      _v.copy(shipState.pos).sub(fg.position);
      const d = _v.length();
      _v.normalize();
      const want = flagship.enginesAlive === 0 ? 0 : (d > 780 ? 26 : d < 560 ? -18 : 0);
      fg.position.addScaledVector(_v, want * dt);
      fg.lookAt(shipState.pos.x, fg.position.y, shipState.pos.z);
      fg.userData.core.rotation.y = t * 1.4;
      fg.userData.core.material.emissiveIntensity = 3 + Math.sin(t * 3.2) * 1.1;
      flagship.fireT -= dt;
      const rate = flagship.commsAlive ? 1.5 : 2.6;
      if (flagship.fireT <= 0 && alive && d < 1300) {
        flagship.fireT = rate;
        for (const tur of fg.userData.turrets) {
          tur.getWorldPosition(_v2);
          _v.copy(shipState.pos).sub(_v2).normalize();
          spawnBolt(_v2.clone(), _v.clone(), 330, true, 6);
        }
        if (hooks.onVolley) hooks.onVolley();
      }
    }
    // bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.mesh.position.addScaledVector(b.vel, dt);
      b.life -= dt;
      let kill = b.life <= 0;
      if (!b.hostile) {
        for (let j = fighters.length - 1; j >= 0; j--) {
          if (b.mesh.position.distanceTo(fighters[j].group.position) < 10) {
            fighters[j].hp -= b.dmg;
            boom(b.mesh.position, 9);
            if (fighters[j].hp <= 0) {
              boom(fighters[j].group.position, 22, '#ff9a5c');
              group.remove(fighters[j].group);
              fighters.splice(j, 1);
              if (hooks.onFighterDown) hooks.onFighterDown();
            }
            kill = true; break;
          }
        }
        if (!kill && flagship && !flagship.resolved) {
          const part = flagshipPartHit(b.mesh.position);
          if (part) { damageFlagship(part, b.dmg, b.mesh.position.clone()); kill = true; }
        }
      } else if (alive && b.mesh.position.distanceTo(shipState.pos) < 8.5) {
        if (hooks.onPlayerHit) hooks.onPlayerHit(b.dmg, b.mesh.position.clone());
        kill = true;
      }
      if (kill) { group.remove(b.mesh); bolts.splice(i, 1); }
    }
    // missiles: home, then hit
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.life -= dt;
      const tp = m.target.kind === 'fighter' && fighters.includes(m.target.obj)
        ? m.target.obj.group.position : m.target.pos;
      _v.copy(tp).sub(m.mesh.position);
      const d = _v.length();
      _v.normalize();
      m.vel.lerp(_v.multiplyScalar(300), Math.min(1, dt * 3.4));
      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.lookAt(_v2.copy(m.mesh.position).add(m.vel));
      let kill = m.life <= 0;
      if (d < 13) {
        if (m.target.kind === 'fighter' && fighters.includes(m.target.obj)) {
          m.target.obj.hp -= 34;
          boom(m.mesh.position, 12);
          if (m.target.obj.hp <= 0) {
            boom(m.target.obj.group.position, 22, '#ff9a5c');
            group.remove(m.target.obj.group);
            fighters.splice(fighters.indexOf(m.target.obj), 1);
            if (hooks.onFighterDown) hooks.onFighterDown();
          }
        } else if (flagship && !flagship.resolved) {
          const part = flagshipPartHit(m.mesh.position) || 'hull';
          damageFlagship(part, 34, m.mesh.position.clone());
        }
        kill = true;
      }
      if (kill) { group.remove(m.mesh); missiles.splice(i, 1); }
    }
    // explosions
    for (let i = booms.length - 1; i >= 0; i--) {
      const b = booms[i];
      b.t += dt;
      const k = b.t / 0.55;
      b.sprite.scale.setScalar(b.scale * (0.4 + k * 1.3));
      b.sprite.material.opacity = 0.95 * (1 - k);
      if (k >= 1) { group.remove(b.sprite); booms.splice(i, 1); }
    }
  }

  return {
    spawnAmbush, update, fireCannon, fireMissile, updateLock, parley,
    get flagship() { return flagship; },
    get fighters() { return fighters; },
    get inCombat() { return fighters.length > 0 || (flagship && !flagship.resolved); },
    clear() {
      for (const f of fighters) group.remove(f.group);
      fighters.length = 0;
      if (flagship) { group.remove(flagship.group); flagship = null; }
    },
  };
}
