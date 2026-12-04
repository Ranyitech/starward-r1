// STARWARD — Echoes of the Farwatch Gate: orchestrator. Boots the dual-backend pipeline
// (with the seatbelt: a WebGPU device that dies on first use is swapped for
// the WebGL2 backend while the title screen is still up), builds the world,
// and runs the five-act story state machine over the flight / survey /
// surface / combat systems.

import * as THREE from 'three';
import { createRenderer, makeEnvironment, watchBootErrors } from './render.js';
import { buildSpaceScene } from './scene.js';
import { buildStarship } from './models.js';
import { createShipState, stepShip, shipForward, damageShip } from './ship.js';
import { initInput, isHeld, wasPressed, steerInput, endFrame } from './input.js';
import { buildTargets, nearestTarget, nextLayer, createTuner, surveyCount } from './survey.js';
import { createSurface } from './surface.js';
import { createCombat } from './combat.js';
import { createHud } from './hud.js';
import { createBeacon } from './beacon.js';
import { BEATS, FRAGMENTS, UPGRADES, computeGrade } from './story.js';
import { initAudio, sfx, setEngine, playLullaby } from './audio.js';
import { setupShot } from './shots.js';
import { WORLD, GRADE } from './config.js';

const params = new URLSearchParams(location.search);
const SHOT = parseInt(params.get('shot') || '0', 10);
const V3 = (a) => new THREE.Vector3().fromArray(a);

// ---------------------------------------------------------------- pipeline ---
let canvasEl = document.getElementById('gl');
let api = await createRenderer(canvasEl);
const exposureSink = { exp: 1.1, bloom: 0.75 };

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 40000);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------------------------------------------------------------- game state -
const S = {
  mode: SHOT ? 'shot' : 'title', // title | space | surface | done
  started: false, finished: false,
  act: 0, phase: 'depart',
  flags: {}, fragments: new Set(),
  cargo: { data: 0, artifacts: 0, alloy: 0, crystals: 0 },
  ship: createShipState(),
  clock: 0, fHold: 0, fCooldown: 0,
  warpCharge: 0, towTimer: 0,
  bossResolution: null, ending: null,
  upgradeBoundary: 0,
  parleyRefused: false,
  lullabyPlayed: {},
};
S.ship.maxHull = 100; S.ship.maxShield = 100;
const targets = buildTargets();
const tuner = createTuner();

// spawn beside the citadel, facing the outpost
S.ship.pos.copy(V3(WORLD.citadel.pos)).add(new THREE.Vector3(420, 60, -120));
{
  const m = new THREE.Matrix4().lookAt(S.ship.pos, V3(WORLD.outpost.pos), new THREE.Vector3(0, 1, 0));
  S.ship.quat.setFromRotationMatrix(m);
}

// ------------------------------------------------------------------- world ---
let space, shipGroup, combat;
function buildWorld() {
  space = buildSpaceScene(api.renderer);
  shipGroup = buildStarship();
  shipGroup.position.copy(S.ship.pos);
  shipGroup.quaternion.copy(S.ship.quat);
  space.scene.add(shipGroup);
  combat = createCombat(space.scene, combatHooks);
  api.bind(space.scene, camera);
}
const surface = createSurface({
  onCrystal(n, quest) {
    S.cargo.crystals++;
    sfx.collect();
    hud.card('Collected', `Resonance crystal ${S.cargo.crystals} / 3`, quest ? 'The crystal is warm in your palm, like a sentence left unfinished.' : 'A spare crystal cluster \u2014 it counts toward your final score.');
    hud.log('Resonance crystal', `${S.cargo.crystals} gathered`, '');
    if (n === 1) { collectFragment('frag-crystal'); playBeat('crystal1'); }
    if (questCount() >= 3 && S.phase === 'surface') {
      S.phase = 'surfaceDone';
      hud.setObjective('Act III · The Breathing Crystal Fields', 'Return to the lander', 'The beacon marks the lander — hold F to return to orbit', 'Crystals 3 / 3 gathered');
    }
  },
  onBeast() {
    collectFragment('frag-beast');
    hud.log('Creature scan', 'Starwhale calf: its dorsal crystals share the fields\u2019 stock', 'frag');
    sfx.chime();
  },
});
function questCount() { return surface.clusters.filter((c) => c.quest && c.taken).length; }
const beacon = createBeacon();

