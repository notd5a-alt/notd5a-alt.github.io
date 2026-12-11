/*
  Effects for the paper page, matching the main page:
  sound (shared engine in sound.js + audio-extras.js), custom cursor with hover blips,
  cursor-driven sound, particle cloud, hold-to-breathe, warping + scrambling titles.
*/
import { Sound } from "./sound.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const GLYPHS = "!<>-_\\/[]{}—=+*^?#░▒▓$%&;:";
const rndGlyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
const emit = (name, detail) => dispatchEvent(new CustomEvent("site:" + name, { detail }));
const threeReady = import("three").catch(() => null);

/* ---------- sound: browsers need a click or key first ---------- */
let soundPref = true;
try { soundPref = sessionStorage.getItem("sound") !== "0"; } catch {}
emit("section", "projects"); // the chord the pad plays on this page
// sound shows as ON from the start (unless it was switched off earlier this visit);
// the audio itself begins on the first click or key press, which browsers require
if (soundPref) {
  Sound.arm();
  Sound.tryAutoStart().then((ok) => ok && emit("sound-start"));
}
Sound.startOnGesture(() => emit("sound-start"));
// the sound button counts as that first click
$("#sound-btn")?.addEventListener("click", () => {
  soundPref = Sound.on;
  if (Sound.on) emit("sound-start");
});
addEventListener("pt:leaving", () => { if (Sound.on) { Sound.exhale(0.35); Sound.fadeOut(); } });

/* ---------- cursor ---------- */
const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, active: false };
const cursorEl = $(".cursor"), dot = $(".cursor-dot"), ring = $(".cursor-ring");
let rx = mouse.x, ry = mouse.y;
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (!mouse.active) { mouse.active = true; document.documentElement.classList.add("has-mouse"); }
  mouse.nx = (e.clientX / innerWidth) * 2 - 1;
  mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
});
document.documentElement.addEventListener("mouseleave", () => (mouse.active = false));
let lastHover = null;
document.addEventListener("pointerover", (e) => {
  const h = e.target.closest("a, button, [data-hover], .toc a");
  cursorEl?.classList.toggle("hover", !!h);
  if (h && h !== lastHover) Sound.blip(2400, 0.025, 0.025);
  lastHover = h;
});

/* ---------- hold to breathe (same as the main page) ---------- */
const breath = { v: 0, holding: false, burst: 0, timer: 0, sx: 0, sy: 0, id: null };
const blocksBreath = (t) => t.closest("a, button, input, textarea, select, .zoom, .lightbox, .toc, table, pre, code, figure");
addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.pointerType !== "mouse" || blocksBreath(e.target)) return;
  // only on empty space: pressing on text is how people select it
  if (e.target.closest("p, li, h1, h2, h3, h4, figcaption, dl, .pbody, .lead, .kv, .dedic")) return;
  breath.sx = e.clientX; breath.sy = e.clientY; breath.id = e.pointerId;
  clearTimeout(breath.timer);
  breath.timer = setTimeout(() => { breath.holding = true; document.body.classList.add("breathing"); emit("breathe-in"); }, 160);
});
addEventListener("pointermove", (e) => {
  if (e.pointerId === breath.id && !breath.holding && Math.hypot(e.clientX - breath.sx, e.clientY - breath.sy) > 10) clearTimeout(breath.timer);
});
const releaseBreath = () => {
  clearTimeout(breath.timer); breath.id = null;
  if (!breath.holding) return;
  breath.holding = false;
  document.body.classList.remove("breathing");
  breath.burst = breath.v;
  Sound.exhale(breath.v);
  emit("breathe-out", breath.v);
};
addEventListener("pointerup", releaseBreath);
addEventListener("pointercancel", releaseBreath);
addEventListener("blur", releaseBreath);

