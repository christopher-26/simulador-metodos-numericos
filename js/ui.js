// Componentes compartidos de la interfaz: formato, matrices, gráficos, editor del sistema y reproductor de pasos.
import { fmt, parseNum, parseMatrixText, parseEquations, mulberry32 } from './numeric.js';

export { fmt };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const C = {
  ink: '#0F1E3A', muted: '#586883', line: '#D6DFEA', paper: '#F3F6FA',
  cobalt: '#2A4FD6', pivot: '#C0255F', teal: '#0B8A78', amber: '#B86E00', violet: '#6B3FC4', sky: '#3A9BDC',
};
export const SERIES = [C.cobalt, C.pivot, C.teal, C.amber, C.violet, C.sky];

// ---------- matrices en HTML ----------
export function matrixHTML(M, opts = {}) {
  const { aug = false, rows = {}, cells = {}, decimals = 4, label = '', vars } = opts;
  const n = M[0]?.length ?? 0;
  const body = M.map((r, i) => {
    const rc = rows[i] ? ` class="${rows[i]}"` : '';
    const tds = r.map((v, j) => {
      const cls = [];
      if (aug && j === n - 1) cls.push('aug');
      if (cells[`${i},${j}`]) cls.push(cells[`${i},${j}`]);
      return `<td${cls.length ? ` class="${cls.join(' ')}"` : ''}>${fmt(v, decimals)}</td>`;
    }).join('');
    return `<tr${rc}>${vars ? `<th>${esc(vars[i] ?? '')}</th>` : ''}${tds}</tr>`;
  }).join('');
  return `<figure class="mat-fig">${label ? `<figcaption>${label}</figcaption>` : ''}<div class="mat"><table>${body}</table></div></figure>`;
}

export const vectorHTML = (v, opts = {}) => matrixHTML(v.map((a) => [a]), opts);

// ---------- gráficos (Plotly) ----------
const baseLayout = () => ({
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  font: { family: 'IBM Plex Sans, system-ui, sans-serif', size: 12, color: C.ink },
  margin: { l: 52, r: 16, t: 28, b: 44 },
  xaxis: { gridcolor: C.line, zerolinecolor: '#9FB0C8', linecolor: C.line },
  yaxis: { gridcolor: C.line, zerolinecolor: '#9FB0C8', linecolor: C.line },
  legend: { orientation: 'h', y: -0.2, x: 0 },
  hoverlabel: { font: { family: 'JetBrains Mono, monospace' } },
});

function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? merge(a[k], v) : v;
  }
  return out;
}

export function plot(el, traces, layout = {}, config = {}) {
  if (!window.Plotly) { el.innerHTML = '<p class="note">No se pudo cargar la librería de gráficos. Revisa tu conexión.</p>'; return; }
  window.Plotly.react(el, traces, merge(baseLayout(), layout), {
    responsive: true, displaylogo: false, locale: 'es',
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines'],
    ...config,
  });
}

export const scene3d = (extra = {}) => merge({
  xaxis: { title: 'x', gridcolor: C.line, backgroundcolor: '#FBFCFE', showbackground: true },
  yaxis: { title: 'y', gridcolor: C.line, backgroundcolor: '#FBFCFE', showbackground: true },
  zaxis: { title: 'z', gridcolor: C.line, backgroundcolor: '#F6F8FC', showbackground: true },
  camera: { eye: { x: 1.5, y: 1.4, z: 0.9 } },
  aspectmode: 'cube',
}, extra);

