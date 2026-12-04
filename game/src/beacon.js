// The quest beacon: a gold light pillar, a pulsing ring and a bobbing
// chevron that mark the current main-line objective in the world, so the
// player can always see where the story wants them next.

import * as THREE from 'three';

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,220,150,1)');
  grad.addColorStop(0.35, 'rgba(255,190,90,0.45)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createBeacon() {
  const group = new THREE.Group();
  const gold = 0xffc86b;

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(9, 16, 1500, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  pillar.position.y = 750;
  group.add(pillar);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.93, 1, 64),
    new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);

  const chevron = new THREE.Mesh(
    new THREE.ConeGeometry(11, 30, 4),
    new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.95, fog: false }),
  );
  chevron.rotation.x = Math.PI; // point down at the target
  group.add(chevron);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: gold, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  group.add(glow);

  group.visible = false;
  let radius = 60;
  return {
    group,
    place(pos, r) {
      radius = r || 60;
      group.position.copy(pos);
    },
    update(t) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
      ring.scale.setScalar((radius + 26) * (1 + 0.1 * pulse));
      ring.material.opacity = 0.35 + 0.3 * pulse;
      chevron.position.y = radius + 74 + Math.sin(t * 1.8) * 12;
      chevron.rotation.y = t * 1.4;
      glow.position.y = radius * 0.4;
      glow.scale.setScalar(radius * (1.5 + 0.35 * pulse));
      glow.material.opacity = 0.45 + 0.25 * pulse;
      pillar.material.opacity = 0.07 + 0.045 * pulse;
    },
  };
}