const combatHooks = {
  onPlayerHit(dmg) {
    damageShip(S.ship, dmg);
    hud.dmgFlash(); sfx.hit();
    if (!S.ship.alive) onShipDown();
  },
  onFighterDown() {
    S.cargo.alloy += 1;
    hud.log('Fighter down', 'Alloy salvaged +1', '');
    sfx.boom(false);
  },
  onSubsystem(kind) {
    hud.card('Crippling strike', kind === 'engines' ? 'The Redjaw\u2019s engines are gone' : 'The Redjaw\u2019s comm array is destroyed',
      kind === 'engines' ? 'She can\u2019t run. Take her comms and she\u2019ll have no choice but to cease fire.' : 'Her turrets have lost coordination \u2014 her rate of fire drops sharply.');
    hud.log('Subsystem crippled', kind === 'engines' ? 'Engines \u00d73 destroyed' : 'Comm array destroyed', 'warn');
    sfx.boom(false);
  },
  onParleyWindow() {
    if (S.act !== 3 || S.bossResolution) return;
    playBeat('parleyOpen', () => {
      const intel = S.flags.decodePrivate && S.fragments.size >= 6;
      if (intel) {
        playBeat('parleyTry', (flags) => {
          if (flags.parley) combat.parley();
        });
      } else if (!S.parleyRefused) {
        S.parleyRefused = true;
        playBeat('parleyRefused');
      }
    });
  },
  onResolved(kind) {
    S.bossResolution = kind;
    sfx.boom(true);
    hud.card('Battle over', kind === 'destroyed' ? 'The Redjaw is destroyed' : kind === 'disabled' ? 'The Redjaw is crippled and silent' : 'Redjaw stands down \u2014 allied',
      kind === 'parley' ? 'The gatekeepers\u2019 fleet has cleared the lane for you.' : 'The lane is clear. The gate is waiting.');
    setTimeout(() => { if (S.act === 3) { S.act = 4; S.phase = 'toGate'; playBeat('bossDown'); setGateObjective(); } }, 2600);
  },
  onCannon() { sfx.cannon(); },
  onMissile() { sfx.missile(); },
  onVolley() {},
  onBoom() {},
};

// ---------------------------------------------------------------------- hud --
const hud = createHud({
  onStart() {
    initAudio();
    hud.begin();
    S.started = true;
    S.mode = 'space';
    playBeat('intro');
    playLullabyOnce('noise', 'noise');
    hud.setObjective('Act I · The Signal That Should Not Exist', 'Leave Helios Citadel', 'Follow the gold beacon to Meridian Anchorage; close in and hold F to dock');
  },
  onRoam() {
    S.mode = 'space';
    playBeat('roam');
    hud.setObjective('Free Roam', 'The gate is lit', 'Keep surveying and gathering fragments, or press R to restart');
  },
  onRestart() { location.reload(); },
});
hud.setBackend(api.backendName);
hud.setTitleNote(`Renderer: ${api.backendName} · pipeline ready`);

buildWorld();
initInput();

// ------------------------------------------------------------- seatbelt ------
// While the title screen is up, watch for a dying WebGPU device; if it dies,
// rebuild the renderer on the WebGL2 backend and rebuild the world with it.
if (api.backendName === 'WebGPU' && !SHOT) {
  const fatal = await Promise.race([
    watchBootErrors(1600),
    new Promise((r) => setTimeout(() => r(false), 1700)),
  ]);
  if (fatal || api.deviceLost) {
    const fresh = document.createElement('canvas');
    fresh.id = 'gl';
    canvasEl.replaceWith(fresh);
    canvasEl = fresh;
    api = await createRenderer(canvasEl, true);
    buildWorld();
    hud.setBackend(api.backendName);
    hud.setTitleNote(`Renderer: ${api.backendName} (WebGPU device unavailable \u2014 fell back automatically)`);
  }
}

// -------------------------------------------------------------- fragments ----
function collectFragment(id) {
  if (S.fragments.has(id)) return;
  const f = FRAGMENTS.find((x) => x.id === id);
  if (!f) return;
  S.fragments.add(id);
  hud.card('Black box fragment', f.title, f.body, 5);
  hud.log('Black box fragment', `${f.title} (${S.fragments.size}/17)`, 'frag');
  sfx.chime();
}

// -------------------------------------------------------------- dialogue -----
const dlg = { queue: [], timer: 0, active: false, choiceOpen: false, watchers: [], currentBeat: null };
function playBeat(name, onDone) {
  const nodes = BEATS[name];
  if (!nodes) { if (onDone) onDone(S.flags); return; }
  dlg.queue.push(...nodes.map((n) => ({ ...n, beat: name })));
  if (onDone) dlg.watchers.push({ beat: name, cb: onDone });
  if (!dlg.active) advanceDialogue();
}
function fireWatchers() {
  // a beat is done when none of its nodes are queued or on screen
  const ready = dlg.watchers.filter((w) =>
    w.beat !== dlg.currentBeat && !dlg.queue.some((n) => n.beat === w.beat));
  dlg.watchers = dlg.watchers.filter((w) => !ready.includes(w));
  for (const w of ready) w.cb(S.flags);
}
function advanceDialogue() {
  const node = dlg.queue.shift();
  dlg.currentBeat = node ? node.beat : null;
  if (!node) {
    // mark inactive BEFORE firing watchers: an onDone that chains the
    // next beat via playBeat only auto-advances when dlg.active is false
    dlg.active = false;
    hud.hideLine();
    fireWatchers();
    return;
  }
  fireWatchers();
  dlg.active = true;
  if (node.choice) {
    dlg.choiceOpen = true;
    hud.showChoices(node.choice, (i) => {
      dlg.choiceOpen = false;
      const opt = node.choice[i];
      if (opt.set) Object.assign(S.flags, opt.set);
      sfx.ui();
      if (opt.reply) dlg.queue.unshift(...opt.reply.map((n) => ({ ...n, beat: node.beat })));
      advanceDialogue();
    });
    return;
  }
  hud.showLine(node.spk, node.text);
  dlg.timer = 2.1 + node.text.length * 0.052;
}
function updateDialogue(dt) {
  if (!dlg.active || dlg.choiceOpen) return;
  dlg.timer -= dt;
  if (dlg.timer <= 0) advanceDialogue();
}

