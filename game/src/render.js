
import * as THREE from 'three';
import { RenderPipeline } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { nebulaTexture, starfieldTexture } from './textures.js';
import { PALETTE } from './config.js';

export const RenderState = {
  renderer: null,
  pipeline: null,
  backend: 'webgpu',
  fatalErrors: 0,
  usingPost: true,
};

function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050d1f);
  const cols = ['#1c4d8f', '#7a4fd0', '#0e5f7d', '#8f4d1c'];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.SpriteMaterial({ map: nebulaTexture(cols[i % 4], cols[(i + 1) % 4], 53 + i * 7), transparent: true, opacity: 0.85, depthWrite: false });
    const s = new THREE.Sprite(mat);
    const a = (i / 10) * Math.PI * 2;
    s.position.set(Math.cos(a) * 40, (i % 3 - 1) * 14, Math.sin(a) * 40);
    s.scale.setScalar(55 + (i % 4) * 12);
    scene.add(s);
  }
  const key = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2d8 }));
  key.position.set(25, 18, 12);
  scene.add(key);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(scene, 0.06);
  pmrem.dispose();
  return envRT.texture;
}

export async function createRenderer(canvas, { forceWebGL = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init();
  RenderState.renderer = renderer;
  RenderState.backend = forceWebGL ? 'webgl2' : (renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2');
  return renderer;
}

export function attachEnvironment(scene, renderer) {
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.55;
}

export function buildPipeline(renderer, scene, camera) {
  try {
    const pipeline = new RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const sceneColor = scenePass.getTextureNode();
    const bloomNode = bloom(sceneColor, 0.85, 0.4, 0.85);
    pipeline.outputNode = sceneColor.add(bloomNode);
    RenderState.pipeline = pipeline;
    RenderState.usingPost = true;
    return pipeline;
  } catch (err) {
    console.warn('post pipeline unavailable, rendering direct', err);
    RenderState.pipeline = null;
    RenderState.usingPost = false;
    return null;
  }
}

export function renderFrame(scene, camera) {
  const renderer = RenderState.renderer;
  if (!renderer) return;
  if (RenderState.pipeline) RenderState.pipeline.render();
  else renderer.render(scene, camera);
}

export function buildSkybox() {
  const sky = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(14800, 40, 24),
    new THREE.MeshBasicMaterial({ map: starfieldTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.add(dome);
  let s = 987654;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 900;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos.set([(rnd() - 0.5) * 13000, (rnd() - 0.5) * 2600, (rnd() - 0.5) * 13000], i * 3);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 3.2, color: 0x8fb8dd, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  sky.add(dust);
  sky.userData = { stars: dome, dust };
  return sky;
}

export { THREE };
