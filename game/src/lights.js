import * as THREE from 'three';
export const LightRig = {
  entries: [], engine: null, core: null, crystal: null, gate: null, rim: null,
  register(light, tag, minTier) { this.entries.push({ light, minTier }); this[tag] = light; return light; },
};
export function makeEngineLight() { const l = new THREE.PointLight(0x5fb2ff, 260, 95, 1.8); l.position.set(0, 0, -10); return LightRig.register(l, 'engine', 'low'); }
export function makeCoreLight() { const l = new THREE.PointLight(0xff8a3a, 5200, 0, 1.7); return LightRig.register(l, 'core', 'low'); }
export function makeCrystalLight() { const l = new THREE.PointLight(0xb78cff, 150, 60, 1.7); return LightRig.register(l, 'crystal', 'medium'); }
export function makeGateLight() { const l = new THREE.PointLight(0x37c8ff, 9000, 0, 1.15); return LightRig.register(l, 'gate', 'medium'); }
export function makeRimLight() { const l = new THREE.DirectionalLight(0x6fb7ff, 0.55); l.position.set(-3500, 900, -2600); return LightRig.register(l, 'rim', 'low'); }
