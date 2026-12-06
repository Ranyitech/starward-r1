import * as THREE from 'three';
import { ANCHORS } from './config.js';
import { Ship } from './ship.js';
import { setObjective, showDiscoveryCard, logDiscovery, setBossBar, setWeapons, Dialogue } from './hud.js';
import { SCRIPTS } from './story.js';
import { setBeaconTarget } from './beacon.js';
import { startAmbush, Combat } from './combat.js';
import { enterSurface, Surface, SURFACE_OFFSET_Y } from './surface.js';
const v3 = (arr) => new THREE.Vector3(arr[0], arr[1], arr[2]);
function stageShip(Game, World, pos, yaw) {
  World.ship.position.copy(pos);
  Ship.yaw = yaw;
  Ship.pitch = 0;
  Ship.speed = 120;
  Game.camera.position.copy(pos).add(new THREE.Vector3(Math.sin(yaw) * -21, 6.5, Math.cos(yaw) * -21));
  Game.camera.lookAt(pos.clone().add(new THREE.Vector3(Math.sin(yaw) * 30, 0, Math.cos(yaw) * 30)));
}
export function setupShot(name, Game, World) {
  const s = Game.state;
  document.getElementById('title-screen').classList.remove('visible');
  if (name === 'approach') {
    Game.stage = 'to-wreck'; Game.act = 1;
    Game.wreckGreeted = true; // keep the frame for the scan, not the greeting dialogue
    const can = World.surveyObjects.find((o) => o.id === 'blackbox-1');
    const pos = can.position.clone().add(new THREE.Vector3(48, 20, 98));
    const yaw = Math.atan2(can.position.x - pos.x, can.position.z - pos.z);
    stageShip(Game, World, pos, yaw);
    Game.clock = 390; // 06:30 — a run already under way
    s.data = 41; s.fuel = 61; s.surveys = 3;
    s.fragments.add('frag-signal');
    s.fragments.add('frag-lamp');
    setObjective('Act II — The Farwatch Wreck', 'Recover the black-box fragments (0/3). The escape pod is optional — and alive.');
    setBeaconTarget({ name: can.name, position: can.position, action: 'Hold E to tune the fragment — A/D to align', scale: 34 });
    logDiscovery('Distress signal logged — Farwatch carrier wave.', 'story');
    logDiscovery('Signal buoy tuned: fragment recovered.', 'fragment');
    logDiscovery('Meridian Anchorage — the lamp in storage: fragment recovered.', 'fragment');
  } else if (name === 'crystal') {
    Game.mode = 'surface';
    Game.stage = 'surface'; Game.act = 2;
    World.space.visible = false;
    World.surface.visible = true;
    World.sun.position.set(1200, 2400, 600);
    World.sun.color.setHex(0xffc37a);
    const parts = World.surfaceParts;
    enterSurface(World.surface, parts);
    parts.cores[0].collected = true;
    parts.cores[1].collected = true;
    Surface.coresCollected = 2;
    Surface.resonanceIndex = 2;
    s.crystals = 2;
    const corePos = parts.cores[2].group.position;
    const prevPos = parts.cores[1].group.position;
    Surface.pos.set(prevPos.x - 28, parts.heightAt(prevPos.x - 28, prevPos.z + 46), prevPos.z + 46);
    Surface.facing = Math.atan2(prevPos.x - Surface.pos.x, prevPos.z - Surface.pos.z);
    setObjective('Act III — The Breathing Crystal Fields', 'Collect the core crystals in the order they sing (2/3).');
    setBeaconTarget({ name: 'Resonant Crystal', position: corePos.clone().add(new THREE.Vector3(0, SURFACE_OFFSET_Y, 0)), action: 'Walk to the crystal — hold E to collect', scale: 11, diamondHeight: 12, ringLift: 1 });
    showDiscoveryCard('Core Crystal 2/3', 'The field sings the next note. Follow the gold beacon.', 60);
    logDiscovery('Core crystal 1/3 collected', 'survey');
    logDiscovery('Core crystal 2/3 collected', 'survey');
    logDiscovery('Her father\'s echo rides aboard the Kestrel.', 'story');
  } else if (name === 'ambush') {
    Game.stage = 'ambush'; Game.act = 3;
    Game.ambushTriggered = true; // the ambush is already staged; do not re-trigger it
    World.sun.color.setHex(0xff9a7a);
    const ambushPos = v3(ANCHORS.flagshipAmbush.position);
    const pos = ambushPos.clone().add(new THREE.Vector3(-150, -55, -430));
    const yaw = Math.atan2(ambushPos.x - pos.x, ambushPos.z - pos.z);
    stageShip(Game, World, pos, yaw);
    startAmbush(Game.scene, ambushPos, pos);
    Combat.boss.hull = 87;
    Combat.boss.core = Combat.boss.maxCore * 0.87;
    Combat.volleyTimer = 999;
    Combat.volleyWarning = 0.9;
    Combat.lockProgress = 0.7;
    Combat.lockTarget = 'core';
    if (World.ship.userData.shield) World.ship.userData.shield.removeFromParent();
    s.shield = 34; s.hull = 88; s.missiles = 5; s.crystals = 3;
    setWeapons({ missiles: 5, lockState: 'LOCK 64%' });
    setBossBar(true, { hull: 0.87, core: 0.87, engines: 1, comms: 1 });
    setObjective('Act IV — Redjaw\'s Truth', 'Destroy his core, disable engines and comms, or hail him with the truth.');
    setBeaconTarget({ name: 'Redjaw Flagship', position: () => Combat.flagship.position.clone().add(new THREE.Vector3(150, 40, 0)), action: 'J cannon · K missile after lock · N to hail', scale: 90 });
    logDiscovery('Ambush — Redjaw flagship and three fighters.', 'danger');
    logDiscovery('Beacon: "His turrets are warm. Choose like you mean it."', 'story');
    Dialogue.play(SCRIPTS.ambushOpen);
  } else if (name === 'delivered') {
    Game.stage = 'ended'; Game.act = 4;
    World.sun.color.setHex(0xfff2cf);
    const gatePos = v3(ANCHORS.gate.position);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(World.gate.quaternion).normalize();
    const pos = gatePos.clone().add(normal.multiplyScalar(980)).add(new THREE.Vector3(0, 70, 0));
    const yaw = Math.atan2(gatePos.x - pos.x, gatePos.z - pos.z);
    stageShip(Game, World, pos, yaw);
    Game.clock = 1307; // 21:47, the panel's Time
    setBeaconTarget({ name: 'Farwatch Gate', position: gatePos, action: 'The Gate is answered — the lanes are yours', scale: 380 });
    World.gate.userData.nodeLights.forEach((n) => { n.material.emissiveIntensity = 3.2; });
    for (const id of ['frag-signal', 'frag-lamp', 'frag-blackbox-1', 'frag-blackbox-2', 'frag-blackbox-3', 'frag-pod', 'frag-frostring', 'frag-scarmark', 'frag-magcore', 'frag-mistmarsh', 'frag-hush', 'frag-field-1', 'frag-field-2', 'frag-field-3', 'frag-flagship', 'frag-gate', 'frag-beacon']) s.fragments.add(id);
    s.data = 96; s.artifacts = 2; s.crystals = 3; s.surveys = 14; s.flagshipOutcome = 'destroyed'; s.ending = 'open';
    setObjective('Act V — Bring the Light Home', 'The Gate is answered. The lanes are yours, Navigator.');
    const panel = document.getElementById('end-screen');
    document.getElementById('end-title').textContent = 'Ending — First Light';
    document.getElementById('end-stats').innerHTML =
      'Rank <b>S</b> · Score <b>443</b><br>Fragments 17/17 · Surveys 14 · Crystals 3/3<br>Redjaw: destroyed · Time 21:47 · Hull 88%';
    panel.classList.add('visible');
    logDiscovery('Ending reached: First Light.', 'story');
    logDiscovery('All 17 fragments recovered.', 'fragment');
    logDiscovery('Beacon: "We kept the light. Now we share it."', 'story');
  }
}

export function exposeHooks(api) {
  const { Game, World, Ship, Dialogue, Surface, Combat, Scan, RenderState, startGame, setStage, gainFragment, computeScore } = api;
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
