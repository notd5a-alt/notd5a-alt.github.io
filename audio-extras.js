/*
  EXPERIMENTAL AUDIO EXTRAS
  ---------------------------------------------------------------
  1. Reverb        - a large-room tail on every sound
  2. Section chords - a soft pad that changes chord per section
  3. Enter sound   - boot clicks + rising chirp + bass drop
  4. Scramble ticks - teleprinter ticks while text scrambles
  5. Engine revs   - S15 / CLS63 revs when hovering the car photos

  TO REMOVE ALL OF THIS: delete this file and the
  <script type="module" src="audio-extras.js"> line in index.html.
  Nothing else depends on it.
*/

const S = () => window.siteAudio;
const running = () => S()?.on && S().ctx?.state === "running";

let bus = null; // { ctx, out }
function setup() {
  if (bus) return bus;
  const { ctx, master, fx } = S();

  // 1. reverb: a generated 4.5 s impulse response, fed from the master bus
  const len = Math.floor(ctx.sampleRate * 4.5);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  master.connect(conv);
  if (S().hasCursor) fx.connect(conv); // otherwise fx already runs through the master
  conv.connect(wet).connect(ctx.destination);

  // background extras play through the master, so the sound toggle mutes them;
  // car revs are cursor sounds and use the always-on fx output
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(master);
  bus = { ctx, out, fx };
  return bus;
}

function noiseBuffer(ctx, seconds) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let noise = null;
function noiseBurst(t, { len = 0.02, freq = 4000, q = 1, vol = 0.03, type = "bandpass", out = bus.out } = {}) {
  const { ctx } = bus;
  noise ??= noiseBuffer(ctx, 1);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5, len + 0.05);
}

/* ---------- 2. section chords ---------- */
const CHORDS = {
  home:       [110.00, 164.81, 220.00, 246.94], // A minor add9
  about:      [ 87.31, 130.81, 164.81, 220.00], // F maj7
  experience: [130.81, 196.00, 246.94, 293.66], // C maj9
  projects:   [ 98.00, 146.83, 196.00, 246.94], // G
  work:       [ 82.41, 123.47, 164.81, 196.00], // E minor 7
};
let section = "home";
let pad = null;
function startPad() {
  if (pad) return;
  const { ctx, out } = bus;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 4); // slow fade in
  lp.connect(g).connect(out);
  const voices = CHORDS[section].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 0 ? "triangle" : "sine";
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 8;
    const vg = ctx.createGain();
    vg.gain.value = i === 0 ? 0.5 : 0.28;
    // gentle per-voice swell so the pad breathes
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    lfo.frequency.value = 0.05 + Math.random() * 0.08; lfoG.gain.value = 0.12;
    lfo.connect(lfoG).connect(vg.gain); lfo.start();
    o.connect(vg).connect(lp); o.start();
    return o;
  });
  pad = { voices };
}
function setChord(id) {
  section = id;
  if (!pad || !CHORDS[id]) return;
  const t = bus.ctx.currentTime;
  CHORDS[id].forEach((f, i) => pad.voices[i].frequency.setTargetAtTime(f, t, 0.6));
}
addEventListener("site:section", (e) => setChord(e.detail));

/* ---------- 3. enter sound ---------- */
function enterSound() {
  const { ctx, out } = bus;
  const t0 = ctx.currentTime + 0.02;
  // a quick run of drive clicks, one per boot line
  for (let i = 0; i < 6; i++) noiseBurst(t0 + i * 0.055 + Math.random() * 0.02, { len: 0.015, freq: 2500 + Math.random() * 2500, q: 2, vol: 0.08 });
  // rising chirp
  const c = ctx.createOscillator(), cg = ctx.createGain();
  c.type = "sine";
  c.frequency.setValueAtTime(220, t0 + 0.3);
  c.frequency.exponentialRampToValueAtTime(2400, t0 + 0.7);
  cg.gain.setValueAtTime(0.0001, t0 + 0.3);
  cg.gain.exponentialRampToValueAtTime(0.05, t0 + 0.45);
  cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75);
  c.connect(cg).connect(out); c.start(t0 + 0.3); c.stop(t0 + 0.8);
  // sub-bass drop
  const b = ctx.createOscillator(), bg = ctx.createGain();
  b.type = "sine";
  b.frequency.setValueAtTime(140, t0 + 0.72);
  b.frequency.exponentialRampToValueAtTime(32, t0 + 2.0);
  bg.gain.setValueAtTime(0.0001, t0 + 0.72);
  bg.gain.exponentialRampToValueAtTime(0.55, t0 + 0.76);
  bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
  b.connect(bg).connect(out); b.start(t0 + 0.72); b.stop(t0 + 2.5);
  noiseBurst(t0 + 0.72, { len: 0.5, freq: 180, q: 0.7, vol: 0.12, type: "lowpass" });
}
addEventListener("site:enter", (e) => {
  if (e.detail?.auto) return; // returning from another page: wait for the first click
  const ctx = S()?.ctx;
  if (!ctx) return;
  ctx.resume().then(() => {
    setup();
    if (!S().on) return; // background sound is off: only the cursor sounds play
    enterSound();
    setTimeout(startPad, 900);
  });
});
addEventListener("site:sound-start", () => {
  const ctx = S()?.ctx;
  if (!ctx) return;
  ctx.resume().then(() => { setup(); if (S().on) startPad(); });
});