/* ---------- scramble ---------- */
// scrambles only the text nodes, so numbering spans and links survive
function scrambleNodes(el, duration = 700) {
  if (reduced || el.dataset.scrambled) return;
  el.dataset.scrambled = 1;
  const nodes = [];
  const walk = (n) => n.childNodes.forEach((c) => (c.nodeType === 3 ? c.textContent.trim() && nodes.push(c) : walk(c)));
  walk(el);
  const finals = nodes.map((n) => n.textContent);
  const total = finals.reduce((a, t) => a + t.length, 0) || 1;
  el.setAttribute("aria-busy", "true");
  // screen readers get the real heading text while it scrambles
  const labelled = /^H[1-6]$/.test(el.tagName) && !el.hasAttribute("aria-label");
  if (labelled) el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  const start = performance.now();
  const step = (now) => {
    const p = clamp((now - start) / duration, 0, 1);
    let reveal = Math.floor(p * total);
    nodes.forEach((n, k) => {
      const f = finals[k];
      let out = "";
      for (let i = 0; i < f.length; i++) out += reveal-- > 0 || f[i] === " " ? f[i] : rndGlyph();
      n.textContent = out;
    });
    if (p < 1) { emit("scramble"); requestAnimationFrame(step); }
    else { nodes.forEach((n, k) => (n.textContent = finals[k])); el.removeAttribute("aria-busy"); if (labelled) el.removeAttribute("aria-label"); emit("scramble-done"); }
  };
  requestAnimationFrame(step);
}
const scrambleIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting || !document.body.classList.contains("ready")) return;
  scrambleIO.unobserve(e.target);
  scrambleNodes(e.target, Math.min(900, 250 + e.target.textContent.length * 18));
}), { threshold: 0.6 });
$$(".paper h2, .paper h3, .cover-tl, .kv-head, .toc-lbl, .paper-head p, .launch-top").forEach((el) => scrambleIO.observe(el));
// headings already on screen when the page appears
const kick = () => $$(".cover-tl, .launch-top").forEach((el) => scrambleNodes(el, 700));
if (document.documentElement.dataset.pt === "arrive") addEventListener("pt:revealing", kick, { once: true });
else setTimeout(kick, 300);

/* ---------- warping titles: letters stretch and blur near the cursor ---------- */
const warpChars = [];
$$(".stagger").forEach((h) => {
  if (!h.querySelector(".sr-only")) h.setAttribute("aria-label", $$(".st-line", h).map((l) => l.textContent.trim()).join(" "));
  $$(".st-line", h).forEach((ln) => {
    ln.setAttribute("aria-hidden", "true");
    const text = ln.textContent;
    ln.textContent = "";
    text.split(/(\s+)/).forEach((tok) => {
      if (/^\s+$/.test(tok)) { ln.append(" "); return; }
      const w = document.createElement("span");
      w.className = "word";
      [...tok].forEach((c) => {
        const s = document.createElement("span");
        s.className = "ch"; s.textContent = c; s.dataset.c = c;
        w.append(s);
        warpChars.push({ el: s, f: 0, cx: 0, cy: 0 });
      });
      ln.append(w);
    });
  });
});
function measureWarp() {
  for (const c of warpChars) {
    const t = c.el.style.transform; c.el.style.transform = "";
    const r = c.el.getBoundingClientRect();
    c.cx = r.left + r.width / 2 + scrollX; c.cy = r.top + r.height / 2 + scrollY;
    c.el.style.transform = t;
  }
}
// titles slide in over ~1.3 s, so measure after that and on resize
let measureT = 0;
const remeasure = () => { clearTimeout(measureT); measureT = setTimeout(measureWarp, 1400); };
addEventListener("load", remeasure);
addEventListener("pt:revealing", remeasure);
addEventListener("resize", remeasure);
document.fonts?.ready.then(remeasure);
// letters scramble in as each title appears
function titleIn(h) {
  if (!h.classList.contains("in") || h.dataset.warped) return;
  h.dataset.warped = 1;
  if (reduced) return;
  const chars = $$(".ch", h), start = performance.now(), dur = 1200;
  const step = (now) => {
    const p = (now - start) / dur;
    chars.forEach((c, i) => {
      const local = p * (chars.length + 10) - i;
      c.textContent = local >= 0 && local < 8 ? rndGlyph() : c.dataset.c;
    });
    if (p < 1.15) { if (p < 1) emit("scramble"); requestAnimationFrame(step); }
    else { chars.forEach((c) => (c.textContent = c.dataset.c)); emit("scramble-done"); remeasure(); }
  };
  requestAnimationFrame(step);
  Sound.blip(600, 0.12, 0.03);
}
// a title may already be "in" if this module loaded late, so check once as well
const titleMO = new MutationObserver((ms) => ms.forEach((m) => titleIn(m.target)));
$$(".stagger").forEach((h) => { titleMO.observe(h, { attributes: true, attributeFilter: ["class"] }); titleIn(h); });

