// Survey & salvage, rebuilt around the tuning minigame: a scan is no longer
// "hold E and wait". The player rides the A/D keys to keep the ship's receiver
// frequency on top of a drifting signal; alignment quality drives decode
// speed, and a clean lock earns the intel bonus the story system hands out.
// Two layers per world — surface pass, then a deep pass that pays artifacts.

import * as THREE from 'three';
import { WORLD } from './config.js';
import { makeRng } from './random.js';

// Target definitions. `frag` names a story fragment id the completion grants;
// the story module owns what fragments mean — survey only reports them.
export function buildTargets() {
  const targets = [];
  const all = [
    ...WORLD.planets.map((p) => ({ ...p, kind: 'planet' })),
    { ...WORLD.ailriss, kind: 'planet' },
    { ...WORLD.terra, kind: 'planet' },
  ];
  for (const p of all) {
    targets.push({
      id: `sv-${p.name}`, name: p.name, kind: 'planet',
      pos: new THREE.Vector3().fromArray(p.pos), r: p.r,
      layers: [false, false],
      rewards: [
        { data: 12 },
        { data: 10, artifact: 1, frag: `frag-planet-${p.name}` },
      ],
    });
  }
  WORLD.derelicts.forEach((d, i) => {
    targets.push({
      id: `dr-${i}`, name: d.name, kind: 'derelict',
      pos: new THREE.Vector3().fromArray(d.pos), r: d.r,
      layers: [false],
      rewards: [{ data: 6, alloy: 3, frag: `frag-derelict-${i}` }],
    });
  });
  targets.push({
    id: 'wreck', name: WORLD.wreck.name, kind: 'wreck',
    pos: new THREE.Vector3().fromArray(WORLD.wreck.pos), r: WORLD.wreck.r,
    layers: [false],
    rewards: [{ data: 8, alloy: 2, frag: 'frag-wreck-1' }],
  });
  return targets;
}

export function nearestTarget(targets, pos, maxDist = 99999) {
  let best = null, bestD = maxDist;
  for (const t of targets) {
    if (t.layers.every(Boolean)) continue;
    const d = pos.distanceTo(t.pos) - t.r;
    if (d < bestD) { bestD = d; best = t; }
  }
  return { target: best, dist: bestD };
}

export function nextLayer(t) {
  return t.layers.findIndex((l) => !l);
}

// --- the tuning minigame ------------------------------------------------------
export function createTuner(rng = makeRng((Math.random() * 1e9) | 0)) {
  return {
    active: false,
    target: null, layer: 0,
    freq: 50, goal: 50, drift: 0, align: 0, progress: 0,
    wobble: rng() * 10,
    start(target, layer) {
      this.active = true;
      this.target = target; this.layer = layer;
      this.freq = 30 + rng() * 8;
      this.goal = 62 + rng() * 22;
      this.drift = 0; this.align = 0; this.progress = 0;
    },
    cancel() { this.active = false; this.target = null; },
    // steer: -1..1 from A/D. Returns 'done' on completion.
    update(dt, steer, scanMul = 1) {
      if (!this.active) return null;
      this.wobble += dt;
      // the signal wanders; the player chases it
      this.drift = Math.sin(this.wobble * 0.7) * 6 + Math.sin(this.wobble * 1.9) * 2.4;
      this.freq += steer * 26 * dt;
      this.freq = Math.max(15, Math.min(95, this.freq));
      const err = Math.abs(this.freq - (this.goal + this.drift));
      this.align = Math.max(0, 1 - err / (this.wide ? 18 : 13));
      this.progress += this.align * dt * 0.16 * scanMul;
      if (this.progress >= 1) {
        const t = this.target, layer = this.layer;
        t.layers[layer] = true;
        this.cancel();
        return { target: t, layer };
      }
      return null;
    },
    waveY(x, t) {
      // what the HUD draws: goal wave (dim) and player wave (bright)
      const goal = Math.sin(x * 0.11 + t * 2.2) * Math.sin((this.goal + this.drift) * 0.14 + x * 0.02);
      const mine = Math.sin(x * 0.11 + t * 2.2) * Math.sin(this.freq * 0.14 + x * 0.02);
      return { goal, mine };
    },
  };
}

export function surveyCount(targets) {
  let done = 0, total = 0;
  for (const t of targets) { total += t.layers.length; done += t.layers.filter(Boolean).length; }
  return { done, total };
}
