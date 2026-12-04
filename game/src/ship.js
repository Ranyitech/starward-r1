// The player ship: constant-cruise flight model with boost and brake, a
// shield that regens after a calm spell, cannon heat and a missile rack.
// Steering: A/D yaw is applied directly about +Y — with the ship's +Z
// forward and the chase camera behind, a positive yaw swings the nose
// toward screen-left, so A turns left and D turns right.

import * as THREE from 'three';
import { SHIP_TUNING } from './config.js';

export function createShipState() {
  return {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    speed: SHIP_TUNING.cruise,
    hull: 100, shield: 100, fuel: 100,
    heat: 0, overheated: false,
    missiles: SHIP_TUNING.missileAmmo,
    calmTime: 0, alive: true,
    mods: { shieldMul: 1, thrustMul: 1, scanMul: 1 },
  };
}

const _fwd = new THREE.Vector3();
const _q = new THREE.Quaternion();
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);

export function shipForward(state, out = new THREE.Vector3()) {
  return out.set(0, 0, 1).applyQuaternion(state.quat);
}

// steer: {yaw, pitch, boost, brake} each in [-1, 1] / boolean.
export function stepShip(state, steer, dt) {
  const T = SHIP_TUNING;
  _q.setFromAxisAngle(AXIS_Y, steer.yaw * T.yawRate * dt);
  state.quat.multiply(_q);
  _q.setFromAxisAngle(AXIS_X, -steer.pitch * T.pitchRate * dt);
  state.quat.multiply(_q);
  state.quat.normalize();

  let target = T.cruise * state.mods.thrustMul;
  if (steer.boost && state.fuel > 0) {
    target *= T.boostMul;
    state.fuel = Math.max(0, state.fuel - T.fuelBurn * (state.mods.fuelSave ? 0.5 : 1) * dt);
  }
  if (steer.brake) target *= T.brakeMul;
  state.speed += (target - state.speed) * Math.min(1, dt * 1.6);

  shipForward(state, _fwd);
  state.pos.addScaledVector(_fwd, state.speed * dt);

  // cannon heat cools whenever the trigger is not being poured on
  state.heat = Math.max(0, state.heat - T.heatCool * dt);
  if (state.heat < 0.55) state.overheated = false;

  // shield regen after five calm seconds
  state.calmTime += dt;
  const shieldCap = state.maxShield || 100;
  if (state.calmTime > 5 && state.shield < shieldCap) {
    state.shield = Math.min(shieldCap, state.shield + T.shieldRegen * state.mods.shieldMul * dt);
  }
  return state;
}

export function damageShip(state, dmg) {
  if (!state.alive) return 0;
  state.calmTime = 0;
  let absorbed = 0;
  if (state.shield > 0) {
    absorbed = Math.min(state.shield, dmg);
    state.shield -= absorbed;
    dmg -= absorbed;
  }
  if (dmg > 0) {
    state.hull -= dmg;
    if (state.hull <= 0) { state.hull = 0; state.alive = false; }
  }
  return absorbed + dmg;
}

export function tryFireCannon(state) {
  if (state.overheated) return false;
  state.heat += SHIP_TUNING.cannonHeat;
  if (state.heat >= 1) { state.heat = 1; state.overheated = true; }
  return true;
}