// -------------------------------------------------------------- upgrades -----
function offerUpgrade(boundaryIdx) {
  const cards = UPGRADES[boundaryIdx];
  if (!cards) return;
  hud.showUpgrade(boundaryIdx, cards, S.cargo.alloy, (i) => {
    if (i >= 0) {
      const c = cards[i];
      if (S.cargo.alloy >= c.cost) {
        S.cargo.alloy -= c.cost;
        c.apply(S.ship.mods, S.ship);
        hud.log('Refit complete', c.name, '');
        sfx.chime();
      } else {
        hud.log('Not enough alloy', `${c.name} needs ${c.cost} alloy`, 'warn');
      }
    }
  });
}

// ---------------------------------------------------------------- helpers ----
function playLullabyOnce(key, variant) {
  if (S.lullabyPlayed[key]) return;
  S.lullabyPlayed[key] = true;
  playLullaby(variant);
}
function setGateObjective() {
  hud.setObjective('Act V · Bring the Light Home', 'Fly to the Farwatch Gate', 'Follow the gold beacon — set the three resonance crystals back into the gate ring and light it');
}
function scoreNow() {
  const full = targets.filter((t) => t.layers.every(Boolean)).length;
  const bossBonus = S.bossResolution === 'destroyed' ? GRADE.bossDestroyed
    : S.bossResolution === 'disabled' ? GRADE.bossDisabled
    : S.bossResolution === 'parley' ? GRADE.bossParley : 0;
  return S.cargo.data + S.cargo.artifacts * 15 + S.cargo.crystals * 25
    + S.fragments.size * 10 + full * GRADE.fullSurvey + bossBonus;
}
function onShipDown() {
  hud.log('Skylark lost', 'An Anchorage rescue team is on its way\u2026', 'warn');
  hud.fade(() => {
    S.ship.alive = true;
    S.ship.hull = 60; S.ship.shield = 40; S.ship.fuel = Math.max(S.ship.fuel, 45);
    S.ship.pos.copy(V3(WORLD.outpost.pos)).add(new THREE.Vector3(240, 30, 60));
    combat.clear();
    if (S.act === 3) { S.phase = 'ambushWait'; ambushTimer = 5; }
    hud.log('Rescued', 'You wake at Meridian Anchorage. Mara: \u201cShip\u2019s patched. Don\u2019t scare me like that again.\u201d', '');
  });
}
function towToOutpost() {
  hud.fade(() => {
    S.ship.pos.copy(V3(WORLD.outpost.pos)).add(new THREE.Vector3(240, 30, 60));
    S.ship.fuel = 40;
    hud.log('Tow complete', 'An Anchorage tug hauled you back. Fuel topped up to 40', 'warn');
  });
}

// F-key hold-to-trigger with the shared one-second cooldown (prototype rule).
function fHold(dt, seconds, active) {
  if (S.fCooldown > 0) { S.fCooldown -= dt; return false; }
  if (active && isHeld('KeyF')) {
    S.fHold += dt;
    if (S.fHold >= seconds) { S.fHold = 0; S.fCooldown = 1; return true; }
  } else S.fHold = 0;
  return false;
}

// ------------------------------------------------------------ shot context ---
const G = {
  ship: S.ship, shipGroup: null, refs: null, combat: null, surface, hud,
  shotMode: false, readyAt: 0, animateShot: null, cameraLock: null,
  applyAct(i) { S.act = i; space.applyRig(i, exposureSink); api.setExposure(exposureSink.exp); api.setBloom(exposureSink.bloom); },
  setCamera(pos, look) { G.cameraLock = { pos, look }; camera.position.copy(pos); camera.lookAt(look); },
  enterSurface() { S.mode = 'surface'; surface.state.active = true; api.bind(surface.scene, camera); surface.reset(); },
};
G.shipGroup = shipGroup; G.refs = space.refs; G.combat = combat;
if (SHOT) {
  hud.begin();
  S.started = true;
  setupShot(SHOT, G);
}
window.__starward = {
  state: S, ship: S.ship, world: WORLD, combat, surface, targets, flags: S.flags, tuner, hud, shotReady: false,
  teleport(px, py, pz, tx, ty, tz) {
    S.ship.pos.set(px, py, pz);
    // ship forward is +Z; Matrix4.lookAt builds a camera frame (+Z away
    // from the target), so eye/target are swapped to face the ship's
    // nose at (tx, ty, tz) instead of its tail.
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(tx, ty, tz), S.ship.pos, new THREE.Vector3(0, 1, 0));
    S.ship.quat.setFromRotationMatrix(m);
  },
  spawnAmbush() {
    const fwd = shipForward(S.ship, new THREE.Vector3());
    return combat.spawnAmbush(S.ship.pos.clone(), fwd);
  },
};

