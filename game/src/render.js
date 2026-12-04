// Renderer: Three.js r186 WebGPURenderer with a node-based post chain.
// WebGPU where the browser offers it, the built-in WebGL2 backend everywhere
// else — one scene graph, one set of TSL materials, both backends. The post
// chain is a single scene pass plus a selective-feel bloom node; ACES tone
// mapping and sRGB output are the renderer's own output transform, so the
// WebGL2 fallback shows the same grade as the WebGPU path.

import * as THREE from 'three';
import { RenderPipeline } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export async function createRenderer(canvas, forceWebGLArg = false) {
  const params = new URLSearchParams(location.search);
  const forceWebGL = forceWebGLArg || params.get('gl') === 'webgl';
  const antialias = params.get('aa') !== '0';
  const renderer = new THREE.WebGPURenderer({ canvas, antialias, forceWebGL });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init();

  const isGPU = !!(renderer.backend && renderer.backend.isWebGPUBackend);
  const api = {
    renderer,
    backendName: isGPU ? 'WebGPU' : 'WebGL2',
    deviceLost: false,
    post: null,
    bloomNode: null,
    scenePass: null,
    bind(scene, camera) {
      this.post = new RenderPipeline(renderer);
      this.scenePass = pass(scene, camera);
      const color = this.scenePass.getTextureNode();
      this.bloomNode = bloom(color, 0.75, 0.45, 0.82);
      this.post.outputNode = color.add(this.bloomNode);
    },
    setExposure(v) { renderer.toneMappingExposure = v; },
    setBloom(v) { if (this.bloomNode) this.bloomNode.strength.value = v; },
    render() {
      if (this.post) this.post.render();
    },
    resize() {
      renderer.setSize(innerWidth, innerHeight);
    },
  };
  addEventListener('resize', () => api.resize());
  // Seatbelt: some environments hand out a WebGPU device that dies on first
  // use (software Vulkan stacks are the usual case). Remember the loss so the
  // boot sequence can rebuild the whole pipeline on the WebGL2 backend while
  // the title screen is still up.
  if (isGPU && renderer.backend.device && renderer.backend.device.lost) {
    renderer.backend.device.lost.then(() => { api.deviceLost = true; });
  }
  return api;
}

// Collect fatal GPU errors during a short boot window. Returns a promise of
// true when a device-level failure was seen (Dawn's popErrorScope rejection
// is the signature of a dropped software device).
export function watchBootErrors(ms = 1400) {
  return new Promise((resolve) => {
    let fatal = false;
    const onRej = (e) => {
      const msg = String((e.reason && e.reason.message) || e.reason || '');
      if (msg.includes('popErrorScope') || msg.includes('device lost') || msg.includes('DeviceLost')) fatal = true;
    };
    const onErr = (e) => {
      const msg = String(e.message || '');
      if (msg.includes('popErrorScope')) fatal = true;
    };
    addEventListener('unhandledrejection', onRej);
    addEventListener('error', onErr);
    setTimeout(() => {
      removeEventListener('unhandledrejection', onRej);
      removeEventListener('error', onErr);
      resolve(fatal);
    }, ms);
  });
}

// Build a PMREM environment from a tiny procedural nebula room: a gradient
// dome plus a few coloured glow panels. Metals finally have something to
// reflect — this single texture is what kills the "plastic model" look.
export function makeEnvironment(renderer, tint = 0x3a6ac8) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const g = canvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0a1e4a');
  grad.addColorStop(0.5, '#123a7d');
  grad.addColorStop(1, '#050b1e');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  const blob = (x, y, r, c) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(120, 90, 90, 'rgba(55,200,255,0.85)');
  blob(390, 130, 110, 'rgba(183,140,255,0.7)');
  blob(280, 60, 60, 'rgba(245,200,107,0.8)');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  mat.map = tex;
  scene.add(new THREE.Mesh(geo, mat));
  const panel = (x, y, z, c, s) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s, s * 0.4),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z); m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(30, 18, 20, new THREE.Color(tint).multiplyScalar(6), 22);
  panel(-34, -6, 14, new THREE.Color(0x37c8ff).multiplyScalar(4), 18);
  panel(4, -30, -28, new THREE.Color(0xf5c86b).multiplyScalar(3), 16);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(scene, 0.06).texture;
  pmrem.dispose();
  return envTex;
}
