// Asesor de métodos (reglas) + tutor que responde al instante, sin clave, sin registro y sin internet.
import { conditionInfo, conditionLabel, diagDominance, spectralRadius, iterationMatrix, gauss, reorderForDominance } from '../numeric.js';
import { $, $$, fmt, esc, getSystem, onSystem, mountSystemEditor, getContext, varNames } from '../ui.js';
import { reply, md, typeInto, localAI, references, mountLocalAI } from '../freeai.js';
import { randomSystem } from '../ui.js';

const KB = [
  { id: 'gauss', keys: ['gauss', 'eliminacion', 'pivote', 'pivoteo'], text: 'La **eliminación de Gauss** convierte Ax = b en un sistema triangular superior con operaciones de fila (Fᵢ ← Fᵢ − m·Fₖ) y luego despeja de abajo hacia arriba. El **pivoteo parcial** intercambia filas para usar como pivote el mayor valor absoluto de la columna: evita dividir entre cero y reduce el error de redondeo. Cuesta ≈ 2n³/3 operaciones.' },
  { id: 'lu', keys: ['lu', 'factoriz', 'doolittle'], text: 'La **factorización LU** escribe PA = LU (L triangular inferior con unos en la diagonal, U triangular superior). Se calcula una vez (≈ 2n³/3 operaciones) y luego cada vector b se resuelve con dos sustituciones baratas (≈ 2n²): Ly = Pb y Ux = y. Conviene cuando la misma matriz se usa con muchos b.' },
  { id: 'cond', keys: ['condicion', 'condicionad', 'kappa', 'sensib'], text: 'El **número de condición** κ(A) = ‖A‖·‖A⁻¹‖ mide cuánto se amplifica un error relativo de los datos en la solución: ‖δx‖/‖x‖ ≤ κ·‖δb‖/‖b‖. Si κ ≈ 10ᵏ se pueden perder unas k cifras significativas. Las matrices de Hilbert son el ejemplo clásico de mal condicionamiento.' },
  { id: 'iter', keys: ['jacobi', 'seidel', 'iterativ', 'diverg', 'converg'], text: '**Jacobi** calcula todas las incógnitas nuevas con los valores de la iteración anterior; **Gauss-Seidel** usa cada valor nuevo apenas lo calcula, por eso suele converger más rápido. Ambos convergen si el radio espectral de su matriz de iteración ρ(T) < 1; la **dominancia diagonal estricta** lo garantiza. Sin dominancia, puede pasar que uno converja y el otro no (prueba el ejemplo «Jacobi converge y Gauss-Seidel no»).' },
  { id: 'sor', keys: ['sor', 'relajacion', 'omega'], text: '**SOR** es Gauss-Seidel con un factor de relajación ω: xᵢ ← (1−ω)·xᵢ + ω·(valor de Gauss-Seidel). Con 1 < ω < 2 acelera la convergencia; el ω óptimo es 2/(1 + √(1 − ρ_J²)). En la placa térmica de Casos reales reduce las iteraciones de miles a decenas.' },
  { id: 'fft', keys: ['fft', 'dft', 'fourier', 'espectro', 'frecuencia'], text: 'La **DFT** descompone una señal de N muestras en N frecuencias: X[k] = Σ x[n]·e^(−2πikn/N), con N² operaciones. La **FFT** (Cooley-Tukey) obtiene lo mismo con (N/2)·log₂N operaciones dividiendo el problema en mitades. La resolución en frecuencia es Δf = fs/N y la máxima frecuencia visible es fs/2 (Nyquist). Se usa en vibraciones, audio, redes eléctricas y procesamiento de imágenes.' },
  { id: 'alias', keys: ['alias', 'nyquist', 'muestreo'], text: 'Si una señal tiene frecuencias mayores que fs/2 (frecuencia de **Nyquist**), al muestrearla aparecen falsamente en frecuencias más bajas: es el **aliasing**. Por eso hay que muestrear a más del doble de la frecuencia máxima.' },
  { id: 'series', keys: ['gibbs', 'serie', 'armonic'], text: 'Una **serie de Fourier** escribe una función periódica como a₀/2 + Σ(aₙ cos nx + bₙ sen nx). Cerca de un salto la suma parcial se pasa ~9 % sin importar cuántos términos uses: es el **fenómeno de Gibbs**.' },
  { id: 'aplica', keys: ['sirve', 'para que', 'carrera', 'vida real', 'aplica'], text: 'Estos métodos aparecen en todas las carreras:\n\n- **Civil:** análisis estructural (armaduras y marcos son sistemas Ax = b), distribución de temperatura y flujo en redes de tuberías; la FFT analiza vibraciones de puentes y edificios.\n- **Sistemas:** gráficos 3D, aprendizaje automático (sistemas enormes resueltos por iteración), compresión de audio e imagen (MP3 y JPEG usan transformadas).\n- **Empresarial:** modelos de insumo-producto de Leontief, optimización de recursos y pronósticos con estacionalidad detectada con Fourier.' },
  { default: true, keys: [], text: 'Puedo explicarte la eliminación de Gauss, LU, el número de condición, Jacobi, Gauss-Seidel, SOR, la DFT, la FFT y las series de Fourier. También puedo **ponerte un ejercicio** o **explicarte lo último que hiciste**. Prueba: «¿por qué Gauss-Seidel converge más rápido que Jacobi?».' },
];