let warpLive = false;
function updateWarp() {
  if (reduced || (!mouse.active && !warpLive)) return;
  const R = 170;
  let live = false;
  for (const c of warpChars) {
    let target = 0, dx = 0, dy = 0;
    if (mouse.active) {
      dx = c.cx - scrollX - mouse.x; dy = c.cy - scrollY - mouse.y;
      if (Math.abs(dy) < R * 2) target = Math.exp(-((dx * dx + dy * dy) / (R * R)) * 1.6);
    }
    c.f = lerp(c.f, target, 0.12);
    if (c.f < 0.002) {
      if (c.f !== 0) { c.f = 0; c.el.style.transform = ""; c.el.style.filter = ""; c.el.style.willChange = ""; }
      continue;
    }
    live = true;
    if (!c.el.style.willChange) c.el.style.willChange = "transform";
    const f = c.f;
    c.el.style.transform = `translate(${(dx / R) * f * 26}px, ${(dy / R) * f * 8}px) scale(${1 + f * 0.85}, ${1 + f * 0.18}) skewX(${(dx / R) * f * -14}deg)`;
    c.el.style.filter = `blur(${f * 1.6}px) brightness(${1 + f * 0.6})`;
  }
  warpLive = live;
}

/* ---------- particle cloud ---------- */
let GL = { frame() {} };
threeReady.then((THREE) => { if (THREE) GL = createGL(THREE) || GL; });