// ---------- sistema compartido entre módulos ----------
export const PRESETS = [
  { id: 'chapra', name: 'Ejemplo 3×3 de clase (Chapra)', A: [[3, -0.1, -0.2], [0.1, 7, -0.3], [0.3, -0.2, 10]], b: [7.85, -19.3, 71.4] },
  { id: 'simple2', name: '2×2 sencillo (rectas)', A: [[4, 1], [2, 3]], b: [9, 13] },
  { id: 'malla', name: 'Circuito de 3 mallas (Kirchhoff)', A: [[15, -5, 0], [-5, 20, -10], [0, -10, 25]], b: [24, 0, -12], vars: ['I1', 'I2', 'I3'] },
  { id: 'leontief', name: 'Economía de 3 sectores (Leontief)', A: [[0.8, -0.3, -0.1], [-0.1, 0.9, -0.3], [-0.2, -0.2, 0.9]], b: [100, 200, 150], vars: ['Agro', 'Industria', 'Servicios'] },
  { id: 'burden4', name: '4×4 diagonal dominante', A: [[10, -1, 2, 0], [-1, 11, -1, 3], [2, -1, 10, -1], [0, 3, -1, 8]], b: [6, 25, -11, 15] },
  { id: 'pivote0', name: 'Pivote cero (requiere pivoteo)', A: [[0, 2, 1], [1, 1, 1], [2, 1, 0]], b: [3, 3, 3] },
  { id: 'hilbert', name: 'Mal condicionada (Hilbert 4×4)', A: Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => +(1 / (i + j + 1)).toFixed(6))), b: [2.083333, 1.283333, 0.95, 0.759524] },
  { id: 'casiparalelas', name: 'Rectas casi paralelas', A: [[1, 1], [1, 1.001]], b: [2, 2.001] },
  { id: 'gsdiverge', name: 'Jacobi converge y Gauss-Seidel no', A: [[1, 2, -2], [1, 1, 1], [2, 2, 1]], b: [7, 2, 5] },
  { id: 'nodominante', name: 'Sin dominancia (reordenable)', A: [[1, 5, 1], [6, 1, 2], [1, 1, 4]], b: [7, 9, 6] },
];

const store = (() => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('u4-system')); } catch { /* sin almacenamiento */ }
  const p = PRESETS[0];
  return { A: saved?.A ?? p.A, b: saved?.b ?? p.b, vars: saved?.vars ?? null, name: saved?.name ?? p.name, listeners: new Set() };
})();

export const getSystem = () => ({ A: store.A.map((r) => r.slice()), b: store.b.slice(), vars: store.vars, name: store.name });
export const varNames = (n, vars) => vars && vars.length === n ? vars : Array.from({ length: n }, (_, i) => `x${i + 1}`);

export function setSystem(A, b, { vars = null, name = 'Sistema personalizado', source = null } = {}) {
  store.A = A.map((r) => r.slice());
  store.b = b.slice();
  store.vars = vars;
  store.name = name;
  try { localStorage.setItem('u4-system', JSON.stringify({ A, b, vars, name })); } catch { /* ignorar */ }
  store.listeners.forEach((fn) => fn(source));
}
export const onSystem = (fn) => { store.listeners.add(fn); return () => store.listeners.delete(fn); };

export function randomSystem(n, dominant = true, seed = Date.now()) {
  const rnd = mulberry32(seed);
  const xs = Array.from({ length: n }, () => Math.round(rnd() * 10 - 5));
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Math.round(rnd() * 8 - 4))));
  A.forEach((r, i) => {
    const off = r.reduce((s, a) => s + Math.abs(a), 0);
    r[i] = dominant ? off + 1 + Math.round(rnd() * 4) : Math.round(rnd() * 8 - 4) || 1;
  });
  const b = A.map((r) => r.reduce((s, a, j) => s + a * xs[j], 0));
  return { A, b };
}

