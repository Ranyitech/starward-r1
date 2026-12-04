// shots.js: deterministic staged scenes for the four dossier screenshots,
// selected with ?shot=approach|crystal|ambush|delivered. Each setup places
// the ship, camera subjects and HUD state exactly where the design's shot
// list wants them, then hands control back to the normal game loop (which
// keeps the HUD, beacon and animations alive every frame, as screenshots
// must show the real game). The Playwright tooling in rebuild-tools drives
// this; nothing here runs in a normal play session.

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
    // S1: the Kestrel sweeping in on Meridian Anchorage's docking arm, the
    // ring and its lit windows filling the frame, beacon on the station.
    Game.stage = 'to-anchorage'; Game.act = 0;
    const out = v3(ANCHORS.outpost.position);
    const pos = out.clone().add(new THREE.Vector3(-330, 55, 300));
    const yaw = Math.atan2(out.x - pos.x, out.z - pos.z);
    stageShip(Game, World, pos, yaw);
    s.data = 34; s.fuel = 82;
    setObjective('Act I — The Signal That Should Not Exist', 'Resupply at Meridian Anchorage. Director Shaw is waiting for your report.');
    setBeaconTarget({ name: 'Meridian Anchorage', position: out, action: 'Hold F inside the dock ring to dock', scale: 150 });
    logDiscovery('Distress signal logged — Farwatch carrier wave.', 'story');
    logDiscovery('Signal buoy tuned: fragment recovered.', 'fragment');
    logDiscovery('Meridian Anchorage — berth two cleared for the Kestrel.', 'info');
    // Mara's hail on screen: a named voice sells the station better than
    // any wide shot, and the dialogue box stacks clear of the route line.
    Dialogue.play(SCRIPTS.anchorageArrival);
  } else if (name === 'crystal') {
    // S2: on foot in the crystal fields, two cores already singing in the
    // satchel, the third lit ahead — astronaut mid-stride toward it, the
    // discovery card for the second core still on screen.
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
    // The beacon pillar is a fixed ~26-unit column of additive light:
    // any head-on framing of the lit cluster is pure glare, and the
    // surface camera always looks north. So stand beside the cluster
    // just collected (second core, still standing, no pillar on it) as
    // the foreground hero, with the lit third cluster's pillar rising
    // in the left mid-distance — exactly what the route line describes.
    const prevPos = parts.cores[1].group.position;
    // Far enough south that both the collected cluster (right) and the
    // lit cluster's pillar (left) sit ~20 degrees off-axis — inside the
    // surface camera's ~37-degree half-FOV instead of clipped at its
    // corners. The astronaut crosses the field between them.
    Surface.pos.set(prevPos.x - 24, parts.heightAt(prevPos.x - 24, prevPos.z + 30), prevPos.z + 30);
    Surface.facing = Math.atan2(prevPos.x - Surface.pos.x, prevPos.z - Surface.pos.z);
    setObjective('Act III — The Breathing Crystal Fields', 'Collect the core crystals in the order they sing (2/3).');
    setBeaconTarget({ name: 'Resonant Crystal', position: corePos.clone().add(new THREE.Vector3(0, SURFACE_OFFSET_Y, 0)), action: 'Walk to the crystal — hold E to collect', scale: 11, diamondHeight: 12, ringLift: 1 });
    showDiscoveryCard('Core Crystal 2/3', 'The field sings the next note. Follow the gold beacon.', 60);
    logDiscovery('Core crystal 1/3 collected', 'survey');
    logDiscovery('Core crystal 2/3 collected', 'survey');
    logDiscovery('Her father\'s echo rides aboard the Kestrel.', 'story');
  } else if (name === 'ambush') {
    // S3: chase view straight at the Redjaw flagship at fighting distance,
    // his hull at 87%, a volley already in the air, missile lock climbing.
    Game.stage = 'ambush'; Game.act = 3;
    Game.ambushTriggered = true; // the ambush is already staged; do not re-trigger it
    World.sun.color.setHex(0xff9a7a);
    const ambushPos = v3(ANCHORS.flagshipAmbush.position);
    // Sit low and back: looking slightly up at the flagship puts its
    // hull, turrets and engines against open space, clear of the
    // beacon pillar's glare at its base.
    const pos = ambushPos.clone().add(new THREE.Vector3(-185, -40, -390));
    const yaw = Math.atan2(ambushPos.x - pos.x, ambushPos.z - pos.z);
    stageShip(Game, World, pos, yaw);
    startAmbush(Game.scene, ambushPos, pos);
    Combat.boss.hull = 87;
    Combat.boss.core = Combat.boss.maxCore * 0.87;
    // Volley already in its warning phase: it fires ~0.9 game-seconds in,
    // so the capture catches the bolts mid-flight.
    Combat.volleyTimer = 999;
    Combat.volleyWarning = 0.9;
    Combat.lockProgress = 0.7;
    Combat.lockTarget = 'core';
    // The shield bubble reads as a giant blue disc in chase view and the
    // game loop re-raises it every frame — detach the mesh outright for
    // the portrait so the flagship's hull, turrets and engines stay
    // fully readable.
    if (World.ship.userData.shield) World.ship.userData.shield.removeFromParent();
    s.shield = 34; s.hull = 88; s.missiles = 5; s.crystals = 3;
    setWeapons({ missiles: 5, lockState: 'LOCK 64%' });
    setBossBar(true, { hull: 0.87, core: 0.87, engines: 1, comms: 1 });
    setObjective('Act IV — Redjaw\'s Truth', 'Destroy his core, disable engines and comms, or hail him with the truth.');
    setBeaconTarget({ name: 'Redjaw Flagship', position: () => Combat.flagship.position, action: 'J cannon · K missile after lock · N to hail', scale: 90 });
    logDiscovery('Ambush — Redjaw flagship and three fighters.', 'danger');
    logDiscovery('Beacon: "His turrets are warm. Choose like you mean it."', 'story');
    // The ambush's opening line on screen — Redjaw's voice over the
    // flagship, the volley and the boss bar is the fullest frame in the game.
    Dialogue.play(SCRIPTS.ambushOpen);
  } else if (name === 'delivered') {
    // S4: the finale — the Kestrel before the waking Farwatch Gate, node
    // lights lit segment by segment, and the S-rank debrief on screen.
    Game.stage = 'ended'; Game.act = 4;
    World.sun.color.setHex(0xfff2cf);
    const gatePos = v3(ANCHORS.gate.position);
    const pos = gatePos.clone().add(new THREE.Vector3(-430, 55, -470));
    const yaw = Math.atan2(gatePos.x - pos.x, gatePos.z - pos.z);
    stageShip(Game, World, pos, yaw);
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
