import { Sound } from "./sound.js";

/* ---------- age: worked out from birth month and year so it never goes stale ---------- */
const BORN = { y: 2002, m: 1 };
{
  const now = new Date();
  // goes up once the birth month is over, so it never reads a year too high
  const age = now.getFullYear() - BORN.y - (now.getMonth() + 1 > BORN.m ? 0 : 1);
  document.querySelectorAll("[data-age]").forEach((el) => (el.textContent = age));
}
document.documentElement.classList.add("js");

// three.js is loaded lazily so a CDN failure never blocks the rest of the site
const threeReady = import("three").catch(() => null);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const GLYPHS = "!<>-_\\/[]{}—=+*^?#░▒▓$%&;:";
const rndGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
const isEntered = () => document.body.classList.contains("entered");
// lightweight hooks other scripts (audio-extras.js) can listen to; harmless if nothing listens
const emit = (name, detail) => dispatchEvent(new CustomEvent("site:" + name, { detail }));

// keep the page behind the boot screen out of the tab order until "enter"
const behindBoot = $$("main, .topnav, .botnav");
behindBoot.forEach((el) => (el.inert = true));

/* ================= grain texture ================= */
(() => {
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const x = c.getContext("2d");
  const d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  document.documentElement.style.setProperty("--grain", `url(${c.toDataURL()})`);
})();

