/*
  Shared sound engine for every page (WebAudio, no audio files):
  a detuned drone, an airy noise bed, a cursor "theremin", hover blips and the breath release.
  The page calls Sound.modulate(x, y, speed, breath) every frame.

  Two outputs: "master" is the background sound, off by default and switched by the sound button;
  "fx" carries the cursor sounds (melody, whoosh, hover clicks, car revs), which always play
  once the browser allows audio. Without a mouse, fx feeds master, so the button controls everything.
*/
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const hasCursor = matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ================= sound (WebAudio) ================= */
export const Sound = {
  ctx: null, master: null, fx: null, on: false, hasCursor, suspendTimer: 0,
  init() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.fx = ctx.createGain();
    this.fx.gain.value = hasCursor ? 0.9 : 1;
    this.fx.connect(hasCursor ? ctx.destination : this.master);

    // drone: detuned saws through a slow-moving low-pass
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 320; lp.Q.value = 6;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.05;
    [55, 55.4, 82.4].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = f; o.connect(lp); o.start();
    });
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.07; lfoG.gain.value = 180;
    lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    // cursor x pans the drone across the stereo field
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) lp.connect(droneGain).connect(pan).connect(this.master);
    else lp.connect(droneGain).connect(this.master);

    // airy noise bed
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource();
    n.buffer = buf; n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 0.6;
    const ng = ctx.createGain(); ng.gain.value = 0.012;
    n.connect(bp).connect(ng).connect(this.master); n.start();
    // the part of the air that follows cursor speed
    const whoosh = ctx.createGain(); whoosh.gain.value = 0;
    bp.connect(whoosh).connect(this.fx);

    // "theremin": a soft sine that glides to a pentatonic note under the cursor,
    // audible only while the mouse is moving
    const th = ctx.createOscillator(), th2 = ctx.createOscillator();
    th.type = "sine"; th2.type = "triangle";
    th.frequency.value = th2.frequency.value = 220;
    th2.detune.value = 1200 + 6; // an octave up, slightly off for shimmer
    const thG = ctx.createGain(); thG.gain.value = 0;
    const th2G = ctx.createGain(); th2G.gain.value = 0.25;
    const vib = ctx.createOscillator(), vibG = ctx.createGain();
    vib.frequency.value = 5.2; vibG.gain.value = 0;
    vib.connect(vibG); vibG.connect(th.detune); vibG.connect(th2.detune);
    const thPan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    th.connect(thG); th2.connect(th2G).connect(thG);
    thG.connect(thPan).connect(this.fx);
    th.start(); th2.start(); vib.start();

    this.mod = { lp, lfoG, pan, bp, ng, whoosh, th, th2, thG, thPan, vibG, note: -1 };
  },
  // called every frame: x = 0..1, y = 0..1 (top = 0), speed = px per frame (smoothed), breath = 0..1
  modulate(x, y, speed, breath) {
    const m = this.mod;
    if (!m || this.ctx?.state !== "running") return;
    const t = this.ctx.currentTime, k = 0.08;
    x = clamp(x, 0, 1); y = clamp(y, 0, 1); // the window can shrink under a resting cursor
    const move = clamp(speed / 30, 0, 1);
    // height opens the drone filter; movement and breath push it further
    const cut = 180 + (1 - y) * 900 + move * 700 + breath * 1800;
    m.lp.frequency.setTargetAtTime(cut, t, k);
    m.lp.Q.setTargetAtTime(6 + breath * 8, t, 0.2);
    m.lfoG.gain.setTargetAtTime(180 * (1 - breath * 0.8), t, 0.3);
    if (m.pan) m.pan.pan.setTargetAtTime((x - 0.5) * 1.2, t, 0.15);
    // air bed: brighter and louder the faster you move
    m.bp.frequency.setTargetAtTime(1600 + move * 4200 + breath * 2000, t, k);
    m.ng.gain.setTargetAtTime(0.012 + breath * 0.03, t, k);
    m.whoosh.gain.setTargetAtTime(move * 0.05, t, k);
    // theremin: A minor pentatonic over 2.5 octaves, left to right
    const SCALE = [0, 3, 5, 7, 10];
    const steps = 13, idx = Math.min(steps - 1, Math.floor(x * steps));
    const semi = Math.floor(idx / 5) * 12 + SCALE[idx % 5];
    const f = 220 * Math.pow(2, semi / 12) * (1 + breath * 0.5);
    if (idx !== m.note) { m.note = idx; m.th.frequency.setTargetAtTime(f, t, 0.05); m.th2.frequency.setTargetAtTime(f, t, 0.05); }
    m.thG.gain.setTargetAtTime(move * 0.035 + (this.on ? breath * 0.02 : 0), t, move > 0.02 ? 0.05 : 0.4);
    m.vibG.gain.setTargetAtTime(8 + (1 - y) * 22, t, 0.2); // more vibrato higher up
    if (m.thPan.pan) m.thPan.pan.setTargetAtTime((x - 0.5) * 1.6, t, 0.08);
  },
  set(state) {
    this.armed = false;
    this.init();
    this.on = state;
    clearTimeout(this.suspendTimer);
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(state ? 0.9 : 0, t, 0.6);
    if (state || hasCursor) this.ctx.resume();
    // no cursor sounds to keep alive: stop the audio graph entirely once it has faded out
    else this.suspendTimer = setTimeout(() => !this.on && this.ctx.suspend(), 2500);
    this.show(state);
    try { sessionStorage.setItem("sound", state ? "1" : "0"); } catch {}
  },
  // reflect the background sound state on the button
  show(state) {
    document.body.classList.toggle("sound-on", state);
    const btn = document.getElementById("sound-btn"), lbl = document.getElementById("sound-lbl");
    btn?.setAttribute("aria-pressed", String(state));
    if (lbl) lbl.textContent = state ? "sound on" : "sound off";
  },
  // background sound is off unless the visitor turned it on earlier this visit
  pref() {
    try { return sessionStorage.getItem("sound") === "1"; } catch { return false; }
  },
  // show the saved state before any click: browsers only let audio start after a gesture,
  // so the engine itself starts on the first pointer/key press (see start())
  arm() {
    this.on = this.pref();
    this.armed = true;
    this.show(this.on);
  },
  // after moving between pages of the site, Chromium-based browsers still allow audio without a
  // new click (same-origin navigation keeps the earlier interaction); others need a click
  async tryAutoStart() {
    if (!this.armed || (!this.on && !hasCursor)) return false;
    this.init();
    try { await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch {}
    if (this.ctx.state !== "running" || !this.armed) return false;
    this.set(this.on);
    return true;
  },
  // fade out while a page transition covers the screen
  fadeOut(sec = 0.7) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [this.master.gain, this.fx.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, sec / 3); }
  },
  // start once the visitor interacts. Touch only counts as a user gesture on release, and
  // Escape never does, so those are skipped instead of using up the one try.
  startOnGesture(onStart) {
    const EV = ["pointerdown", "pointerup", "keydown"];
    const h = (e) => {
      if (e.target?.closest?.("#sound-btn")) return; // the button toggles by itself
      if (e.type === "pointerdown" && e.pointerType !== "mouse") return;
      if (e.type === "keydown" && (e.key === "Escape" || e.repeat)) return;
      EV.forEach((t) => removeEventListener(t, h, true));
      if (this.start()) onStart?.();
    };
    EV.forEach((t) => addEventListener(t, h, true));
  },
  // first gesture after arm(): actually start the audio
  start() {
    if (!this.armed) return false;
    if (!this.on && !hasCursor) return false; // nothing to play
    this.set(this.on);
    return true;
  },
  // release of the breath: a low thump plus a falling whoosh, scaled by how long you held
  exhale(amount) {
    if (!this.on || this.ctx?.state !== "running" || amount < 0.05) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(90 + amount * 60, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 1.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35 * amount, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 1.5);
    const n = ctx.createBufferSource();
    const len = ctx.sampleRate * 1.6, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 1.3);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.12 * amount, t + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.connect(f).connect(ng).connect(this.master); n.start(t); n.stop(t + 1.6);
  },
  blip(freq = 1800, len = 0.04, vol = 0.05) {
    if (this.ctx?.state !== "running") return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "square"; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.fx); o.start(t); o.stop(t + len + 0.02);
  },
};
document.getElementById("sound-btn")?.addEventListener("click", () => Sound.set(!Sound.on));
window.siteAudio = Sound;
// restored from the back/forward cache: undo the fade-out from leaving
addEventListener("pageshow", (e) => {
  if (!e.persisted || !Sound.ctx) return;
  Sound.fx.gain.setTargetAtTime(hasCursor ? 0.9 : 1, Sound.ctx.currentTime, 0.3);
  Sound.set(Sound.on);
});
document.addEventListener("visibilitychange", () => {
  if (!Sound.ctx) return;
  if (document.hidden) Sound.ctx.suspend();
  else if (Sound.on || hasCursor) Sound.ctx.resume();
});

