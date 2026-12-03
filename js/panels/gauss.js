// Eliminación de Gauss paso a paso + visualización geométrica (rectas en 2D, planos en 3D).
import { gauss, residual, vecNormInf } from '../numeric.js';
import { $, fmt, matrixHTML, vectorHTML, plot, scene3d, C, SERIES, getSystem, onSystem, mountSystemEditor, stepper, kpi, varNames, setContext } from '../ui.js';

export function initGauss(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Eliminación de Gauss</h2>
      <p class="lede">Convierte el sistema en uno triangular con operaciones de fila y luego despeja de abajo hacia arriba. Mira cada operación y cómo se mueve la geometría.</p>
    </header>
    <section class="card" data-editor></section>
    <div class="toolbar">
      <label class="check"><input type="checkbox" data-piv checked> Pivoteo parcial</label>
      <span class="hint">Desactívalo con el ejemplo «Rectas casi paralelas» o «Pivote cero» para ver por qué importa.</span>
    </div>
    <div class="split">
      <section class="card">
        <h3>Paso a paso</h3>
        <div data-stepper></div>
        <p class="step-text" data-text aria-live="polite"></p>
        <div class="mat-row" data-mat></div>
      </section>
      <section class="card">
        <h3 data-geo-title>Geometría del sistema</h3>
        <div class="plot tall" data-geo></div>
        <p class="hint" data-geo-hint></p>
      </section>
    </div>
    <section class="card">
      <h3>Resultado</h3>
      <div class="kpis" data-kpis></div>
      <div class="mat-row" data-result></div>
    </section>`;
  mountSystemEditor($('[data-editor]', root));
  const piv = $('[data-piv]', root);
  let stepCtl = null;

  function run() {
    const { A, b, vars } = getSystem();
    const n = A.length;
    const names = varNames(n, vars);
    const r = gauss(A, b, { pivoting: piv.checked ? 'partial' : 'none' });
    stepCtl?.stop();
    stepCtl = stepper($('[data-stepper]', root), r.steps, (s) => {
      $('[data-text]', root).textContent = s.text;
      const rows = {};
      const cells = {};
      if (s.kind === 'swap') { rows[s.k] = 'hl-swap'; rows[s.p] = 'hl-swap'; }
      if (s.kind === 'pivot') cells[`${s.k},${s.k}`] = 'hl-pivot';
      if (s.kind === 'elim') { rows[s.k] = 'hl-src'; rows[s.i] = 'hl-dst'; cells[`${s.k},${s.k}`] = 'hl-pivot'; }
      if (s.kind === 'back') rows[s.i] = 'hl-dst';
      let html = matrixHTML(s.M, { aug: true, rows, cells, label: '[A | b]' });
      if (s.x) html += vectorHTML(s.x.map((v, i) => (i >= s.i ? v : NaN)), { label: 'x', vars: names });
      $('[data-mat]', root).innerHTML = html;
      drawGeometry(s.M, n, names, s.kind === 'back' || s.kind === 'upper' ? r.x : null);
    });

    const kp = $('[data-kpis]', root);
    if (!r.ok) {
      kp.innerHTML = `<p class="alert bad">${r.error}</p>`;
      $('[data-result]', root).innerHTML = '';
      setContext('gauss', `Gauss falló: ${r.error}`);
      return;
    }
    const res = vecNormInf(residual(A, r.x, b));
    kp.innerHTML = [
      kpi('Operaciones (≈ 2n³/3)', r.ops, `n = ${n}: fórmula ≈ ${Math.round((2 * n ** 3) / 3 + n * n)}`),
      kpi('Determinante', fmt(r.det, 5), r.det === 0 ? 'singular' : 'distinto de 0: solución única'),
      kpi('Residuo ‖b − Ax‖∞', fmt(res, 3), res < 1e-8 ? 'la solución verifica el sistema' : 'revisa el condicionamiento', res < 1e-8 ? 'good' : 'warn'),
    ].join('');
    $('[data-result]', root).innerHTML = vectorHTML(r.x, { label: 'Solución x', vars: names, decimals: 6 });
    setContext('gauss', `Gauss (${piv.checked ? 'con' : 'sin'} pivoteo) en sistema ${n}×${n}: x = [${r.x.map((v) => fmt(v, 5)).join(', ')}], det = ${fmt(r.det, 5)}, residuo = ${fmt(res, 3)}.`);
  }

  function drawGeometry(M, n, names, x) {
    const el = $('[data-geo]', root);
    const hint = $('[data-geo-hint]', root);
    if (n === 2) {
      $('[data-geo-title]', root).textContent = 'Dos rectas: la solución es donde se cruzan';
      const sol = x || gauss(M.map((r) => r.slice(0, 2)), M.map((r) => r[2])).x;
      const cx = sol && Number.isFinite(sol[0]) ? sol[0] : 0;
      const cy = sol && Number.isFinite(sol[1]) ? sol[1] : 0;
      const span = Math.max(4, Math.abs(cx) * 0.8, Math.abs(cy) * 0.8);
      const traces = M.map((r, i) => {
        const [a, bb, c] = r;
        if (Math.abs(bb) > 1e-12) {
          const xs = [cx - span, cx + span];
          return { x: xs, y: xs.map((t) => (c - a * t) / bb), mode: 'lines', name: `Ecuación ${i + 1}`, line: { color: SERIES[i], width: 3 } };
        }
        return { x: [c / a, c / a], y: [cy - span, cy + span], mode: 'lines', name: `Ecuación ${i + 1}`, line: { color: SERIES[i], width: 3 } };
      });
      if (sol) traces.push({ x: [cx], y: [cy], mode: 'markers', name: 'Solución', marker: { size: 12, color: C.ink, symbol: 'x' } });
      plot(el, traces, { xaxis: { title: names[0], range: [cx - span, cx + span] }, yaxis: { title: names[1], range: [cy - span, cy + span], scaleanchor: 'x' } });
      hint.textContent = 'Las operaciones de fila giran las rectas, pero el punto de cruce no cambia. Si son casi paralelas, el cruce es muy sensible.';
    } else if (n === 3) {
      $('[data-geo-title]', root).textContent = 'Tres planos en 3D: la solución es el punto común';
      const sol = x || gauss(M.map((r) => r.slice(0, 3)), M.map((r) => r[3])).x || [0, 0, 0];
      const span = Math.max(3, ...sol.map((v) => Math.abs(v) * 0.6));
      const g = [-1, 1].map((s) => s * span);
      const traces = M.map((r, i) => planeTrace(r, sol, g, SERIES[i], `Plano ${i + 1}`)).filter(Boolean);
      traces.push({ type: 'scatter3d', mode: 'markers', x: [sol[0]], y: [sol[1]], z: [sol[2]], name: 'Solución', marker: { size: 6, color: C.ink } });
      plot(el, traces, { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d({ xaxis: { title: names[0] }, yaxis: { title: names[1] }, zaxis: { title: names[2] } }), showlegend: true }, { scrollZoom: false });
      hint.textContent = 'Gira el gráfico con el dedo o el ratón. En cada paso de eliminación un plano cambia de inclinación, pero los tres siguen pasando por el mismo punto.';
    } else {
      $('[data-geo-title]', root).textContent = 'Valores de la solución';
      const sol = x || gauss(M.map((r) => r.slice(0, n)), M.map((r) => r[n])).x;
      plot(el, sol ? [{ type: 'bar', x: names, y: sol, marker: { color: sol.map((v) => (v >= 0 ? C.cobalt : C.pivot)) } }] : [], { yaxis: { title: 'valor' } });
      hint.textContent = `Con n = ${n} ya no se puede dibujar el espacio, pero sí comparar las incógnitas.`;
    }
  }

  function planeTrace(r, sol, g, color, name) {
    const [a, b, c, d] = r;
    const [px, py, pz] = sol;
    const abs = [Math.abs(a), Math.abs(b), Math.abs(c)];
    const k = abs.indexOf(Math.max(...abs));
    if (abs[k] < 1e-12) return null;
    const grid = (u, v) => {
      // despeja la coordenada k en función de las otras dos
      if (k === 2) return [px + u, py + v, (d - a * (px + u) - b * (py + v)) / c];
      if (k === 1) return [px + u, (d - a * (px + u) - c * (pz + v)) / b, pz + v];
      return [(d - b * (py + u) - c * (pz + v)) / a, py + u, pz + v];
    };
    const pts = g.map((u) => g.map((v) => grid(u, v)));
    return {
      type: 'surface', name, showscale: false, opacity: 0.55, showlegend: true,
      x: pts.map((row) => row.map((p) => p[0])), y: pts.map((row) => row.map((p) => p[1])), z: pts.map((row) => row.map((p) => p[2])),
      colorscale: [[0, color], [1, color]], hoverinfo: 'name',
    };
  }

  piv.addEventListener('change', run);
  onSystem(() => { if (!root.hidden) run(); });
  return { show: run };
}
