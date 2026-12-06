import * as THREE from 'three';
import { ANCHORS, PLANETS, PALETTE, INTERACT, COMBAT_TUNING, ACT_MOODS, SCORING } from './config.js';
import { createRenderer, attachEnvironment, buildPipeline, renderFrame, RenderState, updateQuality, updateLights, setMotionBlur } from './render.js';
import { buildWorld, animateWorld, World, updateSunShadow } from './world.js';
import { initParticles, updateParticles, collectFX, attachStreakCamera } from './particles.js';
import { initInput, held, pollTap, updateInteract } from './input.js';
import { initAudio, setMuted, playLullaby, Sfx } from './audio.js';
import {
  initHud, updateShipStats, setObjective, setHeading, setPrompt, setRouteLine,
  setSpeedPod, setWeapons, setCoords, logDiscovery, showDiscoveryCard, toast, Dialogue, drawRadar, setSurfaceLine,
} from './hud.js';
import { startAmbush, updateCombat, updateFreeWeapons, negotiationAvailable, resolveNegotiated, cleanupCombat, Combat } from './combat.js';
import { enterSurface, exitSurface, updateSurface, currentCore, Surface, SURFACE_OFFSET_Y } from './surface.js';
import { buildBeacon, setBeaconTarget, updateBeacon, hideNavMarker } from './beacon.js';
import { initShip, updateShip, updateChaseCamera, Ship, shipForward } from './ship.js';
import { updateScan, findScanTarget, Scan } from './survey.js';
import { SCRIPTS, FRAGMENTS, fragmentById, REFITS } from './story.js';
import { setupShot } from './shots.js';
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
export const Game = {
  mode: 'boot', // boot | title | space | docked | surface | ended
  act: 0,
  stage: 'intro',
  clock: 0,
  startedAt: 0,
  state: null,
  camera: null,
  scene: null,
  fatalRenderErrors: 0,
  ambushTriggered: false,
  wreckGreeted: false,
  dockedAt: null,
  refitsShown: new Set(),
  towCooldown: 0,
  damageFlashAt: 0,
};
function freshState() {
  return {
    hull: 100, hullMax: 100, shield: 50, shieldMax: 50, fuel: 100, fuelMax: 100,
    data: 20, artifacts: 0, alloy: 10, crystals: 0, missiles: 6,
    fragments: new Set(), flags: {}, mods: new Set(),
    blackboxes: 0, surveys: 0, fightersDown: 0,
    flagshipOutcome: null, ending: null, lastDamageAt: -99, tuning: null,
  };
}
function computeTuning(state) {
  const t = {
    cruiseSpeed: 120, boostSpeed: 330,
    boostFuelPerSecond: 0.55, cruiseFuelPerSecond: 0.045,
    cannonCooldown: 0.16, cannonDamage: 2.6,
    scanWindow: 0.16, missileLockSeconds: COMBAT_TUNING.missileLockSeconds,
  };
  if (state.mods.has('ion-spurs')) { t.boostSpeed *= 1.18; t.boostFuelPerSecond *= 0.75; }
  if (state.mods.has('long-ear')) t.scanWindow = 0.26;
  if (state.mods.has('rapid-cannon')) t.cannonCooldown *= 0.65;
  if (state.mods.has('crystal-lens')) t.cannonDamage *= 1.4;
  if (state.mods.has('missile-racks')) t.missileLockSeconds *= 0.7;
  if (state.mods.has('quiet-drive')) t.cruiseFuelPerSecond *= 0.5;
  return t;
}
function applyRefit(state, id) {
  state.mods.add(id);
  if (id === 'shield-weave') { state.shieldMax += 30; state.shield = state.shieldMax; }
  if (id === 'thick-hull') { state.hullMax += 30; state.hull += 30; }
  if (id === 'deep-tanks') { state.fuelMax += 40; state.fuel += 40; }
  if (id === 'missile-racks') state.missiles += 6;
  state.tuning = computeTuning(state);
}
const v3 = (arr) => new THREE.Vector3(arr[0], arr[1], arr[2]);
const el = (id) => document.getElementById(id);
async function boot() {
  initInput();
  initHud();
  const state = freshState();
  state.tuning = computeTuning(state);
  Game.state = state;
  const canvasHost = el('game-canvas-host');
  let canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvasHost.appendChild(canvas);
  const forceGL = params.get('forcegl') === '1' || sessionStorage.getItem('starward-forcegl') === '1';
  let renderer;
  try {
    renderer = await createRenderer(canvas, { forceWebGL: forceGL });
  } catch (err) {
    console.warn('primary renderer failed, forcing WebGL2', err);
    canvas.remove();
    canvas = document.createElement('canvas');
    canvas.id = 'game-canvas';
    canvasHost.appendChild(canvas);
    renderer = await createRenderer(canvas, { forceWebGL: true });
  }
  el('backend-badge').textContent = `renderer: ${RenderState.backend}${RenderState.usingPost ? '' : ''}`;
  if (shotMode) el('backend-badge').style.display = 'none'; // no debug badge in staged screenshots
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.deepSpace);
  scene.fog = new THREE.FogExp2(ACT_MOODS[0].fog, 0.000011);
  Game.scene = scene;
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 40000);
  Game.camera = camera;
  attachEnvironment(scene, renderer);
  buildWorld(scene);
  buildPipeline(renderer, scene, camera);
  buildBeacon(scene);
  initParticles(scene, World.surface, World.gate);
  attachStreakCamera(scene, Game.camera);
  initShip(World.ship, v3(ANCHORS.headquarters.position).add(new THREE.Vector3(120, 40, 420)), -2.2);
  applyMood(0);
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener('error', (e) => {
    if (/device|webgpu|gpu/i.test(String(e.message || ''))) noteRenderError();
  });
  canvas.addEventListener('click', () => { initAudio(); Dialogue.advance(); });
  window.addEventListener('keydown', (e) => {
    initAudio();
    if (e.code === 'Space') Dialogue.advance();
  });
  Dialogue.onEvent((ev) => {
    if (ev.type === 'choice') {
      if (ev.flag === 'trust') { Game.state.flags.trust = true; }
      if (ev.flag === 'decode') { Game.state.flags.decodedPrivately = true; }
      if (ev.flag === 'echoAboard') { Game.state.flags.echoAboard = true; }
      if (ev.flag === 'echoRest') { Game.state.flags.echoRest = true; Game.state.flags.trueGateCoords = true; }
    }
  });
  if (shotMode) {
    Game.mode = 'space';
    setupShot(shotMode, Game, World);
  } else {
    Game.mode = 'title';
    el('title-screen').classList.add('visible');
    el('start-btn').addEventListener('click', startGame);
  }
  exposeHooks();
  requestAnimationFrame(loop);
}
export function startGame() {
  if (Game.mode !== 'title') return;
  initAudio();
  document.body.classList.add('playing');
  el('title-screen').classList.remove('visible');
  Game.mode = 'space';
  Game.startedAt = performance.now();
  setStage('to-buoy');
  playLullaby('signal');
  Dialogue.play(SCRIPTS.intro);
  logDiscovery('Distress signal logged — Farwatch carrier wave.', 'story');
}
function noteRenderError() {
  Game.fatalRenderErrors += 1;
  if (Game.fatalRenderErrors > 4 && RenderState.backend === 'webgpu' && !sessionStorage.getItem('starward-forcegl')) {
    sessionStorage.setItem('starward-forcegl', '1');
    location.search = `?forcegl=1${shotMode ? `&shot=${shotMode}` : ''}`;
  }
}
function applyMood(act) {
  const mood = ACT_MOODS[act];
  if (!mood || !Game.scene) return;
  Game.act = act;
  World.sun.color.setHex(mood.key);
  Game.scene.fog.color.setHex(mood.fog);
  if (RenderState.renderer) RenderState.renderer.toneMappingExposure = mood.exposure;
}
function setStage(stage) {
  Game.stage = stage;
  const actFor = { 'to-buoy': 0, 'to-anchorage': 0, 'to-wreck': 1, 'to-vesper': 2, surface: 2, ambush: 3, 'to-gate': 4, 'gate-final': 4, ended: 4 };
  if (actFor[stage] !== undefined) applyMood(actFor[stage]);
  refreshObjectiveAndBeacon();
}
function refreshObjectiveAndBeacon() {
  const s = Game.state;
  const stage = Game.stage;
  const actNames = ['Act I — The Signal That Should Not Exist', 'Act II — The Farwatch Wreck', 'Act III — The Breathing Crystal Fields', 'Act IV — Redjaw\'s Truth', 'Act V — Bring the Light Home'];
  let objective = '';
  let target = null;
  const actIdx = Game.act;
  if (Game.mode === 'surface') {
    const parts = World.surfaceParts;
    const core = currentCore(parts);
    if (core && !Surface.storm.active) {
      objective = 'Collect the core crystals in the order they sing.';
      target = { name: 'Resonant Crystal', position: core.group.position.clone().add(new THREE.Vector3(0, SURFACE_OFFSET_Y, 0)), action: 'Walk to the crystal — hold E to collect', scale: 16, diamondHeight: 14, ringLift: 1 };
    } else {
      objective = Surface.storm.active ? 'The storm is here — get back to the lander!' : 'Return to the lander.';
      target = { name: 'Lander', position: parts.lander.position.clone().add(new THREE.Vector3(0, SURFACE_OFFSET_Y, 0)), action: 'Hold F at the lander to lift off', scale: 14, diamondHeight: 16, ringLift: 1 };
    }
  } else if (stage === 'to-buoy') {
    objective = 'Follow the gold beacon to the signal buoy and tune its signal.';
    target = { name: 'Signal Buoy', position: v3(ANCHORS.signalBuoy.position), action: 'Hold E to tune the signal — steer the receiver with A/D', scale: 40 };
  } else if (stage === 'to-anchorage') {
    objective = 'Resupply at Meridian Anchorage. Director Shaw is waiting for your report.';
    target = { name: 'Meridian Anchorage', position: v3(ANCHORS.outpost.position), action: 'Hold F inside the dock ring to dock', scale: 150 };
  } else if (stage === 'to-wreck') {
    const nextBox = World.surveyObjects.find((o) => o.kind === 'blackbox' && !o.done);
    if (nextBox && Game.wreckGreeted) {
      objective = `Recover the black-box fragments (${s.blackboxes}/3). The escape pod is optional — and alive.`;
      target = { name: nextBox.name, position: nextBox.position, action: 'Hold E to tune the fragment — A/D to align', scale: 34 };
    } else {
      objective = 'Fly to the Farwatch wreck. Mind the drifting debris.';
      target = { name: 'Farwatch Wreck', position: v3(ANCHORS.wreck.position), action: 'Fly to the wreck', scale: 90 };
    }
  } else if (stage === 'to-vesper') {
    objective = 'Carry the search to Vesper. Land in the crystal fields.';
    target = { name: 'Vesper', position: v3(ANCHORS.vesper.position), action: 'Brake below 60 inside the orbit band — hold F to land', scale: 240 };
  } else if (stage === 'ambush') {
    objective = 'Redjaw. Destroy his core, disable engines and comms, or hail him with the truth.';
    target = Combat.flagship ? { name: 'Redjaw Flagship', position: () => Combat.flagship.position, action: 'J cannon · K missile after lock · N to hail if you carry the truth', scale: 90 } : null;
  } else if (stage === 'to-gate' || stage === 'gate-final') {
    objective = 'The Farwatch Gate is waking. Three crystals, one decision.';
    target = { name: 'Farwatch Gate', position: v3(ANCHORS.gate.position), action: stage === 'gate-final' ? 'Hold F at the Gate cradle to decide' : 'Fly to the Farwatch Gate', scale: 380 };
  } else if (stage === 'ended') {
    objective = 'Free roam. The lanes are yours, Navigator.';
    target = null;
  }
  setObjective(actNames[actIdx] || '', objective);
  if (target) setBeaconTarget(target); else setBeaconTarget(null);
}
export function gainFragment(id) {
  const s = Game.state;
  if (s.fragments.has(id)) return;
  s.fragments.add(id);
  const frag = fragmentById(id);
  if (frag) {
    showDiscoveryCard(`Fragment ${s.fragments.size}/17 — ${frag.title}`, frag.text, 6);
    logDiscovery(`Fragment recovered: ${frag.title}`, 'fragment');
  }
  Sfx.collect();
}
function openTrade(stationName) {
  Game.mode = 'docked';
  Game.dockedAt = stationName;
  const panel = el('trade-panel');
  panel.classList.add('visible');
  el('trade-title').textContent = `${stationName} — Dock Services`;
  renderTrade();
}
function renderTrade() {
  const s = Game.state;
  el('trade-wallet').textContent = `Data ${Math.floor(s.data)} · Alloy ${Math.floor(s.alloy)} · Missiles ${s.missiles}`;
  el('trade-fuel').disabled = s.data < 5 || s.fuel >= s.fuelMax;
  el('trade-repair').disabled = s.alloy < 3 || s.hull >= s.hullMax;
  el('trade-missile').disabled = s.alloy < 2;
}
function closeTrade() {
  el('trade-panel').classList.remove('visible');
  Game.mode = 'space';
  Game.dockedAt = null;
  Sfx.dock();
}
function wireTradeButtons() {
  const s = Game.state;
  el('trade-fuel').addEventListener('click', () => { if (s.data >= 5 && s.fuel < s.fuelMax) { s.data -= 5; s.fuel = Math.min(s.fuelMax, s.fuel + 20); renderTrade(); } });
  el('trade-repair').addEventListener('click', () => { if (s.alloy >= 3 && s.hull < s.hullMax) { s.alloy -= 3; s.hull = Math.min(s.hullMax, s.hull + 15); renderTrade(); } });
  el('trade-missile').addEventListener('click', () => { if (s.alloy >= 2) { s.alloy -= 2; s.missiles += 1; renderTrade(); } });
  el('trade-leave').addEventListener('click', () => {
    const wasAnchorage = Game.dockedAt === 'Meridian Anchorage';
    closeTrade();
    if (wasAnchorage && Game.stage === 'to-anchorage') {
      setStage('to-wreck');
      maybeShowRefit(1);
    }
  });
}
function maybeShowRefit(act) {
  if (Game.refitsShown.has(act)) return;
  const entry = REFITS.find((r) => r.act === act);
  if (!entry) return;
  Game.refitsShown.add(act);
  const panel = el('refit-panel');
  const wrap = el('refit-options');
  wrap.innerHTML = '';
  el('refit-title').textContent = `Refit — Act ${act} salvage rights: choose one`;
  for (const opt of entry.options) {
    const btn = document.createElement('button');
    btn.className = 'refit-btn';
    btn.innerHTML = `<b>${opt.name}</b><span>${opt.desc}</span>`;
    btn.addEventListener('click', () => {
      applyRefit(Game.state, opt.id);
      panel.classList.remove('visible');
      toast(`Refit installed: ${opt.name}`, 3);
      logDiscovery(`Refit installed: ${opt.name}`, 'info');
      Game.mode = 'space';
    });
    wrap.appendChild(btn);
  }
  Game.mode = 'refit';
  panel.classList.add('visible');
}
function onScanComplete(target, quality) {
  collectFX(target.position, { color: 0xffd98a });
  const s = Game.state;
  s.fuel = Math.max(0, s.fuel - 1.2);
  const bonus = Math.round(quality * 6);
  if (target.kind === 'planet-surface') {
    target.planet.surveyedSurface = true;
    s.surveys += 1;
    s.data += target.planet.def.data + bonus;
    logDiscovery(`${target.planet.def.name} surface mapped: +${target.planet.def.data + bonus} data`, 'survey');
    showDiscoveryCard(`${target.planet.def.name} — Surface`, `Survey data banked (+${target.planet.def.data + bonus}). A deep scan will take longer — and pay stranger.`, 4);
  } else if (target.kind === 'planet-deep') {
    target.planet.surveyedDeep = true;
    s.surveys += 1;
    const def = target.planet.def;
    if (def.deepPrize === 'fragment' && def.fragmentId) {
      gainFragment(def.fragmentId);
    } else if (def.deepPrize === 'artifact' || def.id === 'vesper') {
      s.artifacts += 1;
      showDiscoveryCard(`${def.name} — Deep Layer`, 'A Precursor artifact, cold and patient. The Union pays well for patience: +1 artifact.', 4);
      logDiscovery(`${def.name} deep scan: artifact recovered`, 'survey');
    } else {
      s.alloy += 12;
      showDiscoveryCard(`${def.name} — Deep Layer`, 'Rich alloy veins charted and claimed: +12 alloy.', 4);
      logDiscovery(`${def.name} deep scan: +12 alloy`, 'survey');
    }
  } else if (target.kind === 'buoy') {
    target.object.done = true;
    gainFragment('frag-signal');
    Dialogue.play(SCRIPTS.buoyScanned, () => {
      Dialogue.play(SCRIPTS.shawFirstCall, () => setStage('to-anchorage'));
    });
    playLullaby('echo');
  } else if (target.kind === 'blackbox') {
    target.object.done = true;
    s.blackboxes += 1;
    gainFragment(`frag-blackbox-${s.blackboxes}`);
    if (target.object.group) target.object.group.visible = false;
    if (s.blackboxes >= 3) {
      Dialogue.play(SCRIPTS.blackboxChoice, () => { setStage('to-vesper'); maybeShowRefit(2); });
    }
    refreshObjectiveAndBeacon();
  } else if (target.kind === 'pod') {
    target.object.done = true;
    s.fuel = Math.max(0, s.fuel - 6);
    s.flags.podRescued = true;
    Dialogue.play(SCRIPTS.podRescue);
    gainFragment('frag-pod');
  }
}
function onPlayerDamage(amount) {
  const s = Game.state;
  s.lastDamageAt = Game.clock;
  if (s.shield > 0) {
    const absorbed = Math.min(s.shield, amount);
    s.shield -= absorbed;
    amount -= absorbed;
    if (absorbed > 0) Sfx.shieldHit();
  }
  if (amount > 0) {
    s.hull -= amount;
    Sfx.hit();
    if (s.hull <= 0) onShipDestroyed();
  }
  World.ship.userData.shield.visible = s.shield > 0 && Game.stage === 'ambush';
}
function onShipDestroyed() {
  const s = Game.state;
  toast('The Kestrel breaks up — a Union tug fishes you out of the dark.', 5);
  logDiscovery('Ship lost. Recovered by Union tug; 10% of data claimed as salvage fee.', 'danger');
  s.data = Math.floor(s.data * 0.9);
  s.hull = s.hullMax * 0.55;
  s.shield = s.shieldMax * 0.5;
  if (Combat.active) { cleanupCombat(Game.scene); Combat.active = false; Combat.resolved = null; }
  World.ship.position.copy(v3(ANCHORS.headquarters.position)).add(new THREE.Vector3(120, 40, 420));
  Ship.speed = 40;
}
function onFlagshipResolved(outcome) {
  const s = Game.state;
  s.flagshipOutcome = outcome;
  if (outcome === 'destroyed') s.data += 25;
  if (outcome === 'disabled') s.data += 15;
  gainFragment('frag-flagship');
  const after = () => {
    Dialogue.play(SCRIPTS.beaconReveal, () => { gainFragment('frag-beacon'); setStage('to-gate'); });
    playLullaby('silent');
  };
  if (outcome === 'disabled') {
    Dialogue.play([
      { who: 'redjaw', text: 'Enough! Engines dead, comms dead — you shoot like your father, girl: precise and rude. My ship is yours. Do what the Union would do.' },
      { choice: [
        { label: '"The Union would cage you. I am not the Union. Go — and keep holding that corridor." (Ally)', flag: 'allyRedjaw', reply: [
          { who: 'redjaw', text: 'Seventeen years I waited for someone to say that. My guns are yours at the Gate, Clara Hale. Call, and Redjaw answers.' },
        ] },
        { label: '"You will answer to a Union court, Captain Crane." (Hand over)', flag: 'handOver', reply: [
          { who: 'redjaw', text: 'A court. Elias would laugh himself hoarse. Very well — tow me in, Navigator. But when the Gate wakes, remember whose guns you gave away.' },
        ] },
      ] },
    ], after);
    Dialogue.onEvent((ev) => {
      if (ev.type === 'choice' && ev.flag === 'allyRedjaw') s.flags.redjawAlly = true;
      if (ev.type === 'choice' && ev.flag === 'handOver') s.flags.trust = true;
    });
  } else if (outcome === 'negotiated') {
    after();
  } else if (outcome === 'destroyed') {
    logDiscovery('Redjaw flagship destroyed. His watch is over.', 'danger');
    after();
  } else if (outcome === 'escaped') {
    toast('Jump complete — you outran Redjaw, but the corridor question remains.', 4);
    after();
  }
  cleanupCombat(Game.scene);
}
function hailRedjaw() {
  const s = Game.state;
  if (!negotiationAvailable(s)) {
    toast('Redjaw answers with static. (Negotiation needs: private decode + 6 fragments.)', 3);
    return;
  }
  Combat.ceasefire = true;
  const lines = [
    { who: 'clara', text: 'Silas Crane. Stand down and listen. I decoded my father\'s black box myself — all of it. "The Gate is not a door to walk through. It is a door that must be kept shut." You carried him off the Farwatch. You have held his corridor for seventeen years.' },
    { who: 'redjaw', text: '…Say that again. The corridor line. Nobody alive knows that line but me and a dead man.' },
    { who: 'clara', text: 'Not dead enough, Captain. His memory rides in my ship\'s AI, and his daughter is done being filed. Stand down. We hold the corridor together, or the Union holds it alone — your choice, like it was his.' },
    { choice: [
      { label: '"Together, then." (Redjaw allies)', flag: 'allyRedjaw', reply: [
        { who: 'redjaw', text: 'Together. Hah. Elias Hale\'s daughter, blackmailing me with my own loyalty. Guns cold, Kestrel. I will see you at the Gate — and girl, I will bring the good missiles.' },
      ] },
      { label: '"Stand down and withdraw." (Redjaw leaves)', flag: 'redjawWithdraws', reply: [
        { who: 'redjaw', text: 'Withdraw. Seventeen years, and the corridor ends with an order I actually want to obey. The lane is yours, Navigator. Keep it shut.' },
      ] },
    ] },
  ];
  Dialogue.play(lines, () => {
    resolveNegotiated();
    onFlagshipResolved('negotiated');
  });
  Dialogue.onEvent((ev) => {
    if (ev.type === 'choice' && ev.flag === 'allyRedjaw') s.flags.redjawAlly = true;
  });
}
function gateDecision() {
  const s = Game.state;
  if (s.crystals < 3) {
    toast(`The Gate cradle needs all three core crystals (${s.crystals}/3).`, 3);
    return;
  }
  Dialogue.play([
    { who: 'beacon', text: 'Cradle charged. Three crystals, one lullaby, two ways to end this. Whatever you choose, Navigator — I am, in every sense that matters, with you.' },
    { choice: [
      { label: 'Close the Gate. Keep the secret. (Ending: The Light That Stays)', flag: 'endingClose', reply: [] },
      { label: 'Open the Gate — with every log published. (Ending: First Light)', flag: 'endingOpen', reply: [] },
    ] },
  ], () => {
    const ending = s.flags.endingOpen ? 'open' : 'close';
    s.ending = ending;
    Dialogue.play(ending === 'open' ? SCRIPTS.endingOpen : SCRIPTS.endingClose, () => showEndScreen());
    playLullaby('full');
    World.gate.userData.nodeLights.forEach((n, i) => {
      setTimeout(() => { n.material.emissiveIntensity = 3.2; }, i * 160);
    });
  });
  Dialogue.onEvent((ev) => {
    if (ev.type === 'choice' && ev.flag === 'endingOpen') s.flags.endingOpen = true;
    if (ev.type === 'choice' && ev.flag === 'endingClose') s.flags.endingClose = true;
  });
}
export function computeScore() {
  const s = Game.state;
  const score = Math.floor(s.data)
    + s.artifacts * SCORING.artifactPoints
    + s.crystals * SCORING.crystalPoints
    + (s.flagshipOutcome === 'destroyed' ? SCORING.flagshipDestroyedPoints : 0)
    + s.surveys * SCORING.surveyCompletePoints
    + s.fragments.size * SCORING.fragmentPoints
    + (s.ending ? SCORING.endingPoints : 0);
  let rank = 'C';
  if (s.fragments.size >= 17 && s.flagshipOutcome !== 'escaped' && s.ending) rank = 'S';
  else if (score >= 240) rank = 'A';
  else if (score >= 160) rank = 'B';
  return { score, rank };
}
function showEndScreen() {
  const s = Game.state;
  const { score, rank } = computeScore();
  const seconds = Math.floor(Game.clock);
  const panel = el('end-screen');
  el('end-title').textContent = s.ending === 'open' ? 'Ending — First Light' : 'Ending — The Light That Stays';
  el('end-stats').innerHTML =
    `Rank <b>${rank}</b> · Score <b>${score}</b><br>` +
    `Fragments ${s.fragments.size}/17 · Surveys ${s.surveys} · Crystals ${s.crystals}/3<br>` +
    `Redjaw: ${s.flagshipOutcome || '—'} · Time ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · Hull ${Math.max(0, Math.round(s.hull))}%`;
  panel.classList.add('visible');
  Game.mode = 'ended';
  setStage('ended');
  el('roam-btn').addEventListener('click', () => {
    panel.classList.remove('visible');
    Game.mode = 'space';
  }, { once: true });
}
function updateSpace(dt) {
  const s = Game.state;
  const shipGroup = World.ship;
  const scanning = updateScan(dt, shipGroup.position, World, s, { onComplete: onScanComplete });
  const effectiveDt = scanning.scanning ? 0 : dt;
  if (!scanning.scanning) {
    updateShip(dt, s, World.obstacles, (ob) => {
      onPlayerDamage(6);
      toast(`Hull scrape on ${ob.name}.`, 2);
    });
    s.fuel = Math.max(0, s.fuel - Ship.fuelBurn);
  } else {
    Ship.speed = THREE.MathUtils.damp(Ship.speed, 40, 2, dt);
    shipGroup.position.addScaledVector(shipForward(new THREE.Vector3()), Ship.speed * dt);
  }
  void effectiveDt;
  updateChaseCamera(Game.camera, dt);
  if (Game.clock - s.lastDamageAt > COMBAT_TUNING.shieldRegenDelay && s.shield < s.shieldMax) {
    s.shield = Math.min(s.shieldMax, s.shield + COMBAT_TUNING.shieldRegenRate * dt);
  }
  if (Game.stage === 'to-wreck' && !Game.wreckGreeted && shipGroup.position.distanceTo(v3(ANCHORS.wreck.position)) < 620) {
    Game.wreckGreeted = true;
    Dialogue.play(SCRIPTS.wreckArrival);
    refreshObjectiveAndBeacon();
  }
  let interactTarget = null;
  const pos = shipGroup.position;
  const distHQ = pos.distanceTo(v3(ANCHORS.headquarters.position));
  const distOut = pos.distanceTo(v3(ANCHORS.outpost.position));
  const distVesper = pos.distanceTo(v3(ANCHORS.vesper.position));
  const distGate = pos.distanceTo(v3(ANCHORS.gate.position));
  if (Game.stage === 'to-anchorage' && distOut < ANCHORS.outpost.radius + INTERACT.dockRangePad) interactTarget = 'dock-outpost';
  else if (distHQ < ANCHORS.headquarters.radius + INTERACT.dockRangePad && Game.stage !== 'to-buoy') interactTarget = 'dock-hq';
  if (Game.stage === 'to-vesper' && distVesper < ANCHORS.vesper.radius + INTERACT.landBandPad && Ship.speed < INTERACT.landMaxSpeed) interactTarget = 'land-vesper';
  if ((Game.stage === 'to-gate' || Game.stage === 'gate-final') && distGate < 560) interactTarget = 'gate';
  if (interactTarget) {
    const res = updateInteract(dt, true);
    if (res.fired) {
      if (interactTarget === 'dock-outpost') {
        Sfx.dock();
        Dialogue.play(SCRIPTS.anchorageArrival, () => { gainFragment('frag-lamp'); openTrade('Meridian Anchorage'); });
        if (Game.stage === 'to-anchorage') { /* stage advances on undock */ }
      } else if (interactTarget === 'dock-hq') {
        Sfx.dock();
        openTrade('Helios Citadel');
      } else if (interactTarget === 'land-vesper') {
        landOnVesper();
      } else if (interactTarget === 'gate') {
        if (Game.stage === 'to-gate') {
          setStage('gate-final');
          Dialogue.play(SCRIPTS.gateArrival, () => { gainFragment('frag-gate'); });
        } else {
          gateDecision();
        }
      }
    }
  } else {
    updateInteract(dt, false);
  }
  let prompt = '';
  const scanTarget = findScanTarget(pos, World, s);
  if (scanning.scanning) prompt = 'Tuning… hold E, align the waveform with A/D';
  else if (scanTarget) prompt = `Hold E — ${scanTarget.name}`;
  else if (interactTarget === 'dock-outpost' || interactTarget === 'dock-hq') prompt = 'Hold F — dock';
  else if (interactTarget === 'land-vesper') prompt = 'Hold F — land on Vesper';
  else if (Game.stage === 'to-vesper' && distVesper < ANCHORS.vesper.radius + INTERACT.landBandPad && Ship.speed >= INTERACT.landMaxSpeed) prompt = `Too fast to land — brake (Space) below ${INTERACT.landMaxSpeed}`;
  else if (interactTarget === 'gate') prompt = Game.stage === 'gate-final' ? 'Hold F — the Gate cradle' : 'Hold F — approach the Gate';
  else if (Game.stage === 'ambush' && negotiationAvailable(s)) prompt = 'Press N — hail Redjaw';
  setPrompt(prompt);
  if (Game.stage === 'ambush-pending') {
    Game.stage = 'ambush';
    refreshObjectiveAndBeacon();
  }
  if (Game.stage === 'ambush' && !Game.ambushTriggered) {
    Game.ambushTriggered = true;
    const ambushPos = v3(ANCHORS.flagshipAmbush.position);
    startAmbush(Game.scene, ambushPos, pos);
    Dialogue.play(SCRIPTS.ambushOpen);
    playLullaby('silent');
  }
  if (Game.stage === 'ambush' && Combat.flagship) {
    updateCombat(dt, Game.scene, shipGroup, shipForward(new THREE.Vector3()), s, {
      shipVelocity: Ship.velocity,
      onPlayerDamage: (n) => onPlayerDamage(n),
      onFighterDown: () => { s.fightersDown += 1; s.data += 5; logDiscovery('Redjaw fighter down (+5 data)', 'combat'); },
      onFlagshipDestroyed: () => onFlagshipResolved('destroyed'),
      onFlagshipDisabled: () => onFlagshipResolved('disabled'),
      onJumpReady: () => onFlagshipResolved('escaped'),
      onLockState: (txt) => setWeapons({ missiles: s.missiles, lockState: txt }),
      onVolleyWarning: () => {},
    });
    World.ship.userData.shield.visible = s.shield > 0;
  }
  if (Game.stage !== 'ambush') {
    updateFreeWeapons(dt, Game.scene, shipGroup, shipForward(new THREE.Vector3()), s);
  }
  if (Game.stage === 'ambush' && Combat.active && pollTap('KeyN')) hailRedjaw();
  Game.towCooldown = Math.max(0, Game.towCooldown - dt);
  if (s.fuel <= 0 && Ship.speed < 34 && Game.towCooldown <= 0 && !Dialogue.isPlaying()) {
    Game.towCooldown = 25;
    s.fuel = 35;
    s.data = Math.max(0, s.data - 10);
    toast('Union tow recovered the Kestrel: +35 fuel, −10 data salvage fee.', 4);
    logDiscovery('Tow rescue: +35 fuel, −10 data.', 'danger');
  }
  updateShipStats(s);
  setWeapons({ missiles: s.missiles, lockState: undefined });
  setCoords(pos.x, pos.y, pos.z);
  setSpeedPod({ speed: Ship.speed, clockSeconds: Game.clock, surveyDone: s.surveys, surveyTotal: 18 });
  setHeading(shotMode ? `HDG ${headingText()}` : `HDG ${headingText()} · ${RenderState.backend.toUpperCase()}`);
  drawRadarHud();
}
function headingText() {
  const deg = ((THREE.MathUtils.radToDeg(Ship.yaw) % 360) + 360) % 360;
  return `${String(Math.round(deg)).padStart(3, '0')}°`;
}
function drawRadarHud() {
  if (Game.mode === 'surface') {
    const parts = World.surfaceParts;
    const blips = [];
    const add = (x, z, color, big) => blips.push({ pos: { x, z }, color, big });
    for (const c of parts.cores) add(c.group.position.x, c.group.position.z, c.collected ? '#3d5a78' : '#b78cff', true);
    for (const sh of parts.shards) if (!sh.collected) add(sh.group.position.x, sh.group.position.z, '#37c8ff', false);
    add(parts.lander.position.x, parts.lander.position.z, '#ffd98a', true);
    drawRadar({ x: Surface.pos.x, z: Surface.pos.z }, Surface.facing, blips, 170);
    return;
  }
  const blips = [];
  const add = (pos, color, big) => blips.push({ pos, color, big });
  add(v3(ANCHORS.headquarters.position), '#ffd98a', true);
  add(v3(ANCHORS.outpost.position), '#ffd98a', true);
  add(v3(ANCHORS.vesper.position), '#b78cff', true);
  add(v3(ANCHORS.wreck.position), '#8fa8c8', false);
  add(v3(ANCHORS.gate.position), '#37c8ff', true);
  for (const p of World.planets) add(p.group.position, p.surveyedDeep ? '#3d5a78' : '#37c8ff', false);
  if (Combat.flagship) add(Combat.flagship.position, '#ff4d4d', true);
  drawRadar(World.ship.position, Ship.yaw, blips);
}
function landOnVesper() {
  Game.mode = 'surface';
  document.body.classList.add('surface');
  setStage('surface');
  World.space.visible = false;
  World.surface.visible = true;
  World.sun.position.set(1200, 2400, 600);
  enterSurface(World.surface, World.surfaceParts);
  Dialogue.play(SCRIPTS.vesperLanding);
  playLullaby('crystal');
  refreshObjectiveAndBeacon();
}
function leaveSurface() {
  document.body.classList.remove('surface');
  exitSurface();
  World.surface.visible = false;
  World.space.visible = true;
  Game.mode = 'space';
  World.ship.position.copy(v3(ANCHORS.vesper.position)).add(new THREE.Vector3(-320, 90, -260));
  Ship.yaw = 2.4;
  Ship.speed = 90;
  if (Game.state.crystals >= 3 && Game.stage === 'surface') {
    setStage('ambush-pending');
    setTimeout(() => { if (Game.stage === 'ambush-pending') setStage('ambush'); }, 4000);
    maybeShowRefit(3);
  } else {
    setStage('to-vesper');
  }
  refreshObjectiveAndBeacon();
}
function updateSurfaceMode(dt) {
  const s = Game.state;
  updateSurface(dt, Game.camera, World.surfaceParts, s, {
    onNearCore: () => setPrompt('Hold E — collect the resonant crystal'),
    onCrystalCollected: (n) => {
      s.crystals = n;
      showDiscoveryCard(`Core Crystal ${n}/3`, n < 3 ? 'The field sings the next note. Follow the gold beacon.' : 'All three cores sing together. The field is about to exhale — run.', 4);
      logDiscovery(`Core crystal ${n}/3 collected`, 'survey');
      if (n === 2) {
        Dialogue.play(SCRIPTS.echoChoice);
      }
      refreshObjectiveAndBeacon();
    },
    onShardCollected: (shard) => {
      const idx = World.surfaceParts.shards.indexOf(shard);
      gainFragment(['frag-field-1', 'frag-field-2', 'frag-field-3'][idx] || 'frag-field-1');
    },
    onStormStart: () => {
      Dialogue.play(SCRIPTS.stormEscape);
      refreshObjectiveAndBeacon();
    },
    onStormTick: (left) => setPrompt(`CRYSTAL STORM — reach the lander! ${Math.ceil(left)}s`),
    onStormCaught: () => { /* storm deposits you at the lander */ Surface.pos.set(0, World.surfaceParts.heightAt(0, 16), 16); },
    onNearLander: (progress) => setPrompt(Surface.coresCollected >= 3 ? 'Hold F — lift off' : 'Hold F — return to orbit (landing incomplete)'),
    onReturnToOrbit: () => leaveSurface(),
  });
  updateShipStats(s);
  setSpeedPod({ speed: 0, clockSeconds: Game.clock, surveyDone: s.surveys, surveyTotal: 18 });
  setCoords(Math.round(Surface.pos.x), Math.round(Surface.pos.y), Math.round(Surface.pos.z));
  setSurfaceLine(Surface.storm && Surface.storm.active
    ? `O2 NOMINAL · CRYSTAL STORM ${Math.ceil(Surface.storm.timeLeft)}s — REACH THE LANDER`
    : `O2 NOMINAL · CORES ${Surface.coresCollected}/3 · SUIT INTEGRITY 100%`);
  drawRadarHud();
  const astroWorld = Surface.pos.clone().add(new THREE.Vector3(0, SURFACE_OFFSET_Y, 0));
  updateBeacon(dt, Game.camera, astroWorld);
}
const _focusVec = new THREE.Vector3();
const _surfOffVec = new THREE.Vector3(0, SURFACE_OFFSET_Y, 0);
const _nv = new THREE.Vector3();
const _backVec = new THREE.Vector3();
const _nozzles = [];
let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  if (Game.mode === 'space' || Game.mode === 'ended') {
    Game.clock += dt;
    animateWorld(dt, now / 1000);
    updateSpace(dt);
    updateBeacon(dt, Game.camera, World.ship.position);
  } else if (Game.mode === 'surface') {
    Game.clock += dt;
    updateSurfaceMode(dt);
  } else if (Game.mode === 'docked' || Game.mode === 'refit') {
    animateWorld(dt, now / 1000);
    updateChaseCamera(Game.camera, dt);
    updateBeacon(dt, Game.camera, World.ship.position);
  } else if (Game.mode === 'title') {
    animateWorld(dt, now / 1000);
    const t = now / 1000 * 0.05;
    const c = v3(ANCHORS.headquarters.position);
    Game.camera.position.set(c.x + Math.cos(t) * 620, c.y + 150, c.z + Math.sin(t) * 620);
    Game.camera.lookAt(c);
    hideNavMarker();
  }
  if (Dialogue.isPlaying()) {
    if (pollTap('Digit1')) Dialogue.chooseIndex(0);
    if (pollTap('Digit2')) Dialogue.chooseIndex(1);
    if (pollTap('Digit3')) Dialogue.chooseIndex(2);
  }
  if (pollTap('KeyM')) { Game.state.flags.muted = !Game.state.flags.muted; setMuted(Game.state.flags.muted); toast(Game.state.flags.muted ? 'Sound off' : 'Sound on', 1.5); }
  if (pollTap('Tab')) toggleCodex();
  const surfMode = Game.mode === 'surface';
  const focusPos = surfMode ? _focusVec.copy(Surface.pos).add(_surfOffVec) : World.ship.position;
  updateSunShadow(focusPos, surfMode ? 230 : 260);
  const throttle01 = Math.min(1.2, Ship.speed / 300 + (Ship.boostFactor || 0) * 0.35);
  const coreNow = World.surfaceParts ? currentCore(World.surfaceParts) : null;
  updateLights(dt, { throttle01, surfaceMode: surfMode, crystalLocalPos: coreNow && !coreNow.collected ? coreNow.group.position : null });
  _nozzles.length = 0;
  if (World.ship) for (const e of World.ship.userData.engines) { e.disc.getWorldPosition(_nv); _nozzles.push(_nv.clone()); }
  shipForward(_backVec).multiplyScalar(-1);
  updateParticles(dt, {
    camera: Game.camera, focus: focusPos,
    spaceMode: Game.mode === 'space' || Game.mode === 'ended' || Game.mode === 'docked' || Game.mode === 'refit',
    nozzles: _nozzles, throttle01, boost: Ship.boostFactor || 0, backward: _backVec, shipVel: Ship.velocity,
    missiles: Combat.missiles,
    scanning: !!Scan.active, scanPos: Scan.active ? Scan.active.target.position : null,
  });
  updateQuality(dt, shotMode ? 'high' : null);
  setMotionBlur(Math.pow(Ship.boostFactor || 0, 0.75));
  try {
    renderFrame(Game.scene, Game.camera);
  } catch (err) {
    console.warn('render error', err);
    noteRenderError();
  }
}
function toggleCodex() {
  const panel = el('codex-panel');
  const open = panel.classList.toggle('visible');
  if (open) {
    const s = Game.state;
    el('codex-list').innerHTML = FRAGMENTS.map((f) => {
      const have = s.fragments.has(f.id);
      return `<div class="codex-entry ${have ? '' : 'locked'}"><b>${have ? f.title : '— not yet recovered —'}</b><span>${have ? f.text : `${f.place}`}</span></div>`;
    }).join('');
  }
}
function exposeHooks() {
  window.__starward = {
    Game, World, Ship, Dialogue, Surface, Combat, Scan,
    state: () => ({
      mode: Game.mode, stage: Game.stage, act: Game.act, clock: Game.clock,
      hull: Game.state.hull, shield: Game.state.shield, fuel: Game.state.fuel,
      data: Game.state.data, artifacts: Game.state.artifacts, alloy: Game.state.alloy,
      crystals: Game.state.crystals, missiles: Game.state.missiles,
      fragments: [...Game.state.fragments], blackboxes: Game.state.blackboxes,
      surveys: Game.state.surveys, flags: { ...Game.state.flags },
      mods: [...Game.state.mods], flagshipOutcome: Game.state.flagshipOutcome,
      ending: Game.state.ending, shipPos: World.ship.position.toArray(),
      shipSpeed: Ship.speed, dialoguePlaying: Dialogue.isPlaying(),
      combatActive: Combat.active, combatResolved: Combat.resolved,
      surface: { active: Surface.active, pos: Surface.pos.toArray(), cores: Surface.coresCollected, storm: Surface.storm.active },
      backend: RenderState.backend,
    }),
    start: () => startGame(),
    teleport: (x, y, z) => { World.ship.position.set(x, y, z); },
    setStage: (st) => setStage(st),
    gainFragment: (id) => gainFragment(id),
    score: () => computeScore(),
  };
}
wireTradeButtons();
boot();