const AI_SYSTEM = 'Eres el tutor de Métodos Numéricos (Unidad 4: eliminación de Gauss, factorización LU, número de condición, Jacobi, Gauss-Seidel, SOR, DFT, FFT y series de Fourier) para estudiantes de ingeniería de la Universidad Continental, en Perú. Responde SIEMPRE en español, claro y breve (máximo 90 palabras, sin repetir la referencia), con la intuición antes que la fórmula. Usa la REFERENCIA DEL CURSO y los datos del simulador como fuente principal y no inventes resultados. Escribe la matemática con símbolos simples, sin LaTeX.';

const MODULE_KEYS = { gauss: 'gauss', lu: 'lu', cond: 'cond', iter: 'iter', fourier: 'fft', series: 'series', mic: 'fft', casos: 'aplica' };

function exercise() {
  if (Math.random() < 0.6) {
    const { A, b } = randomSystem(3, true, Date.now());
    const sol = gauss(A, b).x.map((v) => Math.round(v));
    const eqs = A.map((r, i) => r.map((a, j) => [a, 'xyz'[j]]).filter(([a]) => a !== 0)
      .map(([a, v], k) => `${k === 0 ? (a < 0 ? '−' : '') : a < 0 ? ' − ' : ' + '}${Math.abs(a) === 1 ? '' : Math.abs(a)}${v}`).join('') + ` = ${String(b[i]).replace('-', '−')}`).join('\n');
    return `**Ejercicio:** resuelve este sistema con eliminación de Gauss (con pivoteo parcial) y luego verifica si Jacobi converge.\n\n${eqs}\n\n[[x = ${sol[0]}, y = ${sol[1]}, z = ${sol[2]}. La matriz es diagonalmente dominante, así que Jacobi y Gauss-Seidel convergen. Cópialo en el modo «Ecuaciones» del simulador para ver cada paso.]]`;
  }
  const f1 = [50, 60, 120, 200, 700][Math.floor(Math.random() * 5)];
  const fs = [256, 500, 1000][Math.floor(Math.random() * 3)];
  const N = [256, 512, 1024][Math.floor(Math.random() * 3)];
  const alias = f1 > fs / 2;
  return `**Ejercicio (FFT):** la señal x(t) = sen(2π·${f1}·t) se muestrea con fs = ${fs} Hz y N = ${N} muestras. ¿Cuál es la resolución Δf? ¿Cuál es la frecuencia de Nyquist? ¿En qué frecuencia aparecerá el pico?\n\n[[Δf = fs/N = ${(fs / N).toFixed(4)} Hz. Nyquist = fs/2 = ${fs / 2} Hz. ${alias ? `Como ${f1} Hz > ${fs / 2} Hz hay aliasing: el pico aparece en |${fs} − ${f1}| = ${Math.abs(fs - f1)} Hz${Math.abs(fs - f1) > fs / 2 ? ' (y se refleja otra vez)' : ''}.` : `El pico aparece en ${f1} Hz.`} La FFT necesita (N/2)·log₂N = ${(N / 2) * Math.log2(N)} operaciones contra N² = ${N * N} de la DFT.]]`;
}

