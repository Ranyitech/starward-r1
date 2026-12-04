// render.js: the rendering pipeline. A WebGPURenderer with an automatic
// WebGL2 fallback (forceWebGL), a procedural nebula environment for image-
// based lighting, ACES tone mapping, and a RenderPipeline post chain with
// bloom. If the WebGPU device dies under a software rasteriser, the safety
// belt in main.js calls rebuildWithWebGL() and the whole world is rebuilt
// against a fresh WebGL2 renderer on a fresh canvas.

import * as THREE from 'three';
import { RenderPipeline } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { nebulaTexture, glowTexture } from './textures.js';
import { PALETTE } from './config.js';

export const RenderState = {
  renderer: null,
  pipeline: null,
  backend: 'webgpu',
  fatalErrors: 0,
  usingPost: true,
};

// Build the PMREM environment from a tiny scene of nebula sprites, so hulls
// and stations pick up blue/violet reflections (the single biggest cure for
// the "plastic model" look).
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

// Post chain: scene pass + additive bloom (strength .85 / radius .4 /
// threshold .85 as a starting tune). Output node also carries a gentle
// vignette feel through the bloom falloff; if the pipeline fails to build on
// an exotic backend, rendering falls back to direct renderer output.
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

// The starfield skybox: a big inverted sphere painted with stars plus
// layered nebula sprites at several depths for parallax.
export function buildSkybox() {
  const sky = new THREE.Group();
  const starCount = 2600;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  let s = 987654;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const palette = [[1, 1, 1], [0.72, 0.85, 1], [1, 0.9, 0.75], [0.65, 0.95, 1]];
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(15000);
    positions.set([v.x, v.y, v.z], i * 3);
    const c = palette[(rnd() * palette.length) | 0];
    const b = 0.45 + rnd() * 0.55;
    colors.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 15, sizeAttenuation: true, vertexColors: true, map: glowTexture(), transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  sky.add(stars);
  const nebCols = [['#16355e', '#3d2a6e'], ['#0e4d5f', '#274a7d'], ['#4d2a55', '#1c4d8f'], ['#5f3a16', '#274a7d']];
  for (let i = 0; i < 14; i++) {
    const [a, b] = nebCols[i % nebCols.length];
    const mat = new THREE.SpriteMaterial({ map: nebulaTexture(a, b, 71 + i * 13), transparent: true, opacity: 0.34, depthWrite: false, fog: false });
    const spr = new THREE.Sprite(mat);
    const dir = new THREE.Vector3(rnd() * 2 - 1, (rnd() * 2 - 1) * 0.6, rnd() * 2 - 1).normalize();
    spr.position.copy(dir.multiplyScalar(13500));
    spr.scale.setScalar(5200 + rnd() * 4200);
    sky.add(spr);
  }
  // Star dust close to the lanes: two Points clouds the ship flies through.
  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 900;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos.set([(rnd() - 0.5) * 13000, (rnd() - 0.5) * 2600, (rnd() - 0.5) * 13000], i * 3);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 3.2, color: 0x8fb8dd, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
  sky.add(dust);
  sky.userData = { stars, dust };
  return sky;
}

export { THREE };
