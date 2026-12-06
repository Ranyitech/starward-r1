import { SPEAKERS } from './story.js';
import { Sfx } from './audio.js';
const el = (id) => document.getElementById(id);
export const Hud = {
  root: null,
  els: {},
  logEntries: [],
};
export function initHud() {
  Hud.root = el('hud');
  const ids = ['objective-act', 'objective-text', 'heading-line', 'bar-hull', 'bar-shield', 'bar-fuel',
    'res-data', 'res-artifact', 'res-alloy', 'res-crystal', 'res-fragments', 'radar', 'coords',
    'weapon-missiles', 'weapon-lock', 'speed-value', 'clock-value', 'survey-value', 'prompt',
    'route-line', 'log', 'discovery-card', 'discovery-title', 'discovery-text', 'bossbar',
    'boss-hull', 'boss-core', 'boss-engines', 'boss-comms', 'dialogue', 'dialogue-name',
    'dialogue-text', 'choices', 'nav-marker', 'nav-label', 'toast', 'backend-badge',
    'scan-panel', 'scan-wave', 'scan-status', 'vignette-flash', 'surface-hud', 'oxygen-line',
    'scan-canvas', 'crosshair'];
  for (const id of ids) Hud.els[id] = el(id);
  Hud.els.radarCtx = Hud.els.radar ? Hud.els.radar.getContext('2d') : null;
  Hud.els.scanCtx = Hud.els['scan-canvas'] ? Hud.els['scan-canvas'].getContext('2d') : null;
}
export function setSurfaceLine(text) {
  if (Hud.els['oxygen-line']) Hud.els['oxygen-line'].textContent = text;
}
function bar(elm, frac) {
  if (!elm) return;
  const f = Math.max(0, Math.min(1, frac));
  elm.style.width = `${(f * 100).toFixed(1)}%`;
  elm.classList.toggle('low', f < 0.28);
}
export function updateShipStats(s) {
  bar(Hud.els['bar-hull'], s.hull / s.hullMax);
  bar(Hud.els['bar-shield'], s.shield / s.shieldMax);
  bar(Hud.els['bar-fuel'], s.fuel / s.fuelMax);
  Hud.els['res-data'].textContent = String(Math.floor(s.data));
  Hud.els['res-artifact'].textContent = String(s.artifacts);
  Hud.els['res-alloy'].textContent = String(Math.floor(s.alloy));
  Hud.els['res-crystal'].textContent = `${s.crystals}/3`;
  const fragCount = s.fragments instanceof Set ? s.fragments.size : s.fragments;
  Hud.els['res-fragments'].textContent = `${fragCount}/17`;
}
export function setObjective(actLabel, text) {
  if (Hud.els['objective-act']) Hud.els['objective-act'].textContent = actLabel;
  if (Hud.els['objective-text']) Hud.els['objective-text'].textContent = text;
}
export function setHeading(text) {
  if (Hud.els['heading-line']) Hud.els['heading-line'].textContent = text;
}
export function setPrompt(text) {
  const p = Hud.els.prompt;
  if (!p) return;
  p.textContent = text || '';
  p.classList.toggle('visible', !!text);
}
export function setRouteLine(text) {
  const r = Hud.els['route-line'];
  if (!r) return;
  r.textContent = text || '';
  r.classList.toggle('visible', !!text);
}
export function setSpeedPod({ speed, clockSeconds, surveyDone, surveyTotal }) {
  if (Hud.els['speed-value']) Hud.els['speed-value'].textContent = `${Math.round(speed)}`;
  if (Hud.els['clock-value']) {
    const m = Math.floor(clockSeconds / 60), ss = Math.floor(clockSeconds % 60);
    Hud.els['clock-value'].textContent = `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  if (Hud.els['survey-value']) Hud.els['survey-value'].textContent = `${surveyDone}/${surveyTotal}`;
}
export function setWeapons({ missiles, lockState }) {
  if (Hud.els['weapon-missiles'] && missiles !== undefined) Hud.els['weapon-missiles'].textContent = String(missiles);
  if (Hud.els['weapon-lock'] && lockState !== undefined) {
    Hud.els['weapon-lock'].textContent = lockState || '';
    Hud.els['weapon-lock'].classList.toggle('locked', lockState === 'LOCKED');
  }
  if (Hud.els.crosshair && lockState !== undefined) {
    Hud.els.crosshair.classList.toggle('locked', lockState === 'LOCKED');
  }
}
export function setCoords(x, y, z) {
  if (Hud.els.coords) Hud.els.coords.textContent = `${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)}`;
}
export function logDiscovery(text, kind = 'info') {
  Hud.logEntries.push({ text, kind });
  if (Hud.logEntries.length > 7) Hud.logEntries.shift();
  const log = Hud.els.log;
  if (!log) return;
  log.innerHTML = Hud.logEntries.map((e) => `<div class="log-entry ${e.kind}">${e.text}</div>`).join('');
}
let discoveryTimer = null;
export function showDiscoveryCard(title, text, seconds = 5) {
  const card = Hud.els['discovery-card'];
  if (!card) return;
  Hud.els['discovery-title'].textContent = title;
  Hud.els['discovery-text'].textContent = text;
  card.classList.add('visible');
  clearTimeout(discoveryTimer);
  discoveryTimer = setTimeout(() => card.classList.remove('visible'), seconds * 1000);
}
export function setBossBar(visible, { hull, core, engines, comms } = {}) {
  const b = Hud.els.bossbar;
  if (!b) return;
  b.classList.toggle('visible', !!visible);
  if (!visible) return;
  bar(Hud.els['boss-hull'], hull);
  bar(Hud.els['boss-core'], core);
  bar(Hud.els['boss-engines'], engines);
  bar(Hud.els['boss-comms'], comms);
}
let toastTimer = null;
export function toast(text, seconds = 3) {
  const t = Hud.els.toast;
  if (!t) return;
  t.textContent = text;
  t.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('visible'), seconds * 1000);
}
export function flashVignette(color = 'rgba(255,60,40,0.35)') {
  const v = Hud.els['vignette-flash'];
  if (!v) return;
  v.style.background = `radial-gradient(ellipse at center, transparent 55%, ${color} 100%)`;
  v.classList.add('on');
  setTimeout(() => v.classList.remove('on'), 130);
}
export function setScanPanel(visible, progress = 0, statusText = '', wave = null) {
  const p = Hud.els['scan-panel'];
  if (!p) return;
  p.classList.toggle('visible', !!visible);
  if (visible) {
    Hud.els['scan-wave'].style.width = `${Math.round(progress * 100)}%`;
    Hud.els['scan-status'].textContent = statusText;
    const c = Hud.els.scanCtx;
    if (c && wave) {
      const W = 400, H = 52, t = performance.now() / 1000;
      c.clearRect(0, 0, W, H);
      const drawWave = (freq, color, alpha, width) => {
        c.beginPath();
        for (let x = 0; x <= W; x += 4) {
          const env = Math.sin((x / W) * Math.PI);
          const y = H / 2 + Math.sin(x * 0.05 * (0.4 + freq) + t * (1.2 + freq * 1.6)) * H * 0.34 * env;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.strokeStyle = color; c.globalAlpha = alpha; c.lineWidth = width; c.stroke();
        c.globalAlpha = 1;
      };
      drawWave(wave.target, '#ffc84d', 0.95, 2.2);
      drawWave(wave.mine, '#37c8ff', 0.5 + wave.align * 0.5, 2);
      if (wave.align > 0.85) drawWave(wave.target, '#ffffff', 0.35, 4.5);
    }
  }
}
export function drawRadar(shipPos, yaw, blips, range = 2600) {
  const ctx = Hud.els.radarCtx;
  if (!ctx) return;
  const S = 150, C = S / 2, RANGE = range;
  ctx.clearRect(0, 0, S, S);
  const sweep = (performance.now() / 1000 * 0.85) % (Math.PI * 2);
  for (let k = 0; k < 16; k++) {
    const a0 = sweep - (k + 1) * 0.05, a1 = sweep - k * 0.05;
    ctx.beginPath();
    ctx.moveTo(C, C);
    ctx.arc(C, C, 72, a0, a1);
    ctx.closePath();
    ctx.fillStyle = `rgba(55,200,255,${0.085 * (1 - k / 16)})`;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(140,230,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(C, C); ctx.lineTo(C + Math.cos(sweep) * 72, C + Math.sin(sweep) * 72); ctx.stroke();
  ctx.strokeStyle = 'rgba(55,200,255,0.35)';
  ctx.lineWidth = 1;
  for (const r of [24, 48, 72]) { ctx.beginPath(); ctx.arc(C, C, r, 0, 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(C, 4); ctx.lineTo(C, S - 4); ctx.moveTo(4, C); ctx.lineTo(S - 4, C); ctx.stroke();
  const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
  for (const blip of blips) {
    let dx = (blip.pos.x - shipPos.x), dz = (blip.pos.z - shipPos.z);
    const dist = Math.hypot(dx, dz);
    if (dist > RANGE) { dx *= RANGE / dist; dz *= RANGE / dist; }
    const rx = dx * cos - dz * sin, rz = dx * sin + dz * cos;
    const px = C + (rx / RANGE) * (C - 6), py = C + (rz / RANGE) * (C - 6);
    ctx.fillStyle = blip.color;
    ctx.beginPath(); ctx.arc(px, py, blip.big ? 4 : 2.6, 0, 7); ctx.fill();
    if (blip.big) { ctx.strokeStyle = blip.color; ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.stroke(); }
  }
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath(); ctx.moveTo(C, C - 7); ctx.lineTo(C - 4.5, C + 5); ctx.lineTo(C + 4.5, C + 5); ctx.closePath(); ctx.fill();
}
export const Dialogue = {
  playing: false,
  queue: [],
  current: null,
  charTimer: null,
  onDone: null,
  choiceHandler: null,
  observers: [],
  isPlaying() { return this.playing; },
  onEvent(fn) { this.observers.push(fn); },
  play(script, onDone = null) {
    if (!script || script.length === 0) { if (onDone) onDone(); return; }
    if (this.playing) {
      this.queue.push({ script, onDone });
      return;
    }
    this.playing = true;
    this.queue = this.queue;
    this._beats = [...script];
    this.onDone = onDone;
    this._next();
  },
  _next() {
    const beat = this._beats.shift();
    if (!beat) { this._finish(); return; }
    this.current = beat;
    if (beat.choice) { this._showChoice(beat); return; }
    this._showLine(beat);
  },
  _showLine(beat) {
    const box = Hud.els.dialogue;
    const speaker = SPEAKERS[beat.who] || SPEAKERS.narrator;
    Hud.els['dialogue-name'].textContent = speaker.name;
    Hud.els['dialogue-name'].style.color = speaker.color;
    Hud.els['dialogue-text'].textContent = beat.text;
    box.classList.add('visible');
    const ms = Math.min(7000, Math.max(1900, beat.text.length * 42));
    clearTimeout(this.charTimer);
    this.charTimer = setTimeout(() => this._advance(), ms);
  },
  _showChoice(beat) {
    const box = Hud.els.dialogue;
    Hud.els['dialogue-name'].textContent = 'Clara — choose';
    Hud.els['dialogue-name'].style.color = SPEAKERS.clara.color;
    Hud.els['dialogue-text'].textContent = 'How do you answer?';
    box.classList.add('visible');
    const wrap = Hud.els.choices;
    wrap.innerHTML = '';
    wrap.classList.add('visible');
    beat.choice.forEach((option, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = `▶ ${i + 1} · ${option.label}`;
      btn.addEventListener('click', () => this._choose(beat, i));
      wrap.appendChild(btn);
    });
    this._pendingChoice = beat;
  },
  chooseIndex(i) {
    if (this._pendingChoice) this._choose(this._pendingChoice, i);
  },
  _choose(beat, i) {
    const option = beat.choice[i];
    if (!option) return;
    this._pendingChoice = null;
    Hud.els.choices.classList.remove('visible');
    Hud.els.choices.innerHTML = '';
    Sfx.choice();
    for (const fn of this.observers) fn({ type: 'choice', flag: option.flag, option });
    if (this.choiceHandler) this.choiceHandler(option.flag, option);
    this._beats = [...(option.reply || []), ...this._beats];
    this._next();
  },
  _advance() {
    if (this._pendingChoice) return;
    clearTimeout(this.charTimer);
    this._next();
  },
  advance() {
    if (this.playing && !this._pendingChoice) this._advance();
  },
  _finish() {
    const done = this.onDone;
    this.playing = false;
    this.current = null;
    this.onDone = null;
    clearTimeout(this.charTimer);
    Hud.els.dialogue.classList.remove('visible');
    Hud.els.choices.classList.remove('visible');
    for (const fn of this.observers) fn({ type: 'scriptDone' });
    if (done) done();
    const next = this.queue.shift();
    if (next) this.play(next.script, next.onDone);
  },
};
