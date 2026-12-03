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
