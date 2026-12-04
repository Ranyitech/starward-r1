// The four poster shots (?shot=1..4). Each stages one act's signature frame
// with the v2 detailing in close-up, runs a few seconds of scripted motion,
// then freezes and raises window.__starward.shotReady for the capture tool.
//   S1 Approach — the Kestrel slides past the anchor station's docking arm
//   S2 Crystal fields — the astronaut reaches for a resonance crystal
//   S3 Ambush — the Redjaw's breach faces the camera, captain on comms
//   S4 The gate wakes — gate nodes ignite segment by segment, the Kestrel watching

import * as THREE from 'three';
import { WORLD } from './config.js';

const V3 = (a) => new THREE.Vector3().fromArray(a);

export function setupShot(n, G) {
  const { ship, shipGroup, refs } = G;
  G.shotMode = true;
  if (n === 1) {
    G.applyAct(0);
    const base = V3(WORLD.outpost.pos);
    ship.pos.copy(base).add(new THREE.Vector3(36, 12, 22));
    shipGroup.position.copy(ship.pos);
    shipGroup.lookAt(base.clone().add(new THREE.Vector3(10, 4, 0)));
    ship.quat.copy(shipGroup.quaternion);
    G.setCamera(
      ship.pos.clone().add(new THREE.Vector3(-19, 6.5, 20)),
      ship.pos.clone().lerp(base, 0.22),
    );
    G.animateShot = (t) => {
      shipGroup.position.x = ship.pos.x + Math.sin(t * 0.24) * 2.2;
      shipGroup.position.y = ship.pos.y + Math.sin(t * 0.4) * 0.7;
    };
    G.readyAt = 1.6;
  }
  if (n === 2) {
    G.applyAct(2);
    G.hud.setObjective('Act III · The Breathing Crystal Fields', 'Gather resonance crystals', 'The crystals are the gate\u2019s nerves \u2014 gently, like touching someone asleep');
    G.enterSurface(true);
    const S = G.surface.state;
    const c = G.surface.clusters[0];
    // two clusters already gathered; the third waits at arm's length
    G.surface.clusters[3].taken = true; G.surface.clusters[3].group.visible = false;
    G.surface.clusters[4].taken = true; G.surface.clusters[4].group.visible = false;
    S.crystals = 2;
    S.pos.set(c.x - 3.4, G.surface.groundHeight(c.x - 3.4, c.z + 1.6), c.z + 1.6);
    S.yaw = Math.atan2(c.x - S.pos.x, c.z - S.pos.z);
    G.surface.astro.position.copy(S.pos);
    G.surface.astro.rotation.y = S.yaw;
    G.surface.astro.userData.armR.rotation.x = -2.2; // reaching out
    G.surface.astro.userData.armL.rotation.x = 0.4;
    G.setCamera(
      new THREE.Vector3(S.pos.x - 4.6, S.pos.y + 2.4, S.pos.z + 5.4),
      new THREE.Vector3(c.x, S.pos.y + 2.6, c.z),
    );
    G.hud.card('Discovery', 'Resonance Crystal', 'The crystal lights beneath her fingertips \u2014 a seventeen-year-old recording wakes.', 99);
    G.hud.showLine('candle', 'It is Elias Hale\u2019s voice. He is humming the lullaby, and halfway through he says: \u201cClara, it\u2019s your turn.\u201d');
    G.readyAt = 1.4;
  }
  if (n === 3) {
    G.applyAct(3);
    G.hud.setObjective('Act IV · The Truth of the Redjaw', 'Face the Redjaw fleet', 'Destroy her, cripple her \u2014 or talk');
    const ail = V3(WORLD.ailriss.pos);
    ship.pos.copy(ail).add(new THREE.Vector3(760, 300, 860));
    shipGroup.position.copy(ship.pos);
    const flag = G.combat.spawnAmbush(ship.pos.clone(), new THREE.Vector3(0.4, 0, -1).normalize());
    flag.group.position.copy(ship.pos).add(new THREE.Vector3(42, 6, -172));
    flag.group.lookAt(ship.pos);
    flag.hp = flag.maxHp * 0.55;
    // turn the breach flank toward the camera
    flag.group.rotateY(0.85);
    shipGroup.lookAt(flag.group.position);
    ship.quat.copy(shipGroup.quaternion);
    G.setCamera(
      ship.pos.clone().add(new THREE.Vector3(-24, 9, 23)),
      ship.pos.clone().lerp(flag.group.position, 0.55),
    );
    G.hud.showLine('chixiao', 'Little girl. Didn\u2019t your father teach you \u2014 this stretch of space answers to the name Redjaw.');
    G.animateShot = (t) => {
      flag.group.userData.breachGlow.material.opacity = 0.4 + 0.25 * Math.sin(t * 2.6);
    };
    G.readyAt = 1.8;
  }
  if (n === 4) {
    G.applyAct(4);
    G.hud.setObjective('Act V · Bring the Light Home', 'Light the gate', 'Sing the seventeen-year story to its final line');
    const gatePos = V3(WORLD.gate.pos);
    ship.pos.copy(gatePos).add(new THREE.Vector3(-190, 46, 250));
    shipGroup.position.copy(ship.pos);
    shipGroup.lookAt(gatePos);
    ship.quat.copy(shipGroup.quaternion);
    G.setCamera(
      ship.pos.clone().add(new THREE.Vector3(-60, 20, 66)),
      gatePos.clone(),
    );
    const nodes = refs.gate.userData.nodes;
    const glows = refs.gate.userData.nodeGlows || [];
    const heart = refs.gate.userData.heart;
    G.animateShot = (t) => {
      const lit = Math.min(nodes.length, Math.floor(t * 1.6));
      nodes.forEach((nd, i) => { nd.material.emissiveIntensity = i < lit ? 3.4 : 0.25; });
      glows.forEach((gl, i) => { gl.material.opacity = i < lit ? 0.8 : 0; });
      heart.material.opacity = Math.min(0.55, t * 0.1);
      refs.gate.userData.inner.rotation.z = t * 0.05;
    };
    G.readyAt = 5.6;
  }
}
