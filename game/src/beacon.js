// beacon.js: the mainline guidance system. The current quest target wears a
// golden light pillar visible across the whole map, a pulsing ground ring,
// and a floating rotating diamond; the HUD gains an edge-clamped navigation
// marker with the target's name and distance, and the route line at the
// bottom of the screen always names the next action. A new player should
// never have to ask "where do I go?" — follow the gold beacon.

import * as THREE from 'three';
import { PALETTE } from './config.js';
import { glowSprite } from './models.js';
import { Hud, setRouteLine } from './hud.js';

export const Beacon = {
  group: null,
  pillar: null,
  ring: null,
  diamond: null,
  halo: null,
  target: null, // { name, position: THREE.Vector3 (live), action: string, scale }
  time: 0,
};

export function buildBeacon(scene) {
  const g = new THREE.Group();
  const gold = PALETTE.beaconGold;
  // Light pillar: a tall additive cylinder, brighter at the core.
  const pillarMat = new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(9, 13, 1500, 18, 1, true), pillarMat);
  pillar.position.y = 750;
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.5, 1500, 12, 1, true), coreMat);
  core.position.y = 750;
  // Pulsing ground ring.
  const ringMat = new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  // Floating diamond marker.
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(7), new THREE.MeshStandardMaterial({ color: 0xffc84d, emissive: 0xffa726, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.4 }));
  const halo = glowSprite(gold, 60, 0.55);
  g.add(pillar, core, ring, diamond, halo);
  g.visible = false;
  scene.add(g);
  Object.assign(Beacon, { group: g, pillar, ring, diamond, halo });
  return g;
}

export function setBeaconTarget(target) {
  Beacon.target = target;
  if (Beacon.group) Beacon.group.visible = !!target;
  if (!target) setRouteLine('');
}

export function clearBeacon() { setBeaconTarget(null); }

// Called every frame: place the beacon on its target, animate it, project
// the nav marker, and refresh the route line text.
const _v = new THREE.Vector3();
export function updateBeacon(dt, camera, shipPos) {
  const b = Beacon;
  if (!b.group) return;
  b.time += dt;
  const t = b.target;
  if (!t) { setRouteLine(''); return; }
  const pos = typeof t.position === 'function' ? t.position() : t.position;
  const scale = t.scale || 60;
  b.group.position.copy(pos);
  b.ring.scale.setScalar(scale * (1 + 0.12 * Math.sin(b.time * 2.4)));
  b.ring.position.y = -pos.y * 0 + (t.ringLift || 2);
  b.ring.material.opacity = 0.45 + 0.3 * Math.sin(b.time * 2.4);
  b.diamond.position.y = (t.diamondHeight || 55) + Math.sin(b.time * 1.7) * 6;
  b.diamond.rotation.y += dt * 1.4;
  b.diamond.rotation.x = Math.sin(b.time * 0.9) * 0.25;
  b.halo.position.y = b.diamond.position.y;
  b.pillar.material.opacity = 0.13 + 0.05 * Math.sin(b.time * 2.0);

  // Nav marker: project to screen; if off-screen or behind, clamp to the
  // viewport edge and add a direction arrow.
  const marker = Hud.els['nav-marker'];
  const label = Hud.els['nav-label'];
  if (marker && camera) {
    _v.copy(pos).project(camera);
    const behind = _v.z > 1;
    let x = _v.x, y = _v.y;
    if (behind) { x = -x; y = -1.2; }
    const margin = 0.86;
    const clampedX = Math.max(-margin, Math.min(margin, x));
    const clampedY = Math.max(-margin, Math.min(margin, y));
    const onScreen = !behind && Math.abs(x) <= margin && Math.abs(y) <= margin;
    const sx = (clampedX * 0.5 + 0.5) * window.innerWidth;
    const sy = (-clampedY * 0.5 + 0.5) * window.innerHeight;
    marker.style.transform = `translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px) translate(-50%, -130%)`;
    marker.classList.add('visible');
    marker.classList.toggle('edge', !onScreen);
    const dist = Math.round(shipPos.distanceTo(pos));
    const arrow = onScreen ? '◇' : arrowFor(clampedX - x, clampedY - y, x, y);
    label.textContent = `${arrow} ${t.name} · ${dist}`;
  }
  setRouteLine(`◇ ${t.name} · ${Math.round(shipPos.distanceTo(pos))} — ${t.action}`);
}

function arrowFor(dx, dy, x, y) {
  // Point from the clamped marker back toward the true (off-screen) spot.
  const ang = Math.atan2(-(y), x);
  const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  const idx = Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return arrows[idx];
}

export function hideNavMarker() {
  const marker = Hud.els['nav-marker'];
  if (marker) marker.classList.remove('visible');
}
