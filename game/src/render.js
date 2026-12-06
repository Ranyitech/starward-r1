import * as THREE from 'three';
import { RenderPipeline } from 'three/webgpu';
import { pass, Fn, uniform, screenUV, vec2, vec4, float, max, smoothstep, convertToTexture } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { nebulaTexture, starfieldTexture } from './textures.js';
import { PALETTE } from './config.js';
export const RenderState = {
  renderer: null,
  pipeline: null,
  backend: 'webgpu',
  fatalErrors: 0,
  usingPost: true,
  sceneRef: null,
  lensTarget: null,
  lensFails: 0,
};
export const LensUniforms = {
  center: uniform(new THREE.Vector2(-10, -10)),
  horizon: uniform(0.001),
  aspect: uniform(1),
  strength: uniform(0),
};
let lensTierStrength = 1;
export function setLensTarget(obj, radius) {
  RenderState.lensTarget = { obj, radius };
}
export const BlurUniforms = { strength: uniform(0) };
let blurTarget = 0;
export function setMotionBlur(v) { blurTarget = Math.max(0, Math.min(1, v)); }
const _lensV = new THREE.Vector3();
const _lensE = new THREE.Vector3();
const _lensC = new THREE.Vector3();
function updateLensUniforms(camera) {
  const t = RenderState.lensTarget;
  if (!t) { LensUniforms.strength.value = 0; return; }
  t.obj.getWorldPosition(_lensC);
  _lensV.copy(_lensC).applyMatrix4(camera.matrixWorldInverse);
  if (_lensV.z > -1) {
    LensUniforms.center.value.set(-10, -10);
    LensUniforms.horizon.value = 0.001;
    LensUniforms.strength.value = 0;
    return;
  }
  _lensV.copy(_lensC).project(camera);
  const cx = _lensV.x * 0.5 + 0.5, cy = _lensV.y * 0.5 + 0.5;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  _lensE.copy(_lensC).addScaledVector(right, t.radius).project(camera);
  const aspect = camera.aspect || 1;
  const dx = (_lensE.x * 0.5 + 0.5 - cx) * aspect;
  const dy = _lensE.y * 0.5 + 0.5 - cy;
  LensUniforms.center.value.set(cx, cy);
  LensUniforms.horizon.value = Math.max(Math.sqrt(dx * dx + dy * dy), 0.0005);
  LensUniforms.aspect.value = aspect;
  LensUniforms.strength.value = lensTierStrength;
}
const TIER_RANK = { low: 1, medium: 2, high: 3 };
export const Quality = { tier: 'high', scale: 1, auto: true, fps: 60, lowTime: 0 };
export const LightRig = {
  entries: [], engine: null, core: null, crystal: null, gate: null, rim: null,
  register(light, tag, minTier) { this.entries.push({ light, minTier }); this[tag] = light; return light; },
};
export function makeEngineLight() { const l = new THREE.PointLight(0x5fb2ff, 260, 95, 1.8); l.position.set(0, 0, -10); return LightRig.register(l, 'engine', 'low'); }
export function makeCoreLight() { const l = new THREE.PointLight(0xff8a3a, 5200, 0, 1.7); return LightRig.register(l, 'core', 'low'); }
export function makeCrystalLight() { const l = new THREE.PointLight(0xb78cff, 150, 60, 1.7); return LightRig.register(l, 'crystal', 'medium'); }
export function makeGateLight() { const l = new THREE.PointLight(0x37c8ff, 9000, 0, 1.15); return LightRig.register(l, 'gate', 'medium'); }
export function makeRimLight() { const l = new THREE.DirectionalLight(0x6fb7ff, 0.55); l.position.set(-3500, 900, -2600); return LightRig.register(l, 'rim', 'low'); }
export function updateLights(dt, ctx = {}) {
  const t = performance.now() / 1000;
  if (LightRig.engine) LightRig.engine.intensity = 150 + (ctx.throttle01 || 0) * 340;
  if (LightRig.core) LightRig.core.intensity = 4600 + Math.sin(t * 2.2) * 900;
  if (LightRig.crystal) {
    const c = LightRig.crystal;
    if (ctx.surfaceMode && ctx.crystalLocalPos) {
      c.position.set(ctx.crystalLocalPos.x, ctx.crystalLocalPos.y + 7, ctx.crystalLocalPos.z);
      c.intensity = 135 + Math.sin(t * 4) * 45;
    } else c.intensity = 0;
  }
}
function applyQuality(tier) {
  Quality.tier = tier;
  Quality.scale = tier === 'high' ? 1 : tier === 'medium' ? 0.7 : 0.45;
  const r = RenderState.renderer;
  if (r) {
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'high' ? 1.75 : tier === 'medium' ? 1.35 : 1));
    const soft = tier !== 'low';
    const wantType = soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (r.shadowMap.type !== wantType) {
      r.shadowMap.type = wantType;
      if (RenderState.sceneRef) RenderState.sceneRef.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    }
  }
  for (const e of LightRig.entries) e.light.visible = TIER_RANK[tier] >= TIER_RANK[e.minTier];
  lensTierStrength = tier === 'high' ? 1 : tier === 'medium' ? 0.85 : 0;
}
export function updateQuality(dt, forceTier = null) {
  const fps = 1 / Math.max(dt, 0.001);
  Quality.fps = Quality.fps * 0.95 + fps * 0.05;
  if (forceTier) { if (Quality.tier !== forceTier) applyQuality(forceTier); return; }
  if (!Quality.auto) return;
  if (Quality.fps < 45 && Quality.tier !== 'low') {
    Quality.lowTime += dt;
    if (Quality.lowTime > 2) { applyQuality(Quality.tier === 'high' ? 'medium' : 'low'); Quality.lowTime = 0; }
  } else Quality.lowTime = 0;
}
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
  const envPlanet = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: 0x9fc8ff }));
  envPlanet.position.set(-30, -8, 22);
  const envWarm = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffc37a }));
  envWarm.position.set(14, -16, -20);
  scene.add(envPlanet, envWarm);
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
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  await renderer.init();
  RenderState.renderer = renderer;
  RenderState.backend = forceWebGL ? 'webgl2' : (renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2');
  return renderer;
}
export function attachEnvironment(scene, renderer) {
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.55;
}
function lensSample(tex, uvIn) {
  const rel = uvIn.sub(LensUniforms.center).mul(vec2(LensUniforms.aspect, 1.0));
  const r = max(rel.length(), 0.00001);
  const dir = rel.div(r);
  const infl = LensUniforms.horizon.mul(6.0);
  const fall = float(1).sub(smoothstep(infl.mul(0.55), infl, r));
  const defl = LensUniforms.strength.mul(LensUniforms.horizon.mul(LensUniforms.horizon)).div(max(r, LensUniforms.horizon)).mul(fall);
  const sampleRel = rel.sub(dir.mul(defl));
  const sampleUV = LensUniforms.center.add(vec2(sampleRel.x.div(LensUniforms.aspect), sampleRel.y));
  const col = tex.sample(sampleUV);
  const core = smoothstep(LensUniforms.horizon.mul(0.92), LensUniforms.horizon.mul(1.05), r);
  return col.rgb.mul(core);
}
const lensWarp = Fn(([tex, dfac]) => {
  const centered = screenUV.sub(vec2(0.5, 0.5));
  const dir = centered.mul(BlurUniforms.strength.mul(0.115).mul(dfac));
  const N = 20;
  let acc = null;
  let wsum = 0;
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * 2 - 1;
    const w = 1 - Math.abs(t) * 0.55;
    wsum += w;
    const s = lensSample(tex, screenUV.add(dir.mul(t)));
    acc = acc === null ? s.mul(w) : acc.add(s.mul(w));
  }
  return vec4(acc.mul(1 / wsum), 1);
});
export function buildPipeline(renderer, scene, camera) {
  RenderState.sceneRef = scene;
  try {
    const pipeline = new RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const sceneColor = scenePass.getTextureNode();
    let dfac = float(1);
    try {
      const viewZ = scenePass.getViewZNode();
      dfac = float(1).sub(smoothstep(3000, 3350, viewZ.negate()));
    } catch (depthErr) {
      console.warn('depth-aware blur unavailable, uniform blur fallback', depthErr);
    }
    const warpedTex = convertToTexture(lensWarp(sceneColor, dfac));
    const bloomNode = bloom(warpedTex, 0.95, 0.4, 0.72);
    pipeline.outputNode = warpedTex.add(bloomNode);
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
  if (RenderState.pipeline) {
    updateLensUniforms(camera);
    BlurUniforms.strength.value = blurTarget * (lensTierStrength > 0 ? 1 : 0.7);
    try {
      RenderState.pipeline.render();
    } catch (err) {
      RenderState.lensFails++;
      if (RenderState.lensFails > 3) { RenderState.pipeline = null; RenderState.usingPost = false; }
      renderer.render(scene, camera);
    }
  } else renderer.render(scene, camera);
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