// ------------------------------------------------------------ boss resolve ---
function resolveBoss(kind) {
  if (S.act !== 3) return;
  setTimeout(() => {
    if (S.act !== 3) return;
    S.act = 4; S.phase = 'toGate';
    playBeat('bossDown');
    setGateObjective();
  }, 2400);
}
// reroute the combat hook through the shared resolver
combatHooks.onResolved = (kind) => {
  S.bossResolution = kind;
  sfx.boom(true);
  hud.card('Battle over', kind === 'destroyed' ? 'The Redjaw is destroyed' : kind === 'disabled' ? 'The Redjaw is crippled and silent' : 'Redjaw stands down \u2014 allied',
    kind === 'parley' ? 'The gatekeepers\u2019 fleet has cleared the lane for you.' : 'The lane is clear. The gate is waiting.');
  resolveBoss(kind);
};

// --------------------------------------------------------------- story flow --
let ambushTimer = -1;
let gateIgnite = -1;
function distTo(pos) { return S.ship.pos.distanceTo(pos); }

function updateStory(dt) {
  const outpostPos = V3(WORLD.outpost.pos);
  const wreckPos = V3(WORLD.wreck.pos);
  const ailPos = V3(WORLD.ailriss.pos);
  const gatePos = V3(WORLD.gate.pos);

  if (S.act === 0 && S.phase === 'depart') {
    if (distTo(outpostPos) < WORLD.outpost.r + 320) {
      S.phase = 'dockReady';
      hud.setObjective('Act I · The Signal That Should Not Exist', 'Dock with Meridian Anchorage', 'The gold beacon marks the Anchorage — close to within 280, then hold F to dock and hand over the key');
    }
  } else if (S.act === 1 && S.phase === 'toWreck') {
    if (distTo(wreckPos) < WORLD.wreck.r + 190) {
      S.phase = 'scanWreck';
      collectFragment('frag-wreck-approach');
      playLullabyOnce('echo', 'echo');
      playBeat('wreckApproach', () => playBeat('wreckChoice'));
      hud.setObjective('Act II · The Farwatch Wreck', 'Tuning-scan the Farwatch wreck', 'The beacon marks the wreck — press E to start the tuning scan and recover the black box');
    }
  } else if (S.act === 1 && S.phase === 'scanWreck') {
    const wreck = targets.find((t) => t.id === 'wreck');
    if (wreck.layers.every(Boolean)) {
      S.phase = 'wreckDone';
      playBeat('wreckDone', () => {
        offerUpgrade(1);
        S.act = 2; S.phase = 'toAilriss';
        hud.setObjective('Act III · The Breathing Crystal Fields', 'Fly to Vesper', 'Follow the gold beacon to Vesper — in low orbit, slow down and hold F to land');
      });
    }
  } else if (S.act === 2 && S.phase === 'toAilriss') {
    if (distTo(ailPos) < WORLD.ailriss.r + 170) S.phase = 'landReady';
  } else if (S.act === 3 && S.phase === 'ambushWait') {
    ambushTimer -= dt;
    if (ambushTimer <= 0) {
      S.phase = 'fight';
      const fwd = shipForward(S.ship, new THREE.Vector3());
      combat.spawnAmbush(S.ship.pos.clone(), fwd);
      playBeat('ambush');
      playLullabyOnce('silent', 'silent');
      hud.setObjective('Act IV · The Truth of the Redjaw', 'Face the Redjaw fleet', 'The beacon marks her flagship — destroy her, cripple her (engines + comms), or parley; the intel you gathered decides the third road', 'J cannon · K missiles (after lock)');
    }
  } else if (S.act === 4 && S.phase === 'toGate') {
    if (distTo(gatePos) < WORLD.gate.r + 300) {
      S.phase = 'finalePrep';
      collectFragment('frag-gate');
      playBeat('gateApproach', () => {
        playBeat('endingChoice', () => finale());
      });
      hud.setObjective('Act V · Bring the Light Home', 'Light the gate', 'Make the final choice before the gate');
    }
  }
}