/* ---------- 4. scramble ticks ---------- */
let lastTick = 0;
addEventListener("site:scramble", () => {
  if (!running()) return;
  setup();
  const now = performance.now();
  if (now - lastTick < 38) return;
  lastTick = now;
  noiseBurst(bus.ctx.currentTime, { len: 0.012, freq: 3000 + Math.random() * 3000, q: 4, vol: 0.035 });
});
addEventListener("site:scramble-done", () => {
  if (!running()) return;
  setup();
  noiseBurst(bus.ctx.currentTime, { len: 0.03, freq: 1200, q: 3, vol: 0.05 });
});

/* ---------- 5. engine revs ---------- */
// firing frequency = rpm / 60 * (cylinders / 2)
const ENGINES = {
  s15:   { cyl: 4, idle: 1000, peak: 7200, up: 0.45, down: 0.8, cutoff: 1400, turbo: true },  // SR20DET
  cls63: { cyl: 8, idle: 750,  peak: 5200, up: 0.55, down: 1.0, cutoff: 900,  turbo: false }, // V8
  m2:    { cyl: 6, idle: 850,  peak: 6800, up: 0.5,  down: 0.9, cutoff: 1150, turbo: true },  // S58 twin-turbo straight-six
};
const curve = (() => {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; c[i] = Math.tanh(x * 3.5); }
  return c;
})();
function rev(kind) {
  const e = ENGINES[kind];
  const { ctx, fx: out } = bus;
  const t = ctx.currentTime + 0.01;
  const hz = (rpm) => (rpm / 60) * (e.cyl / 2);
  const end = t + e.up + e.down;

  const ws = ctx.createWaveShaper(); ws.curve = curve;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(e.cutoff * 0.5, t);
  lp.frequency.linearRampToValueAtTime(e.cutoff * 2.2, t + e.up);
  lp.frequency.exponentialRampToValueAtTime(e.cutoff * 0.5, end);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.06);
  g.gain.setValueAtTime(0.16, t + e.up);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  ws.connect(lp).connect(g).connect(out);

  // two saws an octave apart, plus a sub for the V8 rumble
  [1, 0.5, e.cyl === 8 ? 0.25 : null].filter(Boolean).forEach((mult, i) => {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.detune.value = i * 7;
    o.frequency.setValueAtTime(hz(e.idle) * mult, t);
    o.frequency.exponentialRampToValueAtTime(hz(e.peak) * mult, t + e.up);
    o.frequency.exponentialRampToValueAtTime(hz(e.idle) * mult, end);
    const og = ctx.createGain(); og.gain.value = i === 0 ? 0.5 : 0.35;
    o.connect(og).connect(ws); o.start(t); o.stop(end + 0.05);
  });

  if (e.turbo) {
    // turbo whistle while revving, then a blow-off "pssh"
    const w = ctx.createOscillator(), wg = ctx.createGain();
    w.type = "sine";
    w.frequency.setValueAtTime(1800, t);
    w.frequency.exponentialRampToValueAtTime(5200, t + e.up);
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.exponentialRampToValueAtTime(0.012, t + e.up);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + e.up + 0.08);
    w.connect(wg).connect(out); w.start(t); w.stop(t + e.up + 0.1);
    noiseBurst(t + e.up + 0.02, { len: 0.35, freq: 3500, q: 0.6, vol: 0.06, type: "highpass", out });
  }
}
const lastRev = new WeakMap();
document.querySelectorAll(".shot").forEach((fig) => {
  const src = fig.querySelector("img")?.src || "";
  const kind = /cls63/.test(src) ? "cls63" : /car-m2/.test(src) ? "m2" : /car-s15/.test(src) ? "s15" : null;
  if (!kind) return; // the art piece stays quiet
  const go = () => {
    if (!S()?.hasCursor || S().ctx?.state !== "running") return;
    const now = performance.now();
    if (now - (lastRev.get(fig) || 0) < 1500) return; // no rev spam
    lastRev.set(fig, now);
    setup();
    rev(kind);
  };
  fig.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && go());
  fig.addEventListener("focus", go);
});
