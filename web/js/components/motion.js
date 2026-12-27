import { formatNumber } from '../core/format.js';

// entrance motion runs on a page change or first load, never when live data refreshes
export let endTimer;

export const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');

export function animatePage() {
  const m = document.querySelector('main');
  if (reducedMotion.matches) return;
  m.classList.remove('anim');
  void m.offsetWidth;
  m.classList.add('anim');
  clearTimeout(endTimer);
  endTimer = setTimeout(() => m.classList.remove('anim'), 2200);
  const t0 = performance.now();
  const els = [...document.querySelectorAll('main section:not([hidden]) [data-n]')].map(e => [
    e,
    +e.dataset.n,
    e.dataset.s || '',
  ]);
  (function f(t) {
    const k = Math.min(1, Math.max(0, (t - t0) / 1000));
    const z = 1 - (1 - k) ** 4;
    for (const [e, n, s] of els) e.textContent = formatNumber(Math.round(n * z)) + s;
    if (k < 1) requestAnimationFrame(f);
  })(t0);
}
