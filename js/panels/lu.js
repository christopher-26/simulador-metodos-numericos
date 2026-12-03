// Factorización LU (PA = LU) con pivoteo parcial y reutilización para varios b.
import { lu, luSolve, matMul, permutationMatrix, normInf, parseNum, gauss } from '../numeric.js';
import { $, fmt, matrixHTML, vectorHTML, plot, C, getSystem, onSystem, mountSystemEditor, stepper, kpi, varNames, setContext, esc } from '../ui.js';

export function initLU(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Factorización LU</h2>
      <p class="lede">Se descompone una sola vez PA = LU y después cada sistema se resuelve con dos sustituciones baratas: Ly = Pb y Ux = y. Es lo que conviene cuando la misma matriz se usa con muchos vectores b.</p>
    </header>
    <section class="card" data-editor></section>
    <div class="split">
      <section class="card">
        <h3>Construcción de L y U</h3>
        <div data-stepper></div>
        <p class="step-text" data-text aria-live="polite"></p>
        <div class="mat-row" data-mats></div>
      </section>
      <section class="card">
        <h3>Sustituciones</h3>
        <div class="mat-row" data-subs></div>
        <div class="kpis" data-kpis></div>
      </section>
    </div>
    <section class="card">
      <h3>¿Cuándo gana LU frente a Gauss?</h3>
      <p class="hint">Resuelve con la misma A varios vectores b (por ejemplo, distintas cargas en una estructura o distintas demandas en una economía). Escribe un b por línea.</p>
      <div class="two">
        <div>
          <textarea data-bs rows="4" spellcheck="false" aria-label="Vectores b, uno por línea"></textarea>
          <div class="row-end"><span class="hint" data-bs-msg></span><button class="btn" type="button" data-solve-many>Resolver todos con la misma LU</button></div>
          <div data-many></div>
        </div>
        <div class="plot" data-cost></div>
      </div>
    </section>`;
  mountSystemEditor($('[data-editor]', root));
  let stepCtl = null;
  let fact = null;

  function run() {
    const { A, b, vars } = getSystem();
    const n = A.length;
    const names = varNames(n, vars);
    fact = lu(A);
    stepCtl?.stop();
    stepCtl = stepper($('[data-stepper]', root), fact.steps, (s) => {
      $('[data-text]', root).textContent = s.text;
      const cellsL = {};
      const cellsU = {};
      if (s.k >= 0) {
        for (let i = s.k + 1; i < n; i++) { cellsL[`${i},${s.k}`] = 'hl-pivot'; cellsU[`${i},${s.k}`] = 'hl-zero'; }
        cellsU[`${s.k},${s.k}`] = 'hl-src';
      }
      $('[data-mats]', root).innerHTML =
        matrixHTML(permutationMatrix(s.P), { label: 'P', decimals: 0 }) +
        matrixHTML(s.L, { label: 'L', cells: cellsL }) +
        matrixHTML(s.U, { label: 'U', cells: cellsU });
    });
    if (!fact.ok) {
      $('[data-subs]', root).innerHTML = `<p class="alert bad">${fact.error}</p>`;
      $('[data-kpis]', root).innerHTML = '';
      setContext('lu', `LU falló: ${fact.error}`);
      return;
    }
    const sol = luSolve(fact, b);
    $('[data-subs]', root).innerHTML =
      vectorHTML(sol.pb, { label: 'Pb' }) +
      vectorHTML(sol.y, { label: 'y (Ly = Pb, hacia adelante)' }) +
      vectorHTML(sol.x, { label: 'x (Ux = y, hacia atrás)', vars: names, decimals: 6 });
    const PA = matMul(permutationMatrix(fact.P), A);
    const LU = matMul(fact.L, fact.U);
    const err = normInf(PA.map((r, i) => r.map((v, j) => v - LU[i][j])));
    $('[data-kpis]', root).innerHTML = [
      kpi('det(A) = ±∏ uᵢᵢ', fmt(fact.det, 5), `${fact.swaps} intercambio(s) de fila`),
      kpi('‖PA − LU‖∞', fmt(err, 3), 'verificación de la factorización', err < 1e-9 ? 'good' : 'warn'),
    ].join('');
    const bs = $('[data-bs]', root);
    if (!bs.dataset.touched) bs.value = [b, b.map((v) => +(v * 2).toFixed(4)), b.map((_, i) => (i === 0 ? 1 : 0))].map((v) => v.join(' ')).join('\n');
    drawCost(n);
    setContext('lu', `LU en ${n}×${n}: det = ${fmt(fact.det, 5)}, x = [${sol.x.map((v) => fmt(v, 5)).join(', ')}], L y U calculadas con ${fact.swaps} intercambios.`);
  }

  function drawCost(n) {
    const ks = Array.from({ length: 20 }, (_, i) => i + 1);
    const g = ks.map((k) => k * ((2 * n ** 3) / 3 + n * n));
    const l = ks.map((k) => (2 * n ** 3) / 3 + k * 2 * n * n);
    plot($('[data-cost]', root), [
      { x: ks, y: g, name: 'Gauss repetido', mode: 'lines+markers', line: { color: C.pivot } },
      { x: ks, y: l, name: 'LU una vez + sustituciones', mode: 'lines+markers', line: { color: C.teal } },
    ], { title: { text: `Operaciones para n = ${n}`, font: { size: 13 } }, xaxis: { title: 'cantidad de vectores b' }, yaxis: { title: 'operaciones' } });
  }

  $('[data-bs]', root).addEventListener('input', (e) => { e.target.dataset.touched = '1'; });
  $('[data-solve-many]', root).addEventListener('click', () => {
    const { A, vars } = getSystem();
    const n = A.length;
    const names = varNames(n, vars);
    const msg = $('[data-bs-msg]', root);
    if (!fact?.ok) { msg.textContent = 'Primero la matriz debe tener factorización LU.'; return; }
    const lines = $('[data-bs]', root).value.split('\n').map((l) => l.trim()).filter(Boolean);
    const rows = [];
    for (const [i, line] of lines.entries()) {
      const v = line.split(/[\s,;]+/).map(parseNum);
      if (v.length !== n || v.some((a) => !Number.isFinite(a))) { msg.textContent = `Línea ${i + 1}: se esperaban ${n} números.`; return; }
      const t0 = performance.now();
      const x = luSolve(fact, v).x;
      const t1 = performance.now();
      gauss(A, v);
      const t2 = performance.now();
      rows.push({ v, x, tl: t1 - t0, tg: t2 - t1 });
    }
    msg.textContent = `${rows.length} sistemas resueltos reutilizando la misma factorización.`;
    $('[data-many]', root).innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>b</th>${names.map((v) => `<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td>[${r.v.map((a) => fmt(a, 3)).join(', ')}]</td>${r.x.map((a) => `<td>${fmt(a, 5)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  });

  onSystem(() => { if (!root.hidden) run(); });
  return { show: run };
}
