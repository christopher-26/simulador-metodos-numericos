// Analizador de espectro en vivo: la FFT propia aplicada al micrófono o a un tono de prueba.
import { fft, hann } from '../numeric.js';
import { $, fmt, C, setContext } from '../ui.js';

const NOTES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export function noteOf(f) {
  if (!(f > 0)) return null;
  const m = 69 + 12 * Math.log2(f / 440);
  const r = Math.round(m);
  return { name: `${NOTES[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`, cents: Math.round((m - r) * 100) };
}

export function initMic(root) {
  root.innerHTML = `
    <header class="panel-head">
      <h2>Espectro en vivo</h2>
      <p class="lede">La misma FFT del curso, ahora en tiempo real: cada fotograma toma 4096 muestras del micrófono, aplica una ventana de Hann y calcula el espectro. Silba, canta, toca un instrumento o acerca el celular a un motor.</p>
    </header>
    <section class="card">
      <div class="row wrap">
        <button class="btn" type="button" data-mic>Usar micrófono</button>
        <button class="btn ghost" type="button" data-tone>Usar tono de prueba</button>
        <button class="btn ghost" type="button" data-stop disabled>Detener</button>
        <label class="field compact grow" data-tone-wrap hidden><span>Frecuencia del tono: <b data-tf-v></b></span><input data-tf type="range" min="50" max="2000" value="440"></label>
        <label class="check" data-audible-wrap hidden><input type="checkbox" data-audible> Escucharlo</label>
      </div>
      <p class="sys-msg" data-msg role="status">El audio se procesa solo en tu dispositivo, no se graba ni se envía.</p>
      <div class="live">
        <div class="live-read">
          <span class="live-f" data-f>— Hz</span>
          <span class="live-note" data-note>Nota: —</span>
          <span class="live-cents" data-cents></span>
          <div class="tuner" aria-hidden="true"><span data-needle></span></div>
          <p class="hint">Resolución: <span data-res>—</span></p>
        </div>
        <div class="live-canvases">
          <canvas data-spec width="900" height="260" aria-label="Espectro de frecuencias en vivo"></canvas>
          <canvas data-water width="900" height="200" aria-label="Espectrograma en cascada"></canvas>
        </div>
      </div>
      <p class="hint">Arriba: amplitud de cada frecuencia (escala logarítmica de 50 Hz a 5 kHz). Abajo: espectrograma, el tiempo corre hacia abajo y el color indica intensidad.</p>
    </section>`;

  const el = (s) => $(s, root);
  let ac = null;
  let analyser = null;
  let stream = null;
  let osc = null;
  let gain = null;
  let raf = null;
  const N = 4096;
  const buf = new Float32Array(N);
  const win = hann(N);

  async function ensureCtx() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') await ac.resume();
    analyser = ac.createAnalyser();
    analyser.fftSize = N;
    analyser.smoothingTimeConstant = 0;
  }

  function stopAll() {
    cancelAnimationFrame(raf); raf = null;
    stream?.getTracks().forEach((t) => t.stop()); stream = null;
    try { osc?.stop(); } catch { /* ya detenido */ }
    osc = null;
    el('[data-stop]').disabled = true;
    el('[data-tone-wrap]').hidden = true;
    el('[data-audible-wrap]').hidden = true;
  }

  el('[data-mic]').addEventListener('click', async () => {
    stopAll();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      await ensureCtx();
      ac.createMediaStreamSource(stream).connect(analyser);
      el('[data-msg]').textContent = 'Escuchando el micrófono. El audio no sale de tu dispositivo.';
      start();
    } catch (e) {
      el('[data-msg]').textContent = `No se pudo abrir el micrófono (${e.name}). Revisa el permiso del navegador o usa el tono de prueba.`;
    }
  });
  el('[data-tone]').addEventListener('click', async () => {
    stopAll();
    await ensureCtx();
    osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = +el('[data-tf]').value;
    gain = ac.createGain();
    gain.gain.value = 0;
    osc.connect(analyser);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    el('[data-tone-wrap]').hidden = false;
    el('[data-audible-wrap]').hidden = false;
    el('[data-msg]').textContent = 'Tono de diente de sierra: fíjate en sus armónicos (2f, 3f, 4f…).';
    start();
  });
  el('[data-tf]').addEventListener('input', (e) => { el('[data-tf-v]').textContent = `${e.target.value} Hz`; if (osc) osc.frequency.value = +e.target.value; });
  el('[data-audible]').addEventListener('change', (e) => { if (gain) gain.gain.value = e.target.checked ? 0.08 : 0; });
  el('[data-stop]').addEventListener('click', () => { stopAll(); el('[data-msg]').textContent = 'Detenido.'; });
  el('[data-tf-v]').textContent = `${el('[data-tf]').value} Hz`;

  function start() {
    el('[data-stop]').disabled = false;
    const fs = ac.sampleRate;
    el('[data-res]').textContent = `Δf = fs/N = ${fmt(fs / N, 3)} Hz (fs = ${fs} Hz, N = ${N})`;
    const spec = el('[data-spec]');
    const water = el('[data-water]');
    const sc = spec.getContext('2d');
    const wc = water.getContext('2d');
    const fMin = 50;
    const fMax = Math.min(5000, fs / 2);
    const xOf = (f, W) => (Math.log(f / fMin) / Math.log(fMax / fMin)) * W;
    let smooth = 0;

    function frame() {
      analyser.getFloatTimeDomainData(buf);
      const X = fft(Array.from(buf, (v, i) => v * win[i]));
      const half = N / 2;
      const mag = new Float64Array(half);
      let kMax = 1;
      for (let k = 1; k < half; k++) {
        mag[k] = Math.hypot(X.re[k], X.im[k]) / (N / 4);
        const f = (k * fs) / N;
        if (f >= fMin && f <= fMax && mag[k] > mag[kMax]) kMax = k;
      }
      // interpolación parabólica del pico
      const a = Math.log(mag[kMax - 1] + 1e-12);
      const b = Math.log(mag[kMax] + 1e-12);
      const c = Math.log(mag[kMax + 1] + 1e-12);
      const delta = (0.5 * (a - c)) / (a - 2 * b + c || 1);
      const fPeak = ((kMax + delta) * fs) / N;
      const db = 20 * Math.log10(mag[kMax] + 1e-12);
      const W = spec.width;
      const H = spec.height;
      sc.clearRect(0, 0, W, H);
      sc.strokeStyle = '#D6DFEA';
      sc.fillStyle = '#586883';
      sc.font = `${12 * (W / spec.clientWidth || 1)}px JetBrains Mono, monospace`;
      [100, 200, 500, 1000, 2000, 5000].filter((f) => f <= fMax).forEach((f) => {
        const x = xOf(f, W);
        sc.beginPath(); sc.moveTo(x, 0); sc.lineTo(x, H); sc.stroke();
        sc.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x + 3, H - 6);
      });
      sc.beginPath();
      sc.strokeStyle = C.pivot;
      sc.lineWidth = 2;
      let first = true;
      for (let k = 1; k < half; k++) {
        const f = (k * fs) / N;
        if (f < fMin || f > fMax) continue;
        const v = Math.max(0, Math.min(1, (20 * Math.log10(mag[k] + 1e-12) + 100) / 100));
        const x = xOf(f, W);
        const y = H - v * (H - 20);
        if (first) { sc.moveTo(x, y); first = false; } else sc.lineTo(x, y);
      }
      sc.stroke();
      // cascada
      const WW = water.width;
      const HH = water.height;
      wc.drawImage(water, 0, 0, WW, HH - 2, 0, 2, WW, HH - 2);
      for (let x = 0; x < WW; x += 2) {
        const f = fMin * Math.pow(fMax / fMin, x / WW);
        const k = Math.round((f * N) / fs);
        const v = Math.max(0, Math.min(1, (20 * Math.log10(mag[k] + 1e-12) + 90) / 80));
        wc.fillStyle = heat(v);
        wc.fillRect(x, 0, 2, 2);
      }
      const loud = db > -60;
      if (loud) {
        smooth = smooth ? 0.7 * smooth + 0.3 * fPeak : fPeak;
        if (Math.abs(fPeak - smooth) / smooth > 0.06) smooth = fPeak;
        const nt = noteOf(smooth);
        el("[data-f]").textContent = `${smooth.toFixed(1)} Hz`;
        el('[data-note]').textContent = `Nota: ${nt.name}`;
        el('[data-cents]').textContent = `${nt.cents > 0 ? '+' : ''}${nt.cents} cents`;
        el('[data-needle]').style.transform = `translateX(${nt.cents}%)`;
        setContext('mic', `Frecuencia dominante en vivo ≈ ${fmt(smooth, 5)} Hz (${nt.name}, ${nt.cents} cents).`);
      } else {
        el('[data-f]').textContent = '— Hz';
      }
      raf = requestAnimationFrame(frame);
    }
    frame();
  }

  function heat(v) {
    const stops = [[243, 246, 250], [157, 180, 240], [42, 79, 214], [192, 37, 95], [90, 15, 46]];
    const p = v * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(p));
    const t = p - i;
    const c = stops[i].map((a, j) => Math.round(a + (stops[i + 1][j] - a) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  return { show() {}, hide: stopAll };
}
