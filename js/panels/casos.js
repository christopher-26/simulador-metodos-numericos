// Casos reales para tomar decisiones: placa térmica, circuito, economía y diagnóstico de máquinas.
import { gauss, inverse, amplitudeSpectrum, findPeaks, mulberry32, identity } from '../numeric.js';
import { $, $$, fmt, plot, scene3d, C, SERIES, kpi, matrixHTML, setSystem, setContext, debounce } from '../ui.js';

export function initCasos(root, { goTo }) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Casos reales: decidir con números</h2>
      <p class="lede">Cuatro problemas de ingeniería civil, de sistemas y empresarial donde el método numérico no es el final: es la base para tomar una decisión.</p>
    </header>
    <div class="seg big" role="tablist" data-cases>
      <button type="button" role="tab" data-c="placa" aria-selected="true">Placa térmica</button>
      <button type="button" role="tab" data-c="circuito" aria-selected="false">Circuito eléctrico</button>
      <button type="button" role="tab" data-c="leontief" aria-selected="false">Economía regional</button>
      <button type="button" role="tab" data-c="vibra" aria-selected="false">Diagnóstico de motores</button>
    </div>
    <div data-case="placa"></div>
    <div data-case="circuito" hidden></div>
    <div data-case="leontief" hidden></div>
    <div data-case="vibra" hidden></div>`;

  const views = {
    placa: placa($('[data-case="placa"]', root)),
    circuito: circuito($('[data-case="circuito"]', root), goTo),
    leontief: leontief($('[data-case="leontief"]', root), goTo),
    vibra: vibra($('[data-case="vibra"]', root)),
  };
  let current = 'placa';
  $$('[data-cases] [data-c]', root).forEach((b) => b.addEventListener('click', () => {
    current = b.dataset.c;
    $$('[data-cases] [data-c]', root).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $$('[data-case]', root).forEach((d) => { d.hidden = d.dataset.case !== current; });
    views[current].show();
  }));
  return { show: () => views[current].show() };
}

// ---------------------------------------------------------------- placa térmica
function placa(root) {
  root.innerHTML = `
    <section class="card">
      <h3>Distribución de temperatura en una losa (ecuación de Laplace)</h3>
      <p>Una losa de concreto tiene sus cuatro bordes a temperaturas fijas. En cada punto interior la temperatura es el promedio de sus cuatro vecinos: T<sub>i,j</sub> = (T<sub>i+1,j</sub> + T<sub>i−1,j</sub> + T<sub>i,j+1</sub> + T<sub>i,j−1</sub>)/4. Con una malla de m × m hay m² ecuaciones lineales. ¿Qué método conviene?</p>
      <div class="controls">
        <label class="field compact grow"><span>Malla m × m: <b data-m-v></b></span><input data-m type="range" min="4" max="40" value="16"></label>
        <label class="field compact"><span>Borde superior: <b data-t-v="top"></b></span><input data-t="top" type="range" min="0" max="200" value="100"></label>
        <label class="field compact"><span>Borde inferior: <b data-t-v="bottom"></b></span><input data-t="bottom" type="range" min="0" max="200" value="20"></label>
        <label class="field compact"><span>Borde izquierdo: <b data-t-v="left"></b></span><input data-t="left" type="range" min="0" max="200" value="75"></label>
        <label class="field compact"><span>Borde derecho: <b data-t-v="right"></b></span><input data-t="right" type="range" min="0" max="200" value="50"></label>
      </div>
      <div class="kpis" data-kpis></div>
    </section>
    <div class="split">
      <section class="card"><h3>Superficie de temperatura (3D)</h3><div class="plot tall" data-surf></div></section>
      <section class="card"><h3>Iteraciones para llegar a 0.001 °C</h3><div class="plot" data-bars></div><p class="decision" data-decision></p></section>
    </div>`;
  const el = (s) => $(s, root);

  function solve(m, bc, method) {
    const T = Array.from({ length: m + 2 }, (_, i) => Array.from({ length: m + 2 }, (_, j) => {
      if (i === 0) return bc.top;
      if (i === m + 1) return bc.bottom;
      if (j === 0) return bc.left;
      if (j === m + 1) return bc.right;
      return 0;
    }));
    const w = method === 'sor' ? 2 / (1 + Math.sin(Math.PI / (m + 1))) : 1;
    let it = 0;
    for (it = 1; it <= 20000; it++) {
      let dmax = 0;
      const src = method === 'jacobi' ? T.map((r) => r.slice()) : T;
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= m; j++) {
          const avg = (src[i + 1][j] + src[i - 1][j] + src[i][j + 1] + src[i][j - 1]) / 4;
          const nv = method === 'sor' ? T[i][j] + w * (avg - T[i][j]) : avg;
          dmax = Math.max(dmax, Math.abs(nv - T[i][j]));
          T[i][j] = nv;
        }
      }
      if (dmax < 1e-3) break;
    }
    return { T, it, w };
  }

  function run() {
    const m = +el('[data-m]').value;
    el('[data-m-v]').textContent = `${m} × ${m} = ${m * m} incógnitas`;
    const bc = {};
    $$('[data-t]', root).forEach((s) => { bc[s.dataset.t] = +s.value; el(`[data-t-v="${s.dataset.t}"]`).textContent = `${s.value} °C`; });
    const r = { jacobi: solve(m, bc, 'jacobi'), gs: solve(m, bc, 'gs'), sor: solve(m, bc, 'sor') };
    const T = r.sor.T;
    const c = Math.floor((m + 1) / 2);
    const center = m % 2 ? T[c][c] : (T[c][c] + T[c + 1][c] + T[c][c + 1] + T[c + 1][c + 1]) / 4;
    const n = m * m;
    const gaussOps = (2 / 3) * n ** 3;
    const sorOps = r.sor.it * 5 * n;
    el('[data-kpis]').innerHTML = [
      kpi('Temperatura en el centro', `${fmt(center, 4)} °C`, 'donde iría un sensor'),
      kpi('Gauss (matriz llena)', `${fmt(gaussOps, 3)} op.`, `y ${fmt(n * n * 8 / 1e6, 3)} MB de memoria`),
      kpi(`SOR (ω = ${fmt(r.sor.w, 3)})`, `${fmt(sorOps, 3)} op.`, 'solo guarda la malla', 'good'),
    ].join('');
    const xs = Array.from({ length: m + 2 }, (_, j) => j);
    plot(el('[data-surf]'), [{ type: 'surface', z: T, x: xs, y: xs, colorscale: [[0, '#2A4FD6'], [0.5, '#F2E8C9'], [1, '#C0255F']], colorbar: { title: { text: '°C' }, thickness: 12 }, contours: { z: { show: true, usecolormap: true, project: { z: true } } } }],
      { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d({ aspectmode: 'manual', aspectratio: { x: 1, y: 1, z: 0.55 }, xaxis: { title: 'columna' }, yaxis: { title: 'fila' }, zaxis: { title: 'T (°C)' }, camera: { eye: { x: 1.6, y: -1.5, z: 1.1 } } }) });
    plot(el('[data-bars]'), [{ type: 'bar', x: ['Jacobi', 'Gauss-Seidel', 'SOR'], y: [r.jacobi.it, r.gs.it, r.sor.it], marker: { color: [C.pivot, C.cobalt, C.teal] }, text: [r.jacobi.it, r.gs.it, r.sor.it], textposition: 'outside' }],
      { yaxis: { title: 'iteraciones' }, showlegend: false });
    el('[data-decision]').innerHTML = `<b>Decisión:</b> con ${n} incógnitas, Gauss haría unas ${fmt(gaussOps / sorOps, 3)} veces más operaciones que SOR. La matriz es dispersa (cada fila tiene a lo más 5 valores no nulos), así que un método iterativo es la elección correcta. Gauss-Seidel necesita cerca de la mitad de iteraciones que Jacobi, y SOR con ω óptimo reduce todavía más.`;
    setContext('casos', `Placa térmica ${m}×${m}: centro ${fmt(center, 4)} °C; iteraciones Jacobi ${r.jacobi.it}, GS ${r.gs.it}, SOR ${r.sor.it}.`);
  }
  const deb = debounce(run, 120);
  el('[data-m]').addEventListener('input', deb);
  $$('[data-t]', root).forEach((s) => s.addEventListener('input', deb));
  return { show: run };
}

// ---------------------------------------------------------------- circuito
function circuito(root, goTo) {
  const P = { R1: 10, R2: 20, R3: 15, R4: 30, R5: 10, V1: 24, V2: 12 };
  root.innerHTML = `
    <section class="card">
      <h3>Análisis de mallas con las leyes de Kirchhoff</h3>
      <p>En cada malla, la suma de caídas de tensión es igual a la suma de fuentes. Eso produce un sistema 3×3 en las corrientes de malla I₁, I₂, I₃. Luego decide si los resistores elegidos soportan la potencia que disipan.</p>
      <div class="two circuit-two">
        <div class="circuit" data-svg></div>
        <div>
          <div class="controls">
            ${Object.keys(P).map((k) => `<label class="field compact"><span>${k[0] === 'R' ? `${k} (Ω)` : `${k} (V)`}: <b data-pv="${k}"></b></span><input type="range" data-p="${k}" min="${k[0] === 'R' ? 1 : 0}" max="${k[0] === 'R' ? 100 : 48}" value="${P[k]}"></label>`).join('')}
            <label class="field compact"><span>Potencia nominal de los resistores</span><select data-rated><option value="0.25">1/4 W</option><option value="0.5">1/2 W</option><option value="1">1 W</option><option value="5" selected>5 W</option></select></label>
          </div>
        </div>
      </div>
    </section>
    <div class="split">
      <section class="card"><h3>Sistema de ecuaciones</h3><div class="mat-row" data-sys></div><button class="btn ghost" type="button" data-open>Resolver paso a paso en Gauss</button></section>
      <section class="card"><h3>Potencia en cada resistor</h3><div class="plot" data-pw></div><p class="decision" data-decision></p></section>
    </div>`;
  const el = (s) => $(s, root);
  let sys = null;

  function svg(I) {
    const fmtI = (v) => `${fmt(v, 3)} A`;
    return `<svg viewBox="0 0 520 230" role="img" aria-label="Circuito de tres mallas">
      <g fill="none" stroke="${C.ink}" stroke-width="2.2" stroke-linejoin="round">
        <path d="M40 40 H480 M40 190 H480 M40 40 V190 M480 40 V190 M190 40 V190 M340 40 V190"/>
      </g>
      ${resH(100, 40, 'R1')}${resH(250, 40, 'R3')}${resH(400, 40, 'R5')}${resV(190, 115, 'R2')}${resV(340, 115, 'R4')}
      ${src(40, 115, 'V1')}${src(480, 115, 'V2', true)}
      ${loop(115, 115, 'I₁', fmtI(I[0]), C.cobalt)}${loop(265, 115, 'I₂', fmtI(I[1]), C.pivot)}${loop(410, 115, 'I₃', fmtI(I[2]), C.teal)}
    </svg>`;
    function resH(x, y, l) { return `<rect x="${x - 26}" y="${y - 9}" width="52" height="18" rx="3" fill="#fff" stroke="${C.ink}" stroke-width="2"/><text x="${x}" y="${y - 16}" text-anchor="middle" class="svg-l">${l} = ${P[l]} Ω</text>`; }
    function resV(x, y, l) { return `<rect x="${x - 9}" y="${y - 26}" width="18" height="52" rx="3" fill="#fff" stroke="${C.ink}" stroke-width="2"/><text x="${x + 14}" y="${y + 4}" class="svg-l">${l}</text>`; }
    function src(x, y, l, flip) { return `<circle cx="${x}" cy="${y}" r="17" fill="#fff" stroke="${C.ink}" stroke-width="2"/><text x="${x}" y="${y - 3}" text-anchor="middle" class="svg-s">${flip ? '−' : '+'}</text><text x="${x}" y="${y + 11}" text-anchor="middle" class="svg-s">${flip ? '+' : '−'}</text><text x="${x + (flip ? -24 : 24)}" y="${y + 40}" text-anchor="${flip ? 'end' : 'start'}" class="svg-l">${l} = ${P[l]} V</text>`; }
    function loop(x, y, l, v, col) { return `<path d="M${x - 22} ${y - 18} A28 28 0 1 1 ${x - 26} ${y + 8}" fill="none" stroke="${col}" stroke-width="2"/><path d="M${x - 31} ${y + 2} l5 8 l5 -8" fill="${col}"/><text x="${x}" y="${y + 2}" text-anchor="middle" class="svg-i" fill="${col}">${l}</text><text x="${x}" y="${y + 50}" text-anchor="middle" class="svg-l">${v}</text>`; }
  }

  function run() {
    $$('[data-p]', root).forEach((s) => { P[s.dataset.p] = +s.value; el(`[data-pv="${s.dataset.p}"]`).textContent = s.value; });
    const { R1, R2, R3, R4, R5, V1, V2 } = P;
    const A = [[R1 + R2, -R2, 0], [-R2, R2 + R3 + R4, -R4], [0, -R4, R4 + R5]];
    const b = [V1, 0, -V2];
    sys = { A, b };
    const r = gauss(A, b);
    const I = r.x;
    el('[data-svg]').innerHTML = svg(I);
    el('[data-sys]').innerHTML = `${matrixHTML(A, { label: 'A (Ω)', decimals: 2 })}${matrixHTML(b.map((v) => [v]), { label: 'b (V)', decimals: 2 })}${matrixHTML(I.map((v) => [v]), { label: 'I (A)', decimals: 4, vars: ['I₁', 'I₂', 'I₃'] })}`;
    const cur = { R1: I[0], R2: I[0] - I[1], R3: I[1], R4: I[1] - I[2], R5: I[2] };
    const names = Object.keys(cur);
    const pw = names.map((k) => cur[k] ** 2 * P[k]);
    const rated = +el('[data-rated]').value;
    plot(el('[data-pw]'), [
      { type: 'bar', x: names, y: pw, marker: { color: pw.map((p) => (p > rated ? C.pivot : C.teal)) }, text: pw.map((p) => `${fmt(p, 3)} W`), textposition: 'outside', name: 'P = I²R' },
      { x: [names[0], names[names.length - 1]], y: [rated, rated], mode: 'lines', line: { color: C.amber, dash: 'dash' }, name: 'límite nominal' },
    ], { yaxis: { title: 'potencia (W)' }, showlegend: false });
    const bad = names.filter((_, i) => pw[i] > rated);
    el('[data-decision]').innerHTML = bad.length
      ? `<b>Decisión:</b> ${bad.join(', ')} ${bad.length > 1 ? 'superan' : 'supera'} los ${rated} W y se ${bad.length > 1 ? 'quemarían' : 'quemaría'}. Usa resistores de mayor potencia o aumenta su resistencia.`
      : `<b>Decisión:</b> todos los resistores trabajan por debajo de ${rated} W. El diseño es seguro; el más exigido es ${names[pw.indexOf(Math.max(...pw))]} con ${fmt(Math.max(...pw), 3)} W.`;
    setContext('casos', `Circuito de 3 mallas: I = [${I.map((v) => fmt(v, 4)).join(', ')}] A; potencias ${names.map((k, i) => `${k}=${fmt(pw[i], 3)} W`).join(', ')}; límite ${rated} W.`);
  }
  $$('[data-p]', root).forEach((s) => s.addEventListener('input', run));
  el('[data-rated]').addEventListener('change', run);
  el('[data-open]').addEventListener('click', () => { setSystem(sys.A, sys.b, { vars: ['I1', 'I2', 'I3'], name: 'Circuito de 3 mallas (desde Casos)' }); goTo('gauss'); });
  return { show: run };
}

// ---------------------------------------------------------------- Leontief
function leontief(root, goTo) {
  const S = ['Agro', 'Industria', 'Servicios'];
  const Atec = [[0.2, 0.3, 0.1], [0.1, 0.1, 0.3], [0.2, 0.2, 0.1]];
  const d = [100, 200, 150];
  root.innerHTML = `
    <section class="card">
      <h3>Modelo insumo-producto de Leontief</h3>
      <p>Para producir, cada sector compra insumos a los demás. Si aᵢⱼ es lo que el sector j compra al sector i por cada sol que produce, la producción x que satisface la demanda final d cumple (I − A)x = d. Útil para planificar una región o una empresa con varias áreas.</p>
      <div class="two">
        <div>
          <h4>Coeficientes técnicos A (por cada S/ 1 producido)</h4>
          <div class="grid-in" style="--n:3"><span class="gh"></span>${S.map((s) => `<span class="gh">${s}</span>`).join('')}
            ${Atec.map((r, i) => `<span class="gh rowh">${S[i]}</span>${r.map((v, j) => `<input inputmode="decimal" data-a="${i},${j}" value="${v}" aria-label="a ${S[i]} ${S[j]}">`).join('')}`).join('')}</div>
        </div>
        <div>
          <h4>Demanda final (millones de S/)</h4>
          ${S.map((s, i) => `<label class="field compact"><span>${s}: <b data-dv="${i}"></b></span><input type="range" data-d="${i}" min="0" max="500" value="${d[i]}"></label>`).join('')}
        </div>
      </div>
    </section>
    <div class="split">
      <section class="card"><h3>Producción necesaria x</h3><div class="plot" data-x></div><button class="btn ghost" type="button" data-open>Ver este sistema en Gauss paso a paso</button></section>
      <section class="card"><h3>Multiplicadores (columnas de (I − A)⁻¹)</h3><div class="plot" data-mult></div><p class="decision" data-decision></p></section>
    </div>`;
  const el = (s) => $(s, root);
  let sys = null;
  function run() {
    $$('[data-a]', root).forEach((inp) => { const [i, j] = inp.dataset.a.split(',').map(Number); const v = parseFloat(inp.value); if (Number.isFinite(v)) Atec[i][j] = v; });
    $$('[data-d]', root).forEach((s) => { d[+s.dataset.d] = +s.value; el(`[data-dv="${s.dataset.d}"]`).textContent = s.value; });
    const I = identity(3);
    const M = I.map((r, i) => r.map((v, j) => v - Atec[i][j]));
    sys = { A: M, b: d.slice() };
    const r = gauss(M, d);
    const inv = inverse(M);
    if (!r.ok || !inv || r.x.some((v) => v < 0)) {
      el('[data-decision]').innerHTML = '<b>Este modelo no es viable:</b> algún sector consume más de lo que produce (la suma de una columna de A debe ser menor que 1).';
      return;
    }
    plot(el('[data-x]'), [
      { type: 'bar', x: S, y: d, name: 'demanda final', marker: { color: '#9FB0C8' } },
      { type: 'bar', x: S, y: r.x, name: 'producción total necesaria', marker: { color: C.cobalt }, text: r.x.map((v) => fmt(v, 4)), textposition: 'outside' },
    ], { barmode: 'group', yaxis: { title: 'millones de S/' } });
    const mult = S.map((_, j) => inv.reduce((s, row) => s + row[j], 0));
    plot(el('[data-mult]'), [{ type: 'bar', x: S, y: mult, marker: { color: [SERIES[3], SERIES[1], SERIES[2]] }, text: mult.map((v) => fmt(v, 3)), textposition: 'outside' }], { yaxis: { title: 'producción total por S/ 1 de demanda' }, showlegend: false });
    const best = mult.indexOf(Math.max(...mult));
    el('[data-decision]').innerHTML = `<b>Decisión:</b> cada S/ 1 adicional de demanda en <b>${S[best]}</b> genera S/ ${fmt(mult[best], 3)} de producción en toda la economía: es el sector con mayor efecto multiplicador para invertir o promover.`;
    setContext('casos', `Leontief: producción necesaria ${S.map((s, i) => `${s}=${fmt(r.x[i], 4)}`).join(', ')}; multiplicadores ${S.map((s, i) => `${s}=${fmt(mult[i], 3)}`).join(', ')}.`);
  }
  $$('[data-a]', root).forEach((i) => i.addEventListener('change', run));
  $$('[data-d]', root).forEach((s) => s.addEventListener('input', run));
  el('[data-open]').addEventListener('click', () => { setSystem(sys.A, sys.b, { vars: S, name: 'Economía de 3 sectores (desde Casos)' }); goTo('gauss'); });
  return { show: run };
}

// ---------------------------------------------------------------- vibraciones
function vibra(root) {
  const DIAG = [
    { id: 'sano', name: 'Sano', why: 'Solo aparece el pico de giro 1× con amplitud baja y algo de ruido.' },
    { id: 'desbalance', name: 'Desbalance', why: 'El pico en 1× (la velocidad de giro) es muy alto y casi no hay otros: una masa descentrada empuja una vez por vuelta.' },
    { id: 'desalineacion', name: 'Desalineación', why: 'El pico en 2× es tan alto o más que el de 1×: el acople entre ejes empuja dos veces por vuelta.' },
    { id: 'rodamiento', name: 'Falla de rodamiento', why: 'Aparece un pico que no es múltiplo entero de la velocidad de giro (frecuencia de defecto de la pista) y sus armónicos.' },
  ];
  root.innerHTML = `
    <section class="card">
      <h3>Mantenimiento predictivo con la FFT</h3>
      <p>Un acelerómetro mide la vibración de un motor. Mirando la señal en el tiempo no se ve nada claro; en el espectro cada falla tiene su firma. Analiza el motor y elige tu diagnóstico.</p>
      <div class="row wrap"><button class="btn" type="button" data-new>Medir otro motor</button><span class="hint" data-rpm></span></div>
    </section>
    <div class="split">
      <section class="card"><h3>Vibración medida (tiempo)</h3><div class="plot" data-t></div></section>
      <section class="card"><h3>Espectro (FFT)</h3><div class="plot" data-f></div></section>
    </div>
    <section class="card">
      <h3>Tu diagnóstico</h3>
      <div class="row wrap" data-opts>${DIAG.map((d) => `<button class="btn ghost" type="button" data-ans="${d.id}">${d.name}</button>`).join('')}</div>
      <p class="decision" data-fb aria-live="polite"></p>
      <p class="hint">Puntaje: <b data-score>0 de 0</b></p>
    </section>`;
  const el = (s) => $(s, root);
  let seed = 1;
  let truth = null;
  let score = 0;
  let total = 0;
  let answered = false;
  function newMotor() {
    const rnd = mulberry32(Date.now() + seed++);
    truth = DIAG[Math.floor(rnd() * DIAG.length)];
    const f1 = 20 + Math.round(rnd() * 20);
    const fs = 2048;
    const N = 4096;
    const comps = [[f1, 0.4]];
    if (truth.id === 'desbalance') comps[0][1] = 2.2;
    if (truth.id === 'desalineacion') comps.push([2 * f1, 1.3], [3 * f1, 0.4]);
    if (truth.id === 'rodamiento') { const fd = +(f1 * (3.1 + rnd() * 1.6)).toFixed(1); comps.push([fd, 0.7], [2 * fd, 0.35]); }
    if (truth.id === 'sano') comps.push([2 * f1, 0.08]);
    const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const t = Array.from({ length: N }, (_, n) => n / fs);
    const x = t.map((tt) => comps.reduce((s, [f, a]) => s + a * Math.sin(2 * Math.PI * f * tt + f), 0) + 0.6 * g());
    const s = amplitudeSpectrum(x, fs, { window: 'hann' });
    const peaks = findPeaks(s.freqs, s.amp, { count: 4, minRel: 0.15 });
    el('[data-rpm]').textContent = `Velocidad de giro medida con tacómetro: ${f1 * 60} rpm = ${f1} Hz (esto es 1×).`;
    plot(el('[data-t]'), [{ x: t.slice(0, 600), y: x.slice(0, 600), mode: 'lines', line: { color: C.cobalt, width: 1 } }], { xaxis: { title: 't (s)' }, yaxis: { title: 'aceleración (g)' }, showlegend: false });
    plot(el('[data-f]'), [
      { x: s.freqs, y: s.amp, mode: 'lines', line: { color: C.pivot, width: 1.5 }, fill: 'tozeroy', fillcolor: 'rgba(192,37,95,.1)' },
      { x: peaks.map((p) => p.f), y: peaks.map((p) => p.a), mode: 'markers+text', text: peaks.map((p) => `${fmt(p.f, 4)} Hz (${fmt(p.f / f1, 3)}×)`), textposition: 'top center', marker: { color: C.ink, size: 6 }, textfont: { family: 'JetBrains Mono', size: 11 } },
    ], { xaxis: { title: 'frecuencia (Hz)', range: [0, 350] }, yaxis: { title: 'amplitud' }, showlegend: false });
    el('[data-fb]').textContent = '';
    answered = false;
    $$('[data-ans]', root).forEach((b) => b.classList.remove('right', 'wrong'));
    setContext('casos', `Diagnóstico de motor: giro ${f1} Hz; picos ${peaks.map((p) => `${fmt(p.f, 4)} Hz (${fmt(p.f / f1, 3)}×)`).join(', ')}.`);
  }
  el('[data-new]').addEventListener('click', newMotor);
  el('[data-opts]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ans]');
    if (!b || answered) return;
    answered = true;
    total++;
    const ok = b.dataset.ans === truth.id;
    if (ok) score++;
    b.classList.add(ok ? 'right' : 'wrong');
    if (!ok) $(`[data-ans="${truth.id}"]`, root).classList.add('right');
    el('[data-fb]').innerHTML = `${ok ? '<b>¡Correcto!</b>' : `<b>No era eso: es ${truth.name.toLowerCase()}.</b>`} ${truth.why}`;
    el('[data-score]').textContent = `${score} de ${total}`;
  });
  let started = false;
  return { show() { if (!started) { started = true; newMotor(); } } };
}
