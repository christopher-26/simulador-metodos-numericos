// Tutor del curso que responde al instante, sin clave, sin registro y sin internet.
// Elige la explicación más cercana a la pregunta, comenta los resultados del simulador y genera ejercicios.

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function bestMatches(q, kb, max = 2) {
  const n = norm(q);
  return kb
    .filter((k) => !k.default)
    .map((k) => ({ k, s: k.keys.reduce((acc, key) => acc + (n.includes(key) ? key.length : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, max)
    .map((x) => x.k);
}

/**
 * @param {string} q pregunta
 * @param {{kb: Array, context: Object<string,string>, moduleKeys: Object<string,string>, exercise: Function}} opts
 */
export function reply(q, { kb, context = {}, moduleKeys = {}, exercise }) {
  const n = norm(q);
  if (exercise && /(ejercicio|practicar|practica|problema|reto)/.test(n)) return exercise();
  const ctxEntries = Object.entries(context);
  if (/(ultimo|lo que hice|mi resultado|explica(me)? (el|lo|mi)|que hice|pantalla)/.test(n)) {
    if (!ctxEntries.length) return 'Todavía no usaste ningún módulo del simulador. Prueba uno (por ejemplo, ingresa una función o un sistema), vuelve aquí y pregúntame «explícame lo último que hice».';
    const [mod, summary] = ctxEntries[ctxEntries.length - 1];
    const topic = kb.find((k) => k.id === moduleKeys[mod]);
    return `**Lo último que hiciste:** ${summary}\n\n${topic ? topic.text : ''}\n\n¿Qué parte quieres que detallemos?`;
  }
  const hits = bestMatches(q, kb);
  if (hits.length) return hits.map((h) => h.text).join('\n\n');
  return kb.find((k) => k.default)?.text || 'No tengo una explicación para eso todavía.';
}

export function md(s, esc) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^\s*[-•]\s+(.*)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/\[\[(.+?)\]\]/gs, '<details class="sol"><summary>Ver solución</summary>$1</details>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');
}

/** Muestra la respuesta como si se escribiera, para que se lea por partes. */
export function typeInto(node, html, done) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { node.innerHTML = html; done?.(); return; }
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  tmp.querySelectorAll('details').forEach((d) => d.remove());
  const full = tmp.textContent;
  const t0 = performance.now();
  const duration = Math.min(1400, 6 * full.length);
  const tick = () => {
    const i = Math.floor((full.length * (performance.now() - t0)) / duration);
    if (i >= full.length) { node.innerHTML = html; done?.(); return; }
    node.textContent = full.slice(0, i);
    setTimeout(tick, 30);
  };
  tick();
}

// ---------- IA que corre dentro del navegador (WebLLM + WebGPU) ----------
// Sin clave, sin servidor y sin costo: el modelo se descarga una vez, se guarda en el navegador y corre en el dispositivo.
const LIB = 'https://esm.run/@mlc-ai/web-llm@0.2.79';
const FLAG = 'ia-local-activa';

export const localAI = {
  engine: null,
  loading: null,
  model: null,
  get wanted() { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } },
  async supported() {
    if (!navigator.gpu) return false;
    try { return !!(await navigator.gpu.requestAdapter()); } catch { return false; }
  },
  async pickModel() {
    const adapter = await navigator.gpu.requestAdapter();
    const f16 = adapter?.features?.has('shader-f16');
    const small = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.deviceMemory && navigator.deviceMemory < 2);
    const size = small ? '0.5B' : '1.5B';
    return { id: `Qwen2.5-${size}-Instruct-${f16 ? 'q4f16_1' : 'q4f32_1'}-MLC`, size: small ? '≈ 400 MB' : '≈ 1 GB' };
  },
  load(onProgress) {
    if (this.engine) return Promise.resolve(this.engine);
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const webllm = await import(LIB);
      const { id } = await this.pickModel();
      this.model = id;
      this.engine = await webllm.CreateMLCEngine(id, { initProgressCallback: (p) => onProgress?.(p.progress ?? 0, p.text ?? '') });
      try { localStorage.setItem(FLAG, '1'); } catch { /* sin almacenamiento */ }
      return this.engine;
    })();
    this.loading.catch(() => { this.loading = null; });
    return this.loading;
  },
  async chat(messages, onDelta) {
    const stream = await this.engine.chat.completions.create({ messages, stream: true, temperature: 0.2, max_tokens: 450 });
    let text = '';
    for await (const chunk of stream) {
      const d = chunk.choices?.[0]?.delta?.content || '';
      if (d) { text += d; onDelta?.(text); }
    }
    return text;
  },
};

/** Explicaciones del curso más parecidas a la pregunta, para dárselas a la IA como referencia. */
export function references(q, kb, max = 2) {
  return bestMatches(q, kb, max).map((k) => k.text.replace(/\*\*/g, '')).join('\n\n');
}

/** Panel para activar la IA en el dispositivo; devuelve una función que dice si está lista. */
export function mountLocalAI(host) {
  host.innerHTML = `
    <div class="localai">
      <div class="localai-text"><b data-la-title>IA en tu dispositivo</b><span class="hint" data-la-msg>Ahora respondo con las explicaciones del curso, al instante. Activa la IA para conversar con más libertad: corre dentro de tu navegador, sin clave, sin cuenta y sin costo.</span></div>
      <button class="btn small" type="button" data-la-btn>Activar IA</button>
      <div class="localai-bar" hidden><span data-la-bar></span></div>
    </div>`;
  const btn = host.querySelector('[data-la-btn]');
  const msg = host.querySelector('[data-la-msg]');
  const bar = host.querySelector('.localai-bar');
  const fill = host.querySelector('[data-la-bar]');
  const title = host.querySelector('[data-la-title]');
  const ready = () => !!localAI.engine;
  async function start() {
    if (!(await localAI.supported())) {
      msg.textContent = 'Este navegador no tiene WebGPU, así que la IA no puede correr aquí. Sigo respondiendo con las explicaciones del curso. Prueba con Chrome o Edge actualizados.';
      btn.hidden = true;
      return;
    }
    const { size } = await localAI.pickModel();
    btn.disabled = true;
    bar.hidden = false;
    msg.textContent = `Descargando el modelo (${size}, solo la primera vez). Mientras tanto puedes seguir preguntando.`;
    try {
      await localAI.load((p, t) => {
        fill.style.width = `${Math.round(p * 100)}%`;
        if (/Loading model from cache/i.test(t)) msg.textContent = 'Cargando la IA guardada en este dispositivo…';
      });
      bar.hidden = true;
      btn.hidden = true;
      title.textContent = 'IA activa en tu dispositivo';
      msg.textContent = 'Lista. Tus preguntas se responden aquí mismo, sin internet y sin clave (Qwen 2.5, modelo abierto). Puede equivocarse: compara con el simulador.';
      host.querySelector('.localai').classList.add('on');
    } catch (e) {
      bar.hidden = true;
      btn.disabled = false;
      msg.textContent = `No se pudo cargar la IA (${e.message || e}). Sigo respondiendo con las explicaciones del curso.`;
    }
  }
  btn.addEventListener('click', start);
  if (localAI.wanted) start();
  return ready;
}