function finale() {
  if (S.phase === 'finale' || S.finished) return;
  S.phase = 'finale';
  S.ending = S.flags.ending || 'guard';
  gateIgnite = 0;
  playLullaby('full');
  setTimeout(() => {
    S.finished = true;
    const { grade, lines } = computeGrade({
      score: scoreNow(), timeSec: S.clock, fragments: S.fragments.size,
      bossResolution: S.bossResolution || 'escaped', hull: S.ship.hull, ending: S.ending,
    });
    hud.showComplete(grade, S.ending === 'dawn' ? 'Echoes of the Farwatch Gate \u2014 Dawn Broadcast' : 'Echoes of the Farwatch Gate \u2014 The Gravekeeper', lines);
    S.mode = 'done';
  }, 6500);
}

// ------------------------------------------------------------- space frame ---
const _fwd = new THREE.Vector3();
const _v = new THREE.Vector3();
let cannonTimer = 0;
let lockBeeped = false;

function updateSpace(dt, t) {
  const steer = steerInput();
  // tuner owns A/D while it is open
  if (tuner.active) {
    const ts = (isHeld('KeyD') ? 1 : 0) - (isHeld('KeyA') ? 1 : 0);
    tuner.wide = !!S.ship.mods.tuneWide;
    const done = tuner.update(dt, ts, S.ship.mods.scanMul || 1);
    hud.showTuner(tuner, t);
    if (done) {
      hud.hideTuner();
      const reward = done.target.rewards[done.layer] || {};
      if (reward.data) S.cargo.data += reward.data;
      if (reward.artifact) S.cargo.artifacts += reward.artifact;
      if (reward.alloy) S.cargo.alloy += reward.alloy;
      hud.log('Survey complete', `${done.target.name} · ${done.layer === 0 ? 'Surface' : 'Deep'} +${reward.data || 0} data${reward.artifact ? ' · Relic +1' : ''}${reward.alloy ? ` · Alloy +${reward.alloy}` : ''}`);
      hud.card('Survey complete', done.target.name, done.layer === 0 ? 'Surface scan complete. The deep signal is fainter \u2014 and worth more.' : 'Deep scan complete. Another piece of the Farwatch\u2019s record is back together.');
      sfx.chime();
      if (reward.frag) collectFragment(reward.frag);
    }
    if (wasPressed('KeyE')) { tuner.cancel(); hud.hideTuner(); }
  }
  if (tuner.active) { steer.yaw = 0; steer.pitch = 0; }
  stepShip(S.ship, steer, dt);
  shipGroup.position.copy(S.ship.pos);
  shipGroup.quaternion.copy(S.ship.quat);
  shipForward(S.ship, _fwd);
  // engine glow breathes with speed
  const spdRatio = S.ship.speed / (95 * 2.6);
  for (const e of shipGroup.userData.engines) e.material.opacity = 0.55 + spdRatio * 0.45;
  setEngine(Math.min(1, spdRatio + 0.25), steer.boost);

  // weapons
  cannonTimer -= dt;
  if (isHeld('KeyJ') && cannonTimer <= 0) {
    if (combat.fireCannon(S.ship)) cannonTimer = 0.15;
    else cannonTimer = 0.06;
  }
  const lock = combat.updateLock(dt, S.ship, true);
  if (lock.progress >= 1 && !lockBeeped) { lockBeeped = true; sfx.lock(); }
  if (lock.progress < 1) lockBeeped = false;
  if (wasPressed('KeyK')) combat.fireMissile(S.ship);
  combat.update(dt, S.ship, t);
  if (lock.target) {
    shipGroup.userData.turret.lookAt(lock.target.pos);
  }

  // context F actions: dock / land / warp
  let hint = '';
  const outpostPos = V3(WORLD.outpost.pos);
  const ailPos = V3(WORLD.ailriss.pos);
  if (S.phase === 'dockReady' || (S.started && !combat.inCombat)) {
    if (distTo(outpostPos) < WORLD.outpost.r + 120) {
      hint = 'Hold F to dock with Meridian Anchorage (resupply · repairs)';
      if (fHold(dt, 1.1, true)) doDock();
    }
  }
  if (S.phase === 'landReady') {
    if (distTo(ailPos) < WORLD.ailriss.r + 170) {
      hint = S.ship.speed < 60 ? 'Hold F to land on Vesper' : 'Slow below 60 to land (Space to brake)';
      if (S.ship.speed < 60 && fHold(dt, 1.4, true)) doLand();
    }
  }
  if (S.act === 3 && S.phase === 'fight' && combat.flagship) {
    const fd = distTo(combat.flagship.group.position);
    if (fd > 700) {
      hint = `Hold F to charge a warp escape (${Math.floor(S.warpCharge)} / 45 s)`;
      if (isHeld('KeyF')) {
        S.warpCharge += dt;
        if (S.warpCharge >= 45) {
          S.warpCharge = 0;
          combat.clear();
          S.bossResolution = 'escaped';
          hud.card('Warp escape', 'You shook off the Redjaw', 'Redjaw did not follow \u2014 she keeps her lane, and you take yours to the gate.');
          resolveBoss('escaped');
        }
      } else S.warpCharge = Math.max(0, S.warpCharge - dt * 2);
    }
  }
  // survey invitation
  if (!tuner.active && !combat.inCombat) {
    const near = nearestTarget(targets, S.ship.pos);
    if (near.target && near.dist < (near.target.kind === 'planet' ? 190 : 140)) {
      const layer = nextLayer(near.target);
      hint = hint || `Press E to run a ${layer === 0 ? 'surface' : 'deep'} tuning scan on ${near.target.name}`;
      if (wasPressed('KeyE')) {
        tuner.start(near.target, layer);
        hud.showTuner(tuner, t);
      }
    }
  }
  hud.hint(hint);

  // fuel exhaustion tow
  if (S.ship.fuel <= 0 && S.ship.speed < 32 && S.started) {
    S.towTimer += dt;
    if (S.towTimer > 3) { S.towTimer = 0; towToOutpost(); }
  } else S.towTimer = 0;

  updateStory(dt);

  // camera: chase, with a boost FOV kick
  if (!G.cameraLock) {
    _v.set(0, 9.5, -27).applyQuaternion(S.ship.quat).add(S.ship.pos);
    camera.position.lerp(_v, Math.min(1, dt * 5));
    _v.copy(S.ship.pos).addScaledVector(_fwd, 55); _v.y += 3;
    camera.lookAt(_v);
    const targetFov = steer.boost ? 67 : 58;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
      camera.updateProjectionMatrix();
    }
  }
  space.update(dt, t, S.ship.pos);
}

