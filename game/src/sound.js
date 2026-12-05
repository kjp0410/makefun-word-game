// Wordforge sound: tiny WebAudio synth effects, made in code — no audio files, so the
// game stays fully offline. The context is created lazily on the first user gesture
// (browsers refuse sound before one), and every effect silently does nothing until then.

let context = null;

/** Create or resume the shared audio context; call from any click or key handler. */
export function unlockAudio() {
  if (context === null) {
    const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
    if (AudioCtor === undefined) return;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') void context.resume();
}

function tone({ freq, end = null, type = 'sine', at = 0, dur = 0.12, gain = 0.15 }) {
  if (context === null) return;
  const t0 = context.currentTime + at;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end !== null) osc.frequency.exponentialRampToValueAtTime(end, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(context.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function clang(at = 0, bright = 1) {
  // A hammered-metal hit: a few inharmonic partials with a fast decay.
  for (const [ratio, gain] of [[1, 0.22], [2.76, 0.12], [5.4, 0.07], [8.9, 0.04]]) {
    tone({ freq: 620 * ratio * bright, type: 'triangle', at, dur: 0.28, gain });
  }
}

/** The sound board the game calls: one function per thing that happens. */
export const sfx = {
  place() {
    tone({ freq: 340, end: 240, type: 'triangle', dur: 0.07, gain: 0.1 });
  },
  unplace() {
    tone({ freq: 240, end: 320, type: 'triangle', dur: 0.06, gain: 0.08 });
  },
  forge(multiplier) {
    clang(0, 1);
    if (multiplier >= 2) clang(0.09, 1.26);
    if (multiplier >= 3) clang(0.18, 1.5);
  },
  reject() {
    tone({ freq: 130, end: 90, type: 'sawtooth', dur: 0.16, gain: 0.08 });
  },
  quench() {
    tone({ freq: 900, end: 200, type: 'sine', dur: 0.3, gain: 0.06 });
  },
  hint() {
    tone({ freq: 660, type: 'sine', dur: 0.08, gain: 0.08 });
    tone({ freq: 880, type: 'sine', at: 0.08, dur: 0.1, gain: 0.08 });
  },
  tick() {
    tone({ freq: 1050, type: 'square', dur: 0.04, gain: 0.05 });
  },
  over() {
    clang(0, 0.8);
    tone({ freq: 220, end: 110, type: 'triangle', at: 0.15, dur: 0.4, gain: 0.1 });
  },
};
