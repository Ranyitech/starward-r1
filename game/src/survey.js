// survey.js: the frequency-tuning scanner. Scanning is a small skill game,
// not a progress bar you wait out: hold E near a target and a signal appears
// at a drifting frequency; steer your receiver with A/D to hold the waveform
// aligned. Alignment feeds decode progress — a clean lock decodes fast and
// pays a data bonus; a sloppy one still gets there, slowly.

import { held } from './input.js';
import { setScanPanel } from './hud.js';
import { Sfx } from './audio.js';
import { PLANETS } from './config.js';

export const Scan = {
  active: null, // { target, progress, targetFreq, myFreq, drift }
  completedCount: 0,
};

const PLANET_SCAN_RANGE = 430; // from planet centre; radius added per planet
const OBJECT_SCAN_RANGE = 110;

// Everything scannable right now, nearest first. Planets offer two layers:
// surface first, then deep. Objects are single-shot.
export function findScanTarget(shipPos, world, state) {
  let best = null;
  const consider = (candidate) => {
    const d = shipPos.distanceTo(candidate.position);
    if (d <= candidate.range && (!best || d < best.dist)) best = { ...candidate, dist: d };
  };
  for (const p of world.planets) {
    if (!p.surveyedSurface) consider({ kind: 'planet-surface', planet: p, position: p.group.position, range: p.def.radius + PLANET_SCAN_RANGE, name: `${p.def.name} — surface scan`, scanTime: 5 });
    else if (!p.surveyedDeep) consider({ kind: 'planet-deep', planet: p, position: p.group.position, range: p.def.radius + PLANET_SCAN_RANGE, name: `${p.def.name} — deep scan`, scanTime: 7 });
  }
  const vesper = world.vesper;
  if (vesper && !vesper.surveyedSurface) consider({ kind: 'planet-surface', planet: vesper, position: vesper.group.position, range: vesper.def.radius + PLANET_SCAN_RANGE, name: 'Vesper — surface scan', scanTime: 5 });
  else if (vesper && !vesper.surveyedDeep) consider({ kind: 'planet-deep', planet: vesper, position: vesper.group.position, range: vesper.def.radius + PLANET_SCAN_RANGE, name: 'Vesper — deep scan', scanTime: 7 });
  for (const o of world.surveyObjects) {
    if (!o.done) consider({ kind: o.kind, object: o, position: o.position, range: OBJECT_SCAN_RANGE + (o.radius || 0), name: o.name, scanTime: o.kind === 'blackbox' ? 4 : 3 });
  }
  return best;
}

export function scanInRange(shipPos, world, state) {
  return findScanTarget(shipPos, world, state);
}

// Run one frame of scanning. events: onComplete(target, quality) where
// quality 0..1 is the average alignment (pays the data bonus).
export function updateScan(dt, shipPos, world, state, events) {
  const target = findScanTarget(shipPos, world, state);
  if (!held('KeyE') || !target) {
    if (Scan.active) { Scan.active = null; setScanPanel(false); }
    return { target, scanning: false };
  }
  if (!Scan.active || Scan.active.targetKey !== targetKey(target)) {
    Scan.active = {
      targetKey: targetKey(target),
      target,
      progress: 0,
      targetFreq: 0.5,
      myFreq: 0.5,
      driftPhase: Math.random() * 10,
      alignSum: 0,
      alignTime: 0,
      humTimer: 0,
    };
  }
  const s = Scan.active;
  s.driftPhase += dt * 0.55;
  s.targetFreq = 0.5 + Math.sin(s.driftPhase) * 0.3 + Math.sin(s.driftPhase * 2.33) * 0.08;
  // A/D steers the receiver (the ship does not yaw while scanning a lock —
  // main.js suppresses steering input when a scan is engaged).
  const steer = (held('KeyA') ? -1 : 0) + (held('KeyD') ? 1 : 0);
  s.myFreq = clamp(s.myFreq + steer * dt * 0.55, 0.02, 0.98);
  const window_ = state.tuning.scanWindow; // refit "Long Ear" widens this
  const align = Math.max(0, 1 - Math.abs(s.targetFreq - s.myFreq) / window_);
  const rate = (0.25 + align * 1.15) / target.scanTime;
  s.progress += rate * dt;
  s.alignSum += align * dt; s.alignTime += dt;
  s.humTimer -= dt;
  if (s.humTimer <= 0) { Sfx.scanHum(s.progress); s.humTimer = 0.12; }
  setScanPanel(true, s.progress, `${target.name} · alignment ${Math.round(align * 100)}% · A/D tune · waveform ${waveformText(s)}`);
  if (s.progress >= 1) {
    const quality = s.alignTime > 0 ? s.alignSum / s.alignTime : 0;
    Scan.active = null;
    setScanPanel(false);
    Sfx.scanDone();
    events.onComplete(target, quality);
    return { target, scanning: true, completed: true };
  }
  return { target, scanning: true };
}

function targetKey(t) {
  return t.kind + ':' + (t.planet ? t.planet.def.id : t.object.id);
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// A tiny ASCII waveform so the tuning state is readable even in a still
// screenshot: the receiver caret should sit under the signal peak.
function waveformText(s) {
  const cells = 15;
  let out = '';
  for (let i = 0; i < cells; i++) {
    const x = i / (cells - 1);
    const signal = Math.exp(-Math.pow((x - s.targetFreq) * 6, 2));
    const mine = Math.abs(x - s.myFreq) < 0.04;
    out += mine ? '|' : (signal > 0.66 ? '▲' : signal > 0.3 ? '△' : '·');
  }
  return out;
}