function doDock() {
  const first = S.phase === 'dockReady';
  S.ship.fuel = 100;
  const repaired = Math.min(S.ship.maxHull - S.ship.hull, 40);
  if (repaired > 0 && S.cargo.data >= 6) { S.cargo.data -= 6; S.ship.hull += repaired; }
  else if (repaired > 0 && first) S.ship.hull += repaired;
  hud.log('Anchorage docking', `Fuel refilled${repaired > 0 ? ` · Hull repaired +${Math.round(repaired)}` : ''}`, '');
  sfx.collect();
  if (first) {
    S.phase = 'docked';
    playBeat('outpost', () => {
      offerUpgrade(0);
      S.act = 1; S.phase = 'toWreck';
      hud.setObjective('Act II · The Farwatch Wreck', 'Fly to the Farwatch wreck', 'Follow the gold beacon — the wreck drifts at the belt\u2019s edge, its signal source still powered');
    });
  }
}

function doLand() {
  hud.fade(() => {
    S.mode = 'surface';
    surface.state.active = true;
    api.bind(surface.scene, camera);
    surface.reset();
    S.phase = 'surface';
    playBeat('landIntro');
    playLullabyOnce('crystal', 'crystal');
    hud.setObjective('Act III · The Breathing Crystal Fields', 'Gather resonance crystals 0 / 3', 'The beacon marks the next crystal · W forward · A/D turn · Space jet-jump · E gather / scan');
  });
}

function exitSurface() {
  const done = questCount() >= 3;
  hud.fade(() => {
    surface.state.active = false;
    S.mode = 'space';
    api.bind(space.scene, camera);
    S.ship.pos.copy(V3(WORLD.ailriss.pos)).add(new THREE.Vector3(0, 60, WORLD.ailriss.r + 190));
    const m = new THREE.Matrix4().lookAt(S.ship.pos, V3(WORLD.gate.pos), new THREE.Vector3(0, 1, 0));
    S.ship.quat.setFromRotationMatrix(m);
    if (!done) {
      S.phase = 'landReady';
      hud.setObjective('Act III · The Breathing Crystal Fields', 'Land on Vesper again', `${3 - questCount()} resonance crystals still missing`);
      return;
    }
    S.act = 3;
    S.phase = 'ambushWait';
    ambushTimer = 7;
    playBeat('surfaceDone');
    offerUpgrade(2);
    hud.setObjective('Act IV · The Truth of the Redjaw', 'Return to orbit', 'Stay sharp \u2014 the open channel just went unnaturally quiet');
  });
}

// ----------------------------------------------------------- surface frame ---
function updateSurface(dt, t) {
  const input = {
    f: isHeld('KeyW'), b: isHeld('KeyS'), l: isHeld('KeyA'), r: isHeld('KeyD'),
    jet: isHeld('Space'), interact: wasPressed('KeyE'),
  };
  surface.update(dt, input, t);
  camera.position.copy(surface.state.camPos);
  if (surface.state.lookTarget) camera.lookAt(surface.state.lookTarget);
  let hint = surface.state.hint || '';
  if (surface.state.nearLander) {
    hint = questCount() >= 3 ? 'Hold F to return to orbit' : 'Hold F to return to orbit (crystals not all gathered)';
    if (fHold(dt, 1.2, true)) exitSurface();
  }
  hud.hint(hint);
  hud.setProgress(`Resonance crystals ${questCount()} / 3 · Jet fuel ${Math.round(surface.state.jetFuel)}%`);
}

