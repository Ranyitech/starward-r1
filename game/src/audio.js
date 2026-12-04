// WebAudio synth: engine hum, weapon and explosion voices, discovery chimes —
// and the lullaby. One eight-bar melody, five arrangements across the acts
// (signal static → wreck echo → crystal resonance → combat silence → the
// full theme at the gate). The melody is the progress bar you can hear.

let ctx = null;
let master = null;
let engineNodes = null;
let lullabyTimers = [];

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone({ freq = 440, dur = 0.2, type = 'sine', gain = 0.2, when = 0, slide = 0, dest = null }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.5, gain = 0.4, when = 0, freq = 800 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  cannon() { tone({ freq: 880, dur: 0.14, type: 'sawtooth', gain: 0.1, slide: -520 }); },
  missile() { noiseBurst({ dur: 0.35, gain: 0.12, freq: 2400 }); tone({ freq: 300, dur: 0.3, type: 'triangle', gain: 0.08, slide: 500 }); },
  boom(big = false) { noiseBurst({ dur: big ? 1.1 : 0.5, gain: big ? 0.5 : 0.28, freq: big ? 500 : 800 }); if (big) tone({ freq: 70, dur: 0.9, type: 'sine', gain: 0.4, slide: -30 }); },
  hit() { tone({ freq: 160, dur: 0.12, type: 'square', gain: 0.12, slide: -60 }); noiseBurst({ dur: 0.12, gain: 0.1, freq: 1500 }); },
  chime() { tone({ freq: 1046, dur: 0.5, type: 'sine', gain: 0.12 }); tone({ freq: 1568, dur: 0.7, type: 'sine', gain: 0.09, when: 0.09 }); },
  collect() { tone({ freq: 784, dur: 0.22, type: 'triangle', gain: 0.12 }); tone({ freq: 1175, dur: 0.34, type: 'triangle', gain: 0.1, when: 0.07 }); },
  ui() { tone({ freq: 660, dur: 0.07, type: 'sine', gain: 0.06 }); },
  lock() { tone({ freq: 1320, dur: 0.09, type: 'square', gain: 0.05 }); tone({ freq: 1320, dur: 0.09, type: 'square', gain: 0.05, when: 0.13 }); },
};

export function setEngine(speedRatio, boosting) {
  if (!ctx) return;
  if (!engineNodes) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 84;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    const g = ctx.createGain(); g.gain.value = 0.0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
    o.start(); o2.start();
    engineNodes = { o, o2, f, g };
  }
  const target = 0.02 + speedRatio * 0.05 + (boosting ? 0.03 : 0);
  engineNodes.g.gain.setTargetAtTime(target, ctx.currentTime, 0.2);
  engineNodes.o.frequency.setTargetAtTime(40 + speedRatio * 26, ctx.currentTime, 0.2);
  engineNodes.o2.frequency.setTargetAtTime(80 + speedRatio * 52, ctx.currentTime, 0.2);
}

// ---- the lullaby -------------------------------------------------------------
// E5 G5 C6 G5 | A5 G5 E5 D5 | E5 G5 A5 G5 | E5 D5 C5 (held)
const MELODY = [76, 79, 84, 79, 81, 79, 76, 74, 76, 79, 81, 79, 76, 74, 72, 72];
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function stopLullaby() {
  for (const id of lullabyTimers) clearTimeout(id);
  lullabyTimers = [];
}

export function playLullaby(variant = 'full') {
  if (!ctx) return 0;
  stopLullaby();
  const step = variant === 'crystal' ? 0.5 : 0.44;
  let notes = MELODY;
  if (variant === 'silent') notes = MELODY.slice(0, 4);
  let delayNode = null;
  if (variant === 'echo') {
    delayNode = ctx.createGain(); delayNode.gain.value = 1; delayNode.connect(master);
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.31;
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    delayNode.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  }
  notes.forEach((m, i) => {
    const id = setTimeout(() => {
      const f = midiHz(m);
      if (variant === 'noise') {
        if (i % 3 === 2) return; // dropouts in the static
        tone({ freq: f * (Math.random() > 0.85 ? 1.01 : 1), dur: 0.3, type: 'square', gain: 0.045 });
        noiseBurst({ dur: 0.1, gain: 0.02, freq: 3000 });
      } else if (variant === 'echo') {
        tone({ freq: f, dur: 0.65, type: 'sine', gain: 0.13, dest: delayNode });
      } else if (variant === 'crystal') {
        tone({ freq: f, dur: 0.8, type: 'triangle', gain: 0.11 });
        tone({ freq: f * 2, dur: 0.5, type: 'sine', gain: 0.035 });
      } else if (variant === 'silent') {
        tone({ freq: f, dur: 0.5, type: 'sine', gain: 0.05 });
      } else {
        tone({ freq: f, dur: 0.62, type: 'triangle', gain: 0.13 });
        tone({ freq: f / 2, dur: 0.62, type: 'sine', gain: 0.05 });
        if (i % 4 === 0) { // soft pad root
          tone({ freq: midiHz(m - 12) / 2, dur: step * 4, type: 'sine', gain: 0.045 });
        }
      }
    }, i * step * 1000);
    lullabyTimers.push(id);
  });
  return notes.length * step;
}