/** Editor del sistema Ax = b con tres modos: tabla, ecuaciones y texto. */
export function mountSystemEditor(root, { maxN = 10 } = {}) {
  const id = Math.random().toString(36).slice(2);
  let mode = 'tabla';
  root.classList.add('sys-editor');
  root.innerHTML = `
    <div class="sys-head">
      <div class="sys-title"><span class="sys-name"></span></div>
      <div class="sys-tools">
        <label class="field compact"><span>Ejemplo</span>
          <select class="sys-preset"><option value="">Elegir…</option>${PRESETS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
        </label>
        <label class="field compact"><span>Tamaño n</span>
          <select class="sys-n">${Array.from({ length: maxN - 1 }, (_, i) => `<option>${i + 2}</option>`).join('')}</select>
        </label>
        <button class="btn ghost sys-random" type="button" title="Genera un sistema con solución entera">Aleatorio</button>
      </div>
    </div>
    <div class="seg" role="tablist">
      <button type="button" role="tab" data-mode="tabla" aria-selected="true">Tabla</button>
      <button type="button" role="tab" data-mode="ecuaciones" aria-selected="false">Ecuaciones</button>
      <button type="button" role="tab" data-mode="texto" aria-selected="false">Texto</button>
    </div>
    <div class="sys-body"></div>
    <p class="sys-msg" role="status"></p>`;
  const body = $('.sys-body', root);
  const msg = $('.sys-msg', root);
  const nSel = $('.sys-n', root);

  const say = (t, bad = false) => { msg.textContent = t; msg.classList.toggle('bad', bad); };

  function render() {
    const { A, b, vars, name } = getSystem();
    const n = A.length;
    $('.sys-name', root).textContent = name;
    nSel.value = String(n);
    $$('.seg [data-mode]', root).forEach((bt) => bt.setAttribute('aria-selected', String(bt.dataset.mode === mode)));
    const names = varNames(n, vars);
    if (mode === 'tabla') {
      body.innerHTML = `<div class="grid-in" style="--n:${n}">
        ${names.map((v) => `<span class="gh">${esc(v)}</span>`).join('')}<span class="gh gb">b</span>
        ${A.map((r, i) => r.map((a, j) => `<input inputmode="decimal" aria-label="a${i + 1}${j + 1}" data-i="${i}" data-j="${j}" value="${a}">`).join('') + `<input class="bcell" inputmode="decimal" aria-label="b${i + 1}" data-i="${i}" data-j="b" value="${b[i]}">`).join('')}
      </div>`;
    } else if (mode === 'ecuaciones') {
      const sym = (k) => (n <= 4 && !vars ? 'xyzw'[k] : names[k].replace(/\s+/g, '_'));
      const eqs = A.map((r, i) => r.map((a, j) => `${j === 0 ? (a < 0 ? '-' : '') : a < 0 ? ' - ' : ' + '}${Math.abs(a)}${sym(j)}`).join('') + ` = ${b[i]}`).join('\n');
      body.innerHTML = `<textarea rows="${Math.min(n + 1, 8)}" spellcheck="false" aria-label="Ecuaciones">${esc(eqs)}</textarea>
        <div class="row-end"><span class="hint">Una ecuación por línea. Ej.: 2x + 3y - z = 5</span><button class="btn apply" type="button">Usar ecuaciones</button></div>`;
    } else {
      const txt = A.map((r, i) => `${r.join(' ')} | ${b[i]}`).join('\n');
      body.innerHTML = `<textarea rows="${Math.min(n + 1, 8)}" spellcheck="false" aria-label="Matriz aumentada">${esc(txt)}</textarea>
        <div class="row-end"><span class="hint">Una fila por línea: coeficientes | b. También puedes pegar desde Excel.</span><button class="btn apply" type="button">Usar matriz</button></div>`;
    }
  }

  body.addEventListener('change', (e) => {
    const inp = e.target.closest('input');
    if (!inp) return;
    const v = parseNum(inp.value);
    if (!Number.isFinite(v)) { inp.classList.add('invalid'); say(`"${inp.value}" no es un número. Usa por ejemplo 2.5, -3 o 1/3.`, true); return; }
    inp.classList.remove('invalid');
    const { A, b, vars } = getSystem();
    if (inp.dataset.j === 'b') b[+inp.dataset.i] = v; else A[+inp.dataset.i][+inp.dataset.j] = v;
    say('');
    setSystem(A, b, { vars, name: 'Sistema personalizado', source: id });
    $('.sys-name', root).textContent = 'Sistema personalizado';
  });
  body.addEventListener('click', (e) => {
    if (!e.target.closest('.apply')) return;
    const text = $('textarea', body).value.replace(/\t/g, ' ');
    try {
      if (mode === 'ecuaciones') {
        const r = parseEquations(text);
        const generic = r.vars.every((v, i) => v === 'xyzw'[i]);
        setSystem(r.A, r.b, { vars: generic ? null : r.vars, name: 'Sistema escrito por ti' });
        say(`Sistema de ${r.A.length} ecuaciones leído correctamente.`);
      } else {
        const r = parseMatrixText(text);
        setSystem(r.A, r.b, { name: 'Matriz escrita por ti' });
        say(`Matriz ${r.A.length}×${r.A.length} leída correctamente.`);
      }
    } catch (err) { say(err.message, true); }
  });
  $$('.seg [data-mode]', root).forEach((bt) => bt.addEventListener('click', () => { mode = bt.dataset.mode; say(''); render(); }));
  $('.sys-preset', root).addEventListener('change', (e) => {
    const p = PRESETS.find((q) => q.id === e.target.value);
    if (p) setSystem(p.A, p.b, { vars: p.vars ?? null, name: p.name });
    e.target.value = '';
  });
  nSel.addEventListener('change', () => {
    const n = +nSel.value;
    const { A, b } = getSystem();
    const A2 = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => A[i]?.[j] ?? (i === j ? n + 1 : 1)));
    const b2 = Array.from({ length: n }, (_, i) => b[i] ?? i + 1);
    setSystem(A2, b2, { name: `Sistema ${n}×${n}` });
  });
  $('.sys-random', root).addEventListener('click', () => {
    const n = +nSel.value;
    const r = randomSystem(n, true);
    setSystem(r.A, r.b, { name: `Aleatorio ${n}×${n} (diagonal dominante)` });
  });
  onSystem((src) => { if (src !== id) render(); });
  render();
}