// ------------------------------------------------------- quest guidance ----
// The current main-line objective: a world position, a name for the marker
// and the action the player should take there. Drives the gold beacon in
// the world, the on-screen nav marker and the course line.
const _qt = new THREE.Vector3();
function questTarget() {
  if (S.finished && !SHOT) return null;
  if (!S.started && !SHOT) return null;
  if (S.mode === 'surface') {
    const c = surface.clusters.find((k) => k.quest && !k.taken);
    if (c) { _qt.set(c.x, surface.groundHeight(c.x, c.z) + 6, c.z); return { pos: _qt, name: 'Resonance Crystal', action: 'Walk up and press E to gather', r: 8 }; }
    _qt.copy(surface.lander.position);
    return { pos: _qt, name: 'Lander', action: 'Hold F to return to orbit', r: 10 };
  }
  if (S.mode !== 'space' && S.mode !== 'done' && !SHOT) return null;
  if (S.act === 0) { _qt.copy(V3(WORLD.outpost.pos)); return { pos: _qt, name: 'Meridian Anchorage', action: S.phase === 'dockReady' ? 'Hold F to dock' : 'Fly to the beacon', r: WORLD.outpost.r }; }
  if (S.act === 1) { _qt.copy(V3(WORLD.wreck.pos)); return { pos: _qt, name: 'Farwatch Wreck', action: S.phase === 'scanWreck' ? 'Press E to run the tuning scan' : 'Fly to the beacon', r: WORLD.wreck.r }; }
  if (S.act === 2) { _qt.copy(V3(WORLD.ailriss.pos)); return { pos: _qt, name: 'Vesper', action: S.phase === 'landReady' ? 'Hold F to land' : 'Fly to the beacon', r: WORLD.ailriss.r }; }
  if (S.act === 3 && combat.flagship && !combat.flagship.resolved) { _qt.copy(combat.flagship.group.position); return { pos: _qt, name: 'Redjaw Flagship', action: 'J cannon · K missiles after lock', r: 55 }; }
  if (S.act === 4) { _qt.copy(V3(WORLD.gate.pos)); return { pos: _qt, name: 'Farwatch Gate', action: 'Make the final choice', r: WORLD.gate.r }; }
  return null;
}

const _pv = new THREE.Vector3();
function updateGuidance(t) {
  const qt = questTarget();
  const activeScene = S.mode === 'surface' ? surface.scene : space.scene;
  if (qt) {
    if (beacon.group.parent !== activeScene) activeScene.add(beacon.group);
    beacon.group.visible = true;
    beacon.place(qt.pos, qt.r);
    beacon.update(t);
  } else beacon.group.visible = false;
  if (!qt) { hud.navMarker(null); hud.course(''); return; }
  _pv.copy(qt.pos).project(camera);
  const behind = _pv.z > 1;
  let nx = _pv.x, ny = _pv.y;
  if (behind) { nx = -nx; ny = -ny; }
  const W = window.innerWidth, H = window.innerHeight;
  const off = behind || Math.abs(nx) > 0.93 || Math.abs(ny) > 0.88;
  let px, py, ang = 0;
  if (!off) {
    px = (nx * 0.5 + 0.5) * W;
    py = (-ny * 0.5 + 0.5) * H;
  } else {
    const cx = Math.max(-0.86, Math.min(0.86, nx));
    const cy = Math.max(-0.8, Math.min(0.8, ny));
    px = (cx * 0.5 + 0.5) * W;
    py = (-cy * 0.5 + 0.5) * H;
    ang = Math.atan2(nx, ny) * 180 / Math.PI;
  }
  const d = Math.round(S.mode === 'surface' ? surface.state.pos.distanceTo(qt.pos) : distTo(qt.pos));
  hud.navMarker({ visible: true, x: px, y: py, angle: ang, offscreen: off, text: `${qt.name} · ${d}` });
  hud.course(`◇ ${qt.name} · ${d} — ${qt.action}`);
}

// ------------------------------------------------------------------- loop ----
const clockEl = new THREE.Clock();
let elapsed = 0;
let shotFrozen = false;
space.applyRig(0, exposureSink);

function radarPoints() {
  const pts = [];
  for (const p of space.refs.planets) pts.push({ pos: p.group.position, color: '#37c8ff', r: 2.5 });
  pts.push({ pos: V3(WORLD.outpost.pos), color: '#f5c86b', r: 3.5 });
  pts.push({ pos: V3(WORLD.citadel.pos), color: '#f5c86b', r: 3.5 });
  pts.push({ pos: V3(WORLD.wreck.pos), color: '#b78cff', r: 3 });
  pts.push({ pos: V3(WORLD.gate.pos), color: '#ffe9a8', r: 4 });
  if (combat.flagship && !combat.flagship.resolved) pts.push({ pos: combat.flagship.group.position, color: '#ff5a3c', r: 4 });
  for (const f of combat.fighters) pts.push({ pos: f.group.position, color: '#ff9a5c', r: 2 });
  return pts;
}

