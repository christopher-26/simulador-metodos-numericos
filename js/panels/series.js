// Series de Fourier (fenómeno de Gibbs) y epiciclos: la DFT de un dibujo lo reconstruye con círculos que giran.
import { fourierCoefficients, fourierPartialSum, epicycleTerms } from '../numeric.js';
import { compile } from '../expr.js';
import { $, fmt, plot, C, kpi, setContext, debounce } from '../ui.js';

const WAVES = {
  cuadrada: { name: 'Onda cuadrada', f: (t) => (t >= 0 ? 1 : -1) },
  triangular: { name: 'Onda triangular', f: (t) => 1 - (2 * Math.abs(t)) / Math.PI },
  sierra: { name: 'Diente de sierra', f: (t) => t / Math.PI },
  pulso: { name: 'Pulso rectangular', f: (t) => (Math.abs(t) < Math.PI / 4 ? 1 : 0) },
  rectificada: { name: 'Seno rectificado (fuente de poder)', f: (t) => Math.abs(Math.sin(t)) },
};

/** Contorno de un engranaje, la forma de ejemplo para los epiciclos. */
export function gearPath(n = 256, teeth = 10) {
  return Array.from({ length: n }, (_, i) => {
    const th = (2 * Math.PI * i) / n;
    const r = 1 + 0.16 * Math.tanh(4 * Math.sin(teeth * th));
    const hole = 1;
    return [hole * r * Math.cos(th), -hole * r * Math.sin(th)];
  });
}

export function drawEpicycles(canvas, terms, { K, time, trail, colors }) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  let x = W / 2;
  let y = H / 2;
  const s = colors.scale;
  ctx.lineWidth = 1 * colors.dpr;
  for (let i = 0; i < K && i < terms.length; i++) {
    const t = terms[i];
    const r = t.amp * s;
    const ang = t.freq * time + t.phase;
    if (t.freq !== 0) {
      ctx.strokeStyle = colors.circle;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
    }
    const nx = x + r * Math.cos(ang);
    const ny = y + r * Math.sin(ang);
    if (t.freq !== 0) {
      ctx.strokeStyle = colors.arm;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
    }
    x = nx; y = ny;
  }
  trail.push([x, y]);
  if (trail.length > colors.maxTrail) trail.shift();
  ctx.strokeStyle = colors.trail;
  ctx.lineWidth = 2.5 * colors.dpr;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  trail.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.fillStyle = colors.trail;
  ctx.beginPath(); ctx.arc(x, y, 3.5 * colors.dpr, 0, 2 * Math.PI); ctx.fill();
}

