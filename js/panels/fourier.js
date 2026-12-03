// Laboratorio de señales: composición, DFT/FFT, espectro, filtrado, DFT vs FFT y espectrograma 3D.
import { amplitudeSpectrum, findPeaks, fft, ifft, dft, hann, mulberry32 } from '../numeric.js';
import { compile } from '../expr.js';
import { $, fmt, plot, scene3d, C, kpi, setContext, esc, debounce } from '../ui.js';

const PRESETS = [
  { id: 'red', name: 'Red eléctrica de 60 Hz con armónicos', fs: 1920, N: 1024, noise: 0.05, comps: [[60, 1, 0], [180, 0.25, 0], [300, 0.12, 0]],
    note: 'Las cargas no lineales (cargadores, variadores) generan armónicos impares de 60 Hz. Si el 3.º armónico supera ~5 % se recomienda instalar un filtro.' },
  { id: 'guitarra', name: 'Nota La de guitarra (440 Hz)', fs: 8192, N: 2048, noise: 0.02, comps: [[440, 1, 0], [880, 0.5, 0], [1320, 0.25, 0], [1760, 0.12, 0]],
    note: 'El timbre de un instrumento lo dan sus armónicos: múltiplos enteros de la frecuencia fundamental.' },
  { id: 'motor', name: 'Motor con falla en rodamiento', fs: 2048, N: 2048, noise: 0.35, comps: [[30, 1, 0], [157, 0.3, 0], [314, 0.12, 0]],
    note: 'El motor gira a 30 Hz (1800 rpm). Un pico en 157 Hz que no es múltiplo de 30 delata un defecto en la pista del rodamiento: hay que programar mantenimiento.' },
  { id: 'cercanos', name: 'Dos tonos muy cercanos (resolución)', fs: 1000, N: 256, noise: 0, comps: [[100, 1, 0], [103, 1, 0]],
    note: 'La resolución es Δf = fs/N. Con N = 256, Δf ≈ 3.9 Hz y los dos tonos se mezclan. Sube N a 2048 y se separan.' },
  { id: 'alias', name: 'Aliasing: 924 Hz muestreado a 1024 Hz', fs: 1024, N: 512, noise: 0, comps: [[924, 1, 0]],
    note: 'Como 924 Hz > fs/2 = 512 Hz, el tono aparece falsamente en 1024 − 924 = 100 Hz. Por eso se muestrea a más del doble de la frecuencia máxima (Nyquist).' },
  { id: 'chirp', name: 'Chirp: la frecuencia sube con el tiempo', fs: 2000, N: 2048, noise: 0.05, expr: 'sin(2pi(50t + 200t^2))',
    note: 'El espectro solo dice qué frecuencias hay, no cuándo. El espectrograma 3D (abajo) muestra cómo la frecuencia sube de 50 a ~460 Hz.' },
];