/* ================= clock ================= */
const pad = (n, l = 2) => String(n).padStart(l, "0");
function tick() {
  const d = new Date();
  $("#boot-date").textContent = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  $("#boot-time").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  const off = -d.getTimezoneOffset();
  $("#boot-tz").textContent = `utc${off >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
  if (!isEntered()) requestAnimationFrame(tick);
}
tick();

/* ================= scramble ================= */
function scrambleText(el, duration = 900) {
  const final = el.dataset.final ?? (el.dataset.final = el.textContent);
  if (reduced) { el.textContent = final; return Promise.resolve(); }
  el.setAttribute("aria-hidden", "true"); // don't announce random glyphs
  const start = performance.now();
  return new Promise((res) => {
    const step = (now) => {
      const p = clamp((now - start) / duration, 0, 1);
      const reveal = Math.floor(p * final.length);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        out += i < reveal || final[i] === " " || final[i] === "\n" ? final[i] : rndGlyph();
      }
      el.textContent = out;
      if (p < 1) { emit("scramble"); requestAnimationFrame(step); }
      else { el.removeAttribute("aria-hidden"); emit("scramble-done"); res(); }
    };
    requestAnimationFrame(step);
  });
}

/* ================= sound: see sound.js ================= */

/* ================= boot sequence ================= */
const bootLines = [
  "loading llms",
  "arming cybersecurity",
  "rag pipeline online",
  "smishing detector f1 0.967",
  "i like cars",
];
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
async function boot() {
  const log = $("#boot-log");
  scrambleText($(".boot-logo"), 1200);
  for (const l of bootLines) {
    await wait(260 + Math.random() * 260);
    const d = document.createElement("div");
    d.textContent = `[ ok ] ${l}`;
    log.appendChild(d);
  }
  const bar = document.createElement("div");
  log.appendChild(bar);
  const W = 26;
  for (let p = 0; p <= 100; p += 2 + ((Math.random() * 5) | 0)) {
    const f = Math.round((p / 100) * W);
    bar.textContent = `[${"▓".repeat(f)}${"░".repeat(W - f)}] ${pad(p, 3)}%`;
    await wait(30);
  }
  bar.textContent = `[${"▓".repeat(W)}] 100%`;
  const ready = document.createElement("div");
  ready.className = "ok-ready";
  ready.textContent = "[ ok ] ready — press enter";
  log.appendChild(ready);
  const btn = $("#enter-btn");
  btn.disabled = false;
  if (!isEntered()) btn.focus({ preventScroll: true });
}
boot();

function enter(auto = false) {
  if (isEntered()) return;
  try { sessionStorage.setItem("entered", "1"); } catch {}
  document.body.classList.add("entered");
  document.body.classList.remove("is-booting");
  $("#boot").classList.add("gone");
  behindBoot.forEach((el) => (el.inert = false));
  const h1 = $("#home h1");
  h1.setAttribute("tabindex", "-1");
  h1.focus({ preventScroll: true });
  let soundPref = true;
  try { soundPref = sessionStorage.getItem("sound") !== "0"; } catch {}
  // coming back from another page there is no click yet, so audio waits for the first gesture
  if (!auto) Sound.set(true);
  else if (soundPref) {
    Sound.arm(); // shows "sound on" now; audio starts right away if the browser allows, else on the first gesture
    Sound.tryAutoStart().then((ok) => ok && emit("sound-start"));
    Sound.startOnGesture(() => emit("sound-start"));
  }
  emit("enter", { auto });
  GL.fadeIn();
  // the scrollbar appears once the overlay is gone, which shifts layout
  requestAnimationFrame(measureLayout);
  setTimeout(() => {
    $$("#home [data-scramble]").forEach((el, i) => setTimeout(() => scrambleText(el), i * 200));
    visibleWarp.forEach(scrambleWarp); // every headline already on screen
  }, 350);
}
$("#enter-btn").addEventListener("click", () => enter());
// turning sound on with the button also starts the pad (no-op if it is already playing)
$("#sound-btn").addEventListener("click", () => Sound.on && emit("sound-start"));
// the next page picks the sound back up, so fade this one out under the wipe
addEventListener("pt:leaving", () => { if (Sound.on) { Sound.exhale(0.35); Sound.fadeOut(); } });
addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !$("#enter-btn").disabled && !isEntered()) enter();
});

/* ================= cursor ================= */
const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, active: false };
const cursorEl = $(".cursor"), dot = $(".cursor-dot"), ring = $(".cursor-ring");
let rx = mouse.x, ry = mouse.y;
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return; // touch should not leave a "stuck" cursor
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (!mouse.active) { mouse.active = true; document.documentElement.classList.add("has-mouse"); }
  mouse.nx = (e.clientX / innerWidth) * 2 - 1;
  mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
});
document.documentElement.addEventListener("mouseleave", () => (mouse.active = false));
let lastHover = null;
document.addEventListener("pointerover", (e) => {
  const h = e.target.closest("a, button, [data-hover]");
  cursorEl.classList.toggle("hover", !!h);
  if (h && h !== lastHover) Sound.blip(2400, 0.025, 0.025);
  lastHover = h;
});

/* ================= warp headlines ================= */
const warpChars = [];
const visibleWarp = new Set();
$$("[data-warp]").forEach((h) => {
  // screen readers get the plain heading text, not per-letter spans
  h.setAttribute("aria-label", $$(".ln", h).map((l) => l.textContent.trim()).join(" "));
  h.querySelectorAll(".ln").forEach((ln) => {
    ln.setAttribute("aria-hidden", "true");
    const text = ln.textContent;
    ln.textContent = "";
    text.split(/(\s+)/).forEach((tok) => {
      if (/^\s+$/.test(tok)) { ln.appendChild(document.createTextNode(" ")); return; }
      const w = document.createElement("span");
      w.className = "word";
      [...tok].forEach((c) => {
        const s = document.createElement("span");
        s.className = "ch";
        s.textContent = c;
        s.dataset.c = c;
        w.appendChild(s);
        warpChars.push({ el: s, f: 0, cx: 0, cy: 0, host: h });
      });
      ln.appendChild(w);
    });
  });
});

function scrambleWarp(h) {
  if (!h || h.dataset.done) return;
  h.dataset.done = 1;
  if (reduced) return;
  const chars = $$(".ch", h);
  const start = performance.now();
  const dur = 1400;
  chars.forEach((c) => (c.style.opacity = 0));
  const step = (now) => {
    const p = (now - start) / dur;
    chars.forEach((c, i) => {
      const local = p * (chars.length + 10) - i;
      if (local < 0) { c.style.opacity = 0; }
      else if (local < 8) { c.style.opacity = 1; c.textContent = rndGlyph(); }
      else { c.style.opacity = 1; c.textContent = c.dataset.c; }
    });
    if (p < 1.2) { if (p < 1) emit("scramble"); requestAnimationFrame(step); }
    else {
      emit("scramble-done");
      chars.forEach((c) => { c.textContent = c.dataset.c; c.style.opacity = ""; });
      measureLayout(); // glyph widths changed during the scramble
    }
  };
  requestAnimationFrame(step);
  Sound.blip(600, 0.12, 0.03);
}

let warpLive = false;
function updateWarp() {
  if (reduced || !isEntered() || (!mouse.active && !warpLive)) return;
  const R = 170;
  let live = false;
  for (const c of warpChars) {
    const shown = visibleWarp.has(c.host);
    if (!shown && c.f === 0) continue;
    let target = 0, dx = 0, dy = 0;
    if (mouse.active && shown) {
      // centres are cached untransformed, so the warp never feeds back on itself
      dx = c.cx - scrollX - mouse.x;
      dy = c.cy - scrollY - mouse.y;
      target = Math.exp(-((dx * dx + dy * dy) / (R * R)) * 1.6);
    }
    c.f = lerp(c.f, target, 0.12);
    if (c.f < 0.002) {
      if (c.f !== 0) { c.f = 0; c.el.style.transform = ""; c.el.style.filter = ""; c.el.style.willChange = ""; }
      continue;
    }
    live = true;
    // Chrome drops filtered+transformed glyphs unless they get their own layer,
    // so promote only the letters that are actually warping
    if (!c.el.style.willChange) c.el.style.willChange = "transform";
    const f = c.f;
    const sx = 1 + f * 0.85, sy = 1 + f * 0.18;
    const tx = (dx / R) * f * 26;
    const sk = (dx / R) * f * -14;
    c.el.style.transform = `translate(${tx}px, ${(dy / R) * f * 8}px) scale(${sx}, ${sy}) skewX(${sk}deg)`;
    c.el.style.filter = `blur(${f * 1.6}px) brightness(${1 + f * 0.6})`;
  }
  warpLive = live;
}

/* ================= layout cache ================= */
// read every position once (not every frame), then reuse it
const sections = $$("main .sec");
const secTop = [], secH = [];
function measureLayout() {
  sections.forEach((s, i) => { secTop[i] = s.offsetTop; secH[i] = s.offsetHeight; });
  for (const c of warpChars) { c.el.style.transform = ""; c.el.style.filter = ""; c.el.style.willChange = ""; c.f = 0; }
  for (const c of warpChars) {
    const r = c.el.getBoundingClientRect();
    c.cx = r.left + r.width / 2 + scrollX;
    c.cy = r.top + r.height / 2 + scrollY;
  }
  warpLive = false;
  onScroll();
}
let measureRaf = 0;
const scheduleMeasure = () => { cancelAnimationFrame(measureRaf); measureRaf = requestAnimationFrame(measureLayout); };
new ResizeObserver(scheduleMeasure).observe(document.body);
document.fonts?.ready.then(scheduleMeasure);

/* ================= typer ================= */
const words = [
  "Hello; I'm Ahmad Abu Shawer;",
  "Software Engineer;",
  "Applied ML & Cybersecurity;",
  "B.Sc. CS, AUS '26;",
  "Fine-tuning LLMs;",
  "Catching smishing at F1 0.967;",
  "Based in Dubai;",
  "I like cars;",
];
let heroVisible = true;
(() => {
  const el = $("#typer-text");
  if (reduced) { el.textContent = "Software Engineer; Applied ML & Cybersecurity;"; $(".caret").remove(); return; }
  let i = 0, off = 0, fwd = true, hold = 0;
  setInterval(() => {
    if (!heroVisible || document.hidden) return;
    if (fwd) {
      if (off >= words[i].length) { if (++hold === 18) { fwd = false; hold = 0; } }
      else off++;
    } else {
      if (off === 0) { fwd = true; i = (i + 1) % words.length; }
      else off--;
    }
    el.textContent = words[i].slice(0, off);
  }, 70);
})();

/* ================= hero notes ================= */
// annotations fade/scramble in after "enter", then swap out one at a time like the reference
const notes = $$("[data-note]");
const glitchSpans = $$(".glitch-stack span").slice(0, 2);
const GLITCH_WORDS = ["transformer", "adversarial", "detection", "embedding", "payload", "inference", "deberta", "red-team", "blender", "cycles"];
addEventListener("site:enter", () => {
  if (!notes.length) return;
  notes.forEach((n, i) => setTimeout(() => { n.classList.add("on"); scrambleText(n, 700); }, 1400 + i * 350));
  if (reduced) return;
  let k = 0;
  setInterval(() => {
    if (!heroVisible || document.hidden) return;
    const n = notes[k++ % notes.length];
    n.classList.remove("on");
    setTimeout(() => { n.classList.add("on"); scrambleText(n, 600); }, 1400);
  }, 4200);
  // half-scrambled word fragments
  setInterval(() => {
    if (!heroVisible || document.hidden) return;
    glitchSpans.forEach((sp) => {
      const w = GLITCH_WORDS[(Math.random() * GLITCH_WORDS.length) | 0];
      const cut = 3 + ((Math.random() * (w.length - 3)) | 0);
      sp.textContent = w.slice(0, cut) + rndGlyph() + rndGlyph() + "_";
    });
  }, 900);
});

/* ================= observers ================= */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    const t = e.target;
    if (t.matches("[data-warp]")) {
      e.isIntersecting ? visibleWarp.add(t) : visibleWarp.delete(t);
      if (e.isIntersecting && isEntered()) scrambleWarp(t);
    }
    if (t.id === "home") heroVisible = e.isIntersecting;
    if (e.isIntersecting && t.matches(".reveal")) t.classList.add("in");
  });
}, { threshold: 0.2 });
$$("[data-warp], .reveal, #home").forEach((el) => io.observe(el));

/* ================= image viewer ================= */
const viewer = $("#viewer");
const viewerImg = $("img", viewer);
const viewerClose = $(".viewer-x", viewer);
let viewerOpener = null;
function openViewer(fig) {
  const img = $("img", fig);
  viewerImg.src = img.src;
  viewerImg.alt = img.alt;
  viewerOpener = fig;
  viewer.classList.add("open");
  viewer.removeAttribute("aria-hidden");
  viewerClose.focus();
}
function closeViewer() {
  if (!viewer.classList.contains("open")) return;
  viewer.classList.remove("open");
  viewer.setAttribute("aria-hidden", "true");
  viewerOpener?.focus();
}
$$(".shot").forEach((fig) => {
  fig.setAttribute("tabindex", "0");
  fig.setAttribute("role", "button");
  fig.setAttribute("aria-label", `View larger: ${$("img", fig).alt}`);
  fig.addEventListener("click", () => openViewer(fig));
  fig.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(fig); }
  });
});
viewer.addEventListener("click", closeViewer);
addEventListener("keydown", (e) => {
  if (!viewer.classList.contains("open")) return;
  if (e.key === "Escape") closeViewer();
  if (e.key === "Tab") { e.preventDefault(); viewerClose.focus(); } // keep focus inside
});

/* ================= scroll progress + nav ================= */
const navLinks = $$(".topnav a");
const navFor = { home: "home", about: "about", experience: "about", projects: "projects", work: "work" };
const scrollLine = $(".scroll-line i"), scrollPct = $("#scroll-pct");
let curSection = 0;
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  const p = max > 0 ? scrollY / max : 0;
  scrollLine.style.transform = `scaleY(${p})`;
  scrollPct.textContent = pad(Math.round(p * 100), 3);
  const mid = scrollY + innerHeight * 0.5;
  const prevSection = curSection;
  curSection = 0;
  secTop.forEach((top, i) => { if (top <= mid) curSection = i; });
  if (curSection !== prevSection || !onScroll.sent) { onScroll.sent = true; emit("section", sections[curSection].id); }
  const target = "#" + navFor[sections[curSection].id];
  navLinks.forEach((a) => {
    const on = a.getAttribute("href") === target;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  });
}
addEventListener("scroll", onScroll, { passive: true });
measureLayout();

/* ================= WebGL particles ================= */
let GL = { fadeIn() { this.wantFade = true; }, frame() {}, wantFade: false };

threeReady.then((THREE) => {
  if (!THREE) return;
  const gl = createGL(THREE);
  if (!gl) return;
  if (GL.wantFade) gl.fadeIn();
  GL = gl;
});

function createGL(THREE) {
  const canvas = $("#gl");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const dpr = () => Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr());
  renderer.setSize(innerWidth, innerHeight);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7);

  const N = innerWidth < 700 ? 26000 : 60000;
  const P = [0, 1, 2, 3].map(() => new Float32Array(N * 3));
  const rnd = new Float32Array(N);
  const gauss = () => {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  for (let i = 0; i < N; i++) {
    const r = Math.random();
    rnd[i] = r;
    const k = i * 3;
    if (i % 9 === 0) {
      // ambient dust: shared by every shape so it never moves
      const x = (Math.random() - 0.5) * 18, y = (Math.random() - 0.5) * 11, z = (Math.random() - 0.5) * 8 - 1;
      for (const a of P) { a[k] = x; a[k + 1] = y; a[k + 2] = z; }
      continue;
    }
    // 0: nebula cloud (hero)
    {
      const arm = Math.random() < 0.3;
      let x = gauss() * 1.15, y = gauss() * 0.95, z = gauss() * 0.9;
      if (arm) { const t = Math.random() * 6; x = Math.cos(t) * t * 0.45 + gauss() * 0.25; y = (Math.random() - 0.3) * 3.5; z = Math.sin(t) * t * 0.3; }
      P[0][k] = x + 0.4; P[0][k + 1] = y - 0.3 + (x * 0.25); P[0][k + 2] = z;
    }
    // 1: sphere shell (about / projects)
    {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const R = 1.75 + gauss() * 0.06 * (r < 0.85 ? 1 : 6);
      P[1][k] = s * Math.cos(th) * R; P[1][k + 1] = u * R; P[1][k + 2] = s * Math.sin(th) * R;
    }
    // 2: torus ring (experience)
    {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2;
      const R = 1.9, rr = 0.28 + Math.abs(gauss()) * 0.18;
      const x = (R + rr * Math.cos(b)) * Math.cos(a), y = rr * Math.sin(b), z = (R + rr * Math.cos(b)) * Math.sin(a);
      const tilt = 1.1, cy = y * Math.cos(tilt) - z * Math.sin(tilt), cz = y * Math.sin(tilt) + z * Math.cos(tilt);
      P[2][k] = x; P[2][k + 1] = cy; P[2][k + 2] = cz;
    }
    // 3: wave terrain (garage)
    {
      const x = (Math.random() - 0.5) * 14, z = (Math.random() - 0.5) * 9 - 1.5;
      P[3][k] = x; P[3][k + 1] = -1.9 + Math.sin(x * 0.7) * 0.35 + Math.cos(z * 0.9 + x * 0.3) * 0.3; P[3][k + 2] = z;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(P[0], 3));
  P.forEach((a, i) => geo.setAttribute("aP" + i, new THREE.BufferAttribute(a, 3)));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));

  const NOISE = /* glsl */ `
    vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
    vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
    vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
      vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
      float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);
      vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
      vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
      return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }`;

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uW: { value: new THREE.Vector4(1, 0, 0, 0) },
      uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseF: { value: 0 },
      uBreath: { value: 0 }, uBurst: { value: 0 },
      uPR: { value: dpr() }, uSize: { value: innerWidth < 700 ? 22 : 26 }, uFade: { value: 0 }, uScatter: { value: 1.5 },
    },
    vertexShader: /* glsl */ `
      ${NOISE}
      uniform float uTime, uPR, uSize, uScatter, uMouseF, uBreath, uBurst;
      uniform vec4 uW; uniform vec3 uMouse;
      attribute vec3 aP0, aP1, aP2, aP3; attribute float aRnd;
      varying float vA; varying float vC;
      void main(){
        vec3 p = aP0*uW.x + aP1*uW.y + aP2*uW.z + aP3*uW.w;
        float t = uTime*0.12;
        vec3 q = p*0.55;
        vec3 n = vec3(snoise(q+vec3(t,0.,0.)), snoise(q+vec3(0.,t+11.,0.)), snoise(q+vec3(0.,0.,t+23.)));
        p += n*(0.22 + uScatter) * (0.6+aRnd*0.6);
        // breathe in: everything is drawn toward the centre and trembles
        float br = uBreath*uBreath*(3.0-2.0*uBreath);
        p = mix(p, p*(0.22 + aRnd*0.12) + n*0.08*sin(uTime*9.0 + aRnd*40.0), br);
        // breathe out: a shock wave that settles back
        p *= 1.0 + uBurst*uBurst*(0.4 + aRnd*1.4);
        vec3 d = p - uMouse;
        float dist = length(d.xy);
        float f = smoothstep(1.3, 0.0, dist) * uMouseF;
        p.xy += normalize(d.xy + 1e-5) * f * (0.55 + aRnd*0.5);
        p.z += f * (aRnd - 0.5) * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.2 + aRnd*aRnd*aRnd*1.6) * uPR / -mv.z;
        vA = smoothstep(14.0, 3.0, -mv.z) * (0.25 + 0.75*aRnd) + f*0.5 + br*0.35 + uBurst*0.3;
        vC = aRnd;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying float vA; varying float vC;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        vec3 col = mix(vec3(0.88,0.92,0.97), vec3(0.48,0.76,1.0), step(0.80, vC));
        col = mix(col, vec3(0.80,0.94,1.0), step(0.965, vC));
        gl_FragColor = vec4(col, a * vA * uFade * 0.6);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  // section -> shape (0 cloud, 1 sphere, 2 ring, 3 terrain)
  const shapeOf = { home: 0, about: 1, experience: 2, projects: 1, work: 3 };
  // per section: [particle brightness, x offset on wide screens]
  // text-heavy sections get a dimmer cloud pushed into the right margin
  const look = { home: [1, 1.7], about: [0.7, 2.2], experience: [0.38, 3.0], projects: [0.38, 3.0], work: [0.8, 0] };
  let secDim = 1, secX = 1.7, dimNow = 1;
  const W = new THREE.Vector4(1, 0, 0, 0);
  const tmpW = [0, 0, 0, 0];
  function targetWeights() {
    const i = curSection;
    const s = sections[i], nxt = sections[i + 1];
    const y = scrollY + innerHeight * 0.5;
    let t = nxt ? clamp((y - secTop[i]) / secH[i], 0, 1) : 0;
    t = clamp((t - 0.55) / 0.45, 0, 1);
    t = t * t * (3 - 2 * t);
    const a = look[s.id] ?? look.home, b = nxt ? (look[nxt.id] ?? a) : a;
    secDim = lerp(a[0], b[0], t);
    secX = lerp(a[1], b[1], t);
    tmpW.fill(0);
    tmpW[shapeOf[s.id] ?? 0] += 1 - t;
    if (nxt) tmpW[shapeOf[nxt.id] ?? 0] += t;
    return tmpW;
  }

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  let fade = 0, fadeTarget = 0, mouseF = 0;
  const clock = new THREE.Clock();

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr());
    mat.uniforms.uPR.value = dpr();
    renderer.setSize(innerWidth, innerHeight);
  });

  return {
    fadeIn() { fadeTarget = 1; },
    frame() {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!fadeTarget && fade < 0.001) return; // nothing visible yet (boot screen)
      if (!reduced) mat.uniforms.uTime.value = clock.elapsedTime;

      fade = lerp(fade, fadeTarget, 0.025);
      mat.uniforms.uScatter.value = lerp(mat.uniforms.uScatter.value, fadeTarget ? 0 : 1.5, 0.015);

      const tw = targetWeights();
      W.set(lerp(W.x, tw[0], 0.06), lerp(W.y, tw[1], 0.06), lerp(W.z, tw[2], 0.06), lerp(W.w, tw[3], 0.06));
      mat.uniforms.uW.value.copy(W);

      // shapes sit right on wide screens, centred on narrow ones
      const wide = innerWidth / innerHeight > 1.1;
      const targetX = wide ? secX : 0;
      dimNow = lerp(dimNow, wide ? secDim : Math.min(1, secDim + 0.1), 0.06);
      mat.uniforms.uFade.value = fade * dimNow;
      group.position.x = lerp(group.position.x, targetX, 0.05);
      if (!reduced) group.rotation.y += dt * 0.05 * (1 - W.w * 0.8);
      group.rotation.x = lerp(group.rotation.x, W.z * 0.25, 0.05);

      // camera parallax
      const px = reduced ? 0 : mouse.nx * 0.35, py = reduced ? 0 : mouse.ny * 0.25;
      camera.position.x = lerp(camera.position.x, px, 0.04);
      camera.position.y = lerp(camera.position.y, py + W.w * 0.4, 0.04);
      camera.lookAt(0, W.w * -0.6, 0);

      // mouse in local particle space
      ray.setFromCamera({ x: mouse.nx, y: mouse.ny }, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        group.updateMatrixWorld();
        inv.copy(points.matrixWorld).invert();
        hit.applyMatrix4(inv);
        mat.uniforms.uMouse.value.lerp(hit, 0.2);
      }
      mouseF = lerp(mouseF, mouse.active && !reduced ? 1 - breath.v : 0, 0.05);
      mat.uniforms.uBreath.value = reduced ? 0 : breath.v;
      mat.uniforms.uBurst.value = reduced ? 0 : breath.burst;
      mat.uniforms.uMouseF.value = mouseF;

      renderer.render(scene, camera);
    },
  };
}