export function initTutor(root) {

  root.innerHTML = `
    <header class="panel-head">
      <h2>Asesor y tutor con IA</h2>
      <p class="lede">El asesor revisa tu sistema y recomienda qué método usar y por qué. El tutor con IA responde tus dudas usando lo que tienes en pantalla en el simulador.</p>
    </header>
    <section class="card" data-editor></section>
    <section class="card">
      <h3>Recomendación para este sistema</h3>
      <div class="advice" data-advice></div>
    </section>
    <section class="card tutor">
      <h3>Tutor del curso</h3>
      <p class="hint">Responde al instante, también sin internet. Ve tus últimos resultados y te pone ejercicios con solución.</p>
      <div class="chat" data-chat aria-live="polite"><p class="chat-empty">Pregunta lo que no te quedó claro. El tutor ve un resumen de tus últimos resultados en el simulador.</p></div>
      <div class="chips" data-chips>
        <button type="button" class="chip">Explícame el último resultado que obtuve</button>
        <button type="button" class="chip">¿Qué método me conviene para este sistema y por qué?</button>
        <button type="button" class="chip">¿Por qué Gauss-Seidel puede diverger si Jacobi converge?</button>
        <button type="button" class="chip">Ponme un ejercicio para practicar</button>
        <button type="button" class="chip">¿Para qué sirve la FFT en mi carrera?</button>
      </div>
      <div data-localai></div>
      <form class="ask" data-ask>
        <textarea data-q rows="2" placeholder="Escribe tu pregunta…" aria-label="Pregunta para el tutor"></textarea>
        <button class="btn" type="submit" data-send>Preguntar</button>
      </form>
    </section>`;
  mountSystemEditor($('[data-editor]', root));
  const el = (s) => $(s, root);

  // ---------- asesor ----------
  function advise() {
    const { A, b, vars } = getSystem();
    const n = A.length;
    const names = varNames(n, vars);
    const items = [];
    const g = gauss(A, b);
    const ci = conditionInfo(A);
    const sym = A.every((r, i) => r.every((v, j) => Math.abs(v - A[j][i]) < 1e-12));
    const dd = diagDominance(A);
    const zeroDiag = A.some((r, i) => r[i] === 0);
    const rJ = zeroDiag ? NaN : spectralRadius(iterationMatrix(A, 'jacobi'));
    const rG = zeroDiag ? NaN : spectralRadius(iterationMatrix(A, 'gs'));
    if (!g.ok || ci.singular) {
      items.push(['bad', 'La matriz es singular', 'det(A) = 0: el sistema no tiene solución única (o no tiene ninguna). Revisa si dos ecuaciones son proporcionales.']);
    } else {
      items.push(['good', 'Solución directa', `Con Gauss con pivoteo parcial: ${names.map((v, i) => `${esc(v)} = ${fmt(g.x[i], 5)}`).join(', ')}.`]);
      const lab = conditionLabel(ci.condInf);
      items.push([lab.level, `Condición κ∞ = ${fmt(ci.condInf, 3)}`, `${lab.text} Se pueden perder hasta ~${fmt(Math.max(0, ci.digitsLost), 2)} cifras significativas.`]);
    }
    items.push(['', n <= 50 ? 'Para un sistema pequeño y denso' : 'Para un sistema grande', n <= 50
      ? `Con n = ${n} usa Gauss con pivoteo parcial. Si vas a resolver con la misma matriz muchos vectores b distintos, factoriza una vez con LU y reutilízala.${sym ? ' Además A es simétrica: podrías usar Cholesky si es definida positiva.' : ''}`
      : 'Prefiere métodos iterativos si la matriz es dispersa: Gauss cuesta ≈ 2n³/3 operaciones.']);
    if (zeroDiag) {
      const ro = reorderForDominance(A, b);
      items.push(['warn', 'Hay ceros en la diagonal', `Jacobi y Gauss-Seidel no pueden empezar. ${ro ? 'Reordenando filas la matriz queda dominante: hazlo en el módulo de métodos iterativos.' : 'Reordena filas para evitarlo.'}`]);
    } else {
      const lvl = rG < 1 && rJ < 1 ? 'good' : rG < 1 || rJ < 1 ? 'warn' : 'bad';
      let txt = `ρ(T) de Jacobi = ${fmt(rJ, 4)} y de Gauss-Seidel = ${fmt(rG, 4)}. `;
      if (dd.strict) txt += 'La matriz es estrictamente diagonal dominante, así que ambos convergen con seguridad. ';
      if (rJ < 1 && rG >= 1) txt += 'Caso curioso: Jacobi converge pero Gauss-Seidel no. La dominancia diagonal no se cumple y cada método tiene su propia matriz de iteración.';
      else if (rG < 1 && rJ >= 1) txt += 'Solo Gauss-Seidel converge.';
      else if (rG < 1) txt += `Gauss-Seidel debería necesitar unas ${Math.ceil(Math.log(1e-6) / Math.log(Math.max(rG, 1e-9)))} iteraciones para tolerancia 10⁻⁶${rJ > 0 ? ` y Jacobi unas ${Math.ceil(Math.log(1e-6) / Math.log(Math.max(rJ, 1e-9)))}` : ''}.`;
      else txt += 'Ninguno converge: usa un método directo o reordena filas.';
      items.push([lvl, 'Métodos iterativos', txt]);
    }
    el('[data-advice]').innerHTML = items.map(([lvl, h, p]) => `<div class="advice-item ${lvl}"><h4>${h}</h4><p>${p}</p></div>`).join('');
    return items.map(([, h, p]) => `${h}: ${p.replace(/<[^>]+>/g, '')}`).join('\n');
  }

  // ---------- chat ----------
  let busy = false;
  const chat = el('[data-chat]');
  function bubble(role, text) {
    $('.chat-empty', chat)?.remove();
    const d = document.createElement('div');
    d.className = `msg ${role}`;
    d.innerHTML = role === 'user' ? `<p>${esc(text)}</p>` : `<p>${md(text, esc)}</p>`;
    chat.appendChild(d);
    chat.scrollTop = chat.scrollHeight;
    return d;
  }

  const aiReady = mountLocalAI(el('[data-localai]'));
  const history = [];
  async function ask(q) {
    if (busy || !q.trim()) return;
    busy = true;
    el('[data-send]').disabled = true;
    bubble('user', q);
    const out = bubble('assistant', 'Pensando…');
    out.classList.add('pending');
    const p = out.querySelector('p');
    advise();
    const ctx = Object.fromEntries(Object.entries(getContext()).map(([k, v]) => [k, v.summary]));
    const instant = reply(q, { kb: KB, context: ctx, moduleKeys: MODULE_KEYS, exercise });
    const finish = () => { busy = false; el('[data-send]').disabled = false; chat.scrollTop = chat.scrollHeight; };
    if (!aiReady() || /(ejercicio|practicar|practica|reto)/i.test(q)) {
      setTimeout(() => { out.classList.remove('pending'); typeInto(p, md(instant, esc), finish); }, 450);
      return;
    }
    // 1) Si el curso tiene una explicación para esta pregunta, sale al instante.
    const refs = references(q, KB, 1);
    let aiOut = out;
    if (refs) {
      await new Promise((r) => setTimeout(r, 350));
      out.classList.remove('pending');
      await new Promise((r) => typeInto(p, md(instant, esc), r));
      aiOut = bubble('assistant ai', 'La IA de tu dispositivo está escribiendo…');
      aiOut.classList.add('pending');
    }
    // 2) La IA del dispositivo escribe su propia respuesta, corta, con el curso y tus datos como referencia.
    const ap = aiOut.querySelector('p');
    const { A, b, vars } = getSystem();
    const sysTxt = A.map((r, i) => `${r.map((v, j) => `${v}·${varNames(A.length, vars)[j]}`).join(' + ')} = ${b[i]}`).join('\n');
    const results = Object.entries(ctx).slice(-2).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- (sin resultados todavía)';
    const messages = [
      { role: 'system', content: AI_SYSTEM },
      ...history.slice(-2),
      { role: 'user', content: `REFERENCIA DEL CURSO:\n${refs || 'No hay referencia específica.'}\n\nSISTEMA CARGADO:\n${sysTxt}\n\nRESULTADOS DEL ESTUDIANTE:\n${results}\n\nPREGUNTA: ${q}` },
    ];
    try {
      const text = await localAI.chat(messages, (t) => { aiOut.classList.remove('pending'); ap.innerHTML = `<b class="ai-tag">IA en tu dispositivo:</b> ${md(t, esc)}`; chat.scrollTop = chat.scrollHeight; });
      history.push({ role: 'user', content: q }, { role: 'assistant', content: text });
    } catch {
      aiOut.classList.remove('pending');
      if (refs) aiOut.remove(); else ap.innerHTML = md(instant, esc);
    }
    finish();
  }

  el('[data-ask]').addEventListener('submit', (e) => { e.preventDefault(); const q = el('[data-q]').value; el('[data-q]').value = ''; ask(q); });
  el('[data-q]').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el('[data-ask]').requestSubmit(); } });
  $$('.chip', root).forEach((c) => c.addEventListener('click', () => ask(c.textContent)));
  onSystem(() => { if (!root.hidden) advise(); });
  return { show: advise };
}
