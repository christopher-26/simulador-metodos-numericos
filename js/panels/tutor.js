// Asesor de métodos (reglas) + Tutor IA con Claude usando la clave API del propio usuario.
import { conditionInfo, conditionLabel, diagDominance, spectralRadius, iterationMatrix, gauss, reorderForDominance } from '../numeric.js';
import { $, $$, fmt, esc, getSystem, onSystem, mountSystemEditor, getContext, varNames } from '../ui.js';

const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (más capaz)' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (equilibrado)' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (más económico)' },
];

const SYSTEM_PROMPT = `Eres un tutor de Métodos Numéricos para estudiantes de ingeniería (civil, sistemas y empresarial) de la Universidad Continental, en Perú. Acompañas un simulador de la Unidad 4: sistemas lineales (eliminación de Gauss con pivoteo, factorización LU, condición numérica), métodos iterativos (Jacobi, Gauss-Seidel, SOR y sus criterios de convergencia) y transformada de Fourier (series, DFT, FFT, análisis espectral).

Cómo respondes:
- En español claro y cercano, con frases cortas. Entre 80 y 220 palabras salvo que pidan más detalle.
- Explica el porqué antes que la receta, y conecta con el resultado que el estudiante tiene en pantalla (viene en el contexto).
- Cuando haya cálculo, muestra los pasos con números concretos. Escribe la matemática con símbolos Unicode (x₁, ρ(T), ‖A‖∞, ≈, Σ), nunca con LaTeX.
- Si el estudiante pide la respuesta de un ejercicio que parece de evaluación, guíalo con preguntas y pistas en vez de dársela completa.
- Si algo del contexto parece un error del usuario (por ejemplo, una matriz sin dominancia diagonal en Jacobi), dilo con tacto y sugiere qué probar en el simulador.
- Termina, cuando ayude, con una pregunta corta para comprobar que entendió.`;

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
      <h3>Tutor IA</h3>
      <details class="keybox" data-keybox>
        <summary>Conectar tu clave de Claude</summary>
        <p class="hint">El tutor usa la API de Claude con tu propia clave (consíguela en console.anthropic.com). La clave se guarda solo en este navegador y se envía únicamente a api.anthropic.com.</p>
        <div class="controls">
          <label class="field compact grow"><span>Clave API</span><input type="password" data-key autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></label>
          <label class="field compact"><span>Modelo</span><select data-model>${MODELS.map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></label>
          <label class="check"><input type="checkbox" data-remember> Recordar en este dispositivo</label>
        </div>
      </details>
      <div class="chat" data-chat aria-live="polite"><p class="chat-empty">Pregunta lo que no te quedó claro. El tutor ve un resumen de tus últimos resultados en el simulador.</p></div>
      <div class="chips" data-chips>
        <button type="button" class="chip">Explícame el último resultado que obtuve</button>
        <button type="button" class="chip">¿Qué método me conviene para este sistema y por qué?</button>
        <button type="button" class="chip">¿Por qué Gauss-Seidel puede diverger si Jacobi converge?</button>
        <button type="button" class="chip">Dame un ejercicio parecido para practicar</button>
        <button type="button" class="chip">¿Para qué sirve la FFT en mi carrera?</button>
      </div>
      <form class="ask" data-ask>
        <textarea data-q rows="2" placeholder="Escribe tu pregunta…" aria-label="Pregunta para el tutor"></textarea>
        <button class="btn" type="submit" data-send>Preguntar</button>
      </form>
    </section>`;
  mountSystemEditor($('[data-editor]', root));
  const el = (s) => $(s, root);
  const keyIn = el('[data-key]');
  const remember = el('[data-remember]');
  const saved = localStorage.getItem('u4-claude-key') || sessionStorage.getItem('u4-claude-key') || '';
  keyIn.value = saved;
  remember.checked = !!localStorage.getItem('u4-claude-key');
  el('[data-model]').value = localStorage.getItem('u4-claude-model') || MODELS[0].id;
  if (!saved) el('[data-keybox]').open = true;
  const storeKey = () => {
    const k = keyIn.value.trim();
    sessionStorage.setItem('u4-claude-key', k);
    if (remember.checked && k) localStorage.setItem('u4-claude-key', k); else localStorage.removeItem('u4-claude-key');
  };
  keyIn.addEventListener('change', storeKey);
  remember.addEventListener('change', storeKey);
  el('[data-model]').addEventListener('change', (e) => localStorage.setItem('u4-claude-model', e.target.value));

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
  const history = [];
  let busy = false;
  const chat = el('[data-chat]');

  function md(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/^\s*[-•]\s+(.*)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
      .replace(/\n{2,}/g, '</p><p>')
      .replace(/\n/g, '<br>');
  }
  function bubble(role, text) {
    $('.chat-empty', chat)?.remove();
    const d = document.createElement('div');
    d.className = `msg ${role}`;
    d.innerHTML = role === 'user' ? `<p>${esc(text)}</p>` : `<p>${md(text)}</p>`;
    chat.appendChild(d);
    chat.scrollTop = chat.scrollHeight;
    return d;
  }

  async function ask(q) {
    if (busy || !q.trim()) return;
    const key = keyIn.value.trim();
    if (!key) {
      el('[data-keybox]').open = true;
      keyIn.focus();
      bubble('assistant', 'Para usar el tutor, pega tu clave API de Claude arriba. Mientras tanto, la recomendación del asesor funciona sin clave.');
      return;
    }
    storeKey();
    busy = true;
    el('[data-send]').disabled = true;
    bubble('user', q);
    const out = bubble('assistant', '…');
    out.classList.add('pending');
    const ctx = getContext();
    const { A, b, vars } = getSystem();
    const sysTxt = A.map((r, i) => `${r.map((v, j) => `${v}·${varNames(A.length, vars)[j]}`).join(' + ')} = ${b[i]}`).join('\n');
    const contextBlock = `Contexto actual del simulador (no lo repitas, úsalo):\nSistema cargado (${A.length}×${A.length}):\n${sysTxt}\n\nRecomendación del asesor:\n${advise()}\n\nÚltimos resultados por módulo:\n${Object.entries(ctx).map(([k, v]) => `- ${k}: ${v.summary}`).join('\n') || '- (aún no hay resultados)'}`;
    history.push({ role: 'user', content: [{ type: 'text', text: `${contextBlock}\n\nPregunta del estudiante: ${q}` }] });
    let text = '';
    try {
      const { default: Anthropic } = await import('https://esm.sh/@anthropic-ai/sdk@latest');
      const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
      const model = el('[data-model]').value;
      const params = {
        model,
        max_tokens: 2000,
        system: SYSTEM_PROMPT,
        messages: history,
        output_config: { effort: 'low' },
      };
      const withFallback = model === 'claude-opus-5-5' || model === 'claude-sonnet-5-5';
      const stream = withFallback
        ? client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
        : client.messages.stream(params);
      stream.on('text', (delta) => {
        text += delta;
        out.classList.remove('pending');
        out.innerHTML = `<p>${md(text)}</p>`;
        chat.scrollTop = chat.scrollHeight;
      });
      const final = await stream.finalMessage();
      if (final.stop_reason === 'refusal') {
        text = 'El modelo no pudo responder esta pregunta. Intenta formularla de otra manera, centrada en el tema del curso.';
        out.innerHTML = `<p>${md(text)}</p>`;
      }
      history.push({ role: 'assistant', content: final.content });
    } catch (err) {
      history.pop();
      const status = err?.status;
      const why = status === 401 ? 'La clave API no es válida. Revísala.'
        : status === 429 ? 'Se superó el límite de uso de la clave. Espera un momento e intenta de nuevo.'
          : status === 400 ? `La API rechazó la solicitud: ${err.message}`
            : `No se pudo conectar con Claude (${err?.message || err}). Revisa tu conexión.`;
      out.classList.add('error');
      out.innerHTML = `<p>${esc(why)}</p>`;
    } finally {
      out.classList.remove('pending');
      busy = false;
      el('[data-send]').disabled = false;
    }
  }

  el('[data-ask]').addEventListener('submit', (e) => { e.preventDefault(); const q = el('[data-q]').value; el('[data-q]').value = ''; ask(q); });
  el('[data-q]').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el('[data-ask]').requestSubmit(); } });
  $$('.chip', root).forEach((c) => c.addEventListener('click', () => ask(c.textContent)));
  onSystem(() => { if (!root.hidden) advise(); });
  return { show: advise };
}
