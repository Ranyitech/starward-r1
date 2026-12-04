// input.js: keyboard and mouse state. Everything is polled, nothing depends
// on edge events — on a slow frame a keydown can be missed, but a held key
// cannot. F actions use hold-to-trigger with a cooldown (INTERACT config).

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

// Axis helpers return -1..1 from the usual key pairs.
export function axis(negCodes, posCodes) {
  let v = 0;
  if (anyHeld(...negCodes)) v -= 1;
  if (anyHeld(...posCodes)) v += 1;
  return v;
}

// Hold-F interaction: returns true exactly once when the hold completes,
// then locks out until F is released and the cooldown passes. Progress is
// exposed for the HUD ring/prompt.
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

// Hold-E scanning uses the same pattern but with a caller-chosen duration
// and no latch: continuous progress while held.
export function holdProgress(dt, code, active) {
  if (!active || !held(code)) return 0;
  return dt; // caller accumulates; returning dt keeps this module stateless
}

// One-shot key tap detection for dialogue choices (1/2/3), mute (M), the
// fragment codex (Tab) and pause (P). Taps are consumed by the caller.
const tapQueue = new Set();
export function pollTap(code) {
  if (Keys.down.has(code) && !tapQueue.has(code)) { tapQueue.add(code); return true; }
  if (!Keys.down.has(code)) tapQueue.delete(code);
  return false;
}
