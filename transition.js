/*
  Page transitions between index.html and smishing.html, modelled on niceunderground:
  leaving: a dark panel wipes up from the bottom (slow–fast–slow), then we navigate.
  arriving: the new page starts covered and the panel retracts upward to reveal it.
  A glowing line rides the panel's moving edge.
  Load this in <head> (no defer) so a page arriving mid-transition never flashes.
*/
(() => {
  const KEY = "pt-arrive";
  const EASE = "cubic-bezier(.83,0,.17,1)"; // expo in-out
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  let arriving = false;
  try { arriving = sessionStorage.getItem(KEY) === "1"; sessionStorage.removeItem(KEY); } catch {}
  if (arriving) root.classList.add("pt-arriving");
  root.dataset.pt = arriving ? "arrive" : "load";

  const css = `
  html.pt-arriving::after { content: ""; position: fixed; inset: 0; z-index: 3000; background: #090b0e; }
  .pt-curtain { position: fixed; inset: 0; z-index: 3000; background: #090b0e; pointer-events: none;
    clip-path: inset(100% 0 0 0); display: grid; place-items: center; }
  .pt-curtain.on { pointer-events: auto; }
  .pt-lbl { display: flex; flex-direction: column; align-items: center; gap: 14px;
    font: 400 10px/1 "JetBrains Mono", ui-monospace, monospace; letter-spacing: .16em; text-transform: uppercase; color: #8b95a1; }
  .pt-lbl b { font-weight: 400; color: #e8eef4; }
  .pt-bar { width: 140px; height: 1px; background: rgba(255,255,255,.14); overflow: hidden; }
  .pt-bar i { display: block; height: 100%; background: #8fd0ff; transform-origin: left; transform: scaleX(0); }
  .pt-edge { position: fixed; left: 0; right: 0; top: 100%; height: 1px; z-index: 3001; pointer-events: none; opacity: 0;
    background: #8fd0ff; box-shadow: 0 0 14px 1px rgba(143,208,255,.8), 0 0 40px rgba(143,208,255,.35); }`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  let curtain, edge, lbl, bar;
  function build() {
    if (curtain) return;
    curtain = document.createElement("div");
    curtain.className = "pt-curtain";
    curtain.setAttribute("aria-hidden", "true");
    curtain.innerHTML = '<div class="pt-lbl"><span>loading</span><b></b><div class="pt-bar"><i></i></div></div>';
    lbl = curtain.querySelector("b");
    bar = curtain.querySelector(".pt-bar i");
    edge = document.createElement("div");
    edge.className = "pt-edge";
    document.body.append(curtain, edge);
  }

  const nameFor = (url) => (/smishing/.test(url.pathname) ? "~/projects/smishing-detection" : "~/ahmadas.dev" + (url.hash ? "/" + url.hash.slice(1) : ""));

  function reveal() {
    build();
    const done = () => {
      curtain.style.clipPath = "inset(0 0 100% 0)";
      curtain.classList.remove("on");
      edge.style.opacity = 0;
      root.classList.remove("pt-arriving");
      dispatchEvent(new CustomEvent("pt:revealed", { detail: { arrived: arriving } }));
    };
    if (!arriving || reduced) {
      root.classList.remove("pt-arriving");
      if (arriving) dispatchEvent(new CustomEvent("pt:revealing")); // pages wait for this before revealing
      done(); return;
    }
    curtain.style.clipPath = "inset(0 0 0 0)";
    curtain.classList.add("on");
    lbl.textContent = nameFor(location);
    bar.style.transform = "scaleX(1)";
    root.classList.remove("pt-arriving");
    const D = 1050, delay = 180;
    // tell the page now so its own entrance can overlap the wipe
    setTimeout(() => dispatchEvent(new CustomEvent("pt:revealing")), delay + D * 0.35);
    curtain.animate([{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: D, delay, easing: EASE, fill: "forwards" });
    edge.style.opacity = 1;
    const a = edge.animate([{ top: "100%" }, { top: "0%" }], { duration: D, delay, easing: EASE, fill: "forwards" });
    a.onfinish = () => { curtain.getAnimations().forEach((x) => x.cancel()); done(); };
  }

  let leaving = false;
  function leave(url) {
    if (leaving) return;
    leaving = true;
    build();
    const go = () => {
      try { sessionStorage.setItem(KEY, "1"); } catch {}
      location.href = url.href;
    };
    if (reduced) { go(); return; }
    dispatchEvent(new CustomEvent("pt:leaving", { detail: { href: url.href } }));
    curtain.getAnimations().forEach((x) => x.cancel());
    curtain.classList.add("on");
    lbl.textContent = nameFor(url);
    bar.style.transform = "scaleX(0)";
    const D = 900;
    curtain.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)" }], { duration: D, easing: EASE, fill: "forwards" });
    bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: D + 150, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" });
    edge.style.opacity = 1;
    const a = edge.animate([{ top: "100%" }, { top: "0%" }], { duration: D, easing: EASE, fill: "forwards" });
    a.onfinish = () => setTimeout(go, 120);
  }
  window.pageTransition = { leave: (href) => leave(new URL(href, location.href)) };

  // intercept clicks on links to the other page of the site
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.matches(".zoom, [data-no-transition]")) return;
    const url = new URL(a.getAttribute("href"), location.href);
    if (url.origin !== location.origin) return;
    // only pages get the wipe; links to images or other files are left to the page (e.g. the figure preview)
    if (!/(\/|\.html?)$/i.test(url.pathname)) return;
    const samePage = url.pathname.replace(/index\.html$/, "") === location.pathname.replace(/index\.html$/, "");
    if (samePage) return; // in-page anchors scroll as usual
    e.preventDefault();
    leave(url);
  });

  // coming back through the browser's back/forward cache: drop the cover
  addEventListener("pageshow", (e) => {
    if (!e.persisted || !curtain) return;
    leaving = false;
    curtain.getAnimations().forEach((x) => x.cancel());
    edge.getAnimations().forEach((x) => x.cancel());
    curtain.style.clipPath = "inset(100% 0 0 0)";
    curtain.classList.remove("on");
    edge.style.opacity = 0;
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", reveal, { once: true });
  else reveal();
})();
