// Keyboard state: held keys for flight, edge-triggered presses for menus and
// choices. F-key actions are hold-to-trigger by design (edge detection loses
// presses at low frame rates — a lesson carried over from the prototype).

const held = new Set();
const pressed = new Set();
let started = false;

export function initInput() {
  if (started) return;
  started = true;
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
}

export function isHeld(code) { return held.has(code); }
export function wasPressed(code) { return pressed.has(code); }
export function endFrame() { pressed.clear(); }

export function steerInput() {
  return {
    yaw: (isHeld('KeyA') ? 1 : 0) - (isHeld('KeyD') ? 1 : 0),
    pitch: (isHeld('KeyW') ? 1 : 0) - (isHeld('KeyS') ? 1 : 0),
    boost: isHeld('ShiftLeft') || isHeld('ShiftRight'),
    brake: isHeld('Space'),
  };
}
