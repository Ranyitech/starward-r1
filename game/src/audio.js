// audio.js: all sound is synthesised with WebAudio — no audio files. The
// lullaby motif (eight notes, Elias Hale's tune) is arranged five ways, one
// per act: noisy signal, wreck echo, crystal resonance, combat silence and
// the full ending version. Plus small synth effects for lasers, locks,
// explosions, scans and UI. M toggles mute.

const LULLABY = [392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 329.63]; // G A C A G E D E

export const AudioSys = {
  ctx: null,
  master: null,
  muted: false,
  lullabyTimer: null,
};

export function initAudio() {
  if (AudioSys.ctx) return;
  try {
    AudioSys.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AudioSys.master = AudioSys.ctx.createGain();
    AudioSys.master.gain.value = 0.5;
    AudioSys.master.connect(AudioSys.ctx.destination);
  } catch (err) {
    console.warn('audio unavailable', err);
  }
}

export function setMuted(m) {
  AudioSys.muted = m;
  if (AudioSys.master) AudioSys.master.gain.value = m ? 0 : 0.5;
}

function tone({ freq = 440, freqEnd = null, dur = 0.2, type = 'sine', gain = 0.2, delay = 0, noise = 0 }) {
  if (!AudioSys.ctx || AudioSys.muted) return;
  const ctx = AudioSys.ctx;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(AudioSys.master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
  if (noise > 0) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const ng = ctx.createGain(); ng.gain.value = noise;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq * 2;
    src.connect(filter); filter.connect(ng); ng.connect(AudioSys.master);
    src.start(t0);
  }
}

// Play the lullaby in one of its five arrangements.
// style: 'signal' | 'echo' | 'crystal' | 'silent' | 'full'
export function playLullaby(style = 'full') {
  if (!AudioSys.ctx) return;
  const styles = {
    signal: { type: 'square', gain: 0.05, step: 0.34, noise: 0.12, detune: 14 },
    echo: { type: 'sine', gain: 0.12, step: 0.5, noise: 0, detune: 0 },
    crystal: { type: 'triangle', gain: 0.16, step: 0.42, noise: 0, detune: 0 },
    silent: { type: 'sine', gain: 0.07, step: 0.62, noise: 0, detune: -6 },
    full: { type: 'triangle', gain: 0.18, step: 0.46, noise: 0, detune: 0 },
  };
  const st = styles[style] || styles.full;
  LULLABY.forEach((freq, i) => {
    tone({ freq: freq * (1 + (st.detune / 1200)), dur: st.step * 1.7, type: st.type, gain: st.gain, delay: i * st.step, noise: st.noise });
    if (style === 'crystal' || style === 'full') {
      tone({ freq: freq * 2, dur: st.step * 1.2, type: 'sine', gain: st.gain * 0.35, delay: i * st.step + 0.03 });
    }
    if (style === 'echo') {
      tone({ freq, dur: st.step * 2.2, type: 'sine', gain: st.gain * 0.4, delay: i * st.step + 0.28 });
    }
  });
  if (style === 'full') { // a soft fifth under the last note, the "door closing" warmth
    tone({ freq: LULLABY[0] / 2, dur: 2.4, type: 'sine', gain: 0.1, delay: 7 * st.step });
  }
}

export const Sfx = {
  laser() { tone({ freq: 880, freqEnd: 220, dur: 0.12, type: 'sawtooth', gain: 0.08 }); },
  enemyLaser() { tone({ freq: 520, freqEnd: 160, dur: 0.14, type: 'sawtooth', gain: 0.06 }); },
  lockTick() { tone({ freq: 1240, dur: 0.05, type: 'square', gain: 0.05 }); },
  locked() { tone({ freq: 1560, dur: 0.12, type: 'square', gain: 0.08 }); tone({ freq: 1560, dur: 0.12, type: 'square', gain: 0.08, delay: 0.14 }); },
  missile() { tone({ freq: 300, freqEnd: 900, dur: 0.4, type: 'sawtooth', gain: 0.07, noise: 0.05 }); },
  explosion(big = false) { tone({ freq: big ? 120 : 200, freqEnd: 40, dur: big ? 1.1 : 0.5, type: 'sawtooth', gain: big ? 0.3 : 0.16, noise: big ? 0.5 : 0.25 }); },
  hit() { tone({ freq: 180, freqEnd: 90, dur: 0.16, type: 'square', gain: 0.1, noise: 0.12 }); },
  shieldHit() { tone({ freq: 720, freqEnd: 480, dur: 0.14, type: 'sine', gain: 0.09 }); },
  scanHum(progress) { tone({ freq: 300 + progress * 500, dur: 0.09, type: 'sine', gain: 0.045 }); },
  scanDone() { tone({ freq: 660, dur: 0.12, type: 'triangle', gain: 0.12 }); tone({ freq: 990, dur: 0.2, type: 'triangle', gain: 0.12, delay: 0.1 }); },
  collect() { tone({ freq: 523, dur: 0.1, type: 'triangle', gain: 0.12 }); tone({ freq: 784, dur: 0.16, type: 'triangle', gain: 0.12, delay: 0.08 }); },
  dock() { tone({ freq: 196, dur: 0.3, type: 'sine', gain: 0.14 }); tone({ freq: 262, dur: 0.4, type: 'sine', gain: 0.12, delay: 0.18 }); },
  uiMove() { tone({ freq: 440, dur: 0.05, type: 'sine', gain: 0.05 }); },
  choice() { tone({ freq: 587, dur: 0.09, type: 'triangle', gain: 0.1 }); },
  alarm() { tone({ freq: 660, freqEnd: 660, dur: 0.16, type: 'square', gain: 0.06 }); tone({ freq: 660, dur: 0.16, type: 'square', gain: 0.06, delay: 0.22 }); },
  jet() { tone({ freq: 240, freqEnd: 320, dur: 0.18, type: 'sawtooth', gain: 0.03, noise: 0.04 }); },
};