export function initSeries(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Series de Fourier y epiciclos</h2>
      <p class="lede">Toda señal periódica es una suma de senos y cosenos. Mira cómo la suma parcial se acerca a la función al agregar armónicos, y cómo la transformada discreta reconstruye cualquier dibujo con círculos que giran.</p>
    </header>
    <section class="card">
      <div class="controls">
        <label class="field compact"><span>Función en [−π, π]</span><select data-wave>${Object.entries(WAVES).map(([k, w]) => `<option value="${k}">${w.name}</option>`).join('')}<option value="custom">Escribir f(t)</option></select></label>
        <label class="field compact grow" data-expr-wrap hidden><span>f(t), con t entre −π y π</span><input data-expr type="text" value="t^2" spellcheck="false"></label>
        <label class="field compact grow"><span>Armónicos N: <b data-n-v></b></span><input data-n type="range" min="1" max="60" value="5"></label>
      </div>
      <p class="sys-msg" data-msg role="status"></p>
      <div class="kpis" data-kpis></div>
    </section>
    <div class="split">
      <section class="card"><h3>Suma parcial S<sub>N</sub>(t)</h3><div class="plot" data-sum></div>
        <p class="hint">Cerca de los saltos la suma se pasa ~9 % sin importar cuántos armónicos uses: es el fenómeno de Gibbs.</p></section>
      <section class="card"><h3>Coeficientes aₙ y bₙ (calculados con Simpson)</h3><div class="plot" data-coef></div>
        <p class="hint">Los coeficientes se integran numéricamente con la regla de Simpson compuesta (Unidad 3).</p></section>
    </div>
    <section class="card epi">
      <div class="epi-text">
        <h3>Dibuja y Fourier lo vuelve a dibujar</h3>
        <p>Traza una figura con el dedo o el ratón dentro del recuadro. La DFT convierte el trazo en una lista de círculos (frecuencias), que giran encadenados y reproducen tu dibujo.</p>
        <label class="field"><span>Círculos usados: <b data-k-v></b></span><input data-k type="range" min="1" max="200" value="40"></label>
        <div class="row"><button class="btn ghost" type="button" data-gear>Ver ejemplo: engranaje</button><button class="btn ghost" type="button" data-clear>Borrar y dibujar</button></div>
        <p class="hint" data-epi-msg></p>
      </div>
      <canvas data-canvas width="640" height="460" aria-label="Lienzo para dibujar y ver los epiciclos"></canvas>
    </section>`;

  const el = (s) => $(s, root);
  let coefs = null;

  function currentF() {
    const w = el('[data-wave]').value;
    el('[data-expr-wrap]').hidden = w !== 'custom';
    if (w !== 'custom') return WAVES[w].f;
    const f = compile(el('[data-expr]').value, ['t', 'x']);
    return (t) => f({ t, x: t });
  }

  function run() {
    const msg = el('[data-msg]');
    msg.textContent = '';
    msg.classList.remove('bad');
    let f;
    try { f = currentF(); f(0.3); } catch (e) { msg.textContent = e.message; msg.classList.add('bad'); return; }
    const N = +el('[data-n]').value;
    el('[data-n-v]').textContent = N;
    coefs = fourierCoefficients(f, Math.PI, 60);
    const ts = Array.from({ length: 801 }, (_, i) => -Math.PI + (2 * Math.PI * i) / 800);
    const fv = ts.map(f);
    const sv = ts.map((t) => fourierPartialSum(coefs, N, t));
    const rms = Math.sqrt(fv.reduce((s, v, i) => s + (v - sv[i]) ** 2, 0) / fv.length);
    const over = Math.max(...sv) - Math.max(...fv);
    const range = Math.max(...fv) - Math.min(...fv) || 1;
    el('[data-kpis]').innerHTML = [
      kpi('a₀/2 (valor medio)', fmt(coefs.a[0] / 2, 4)),
      kpi('Error RMS de S_N', fmt(rms, 4), 'baja al agregar armónicos'),
      kpi('Sobrepaso máximo', `${fmt((over / range) * 100, 3)} %`, 'Gibbs ≈ 9 % en saltos'),
    ].join('');
    plot(el('[data-sum]'), [
      { x: ts, y: fv, name: 'f(t)', mode: 'lines', line: { color: '#9FB0C8', width: 3 } },
      { x: ts, y: sv, name: `S${N}(t)`, mode: 'lines', line: { color: C.cobalt, width: 2 } },
    ], { xaxis: { title: 't', tickvals: [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI], ticktext: ['−π', '−π/2', '0', 'π/2', 'π'] }, yaxis: { title: '' } });
    const ns = Array.from({ length: N }, (_, i) => i + 1);
    plot(el('[data-coef]'), [
      { x: ns, y: ns.map((n) => coefs.a[n]), type: 'bar', name: 'aₙ (cosenos)', marker: { color: C.teal } },
      { x: ns, y: ns.map((n) => coefs.b[n]), type: 'bar', name: 'bₙ (senos)', marker: { color: C.pivot } },
    ], { barmode: 'group', xaxis: { title: 'n' } });
    setContext('series', `Serie de Fourier de ${el('[data-wave]').selectedOptions[0].text} con N=${N}: a0/2=${fmt(coefs.a[0] / 2, 4)}, error RMS=${fmt(rms, 4)}, sobrepaso=${fmt((over / range) * 100, 3)} %.`);
  }

  // ---- epiciclos ----
  const canvas = el('[data-canvas]');
  const ctx = canvas.getContext('2d');
  let terms = [];
  let trail = [];
  let drawing = false;
  let userPts = [];
  let time = 0;
  let raf = null;
  let scale = 1;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  function sizeCanvas() {
    const w = canvas.clientWidth || 640;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(w * 0.72 * dpr);
  }

  function setPath(pts) {
    // re-muestrea por longitud de arco para que la DFT vea puntos equiespaciados
    const seg = [0];
    for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = seg[seg.length - 1] + Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
    const M = 256;
    const res = [];
    let j = 0;
    const closed = pts.concat([pts[0]]);
    const segC = seg.concat([total]);
    for (let i = 0; i < M; i++) {
      const s = (i / M) * total;
      while (j < segC.length - 2 && segC[j + 1] < s) j++;
      const u = (s - segC[j]) / (segC[j + 1] - segC[j] || 1);
      res.push([closed[j][0] + u * (closed[j + 1][0] - closed[j][0]), closed[j][1] + u * (closed[j + 1][1] - closed[j][1])]);
    }
    const cx = res.reduce((s, p) => s + p[0], 0) / M;
    const cy = res.reduce((s, p) => s + p[1], 0) / M;
    const R = Math.max(...res.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) || 1;
    terms = epicycleTerms(res.map((p) => [(p[0] - cx) / R, (p[1] - cy) / R]));
    scale = Math.min(canvas.width, canvas.height) * 0.4;
    trail = [];
    time = 0;
    el('[data-k]').max = terms.length;
    el('[data-epi-msg]').textContent = `La DFT encontró ${terms.length} círculos. Con pocos se ve la forma general; con muchos aparecen los detalles.`;
  }

  function loop() {
    const K = +el('[data-k]').value;
    el('[data-k-v]').textContent = K;
    if (!drawing && terms.length) {
      drawEpicycles(canvas, terms, { K, time, trail, colors: { circle: 'rgba(42,79,214,.22)', arm: 'rgba(15,30,58,.55)', trail: C.pivot, scale, dpr, maxTrail: 256 } });
      time += (2 * Math.PI) / 256;
      if (time > 2 * Math.PI) { time -= 2 * Math.PI; }
    }
    raf = requestAnimationFrame(loop);
  }

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
  };
  canvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    userPts = [pos(e)];
    canvas.setPointerCapture(e.pointerId);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e);
    const q = userPts[userPts.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2) return;
    userPts.push(p);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
  });
  const end = () => {
    if (!drawing) return;
    drawing = false;
    if (userPts.length > 8) setPath(userPts.map(([x, y]) => [x, y]));
    else el('[data-epi-msg]').textContent = 'Traza una figura un poco más larga.';
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  el('[data-clear]').addEventListener('click', () => { terms = []; trail = []; ctx.clearRect(0, 0, canvas.width, canvas.height); el('[data-epi-msg]').textContent = 'Dibuja una figura cerrada dentro del recuadro.'; });
  el('[data-gear]').addEventListener('click', () => setPath(gearPath()));
  el('[data-k]').addEventListener('input', () => { trail = []; });

  el('[data-wave]').addEventListener('change', run);
  el('[data-expr]').addEventListener('change', run);
  el('[data-n]').addEventListener('input', debounce(run, 40));

  return {
    show() {
      sizeCanvas();
      if (!terms.length) setPath(gearPath());
      run();
      if (!raf) loop();
    },
    hide() { cancelAnimationFrame(raf); raf = null; },
  };
}