/* ================= hold to breathe ================= */
// hold the mouse (or a finger) anywhere that isn't a link/button: the cloud
// inhales and the sound swells; let go and it bursts back out
const breath = { v: 0, holding: false, burst: 0, timer: 0, sx: 0, sy: 0, id: null };
const breatheHint = $("#breathe-hint");
const blocksBreath = (t) => t.closest("a, button, input, textarea, select, .shot, [data-hover], #viewer, .feat");
addEventListener("pointerdown", (e) => {
  if (!isEntered() || e.button !== 0 || blocksBreath(e.target)) return;
  breath.sx = e.clientX; breath.sy = e.clientY; breath.id = e.pointerId;
  clearTimeout(breath.timer);
  breath.timer = setTimeout(() => {
    breath.holding = true;
    document.body.classList.add("breathing");
    getSelection()?.removeAllRanges();
    emit("breathe-in");
  }, 140); // a quick click is still just a click
});
addEventListener("pointermove", (e) => {
  // dragging to select text cancels it
  if (e.pointerId === breath.id && !breath.holding && Math.hypot(e.clientX - breath.sx, e.clientY - breath.sy) > 10) clearTimeout(breath.timer);
});
const releaseBreath = () => {
  clearTimeout(breath.timer);
  breath.id = null;
  if (!breath.holding) return;
  breath.holding = false;
  document.body.classList.remove("breathing");
  breath.burst = breath.v; // a deeper breath makes a bigger burst
  Sound.exhale(breath.v);
  emit("breathe-out", breath.v);
};
addEventListener("pointerup", releaseBreath);
addEventListener("pointercancel", releaseBreath);
addEventListener("blur", releaseBreath);
addEventListener("contextmenu", (e) => breath.holding && e.preventDefault());
addEventListener("selectstart", (e) => breath.holding && e.preventDefault());

