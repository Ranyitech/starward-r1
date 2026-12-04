// ship.js: the Kestrel's flight model and chase camera.
// Steering contract (settled by real playtesting, do not "fix"): the ship's
// nose is +Z, the chase camera sits behind it, and A/D follow the SCREEN —
// A turns left, D turns right. With forward = +Z that means yaw INCREASES on
// A. An earlier build inverted this and the pilot caught it in one minute of
// hands-on flying. W pitches the nose down (stick-forward), S pitches up.

import * as THREE from 'three';
import { SHIP_TUNING } from './config.js';
import { held, axis } from './input.js';
import { Sfx } from './audio.js';

export const Ship = {
  group: null,
  yaw: 0,
  pitch: 0,
  speed: 0,
  velocity: new THREE.Vector3(),
  fuelBurn: 0, // set by update: fuel units consumed this frame
  collisionCooldown: 0,
  boostFactor: 0, // 0..1 for FOV stretch and flame scale
};

const _fwd = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _look = new THREE.Vector3();

export function initShip(group, startPos, startYaw = 0) {
  Ship.group = group;
  group.position.copy(startPos);
  Ship.yaw = startYaw;
  Ship.pitch = 0;
  Ship.speed = SHIP_TUNING.cruiseSpeed * 0.4;
  return Ship;
}

export function shipForward(out = _fwd) {
  out.set(0, 0, 1).applyQuaternion(Ship.group.quaternion);
  return out;
}

// obstacles: [{ position: Vector3, radius }] — planets and stations push the
// ship out and cost hull on a hard contact (reported via onCollide).
export function updateShip(dt, state, obstacles, onCollide) {
  const T = SHIP_TUNING;
  const tune = state.tuning; // refit-adjusted copy owned by main
  // Steering: A left (+yaw), D right (−yaw). Never inverted.
  const yawInput = axis(['KeyD'], ['KeyA']);
  Ship.yaw += yawInput * T.yawRate * dt;
  const pitchInput = axis(['KeyS'], ['KeyW']); // W = nose down = +pitch
  Ship.pitch = THREE.MathUtils.clamp(Ship.pitch + pitchInput * T.pitchRate * dt, -T.maxPitch, T.maxPitch);
  // Gentle auto-level of pitch when no pitch input, keeps flight friendly.
  if (pitchInput === 0) Ship.pitch = THREE.MathUtils.damp(Ship.pitch, 0, 0.25, dt);

  Ship.group.quaternion.setFromEuler(new THREE.Euler(Ship.pitch, Ship.yaw, 0, 'YXZ'));

  const boosting = held('ShiftLeft') || held('ShiftRight');
  const braking = held('Space');
  let target = tune.cruiseSpeed;
  if (boosting && state.fuel > 0.5) target = tune.boostSpeed;
  if (braking) target = T.brakeSpeed;
  Ship.speed = THREE.MathUtils.damp(Ship.speed, target, braking ? 3.2 : 0.8, dt);
  Ship.boostFactor = THREE.MathUtils.damp(Ship.boostFactor, boosting && state.fuel > 0.5 ? 1 : 0, 4, dt);

  // Fuel: boost is thirsty, cruise sips. Refits adjust via state.tuning.
  let burn = 0;
  if (boosting && state.fuel > 0) burn = tune.boostFuelPerSecond * dt;
  else burn = tune.cruiseFuelPerSecond * dt;
  Ship.fuelBurn = burn;

  shipForward(_fwd);
  Ship.velocity.copy(_fwd).multiplyScalar(Ship.speed);
  Ship.group.position.addScaledVector(Ship.velocity, dt);

  // World bounds: a soft wall far outside the lanes.
  const p = Ship.group.position;
  const maxR = 9500;
  if (p.length() > maxR) { p.setLength(maxR); }

  // Collisions: sphere push-out; a fast contact costs hull.
  Ship.collisionCooldown = Math.max(0, Ship.collisionCooldown - dt);
  for (const ob of obstacles) {
    const d = p.distanceTo(ob.position);
    const minD = ob.radius + 9;
    if (d < minD && d > 0.001) {
      const push = _look.copy(p).sub(ob.position).normalize();
      p.copy(ob.position).addScaledVector(push, minD);
      if (Ship.collisionCooldown <= 0 && Ship.speed > 60) {
        Ship.collisionCooldown = 1.2;
        if (onCollide) onCollide(ob);
      }
      Ship.speed = Math.min(Ship.speed, 70);
    }
  }

  // Engine flames breathe with boost.
  const ud = Ship.group.userData;
  if (ud.engines) {
    for (const e of ud.engines) {
      const s = 0.7 + Ship.boostFactor * 1.5 + Math.sin(performance.now() * 0.02) * 0.06;
      e.flame.scale.set(1, s, 1);
      e.flame.material.opacity = 0.35 + Ship.boostFactor * 0.35;
      e.halo.material.opacity = 0.45 + Ship.boostFactor * 0.4;
    }
  }
  return Ship;
}

// Chase camera: sits behind and above the ship in ship space, lags on turns,
// and stretches its FOV slightly under boost for a sense of speed.
export function updateChaseCamera(camera, dt) {
  const g = Ship.group;
  _desiredCam.set(0, 6.5, -21).applyQuaternion(g.quaternion).add(g.position);
  const k = 1 - Math.exp(-dt * 5.2);
  camera.position.lerp(_desiredCam, k);
  _look.copy(g.position).addScaledVector(shipForward(new THREE.Vector3()), 30);
  camera.lookAt(_look);
  const targetFov = 62 + Ship.boostFactor * 9;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt);
    camera.updateProjectionMatrix();
  }
}