export function initFourier(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Transformada de Fourier: DFT y FFT</h2>
      <p class="lede">Arma una señal sumando senos (o escribe tu propia función), y la FFT te dice qué frecuencias contiene y con qué amplitud. Luego filtra el ruido y reconstruye la señal con la transformada inversa.</p>
    </header>
    <section class="card">
      <div class="controls">
        <label class="field compact grow"><span>Caso de aplicación</span><select data-preset>${PRESETS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}<option value="custom">Mi propia señal</option></select></label>
        <label class="field compact"><span>fs (muestras/s)</span><input data-fs type="number" min="10" max="48000" value="2000"></label>
        <label class="field compact"><span>N muestras</span><select data-N>${[64, 128, 256, 512, 1024, 2048, 4096].map((n) => `<option>${n}</option>`).join('')}</select></label>
        <label class="field compact"><span>Ventana</span><select data-win><option value="none">Rectangular</option><option value="hann">Hann</option></select></label>
        <label class="field compact"><span>Ruido: <b data-noise-v></b></span><input data-noise type="range" min="0" max="1" step="0.01" value="0.05"></label>
      </div>
      <p class="note" data-note></p>
      <div class="two">
        <div>
          <h3>Componentes (senos)</h3>
          <div class="table-wrap"><table class="data comps"><thead><tr><th>Frecuencia (Hz)</th><th>Amplitud</th><th>Fase (rad)</th><th></th></tr></thead><tbody data-comps></tbody></table></div>
          <button class="btn ghost small" type="button" data-add>Agregar seno</button>
        </div>
        <div>
          <h3>O escribe f(t)</h3>
          <label class="field"><span>Si escribes algo aquí, reemplaza a los senos. Usa t en segundos.</span>
            <input data-expr type="text" spellcheck="false" placeholder="ej.: 2sin(2pi 50 t) + 0.5cos(2pi 120 t)"></label>
          <p class="sys-msg" data-expr-msg role="status"></p>
        </div>
      </div>
      <div class="kpis" data-kpis></div>
    </section>
    <div class="split">
      <section class="card"><h3>Señal en el tiempo</h3><div class="plot" data-time></div></section>
      <section class="card"><h3>Espectro de amplitud |X(f)|</h3><div class="plot" data-spec></div></section>
    </div>
    <section class="card">
      <h3>Filtrado en frecuencia + IFFT</h3>
      <div class="controls">
        <label class="field compact"><span>Filtro</span><select data-ftype><option value="none">Sin filtro</option><option value="low">Pasa-bajas</option><option value="high">Pasa-altas</option><option value="band">Pasa-banda</option></select></label>
        <label class="field compact grow"><span>Frecuencia de corte 1: <b data-f1-v></b></span><input data-f1 type="range" min="0" max="1000" step="1" value="100"></label>
        <label class="field compact grow"><span>Frecuencia de corte 2: <b data-f2-v></b></span><input data-f2 type="range" min="0" max="1000" step="1" value="400"></label>
      </div>
      <div class="plot" data-filt></div>
      <p class="hint">Se ponen en cero los coeficientes X[k] fuera de la banda y se aplica la IFFT. Así se limpia el ruido de un sensor o se aísla una frecuencia.</p>
    </section>
    <div class="split">
      <section class="card">
        <h3>DFT O(N²) contra FFT O(N log N)</h3>
        <button class="btn" type="button" data-bench>Medir en este dispositivo</button>
        <div class="plot" data-bench-plot></div>
        <p class="hint" data-bench-msg>Se calculan las dos transformadas de la misma señal y se mide el tiempo real.</p>
      </section>
      <section class="card">
        <h3>Espectrograma 3D (tiempo × frecuencia)</h3>
        <div class="plot tall" data-sgram></div>
        <p class="hint">FFT por ventanas cortas (STFT) de 128 muestras con ventana de Hann. Gira el gráfico para ver cómo cambia el contenido de frecuencias con el tiempo.</p>
      </section>
    </div>`;

  let comps = [];
  let signal = null;
  let spec = null;
  const el = (s) => $(s, root);

  function loadPreset(id) {
    const p = PRESETS.find((q) => q.id === id);
    if (!p) { el('[data-note]').textContent = 'Arma tu señal con la tabla de senos o escribe f(t).'; return; }
    el('[data-fs]').value = p.fs;
    el('[data-N]').value = p.N;
    el('[data-noise]').value = p.noise;
    el('[data-expr]').value = p.expr || '';
    comps = (p.comps || [[50, 1, 0]]).map((c) => c.slice());
    el('[data-note]').textContent = p.note;
    renderComps();
  }

  function renderComps() {
    el('[data-comps]').innerHTML = comps.map((c, i) => `<tr>
      <td><input inputmode="decimal" data-ci="${i}" data-cj="0" value="${c[0]}" aria-label="Frecuencia ${i + 1}"></td>
      <td><input inputmode="decimal" data-ci="${i}" data-cj="1" value="${c[1]}" aria-label="Amplitud ${i + 1}"></td>
      <td><input inputmode="decimal" data-ci="${i}" data-cj="2" value="${c[2]}" aria-label="Fase ${i + 1}"></td>
      <td><button class="btn icon small" type="button" data-del="${i}" aria-label="Quitar seno ${i + 1}">×</button></td></tr>`).join('');
  }

  function build() {
    const fs = Math.max(10, +el('[data-fs]').value || 1000);
    const N = +el('[data-N]').value;
    const noise = +el('[data-noise]').value;
    el('[data-noise-v]').textContent = fmt(noise, 2);
    const exprSrc = el('[data-expr]').value.trim();
    let f = null;
    const msg = el('[data-expr-msg]');
    msg.textContent = '';
    msg.classList.remove('bad');
    if (exprSrc) {
      try { f = compile(exprSrc, ['t']); msg.textContent = 'Usando tu función f(t).'; } catch (e) { msg.textContent = e.message; msg.classList.add('bad'); }
    }
    const rnd = mulberry32(3);
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    const t = Float64Array.from({ length: N }, (_, n) => n / fs);
    const clean = Float64Array.from(t, (tt) => (f ? f(tt) : comps.reduce((s, [fr, a, ph]) => s + a * Math.sin(2 * Math.PI * fr * tt + ph), 0)));
    const x = clean.map((v) => v + noise * gauss());
    return { fs, N, t, x: Array.from(x), clean, usingExpr: !!f };
  }

  function run() {
    signal = build();
    const { fs, N, t, x } = signal;
    const win = el('[data-win]').value;
    spec = amplitudeSpectrum(x, fs, { window: win });
    const peaks = findPeaks(spec.freqs, spec.amp, { count: 6, minRel: 0.06 });
    const nyq = fs / 2;
    const aliased = !signal.usingExpr ? comps.filter((c) => c[0] > nyq) : [];
    el('[data-kpis]').innerHTML = [
      kpi('Resolución Δf = fs/N', `${fmt(fs / N, 3)} Hz`, 'separación mínima entre picos'),
      kpi('Nyquist fs/2', `${fmt(nyq, 4)} Hz`, aliased.length ? `¡${aliased.map((c) => `${c[0]} Hz`).join(', ')} se reflejará(n)!` : 'frecuencia máxima que se puede ver', aliased.length ? 'bad' : ''),
      kpi('Picos encontrados', peaks.slice(0, 4).map((p) => `${fmt(p.f, 4)} Hz`).join(', ') || '—', peaks.length ? `amplitudes ${peaks.slice(0, 4).map((p) => fmt(p.a, 3)).join(', ')}` : ''),
      kpi('Operaciones FFT vs DFT', `${fmt((N / 2) * Math.log2(N), 6)} vs ${fmt(N * N, 6)}`, `la FFT es ~${Math.round((N * N) / ((N / 2) * Math.log2(N)))} veces más rápida`, 'good'),
    ].join('');
    const fLow = peaks.length ? Math.min(...peaks.map((p) => p.f)) : fs / 20;
    const show = Math.min(N, Math.max(64, Math.round((fs * 5) / Math.max(fLow, 1e-9))));
    plot(el('[data-time]'), [
      { x: Array.from(t.slice(0, show)), y: x.slice(0, show), name: 'muestras x[n]', mode: 'lines', line: { color: C.cobalt, width: 1.5 } },
    ], { xaxis: { title: 't (s)' }, yaxis: { title: 'x(t)' }, showlegend: false });
    plot(el('[data-spec]'), [
      { x: spec.freqs, y: spec.amp, type: 'scatter', mode: 'lines', fill: 'tozeroy', name: '|X(f)|', line: { color: C.pivot, width: 1.5 }, fillcolor: 'rgba(192,37,95,.12)' },
      { x: peaks.map((p) => p.f), y: peaks.map((p) => p.a), mode: 'markers+text', text: peaks.map((p) => `${fmt(p.f, 4)} Hz`), textposition: 'top center', marker: { color: C.ink, size: 7 }, name: 'picos', textfont: { family: 'JetBrains Mono', size: 11 } },
    ], { xaxis: { title: 'frecuencia (Hz)', range: [0, nyq] }, yaxis: { title: 'amplitud' }, showlegend: false });
    ['[data-f1]', '[data-f2]'].forEach((s) => { el(s).max = Math.floor(nyq); });
    filter();
    spectrogram();
    setContext('fourier', `Señal con fs=${fs} Hz, N=${N}, Δf=${fmt(fs / N, 3)} Hz. Picos: ${peaks.map((p) => `${fmt(p.f, 4)} Hz (A=${fmt(p.a, 3)})`).join(', ')}. ${el('[data-note]').textContent}`);
  }

  function filter() {
    if (!signal || !spec) return;
    const { fs, N, t, x, clean } = signal;
    const type = el('[data-ftype]').value;
    const f1 = +el('[data-f1]').value;
    const f2 = +el('[data-f2]').value;
    el('[data-f1-v]').textContent = `${f1} Hz`;
    el('[data-f2-v]').textContent = `${f2} Hz`;
    const X = fft(x);
    const keep = (f) => (type === 'low' ? f <= f1 : type === 'high' ? f >= f1 : type === 'band' ? f >= Math.min(f1, f2) && f <= Math.max(f1, f2) : true);
    for (let k = 0; k < N; k++) {
      const f = (Math.min(k, N - k) * fs) / N;
      if (!keep(f)) { X.re[k] = 0; X.im[k] = 0; }
    }
    const y = ifft(X.re, X.im).re;
    const show = Math.min(N, 400);
    const err = Math.sqrt(y.reduce((s, v, i) => s + (v - clean[i]) ** 2, 0) / N);
    plot(el('[data-filt]'), [
      { x: Array.from(t.slice(0, show)), y: x.slice(0, show), name: 'con ruido', mode: 'lines', line: { color: '#9FB0C8', width: 1 } },
      { x: Array.from(t.slice(0, show)), y: Array.from(y.slice(0, show)), name: `filtrada (RMS vs. limpia: ${fmt(err, 3)})`, mode: 'lines', line: { color: C.teal, width: 2.5 } },
    ], { xaxis: { title: 't (s)' }, yaxis: { title: 'x(t)' } });
  }

  function spectrogram() {
    if (!signal) return;
    const { fs, N, x } = signal;
    const L = N >= 1024 ? 128 : 64;
    const hop = L / 2;
    const w = hann(L);
    const times = [];
    const Z = [];
    for (let s = 0; s + L <= N; s += hop) {
      const seg = x.slice(s, s + L).map((v, i) => v * w[i]);
      const X = fft(seg);
      const col = [];
      for (let k = 0; k <= L / 2; k++) col.push((2 * Math.hypot(X.re[k], X.im[k])) / L / 0.5);
      Z.push(col);
      times.push((s + L / 2) / fs);
    }
    const freqs = Array.from({ length: L / 2 + 1 }, (_, k) => (k * fs) / L);
    const z = freqs.map((_, k) => Z.map((col) => col[k]));
    plot(el('[data-sgram]'), [{ type: 'surface', x: times, y: freqs, z, colorscale: [[0, '#F3F6FA'], [0.25, '#9DB4F0'], [0.55, C.cobalt], [0.8, C.pivot], [1, '#5A0F2E']], showscale: false, contours: { z: { show: false } } }],
      { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d({ aspectmode: 'manual', aspectratio: { x: 1.4, y: 1.2, z: 0.6 }, xaxis: { title: 't (s)' }, yaxis: { title: 'f (Hz)' }, zaxis: { title: '|X|' }, camera: { eye: { x: -1.4, y: -1.6, z: 1.1 } } }) });
  }

  async function bench() {
    const msg = el('[data-bench-msg]');
    msg.textContent = 'Midiendo…';
    await new Promise((r) => setTimeout(r, 30));
    const Ns = [64, 128, 256, 512, 1024, 2048];
    const tD = [];
    const tF = [];
    for (const N of Ns) {
      const x = Array.from({ length: N }, (_, n) => Math.sin(n * 0.3) + 0.2 * Math.cos(n * 1.7));
      const reps = Math.max(1, Math.round(4096 / N));
      let t0 = performance.now();
      for (let r = 0; r < Math.max(1, Math.round(reps / 4)); r++) dft(x);
      tD.push((performance.now() - t0) / Math.max(1, Math.round(reps / 4)));
      t0 = performance.now();
      for (let r = 0; r < reps * 20; r++) fft(x);
      tF.push((performance.now() - t0) / (reps * 20));
    }
    plot(el('[data-bench-plot]'), [
      { x: Ns, y: tD, name: 'DFT directa', mode: 'lines+markers', line: { color: C.pivot } },
      { x: Ns, y: tF, name: 'FFT Cooley-Tukey', mode: 'lines+markers', line: { color: C.teal } },
    ], { xaxis: { title: 'N', type: 'log', tickvals: Ns }, yaxis: { title: 'tiempo (ms)', type: 'log', exponentformat: 'power' } });
    const ratio = tD[tD.length - 1] / tF[tF.length - 1];
    msg.textContent = Number.isFinite(ratio) && ratio > 0
      ? `Con N = 2048 la FFT fue ${Math.round(ratio)} veces más rápida en este dispositivo.`
      : 'Este navegador mide el tiempo con poca precisión. En operaciones: con N = 2048 la DFT hace 4 194 304 y la FFT 11 264, unas 372 veces menos.';
  }

  const rerun = debounce(run, 150);
  el('[data-preset]').addEventListener('change', (e) => { loadPreset(e.target.value); run(); });
  ['[data-fs]', '[data-N]', '[data-win]', '[data-expr]'].forEach((s) => el(s).addEventListener('change', run));
  el('[data-noise]').addEventListener('input', rerun);
  el('[data-comps]').addEventListener('change', (e) => {
    const i = e.target.dataset.ci;
    if (i === undefined) return;
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v)) { comps[+i][+e.target.dataset.cj] = v; el('[data-preset]').value = 'custom'; run(); }
  });
  el('[data-comps]').addEventListener('click', (e) => {
    const d = e.target.closest('[data-del]');
    if (d) { comps.splice(+d.dataset.del, 1); renderComps(); run(); }
  });
  el('[data-add]').addEventListener('click', () => { comps.push([Math.round(+el('[data-fs]').value / 8), 0.5, 0]); renderComps(); run(); });
  el('[data-ftype]').addEventListener('change', filter);
  ['[data-f1]', '[data-f2]'].forEach((s) => el(s).addEventListener('input', debounce(filter, 60)));
  el('[data-bench]').addEventListener('click', bench);

  loadPreset('red');
  let benched = false;
  return { show() { run(); if (!benched) { benched = true; setTimeout(bench, 600); } } };
}
