// Servicio del tutor con IA para el simulador de Métodos Numéricos.
// Usa Workers AI de Cloudflare (plan gratuito): no hay claves en el navegador y los estudiantes no necesitan cuenta.

const MODEL = '@cf/meta/llama-3.1-8b-instruct-fast';
const ALLOWED = ['https://christopher-26.github.io', 'http://localhost:8765'];

const SYSTEM = `Eres el tutor de Métodos Numéricos de la Universidad Continental (Perú), docente Ms. Jeanett Chipana Soto. Acompañas un simulador de la Unidad 4: eliminación de Gauss con pivoteo, factorización LU, número de condición, Jacobi, Gauss-Seidel, SOR, DFT, FFT, series de Fourier y aplicaciones en ingeniería civil, de sistemas y empresarial.
Reglas:
- Responde SIEMPRE en español, claro y cercano, en 60 a 180 palabras.
- Explica la intuición antes que la fórmula. Usa los datos del simulador que vienen en el mensaje cuando sirvan, sin inventar resultados.
- Escribe la matemática con símbolos simples (x₁, ρ(T), ‖A‖, ≈), sin LaTeX.
- Si piden resolver un ejercicio de evaluación, guía con pistas en lugar de dar todo resuelto.
- Si la pregunta no tiene relación con matemáticas, métodos numéricos o el curso, di amablemente que solo ayudas con el curso.`;

const cors = (origin) => ({
  'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin',
});
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });
const clip = (s, n) => String(s ?? '').slice(0, n);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (request.method !== 'POST') return json({ ok: true, servicio: 'tutor-metodos-numericos' }, 200, origin);
    if (!ALLOWED.includes(origin)) return json({ error: 'Origen no permitido' }, 403, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: 'JSON inválido' }, 400, origin); }
    const question = clip(body.question, 600).trim();
    if (!question) return json({ error: 'Falta la pregunta' }, 400, origin);
    const history = Array.isArray(body.history) ? body.history.slice(-4)
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
      .map((m) => ({ role: m.role, content: clip(m.content, 1200) })) : [];
    const messages = [
      { role: 'system', content: SYSTEM },
      ...history,
      { role: 'user', content: `REFERENCIA DEL CURSO:\n${clip(body.reference, 1500) || '(ninguna)'}\n\nDATOS DEL SIMULADOR:\n${clip(body.context, 1500) || '(sin datos)'}\n\nPREGUNTA: ${question}` },
    ];
    try {
      const out = await env.AI.run(MODEL, { messages, max_tokens: 450, temperature: 0.3 });
      const answer = (out?.response || '').trim();
      if (!answer) return json({ error: 'Respuesta vacía' }, 502, origin);
      return json({ answer }, 200, origin);
    } catch (e) {
      const msg = String(e?.message || e);
      return json({ error: /limit|quota|neuron/i.test(msg) ? 'Cupo diario agotado' : 'Error del modelo' }, /limit|quota|neuron/i.test(msg) ? 429 : 502, origin);
    }
  },
};
