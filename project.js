const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const headingPaths = [
  [document.getElementById('heading-intro'), 62],
  [document.getElementById('heading-line-1'), 132],
  [document.getElementById('heading-line-2'), 192],
  [document.getElementById('heading-line-3'), 252]
];

let scrollFrame = null;

function updateHeading() {
  const progress = Math.min(window.scrollY / 250, 1);
  const curve = reducedMotion.matches ? 0 : 25 + progress * (2 - progress) * 50;
  headingPaths.forEach(([path, baseline]) => {
    path.setAttribute('d', `M 20 ${baseline + curve} Q 500 ${baseline - curve} 980 ${baseline + curve}`);
  });
  scrollFrame = null;
}

function requestHeadingUpdate() {
  if (scrollFrame === null) scrollFrame = requestAnimationFrame(updateHeading);
}

window.addEventListener('scroll', requestHeadingUpdate, { passive: true });
reducedMotion.addEventListener('change', requestHeadingUpdate);
requestHeadingUpdate();

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const sections = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -20% 0px' });

  document.documentElement.classList.add('motion-ready');
  sections.forEach((section) => observer.observe(section));
}

// Rotating titles + text slide-out
(() => {
  const textSections = document.querySelectorAll('.thesis-text');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function measureLabels() {
    textSections.forEach((section) => {
      const text = section.querySelector('h2 span');
      const body = section.querySelector('.thesis-text__body');
      if (text) section.style.setProperty('--label-w', `${text.offsetWidth}px`);
      if (body) section.style.setProperty('--body-h', `${body.offsetHeight}px`);
      section.style.setProperty('--sec-w', `${section.offsetWidth}px`);
    });
  }

  measureLabels();
  document.fonts?.ready.then(measureLabels);
  window.addEventListener('resize', measureLabels);

  if ('IntersectionObserver' in window && !reduce) {
    const textObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const section = entry.target;
        textObserver.unobserve(section);
        section.classList.add('is-shown');                                  // vertical title slides/fades in
        setTimeout(() => section.classList.add('is-open'), 250);            // text slides out from it
      });
    }, { threshold: 0.3, rootMargin: '0px 0px -10% 0px' });

    textSections.forEach((section) => textObserver.observe(section));
  }
})();

// Elastic highlight: the yellow highlight bends toward the cursor and sticks to it a bit
(() => {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canHover || reduce) return; // the plain CSS highlight stays as fallback

  // ---- tweak the feel here ----
  const RADIUS = 110;     // how far from the cursor the highlight reacts (px)
  const STICK = 0.55;     // vertical pull toward the cursor (0-1)
  const DRAG = 0.22;      // horizontal pull toward the cursor (0-1)
  const BULGE = 3;        // extra thickness near the cursor (px)
  const MAX_PULL = 14;    // maximum displacement (px)
  const STIFFNESS = 0.14; // spring strength: higher = snappier
  const DAMPING = 0.78;   // lower = more wobble, higher = more floaty
  const STEP = 6;         // point spacing along the edges (px)
  const MARGIN = 14;      // how close the cursor must be to engage (px)

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, max) => Math.max(-max, Math.min(max, v));

  function createElastic(h2) {
    const span = h2.querySelector('span');
    if (!span) return null;

    const color = getComputedStyle(span).backgroundColor;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'thesis-fx');
    svg.setAttribute('aria-hidden', 'true');
    h2.prepend(svg);
    h2.classList.add('has-fx');

    let lines = [];
    let mouse = null;
    let running = false;

    function measure() {
      const host = h2.getBoundingClientRect();
      svg.replaceChildren();
      lines = [...span.getClientRects()].map((r) => {
        const l = r.left - host.left, t = r.top - host.top, w = r.width, h = r.height;
        const n = Math.max(2, Math.round(w / STEP));
        const pts = [];
        for (let i = 0; i <= n; i++) pts.push(makePoint(l + (w * i) / n, t, t + h / 2, -1));
        for (let i = n; i >= 0; i--) pts.push(makePoint(l + (w * i) / n, t + h, t + h / 2, 1));
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('fill', color);
        svg.appendChild(path);
        const line = { l, t, w, h, pts, path };
        draw(line);
        return line;
      });
    }

    function makePoint(bx, by, cy, edge) {
      return { bx, by, cy, edge, dx: 0, dy: 0, vx: 0, vy: 0 };
    }

    function draw(line) {
      line.path.setAttribute(
        'd',
        'M' + line.pts.map((p) => `${(p.bx + p.dx).toFixed(2)} ${(p.by + p.dy).toFixed(2)}`).join('L') + 'Z'
      );
    }

    function tick() {
      let moving = false;
      lines.forEach((line) => {
        line.pts.forEach((p) => {
          let tx = 0, ty = 0;
          if (mouse) {
            const dx = mouse.x - p.bx, dy = mouse.y - p.by;
            const f = Math.exp(-(dx * dx + dy * dy) / (RADIUS * RADIUS));
            tx = clamp(dx * f * DRAG, MAX_PULL);
            ty = clamp((mouse.y - p.cy) * f * STICK + p.edge * f * BULGE, MAX_PULL);
          }
          p.vx = (p.vx + (tx - p.dx) * STIFFNESS) * DAMPING;
          p.vy = (p.vy + (ty - p.dy) * STIFFNESS) * DAMPING;
          p.dx += p.vx;
          p.dy += p.vy;
          if (Math.abs(p.vx) > 0.01 || Math.abs(p.vy) > 0.01 ||
              Math.abs(tx - p.dx) > 0.01 || Math.abs(ty - p.dy) > 0.01) moving = true;
        });
        draw(line);
      });
      if (moving || mouse) {
        requestAnimationFrame(tick);
      } else {
        running = false;
      }
    }

    function start() {
      if (!running) {
        running = true;
        requestAnimationFrame(tick);
      }
    }

    function pointer(x, y) {
      const host = h2.getBoundingClientRect();
      const margin = mouse ? MARGIN * 2 : MARGIN; // a bit of hysteresis so it doesn't flicker
      const lx = x - host.left, ly = y - host.top;
      const inside = lines.some((ln) =>
        lx >= ln.l - margin && lx <= ln.l + ln.w + margin &&
        ly >= ln.t - margin && ly <= ln.t + ln.h + margin);

      if (inside) {
        if (!mouse && !running) measure(); // fresh geometry when the effect begins
        mouse = { x: lx, y: ly };
        start();
      } else if (mouse) {
        mouse = null;
        start(); // lets the highlight spring back
      }
    }

    measure();
    document.fonts?.ready.then(() => { if (!running) measure(); });
    window.addEventListener('resize', () => { if (!running) measure(); });

    return { pointer, release: () => { if (mouse) { mouse = null; start(); } } };
  }

  const items = [...document.querySelectorAll('.thesis-block__headline')]
    .map(createElastic)
    .filter(Boolean);

  let last = null;
  document.addEventListener('pointermove', (e) => {
    last = { x: e.clientX, y: e.clientY };
    items.forEach((it) => it.pointer(last.x, last.y));
  }, { passive: true });

  window.addEventListener('scroll', () => {
    if (last) items.forEach((it) => it.pointer(last.x, last.y));
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => items.forEach((it) => it.release()));
})();