// ---------- reproductor de pasos ----------
export function stepper(root, steps, renderStep) {
  let idx = 0;
  let timer = null;
  root.innerHTML = `
    <div class="stepper">
      <button class="btn icon" data-a="first" type="button" aria-label="Primer paso">⏮</button>
      <button class="btn icon" data-a="prev" type="button" aria-label="Paso anterior">◀</button>
      <button class="btn icon play" data-a="play" type="button" aria-label="Reproducir">▶</button>
      <button class="btn icon" data-a="next" type="button" aria-label="Paso siguiente">▶︎|</button>
      <button class="btn icon" data-a="last" type="button" aria-label="Último paso">⏭</button>
      <input type="range" min="0" max="${steps.length - 1}" value="0" aria-label="Paso">
      <span class="step-count"></span>
    </div>`;
  const range = $('input', root);
  const count = $('.step-count', root);
  const playBtn = $('.play', root);
  const go = (i) => {
    idx = Math.max(0, Math.min(steps.length - 1, i));
    range.value = idx;
    count.textContent = `Paso ${idx + 1} de ${steps.length}`;
    renderStep(steps[idx], idx);
    if (idx === steps.length - 1) stop();
  };
  const stop = () => { clearInterval(timer); timer = null; playBtn.textContent = '▶'; playBtn.setAttribute('aria-label', 'Reproducir'); };
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'first') go(0);
    if (a === 'prev') go(idx - 1);
    if (a === 'next') go(idx + 1);
    if (a === 'last') go(steps.length - 1);
    if (a === 'play') {
      if (timer) { stop(); return; }
      if (idx === steps.length - 1) go(0);
      playBtn.textContent = '❚❚';
      playBtn.setAttribute('aria-label', 'Pausar');
      timer = setInterval(() => go(idx + 1), 1100);
    }
  });
  range.addEventListener('input', () => go(+range.value));
  go(0);
  return { go, stop, get index() { return idx; } };
}

// ---------- pequeñas utilidades de UI ----------
export function kpi(label, value, note = '', tone = '') {
  return `<div class="kpi ${tone}"><span class="kpi-v">${value}</span><span class="kpi-l">${label}</span>${note ? `<span class="kpi-n">${note}</span>` : ''}</div>`;
}

export function debounce(fn, ms = 120) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Registra un resumen del último resultado para el asistente y el tutor IA. */
const context = {};
export const setContext = (module, summary) => { delete context[module]; context[module] = { summary, at: Date.now() }; };
export const getContext = () => context;
