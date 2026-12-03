// Condición numérica: cuánto se amplifica un error en b dentro de x.
import { conditionInfo, conditionLabel, gauss, mulberry32, vecNormInf } from '../numeric.js';
import { $, fmt, matrixHTML, plot, C, getSystem, onSystem, mountSystemEditor, kpi, setContext } from '../ui.js';

export function initCond(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Condición numérica</h2>
      <p class="lede">El número de condición κ(A) = ‖A‖·‖A⁻¹‖ dice cuántas veces se puede amplificar el error relativo de los datos en la solución. Regla práctica: se pierden unas log₁₀ κ cifras significativas.</p>
    </header>
    <section class="card" data-editor></section>
    <div class="split">
      <section class="card">
        <h3>Diagnóstico</h3>
        <div class="kpis" data-kpis></div>
        <div class="gauge" data-gauge aria-hidden="true"><div class="gauge-bar"><span class="gauge-mark"></span></div>
          <div class="gauge-scale"><span>1</span><span>10²</span><span>10⁵</span><span>10¹⁰</span><span>10¹⁶</span></div></div>
        <p class="alert" data-label></p>
        <div class="mat-row" data-inv></div>
      </section>
      <section class="card">
        <h3>Experimento: perturba b y mira qué pasa con x</h3>
        <label class="field"><span>Tamaño del error en b: <b data-eps-v></b></span>
          <input type="range" data-eps min="-8" max="-1" step="0.5" value="-4"></label>
        <div class="plot" data-scatter></div>
        <p class="hint">Cada punto es una perturbación aleatoria de b. La línea punteada es la cota teórica ‖δx‖/‖x‖ ≤ κ·‖δb‖/‖b‖: ningún punto la supera.</p>
      </section>
    </div>`;
  mountSystemEditor($('[data-editor]', root));
  const eps = $('[data-eps]', root);

  function run() {
    const { A, b } = getSystem();
    const n = A.length;
    const info = conditionInfo(A);
    if (info.singular) {
      $('[data-kpis]', root).innerHTML = '';
      $('[data-label]', root).className = 'alert bad';
      $('[data-label]', root).textContent = 'La matriz es singular: κ = ∞. No existe A⁻¹.';
      $('[data-inv]', root).innerHTML = '';
      setContext('cond', 'Matriz singular, κ infinito.');
      return;
    }
    const lab = conditionLabel(info.condInf);
    $('[data-kpis]', root).innerHTML = [
      kpi('κ∞(A)', fmt(info.condInf, 4), `‖A‖∞ = ${fmt(info.normA, 4)} · ‖A⁻¹‖∞ = ${fmt(info.normInv, 4)}`, lab.level),
      kpi('κ₂(A) = σmáx/σmín', fmt(info.cond2, 4), `σ = ${fmt(info.sMax, 4)} y ${fmt(info.sMin, 4)}`),
      kpi('Cifras que se pueden perder', fmt(Math.max(0, info.digitsLost), 2), 'de las ~16 que usa la computadora'),
    ].join('');
    const pos = Math.min(100, Math.max(0, (Math.log10(info.condInf) / 16) * 100));
    $('.gauge-mark', root).style.left = `${pos}%`;
    $('[data-label]', root).className = `alert ${lab.level}`;
    $('[data-label]', root).textContent = lab.text;
    $('[data-inv]', root).innerHTML = n <= 6 ? matrixHTML(info.inv, { label: 'A⁻¹', decimals: 4 }) : '<p class="hint">A⁻¹ se oculta para n &gt; 6.</p>';
    experiment(A, b, info.condInf);
    setContext('cond', `κ∞ = ${fmt(info.condInf, 4)}, κ₂ = ${fmt(info.cond2, 4)}; ${lab.text}`);
  }

  function experiment(A, b, kappa) {
    const e = 10 ** +eps.value;
    $('[data-eps-v]', root).textContent = `${fmt(e * 100, 3)} % de ‖b‖`;
    const base = gauss(A, b);
    if (!base.ok) return;
    const x = base.x;
    const nb = vecNormInf(b) || 1;
    const nx = vecNormInf(x) || 1;
    const rnd = mulberry32(11);
    const rb = [];
    const rx = [];
    for (let t = 0; t < 120; t++) {
      const scale = e * (0.2 + rnd() * 1.8);
      const db = b.map(() => (rnd() * 2 - 1));
      const m = vecNormInf(db) || 1;
      const bp = b.map((v, i) => v + (db[i] / m) * scale * nb);
      const xp = gauss(A, bp).x;
      if (!xp) continue;
      rb.push(vecNormInf(bp.map((v, i) => v - b[i])) / nb);
      rx.push(vecNormInf(xp.map((v, i) => v - x[i])) / nx);
    }
    const lo = Math.min(...rb) * 0.8;
    const hi = Math.max(...rb) * 1.2;
    plot($('[data-scatter]', root), [
      { x: rb, y: rx, mode: 'markers', name: 'experimentos', marker: { color: C.cobalt, size: 7, opacity: 0.7 } },
      { x: [lo, hi], y: [lo * kappa, hi * kappa], mode: 'lines', name: 'cota κ·‖δb‖/‖b‖', line: { color: C.pivot, dash: 'dash' } },
      { x: [lo, hi], y: [lo, hi], mode: 'lines', name: 'sin amplificación', line: { color: C.muted, dash: 'dot' } },
    ], { xaxis: { title: 'error relativo en b', type: 'log' }, yaxis: { title: 'error relativo en x', type: 'log' } });
  }

  eps.addEventListener('input', () => { const { A, b } = getSystem(); const i = conditionInfo(A); if (!i.singular) experiment(A, b, i.condInf); });
  onSystem(() => { if (!root.hidden) run(); });
  return { show: run };
}