function frame() {
  const dt = Math.min(0.05, clockEl.getDelta());
  const t = elapsed += dt;
  if (S.started && !S.finished && S.mode !== 'title') S.clock += dt;

  if (SHOT) {
    if (!shotFrozen) {
      if (G.animateShot) G.animateShot(t);
      space.update(dt, t, S.ship.pos);
      if (t >= G.readyAt) { shotFrozen = true; window.__starward.shotReady = true; }
    }
    updateGuidance(t);
    api.render();
    return;
  }

  // exposure / bloom ease toward the act rig
  api.setExposure(api.renderer.toneMappingExposure + (exposureSink.exp - api.renderer.toneMappingExposure) * Math.min(1, dt * 2));
  if (api.bloomNode) api.bloomNode.strength.value += (exposureSink.bloom - api.bloomNode.strength.value) * Math.min(1, dt * 2);
  space.applyRig(S.act, exposureSink);

  // gate ignition sequence
  if (gateIgnite >= 0) {
    gateIgnite += dt;
    const nodes = space.refs.gate.userData.nodes;
    const glows = space.refs.gate.userData.nodeGlows || [];
    const lit = Math.min(nodes.length, Math.floor(gateIgnite * 1.8));
    nodes.forEach((nd, i) => { nd.material.emissiveIntensity = i < lit ? 3.6 : 0.25; });
    glows.forEach((gl, i) => { gl.material.opacity = i < lit ? 0.75 : 0; });
    space.refs.gate.userData.heart.material.opacity = Math.min(0.6, gateIgnite * 0.09);
    space.refs.gate.userData.inner.rotation.z += dt * 0.22;
  }

  if (!S.started && !SHOT) {
    // title backdrop: a slow orbit of the citadel
    const c = V3(WORLD.citadel.pos);
    camera.position.set(c.x + Math.cos(t * 0.05) * 620, c.y + 150, c.z + Math.sin(t * 0.05) * 620);
    camera.lookAt(c);
    space.update(dt, t, c);
  }
  if (S.mode === 'space' || S.mode === 'done') updateSpace(dt, t);
  else if (S.mode === 'surface') updateSurface(dt, t);
  updateDialogue(dt);

  // global keys
  if (wasPressed('Tab')) {
    const open = hud.toggleJournal();
    if (open) hud.renderJournal(FRAGMENTS, S.fragments);
  }
  if (dlg.choiceOpen) {
    if (wasPressed('Digit1')) hud.pickChoice(0);
    if (wasPressed('Digit2')) hud.pickChoice(1);
    if (wasPressed('Digit3')) hud.pickChoice(2);
  } else if (hud.els.upgrade && !hud.els.upgrade.classList.contains('hidden')) {
    if (wasPressed('Digit1')) hud.pickUpgrade(0);
    if (wasPressed('Digit2')) hud.pickUpgrade(1);
    if (wasPressed('Digit3')) hud.pickUpgrade(2);
    if (wasPressed('Digit0')) hud.skipUpgrade();
  }
  if (wasPressed('KeyR') && (S.finished || S.mode === 'done')) location.reload();

  // hud frame render
  const lock = combat.updateLock(0, S.ship, false);
  shipForward(S.ship, _fwd);
  const sc = surveyCount(targets);
  const boss = combat.flagship && !combat.flagship.resolved ? combat.flagship : null;
  hud.render({
    ship: S.ship, dt,
    cargo: S.cargo,
    clock: `${String(Math.floor(S.clock / 60)).padStart(2, '0')}:${String(Math.floor(S.clock % 60)).padStart(2, '0')}`,
    surveyText: `${sc.done} / ${sc.total}`,
    fragText: `${S.fragments.size} / 17`,
    forward: _fwd,
    lockText: boss || combat.fighters.length
      ? (lock.progress >= 1 ? `Locked: ${lock.target ? (lock.target.kind === 'flagship' ? 'Redjaw core' : 'Fighter') : ''} \u2014 K fires missiles` : lock.target ? `Locking ${Math.round(lock.progress * 100)}%` : 'No lock')
      : 'No lock',
    boss: boss ? { hp: boss.hp, maxHp: boss.maxHp } : null,
    bossSub: boss ? `Engines ${boss.enginesAlive > 0 ? 'intact' : 'destroyed'} · Comms ${boss.commsAlive ? 'intact' : 'destroyed'} · Destroy / cripple / parley` : '',
    radarPoints: radarPoints(),
  });
  // quest guidance: beacon in the world, nav marker + course line on the HUD
  updateGuidance(t);

  api.render();
  endFrame();
}
api.renderer.setAnimationLoop(frame);