function createGL(THREE) {
  const canvas = $("#gl");
  if (!canvas) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" }); }
  catch { return null; }
  const dpr = () => Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr());
  renderer.setSize(innerWidth, innerHeight);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7);

  const N = innerWidth < 700 ? 20000 : 45000;
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N);
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  for (let i = 0; i < N; i++) {
    const k = i * 3; rnd[i] = Math.random();
    if (i % 7 === 0) { pos[k] = (Math.random() - 0.5) * 18; pos[k + 1] = (Math.random() - 0.5) * 11; pos[k + 2] = (Math.random() - 0.5) * 8 - 1; continue; }
    let x = gauss() * 1.15, y = gauss() * 0.95, z = gauss() * 0.9;
    if (Math.random() < 0.3) { const t = Math.random() * 6; x = Math.cos(t) * t * 0.45 + gauss() * 0.25; y = (Math.random() - 0.3) * 3.5; z = Math.sin(t) * t * 0.3; }
    pos[k] = x + 0.4; pos[k + 1] = y - 0.3 + x * 0.25; pos[k + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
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
      uTime: { value: 0 }, uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseF: { value: 0 },
      uBreath: { value: 0 }, uBurst: { value: 0 },
      uPR: { value: dpr() }, uSize: { value: innerWidth < 700 ? 22 : 26 }, uFade: { value: 0 }, uScatter: { value: 1.5 },
    },
    vertexShader: /* glsl */ `
      ${NOISE}
      uniform float uTime, uPR, uSize, uScatter, uMouseF, uBreath, uBurst;
      uniform vec3 uMouse;
      attribute float aRnd;
      varying float vA; varying float vC;
      void main(){
        vec3 p = position;
        float t = uTime*0.12;
        vec3 q = p*0.55;
        vec3 n = vec3(snoise(q+vec3(t,0.,0.)), snoise(q+vec3(0.,t+11.,0.)), snoise(q+vec3(0.,0.,t+23.)));
        p += n*(0.22 + uScatter) * (0.6+aRnd*0.6);
        float br = uBreath*uBreath*(3.0-2.0*uBreath);
        p = mix(p, p*(0.22 + aRnd*0.12) + n*0.08*sin(uTime*9.0 + aRnd*40.0), br);
        p *= 1.0 + uBurst*uBurst*(0.4 + aRnd*1.4);
        vec3 d = p - uMouse;
        float f = smoothstep(1.3, 0.0, length(d.xy)) * uMouseF;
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
        float d = length(gl_PointCoord - 0.5);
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

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3(), inv = new THREE.Matrix4(), clock = new THREE.Clock();
  let fade = 0, mouseF = 0, dim = 1;
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr()); mat.uniforms.uPR.value = dpr(); renderer.setSize(innerWidth, innerHeight);
  });
  const cover = $(".cover");
  let coverH = cover?.offsetHeight || 1;
  addEventListener("resize", () => (coverH = cover?.offsetHeight || 1));
  return {
    frame() {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!reduced) mat.uniforms.uTime.value = clock.elapsedTime;
      fade = lerp(fade, 1, 0.025);
      mat.uniforms.uScatter.value = lerp(mat.uniforms.uScatter.value, 0, 0.015);
      // bright over the cover, faint dust behind the reading column
      const past = cover ? clamp(scrollY / (coverH * 0.8), 0, 1) : 1;
      const wide = innerWidth / innerHeight > 1.1;
      dim = lerp(dim, lerp(1, wide ? 0.22 : 0.3, past) + breath.v * 0.5, 0.06);
      mat.uniforms.uFade.value = fade * dim;
      group.position.x = lerp(group.position.x, wide ? lerp(1.9, 3.2, past) : 0, 0.05);
      group.position.y = lerp(group.position.y, lerp(0.3, 0, past), 0.05);
      if (!reduced) group.rotation.y += dt * 0.05;
      const px = reduced ? 0 : mouse.nx * 0.35, py = reduced ? 0 : mouse.ny * 0.25;
      camera.position.x = lerp(camera.position.x, px, 0.04);
      camera.position.y = lerp(camera.position.y, py, 0.04);
      camera.lookAt(0, 0, 0);
      ray.setFromCamera({ x: mouse.nx, y: mouse.ny }, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        group.updateMatrixWorld(); inv.copy(points.matrixWorld).invert(); hit.applyMatrix4(inv);
        mat.uniforms.uMouse.value.lerp(hit, 0.2);
      }
      mouseF = lerp(mouseF, mouse.active && !reduced ? 1 - breath.v : 0, 0.05);
      mat.uniforms.uMouseF.value = mouseF;
      mat.uniforms.uBreath.value = reduced ? 0 : breath.v;
      mat.uniforms.uBurst.value = reduced ? 0 : breath.burst;
      renderer.render(scene, camera);
    },
  };
}

/* ---------- main loop ---------- */
let lastMx = mouse.x, lastMy = mouse.y, speed = 0, lastT = performance.now();
function loop(now = performance.now()) {
  const dtf = Math.min(4, (now - lastT) / 16.7); lastT = now;
  const sp = Math.hypot(mouse.x - lastMx, mouse.y - lastMy) / Math.max(dtf, 0.25);
  lastMx = mouse.x; lastMy = mouse.y;
  speed = lerp(speed, mouse.active ? sp : 0, 0.15);
  breath.v = clamp(breath.v + (breath.holding ? 0.012 : -0.05) * dtf, 0, 1);
  breath.burst = Math.max(0, breath.burst - 0.02 * dtf);
  Sound.modulate(mouse.x / innerWidth, mouse.y / innerHeight, speed, breath.v);
  if (mouse.active) {
    dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
    rx = lerp(rx, mouse.x, 0.18); ry = lerp(ry, mouse.y, 0.18);
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
  }
  updateWarp();
  if (!document.hidden) GL.frame();
  requestAnimationFrame(loop);
}
loop();