/* ================= main loop ================= */
let lastMx = mouse.x, lastMy = mouse.y, speed = 0, lastT = performance.now();
const heroNotes = $(".hero-notes");
function loop(now = performance.now()) {
  const dtf = Math.min(4, (now - lastT) / 16.7); lastT = now;
  // cursor speed in px per (60 Hz) frame, smoothed
  const sp = Math.hypot(mouse.x - lastMx, mouse.y - lastMy) / Math.max(dtf, 0.25);
  lastMx = mouse.x; lastMy = mouse.y;
  speed = lerp(speed, mouse.active ? sp : 0, 0.15);
  breath.v = clamp(breath.v + (breath.holding ? 0.012 : -0.05) * dtf, 0, 1);
  breath.burst = Math.max(0, breath.burst - 0.02 * dtf);
  if (breatheHint) breatheHint.style.setProperty("--b", breath.v.toFixed(3));
  Sound.modulate(mouse.x / innerWidth, mouse.y / innerHeight, speed, breath.v);
  if (heroNotes && heroVisible && !reduced) {
    heroNotes.style.setProperty("--mx", (mouse.nx * -14).toFixed(1) + "px");
    heroNotes.style.setProperty("--my", (mouse.ny * 10).toFixed(1) + "px");
  }
  if (mouse.active) {
    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    rx = lerp(rx, mouse.x, 0.18); ry = lerp(ry, mouse.y, 0.18);
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
  }
  updateWarp();
  GL.frame();
  requestAnimationFrame(loop);
}
loop();
// returning from the paper page mid-transition: skip the boot screen
try {
  if (document.documentElement.dataset.pt === "arrive" && sessionStorage.getItem("entered") === "1") {
    $("#boot").style.transition = "none";
    enter(true);
  }
} catch {}
