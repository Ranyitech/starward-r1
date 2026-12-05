// input.js: frame-polled keys. F actions: hold-to-trigger, latch + cooldown (INTERACT). E scanning accrues while held.

import { INTERACT } from './config.js';

export const Keys = {
  down: new Set(),
  pressedAt: new Map(),
};

let fHoldTime = 0;
let fCooldown = 0;
let fLatched = false;

export function initInput() {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    Keys.down.add(e.code);
    Keys.pressedAt.set(e.code, performance.now());
    if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => Keys.down.delete(e.code));
  window.addEventListener('blur', () => Keys.down.clear());
}

export function held(code) { return Keys.down.has(code); }

export function anyHeld(...codes) { return codes.some((c) => Keys.down.has(c)); }

export function axis(negCodes, posCodes) {
  let v = 0;
  if (anyHeld(...negCodes)) v -= 1;
  if (anyHeld(...posCodes)) v += 1;
  return v;
}

export function updateInteract(dt, active) {
  fCooldown = Math.max(0, fCooldown - dt);
  if (!active || !held('KeyF') || fCooldown > 0) {
    if (!held('KeyF')) { fLatched = false; }
    if (!active || !held('KeyF')) fHoldTime = 0;
    return { fired: false, progress: fHoldTime / INTERACT.holdSeconds };
  }
  if (fLatched) return { fired: false, progress: 1 };
  fHoldTime += dt;
  if (fHoldTime >= INTERACT.holdSeconds) {
    fHoldTime = 0;
    fLatched = true;
    fCooldown = INTERACT.cooldownSeconds;
    return { fired: true, progress: 1 };
  }
  return { fired: false, progress: fHoldTime / INTERACT.holdSeconds };
}

export function holdProgress(dt, code, active) {
  if (!active || !held(code)) return 0;
  return dt;
}

const tapQueue = new Set();
export function pollTap(code) {
  if (Keys.down.has(code) && !tapQueue.has(code)) { tapQueue.add(code); return true; }
  if (!Keys.down.has(code)) tapQueue.delete(code);
  return false;
}
