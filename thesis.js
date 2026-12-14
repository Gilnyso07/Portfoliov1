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
