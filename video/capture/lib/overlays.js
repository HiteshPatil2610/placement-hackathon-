// Injected into every page at capture time only (PRODUCTION.md §4). Never
// part of the app. Runs before the page's own scripts on each navigation.
//
// - hides the Next.js dev indicator and dev overlays
// - keeps the sidebar open and the theme light
// - smooth scrolling
// - a visible cursor dot (window.__cap.moveTo) and a click ripple (window.__cap.ripple)
(() => {
  try {
    localStorage.setItem("campushire.sidebar.collapsed", "0");
  } catch {}

  const css = `
    nextjs-portal, [data-nextjs-toast], [data-nextjs-dialog-overlay],
    #__next-build-watcher, #__next-prerender-indicator { display: none !important; }
    html { scroll-behavior: smooth !important; }
    #__cap-cursor {
      position: fixed; left: 0; top: 0; width: 22px; height: 22px; margin: -11px 0 0 -11px;
      border-radius: 50%; background: #C39A67; border: 3px solid #fff;
      box-shadow: 0 0 0 1.5px rgba(0, 23, 54, 0.55), 0 3px 10px rgba(0, 23, 54, 0.45); pointer-events: none; z-index: 2147483647;
      will-change: transform;
    }
    .__cap-ripple {
      position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%;
      border: 3px solid #C39A67; box-shadow: 0 0 0 1.5px rgba(255,255,255,0.8); pointer-events: none; z-index: 2147483646;
      animation: __cap-ripple 520ms ease-out forwards;
    }
    @keyframes __cap-ripple {
      from { transform: scale(0.6); opacity: 0.95; }
      to   { transform: scale(3.2); opacity: 0; }
    }`;

  const saved = (() => {
    try { return JSON.parse(sessionStorage.getItem("__cap.pos") || "null"); } catch { return null; }
  })();
  const pos = saved || { x: 960, y: 620 };

  function mount() {
    if (document.getElementById("__cap-style")) return;
    const style = document.createElement("style");
    style.id = "__cap-style";
    style.textContent = css;
    document.documentElement.appendChild(style);
    const dot = document.createElement("div");
    dot.id = "__cap-cursor";
    dot.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    document.documentElement.appendChild(dot);
  }

  function place(x, y) {
    pos.x = x; pos.y = y;
    const dot = document.getElementById("__cap-cursor");
    if (dot) dot.style.transform = `translate(${x}px, ${y}px)`;
    try { sessionStorage.setItem("__cap.pos", JSON.stringify(pos)); } catch {}
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // The app scrolls an inner container, not the window: find the scrollable
  // element under the middle of the screen.
  function scroller() {
    let el = document.elementFromPoint(1100, 540);
    while (el && el !== document.documentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 4) return el;
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  window.__cap = {
    scrollBy(dy) { scroller().scrollBy({ top: dy, behavior: "smooth" }); },
    pos: () => ({ ...pos }),
    // Animate the dot to (x, y) over `ms`; resolves when it arrives.
    moveTo(x, y, ms = 500) {
      mount();
      const from = { ...pos };
      return new Promise((resolve) => {
        const t0 = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms);
          const k = ease(t);
          place(from.x + (x - from.x) * k, from.y + (y - from.y) * k);
          if (t < 1) requestAnimationFrame(step); else resolve();
        };
        requestAnimationFrame(step);
      });
    },
    ripple(x = pos.x, y = pos.y) {
      mount();
      const r = document.createElement("div");
      r.className = "__cap-ripple";
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      document.documentElement.appendChild(r);
      setTimeout(() => r.remove(), 600);
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
