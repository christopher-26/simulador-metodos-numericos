// Métodos iterativos: Jacobi, Gauss-Seidel y SOR, con criterios de convergencia y recorrido 2D/3D.
import { iterate, iterationMatrix, spectralRadius, diagDominance, reorderForDominance, sorOptimalOmega, gauss, parseNum } from '../numeric.js';
import { $, $$, fmt, plot, scene3d, C, getSystem, setSystem, onSystem, mountSystemEditor, kpi, varNames, setContext, esc } from '../ui.js';

const METHODS = [
  { id: 'jacobi', name: 'Jacobi', color: C.pivot },
  { id: 'gs', name: 'Gauss-Seidel', color: C.cobalt },
  { id: 'sor', name: 'SOR', color: C.teal },
];

export function initIter(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Jacobi, Gauss-Seidel y SOR</h2>
      <p class="lede">Los métodos iterativos parten de un valor inicial y lo corrigen una y otra vez. Convergen si el radio espectral ρ(T) de su matriz de iteración es menor que 1; la dominancia diagonal estricta lo garantiza.</p>
    </header>
    <section class="card" data-editor></section>
    <section class="card">
      <div class="controls">
        <label class="field compact"><span>Tolerancia</span><select data-tol><option value="1e-3">10⁻³</option><option value="1e-6" selected>10⁻⁶</option><option value="1e-10">10⁻¹⁰</option></select></label>
        <label class="field compact"><span>Máx. iteraciones</span><input data-max type="number" min="5" max="2000" value="100"></label>
        <label class="field compact"><span>Valor inicial x⁰</span><input data-x0 type="text" value="0" title="Un número para todas las componentes o una lista separada por espacios"></label>
        <label class="field compact grow"><span>ω de SOR: <b data-w-v></b> <button type="button" class="link" data-w-opt>usar ω óptimo</button></span><input data-w type="range" min="0.1" max="1.95" step="0.01" value="1.25"></label>
      </div>
      <div class="kpis" data-kpis></div>
      <div data-diag></div>
    </section>
    <div class="split">
      <section class="card">
        <h3>Error en cada iteración</h3>
        <div class="plot" data-err></div>
        <p class="hint">Escala logarítmica: una recta descendente significa convergencia lineal, con pendiente ≈ log₁₀ ρ(T).</p>
      </section>
      <section class="card">
        <h3 data-path-title>Recorrido hacia la solución</h3>
        <div class="plot tall" data-path></div>
        <label class="field"><span>Mostrar hasta la iteración <b data-k-v></b></span><input type="range" data-k min="0" max="1" value="1"></label>
      </section>
    </div>
    <section class="card">
      <h3>Tabla de iteraciones</h3>
      <div class="seg" role="tablist" data-tab>${METHODS.map((m, i) => `<button type="button" role="tab" data-m="${m.id}" aria-selected="${i === 0}">${m.name}</button>`).join('')}</div>
      <div class="table-wrap" data-table></div>
    </section>`;
  mountSystemEditor($('[data-editor]', root));
  const w = $('[data-w]', root);
  let tableMethod = 'jacobi';
  let last = null;

  function read() {
    const { A, b, vars } = getSystem();
    const n = A.length;
    const tol = +$('[data-tol]', root).value;
    const maxIter = Math.min(2000, Math.max(5, +$('[data-max]', root).value || 100));
    const xs = $('[data-x0]', root).value.trim().split(/[\s,;]+/).map(parseNum);
    const x0 = xs.length === n && xs.every(Number.isFinite) ? xs : new Array(n).fill(Number.isFinite(xs[0]) ? xs[0] : 0);
    return { A, b, vars, n, tol, maxIter, x0, omega: +w.value };
  }

  function run() {
    const p = read();
    $('[data-w-v]', root).textContent = fmt(p.omega, 2);
    const dd = diagDominance(p.A);
    const exact = gauss(p.A, p.b);
    const res = {};
    const rho = {};
    for (const m of METHODS) {
      res[m.id] = iterate(p.A, p.b, { method: m.id, omega: p.omega, tol: p.tol, maxIter: p.maxIter, x0: p.x0 });
      rho[m.id] = res[m.id].ok ? spectralRadius(iterationMatrix(p.A, m.id, p.omega)) : NaN;
    }
    last = { p, res, rho, exact };
    const kp = $('[data-kpis]', root);
    if (!res.jacobi.ok) {
      kp.innerHTML = `<p class="alert bad">${res.jacobi.error}</p>`;
    } else {
      kp.innerHTML = METHODS.map((m) => {
        const r = res[m.id];
        const ok = rho[m.id] < 1;
        const status = r.converged ? `${r.iterations} iteraciones` : r.diverged ? 'diverge' : `no llegó en ${p.maxIter}`;
        const est = ok && rho[m.id] > 0 ? Math.ceil(Math.log(p.tol) / Math.log(rho[m.id])) : null;
        return kpi(`${m.name}${m.id === 'sor' ? ` (ω = ${fmt(p.omega, 2)})` : ''}`, status, `ρ(T) = ${fmt(rho[m.id], 4)}${est ? ` · estimado ≈ ${est}` : ''}`, r.converged ? 'good' : 'bad');
      }).join('');
    }
    const rows = dd.rows.map((r, i) => `<tr class="${r.strict ? '' : 'bad-row'}"><td>Fila ${i + 1}</td><td>${fmt(r.diag, 4)}</td><td>${fmt(r.off, 4)}</td><td>${r.strict ? 'Sí' : 'No'}</td></tr>`).join('');
    const reorder = !dd.strict ? reorderForDominance(p.A, p.b) : null;
    const optW = sorOptimalOmega(rho.jacobi);
    $('[data-diag]', root).innerHTML = `
      <details ${dd.strict ? '' : 'open'}><summary>Dominancia diagonal: ${dd.strict ? 'estricta en todas las filas (convergencia garantizada)' : 'no se cumple en todas las filas'}</summary>
        <div class="table-wrap"><table class="data"><thead><tr><th></th><th>|aᵢᵢ|</th><th>Σ|aᵢⱼ| (j ≠ i)</th><th>¿Domina?</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${reorder ? `<p>Si reordenas las filas como ${reorder.order.map((r) => `F${r + 1}`).join(', ')} la matriz sí queda diagonalmente dominante. <button class="btn small" type="button" data-reorder>Reordenar filas</button></p>` : ''}
        ${!dd.strict && !reorder ? '<p class="hint">No hay un orden de filas que la haga dominante. Aun así puede converger si ρ(T) &lt; 1: míralo arriba.</p>' : ''}
      </details>
      ${optW ? `<p class="hint">Para matrices tipo «tridiagonal / consistentemente ordenada», el ω óptimo de SOR es 2 / (1 + √(1 − ρ_J²)) ≈ <b>${fmt(optW, 3)}</b>.</p>` : ''}`;
    $('[data-reorder]', root)?.addEventListener('click', () => setSystem(reorder.A, reorder.b, { name: 'Sistema reordenado (dominante)' }));
    $('[data-w-opt]', root).disabled = !optW;
    $('[data-w-opt]', root).dataset.w = optW || '';

    plot($('[data-err]', root), METHODS.filter((m) => res[m.id].ok).map((m) => ({
      x: res[m.id].hist.slice(1).map((h) => h.k),
      y: res[m.id].hist.slice(1).map((h) => Math.max(h.err, 1e-17)),
      name: m.name, mode: 'lines+markers', line: { color: m.color, width: 2 }, marker: { size: 4 },
    })).concat([{ x: [0, Math.max(...METHODS.map((m) => res[m.id].hist?.length ?? 1))], y: [p.tol, p.tol], name: 'tolerancia', mode: 'lines', line: { color: C.muted, dash: 'dot' } }]),
    { xaxis: { title: 'iteración k' }, yaxis: { title: 'error relativo ‖xᵏ − xᵏ⁻¹‖∞ / ‖xᵏ‖∞', type: 'log', exponentformat: 'power' } });

    const kMax = Math.max(...METHODS.map((m) => (res[m.id].hist?.length ?? 1) - 1));
    const kr = $('[data-k]', root);
    kr.max = Math.max(1, kMax);
    kr.value = Math.min(kMax, 25);
    drawPath();
    drawTable();
    setContext('iter', `Iterativos en ${p.n}×${p.n} (tol ${p.tol}): ${METHODS.map((m) => `${m.name}: ${res[m.id].converged ? `${res[m.id].iterations} it.` : 'no converge'}, ρ=${fmt(rho[m.id], 3)}`).join('; ')}. Dominancia diagonal estricta: ${dd.strict ? 'sí' : 'no'}.`);
  }

  function drawPath() {
    if (!last) return;
    const { p, res, exact } = last;
    const k = +$('[data-k]', root).value;
    $('[data-k-v]', root).textContent = k;
    const el = $('[data-path]', root);
    const names = varNames(p.n, p.vars);
    const clip = (h) => h.slice(0, k + 1).filter((s) => s.x.every((v) => Math.abs(v) < 1e6));
    if (p.n === 2) {
      $('[data-path-title]', root).textContent = 'Recorrido en el plano';
      const sol = exact.ok ? exact.x : [0, 0];
      const pts = METHODS.flatMap((m) => (res[m.id].ok ? clip(res[m.id].hist).map((h) => h.x) : []));
      const xsAll = pts.map((q) => q[0]).concat(sol[0]);
      const ysAll = pts.map((q) => q[1]).concat(sol[1]);
      const pad = (a) => { const lo = Math.min(...a); const hi = Math.max(...a); const d = Math.max(1, (hi - lo) * 0.15); return [lo - d, hi + d]; };
      const xr = pad(xsAll);
      const yr = pad(ysAll);
      const lines = p.A.map((r, i) => (Math.abs(r[1]) > 1e-12
        ? { x: xr, y: xr.map((t) => (p.b[i] - r[0] * t) / r[1]), mode: 'lines', name: `Ecuación ${i + 1}`, line: { color: '#9FB0C8', width: 2 }, showlegend: false }
        : { x: [p.b[i] / r[0], p.b[i] / r[0]], y: yr, mode: 'lines', line: { color: '#9FB0C8' }, showlegend: false }));
      const traces = lines.concat(METHODS.filter((m) => res[m.id].ok).map((m) => {
        const h = clip(res[m.id].hist);
        return { x: h.map((s) => s.x[0]), y: h.map((s) => s.x[1]), name: m.name, mode: 'lines+markers', line: { color: m.color, width: 2 }, marker: { size: 6 } };
      }));
      traces.push({ x: [sol[0]], y: [sol[1]], mode: 'markers', name: 'Solución', marker: { size: 14, color: C.ink, symbol: 'x' } });
      plot(el, traces, { xaxis: { title: names[0], range: xr }, yaxis: { title: names[1], range: yr } });
    } else if (p.n === 3) {
      $('[data-path-title]', root).textContent = 'Recorrido en 3D (gíralo)';
      const sol = exact.ok ? exact.x : [0, 0, 0];
      const traces = METHODS.filter((m) => res[m.id].ok).map((m) => {
        const h = clip(res[m.id].hist);
        return { type: 'scatter3d', mode: 'lines+markers', name: m.name, x: h.map((s) => s.x[0]), y: h.map((s) => s.x[1]), z: h.map((s) => s.x[2]), line: { color: m.color, width: 5 }, marker: { size: 3, color: m.color } };
      });
      traces.push({ type: 'scatter3d', mode: 'markers', name: 'Solución', x: [sol[0]], y: [sol[1]], z: [sol[2]], marker: { size: 7, color: C.ink, symbol: 'diamond' } });
      plot(el, traces, { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d({ xaxis: { title: names[0] }, yaxis: { title: names[1] }, zaxis: { title: names[2] } }) });
    } else {
      $('[data-path-title]', root).textContent = 'Cada incógnita a lo largo de las iteraciones';
      const r = res.gs.ok ? res.gs : res.jacobi;
      const h = clip(r.hist);
      plot(el, names.map((v, i) => ({ x: h.map((s) => s.k), y: h.map((s) => s.x[i]), name: v, mode: 'lines' })), { xaxis: { title: 'iteración (Gauss-Seidel)' }, yaxis: { title: 'valor' } });
    }
  }

  function drawTable() {
    if (!last) return;
    const r = last.res[tableMethod];
    const names = varNames(last.p.n, last.p.vars);
    $$('[data-tab] [data-m]', root).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.m === tableMethod)));
    if (!r.ok) { $('[data-table]', root).innerHTML = `<p class="alert bad">${r.error}</p>`; return; }
    const h = r.hist.length > 40 ? [...r.hist.slice(0, 30), null, ...r.hist.slice(-5)] : r.hist;
    $('[data-table]', root).innerHTML = `<table class="data"><thead><tr><th>k</th>${names.map((v) => `<th>${esc(v)}</th>`).join('')}<th>error relativo</th><th>residuo</th></tr></thead><tbody>${h.map((s) => (s ? `<tr><td>${s.k}</td>${s.x.map((v) => `<td>${fmt(v, 6)}</td>`).join('')}<td>${s.err === null ? '—' : fmt(s.err, 3)}</td><td>${fmt(s.res, 3)}</td></tr>` : `<tr><td colspan="${names.length + 3}" class="gap">⋮</td></tr>`)).join('')}</tbody></table>`;
  }

  $$('[data-tab] [data-m]', root).forEach((b) => b.addEventListener('click', () => { tableMethod = b.dataset.m; drawTable(); }));
  ['[data-tol]', '[data-max]', '[data-x0]'].forEach((s) => $(s, root).addEventListener('change', run));
  w.addEventListener('input', () => { $('[data-w-v]', root).textContent = fmt(+w.value, 2); });
  w.addEventListener('change', run);
  $('[data-w-opt]', root).addEventListener('click', (e) => { if (e.target.dataset.w) { w.value = (+e.target.dataset.w).toFixed(2); run(); } });
  $('[data-k]', root).addEventListener('input', drawPath);
  onSystem(() => { if (!root.hidden) run(); });
  return { show: run };
}
