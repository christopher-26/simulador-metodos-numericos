// Enrutador del simulador: cada módulo se inicializa la primera vez que se abre.
import { $, $$, C } from './ui.js';
import { initGauss } from './panels/gauss.js';
import { initLU } from './panels/lu.js';
import { initCond } from './panels/cond.js';
import { initIter } from './panels/iter.js';
import { initFourier } from './panels/fourier.js';
import { initSeries, gearPath, drawEpicycles } from './panels/series.js';
import { initMic } from './panels/mic.js';
import { initCasos } from './panels/casos.js';
import { initTutor } from './panels/tutor.js';
import { epicycleTerms } from './numeric.js';

const INITS = {
  gauss: initGauss, lu: initLU, cond: initCond, iter: initIter,
  fourier: initFourier, series: initSeries, mic: initMic,
  casos: (root) => initCasos(root, { goTo }), tutor: initTutor,
};
const panels = {};
let current = null;

function goTo(id) {
  if (location.hash !== `#${id}`) location.hash = id; else show(id);
}

function show(id) {
  if (!$(`#p-${id}`)) id = 'inicio';
  if (current && panels[current]?.hide) panels[current].hide();
  $$('.panel').forEach((p) => { p.hidden = p.id !== `p-${id}`; });
  $$('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $(`[data-nav="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  current = id;
  if (id === 'inicio') { hero.start(); } else { hero.stop(); }
  if (INITS[id]) {
    try {
      if (!panels[id]) panels[id] = INITS[id]($(`#p-${id}`));
      panels[id].show?.();
    } catch (err) {
      console.error(err);
      $(`#p-${id}`).insertAdjacentHTML('afterbegin', `<p class="alert bad">Este módulo tuvo un error: ${err.message}</p>`);
    }
  }
  window.scrollTo(0, 0);
}

// ---------- animación de la portada: un engranaje dibujado por epiciclos ----------
const hero = (() => {
  const canvas = $('#hero-canvas');
  let raf = null;
  let time = 0;
  let trail = [];
  let terms = null;
  let K = 1;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
  }
  function frame() {
    const scale = Math.min(canvas.width, canvas.height) * 0.36;
    drawEpicycles(canvas, terms, { K, time, trail, colors: { circle: 'rgba(255,255,255,.18)', arm: 'rgba(255,255,255,.55)', trail: '#FFB4CF', scale, dpr, maxTrail: 256 } });
    time += (2 * Math.PI) / 256;
    if (time >= 2 * Math.PI) { time -= 2 * Math.PI; K = K >= 60 ? 6 : Math.min(60, Math.round(K * 1.8) + 1); $('#hero-k').textContent = K; }
    raf = requestAnimationFrame(frame);
  }
  return {
    start() {
      if (raf || !canvas) return;
      size();
      terms = terms || epicycleTerms(gearPath(256, 10));
      if (reduce) { K = 60; trail = []; for (let i = 0; i < 256; i++) { drawEpicycles(canvas, terms, { K, time: (2 * Math.PI * i) / 256, trail, colors: { circle: 'rgba(0,0,0,0)', arm: 'rgba(0,0,0,0)', trail: '#FFB4CF', scale: Math.min(canvas.width, canvas.height) * 0.36, dpr, maxTrail: 300 } }); } $('#hero-k').textContent = K; return; }
      K = 6;
      $('#hero-k').textContent = K;
      frame();
    },
    stop() { cancelAnimationFrame(raf); raf = null; },
    resize() { if (raf) { size(); trail = []; } },
  };
})();

window.addEventListener('hashchange', () => show(location.hash.slice(1)));
window.addEventListener('resize', () => hero.resize());
document.documentElement.style.setProperty('--pivot', C.pivot);
show(location.hash.slice(1) || 'inicio');
