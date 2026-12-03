// Evaluador seguro de expresiones matemáticas (no usa eval).
// Soporta: + - * / ^, paréntesis, multiplicación implícita (2t, 3sin(t), 2pi),
// funciones sin cos tan sen asin acos atan sinh cosh tanh exp ln log sqrt raiz abs sign floor ceil step,
// constantes pi y e, y las variables que se indiquen (por defecto t y x).

const FUNCS = {
  sin: Math.sin, sen: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  exp: Math.exp, ln: Math.log, log: Math.log10,
  sqrt: Math.sqrt, raiz: Math.sqrt, abs: Math.abs, sign: Math.sign,
  floor: Math.floor, ceil: Math.ceil, round: Math.round,
  step: (v) => (v >= 0 ? 1 : 0),
};
const CONSTS = { pi: Math.PI, e: Math.E };

function tokenize(src) {
  const tokens = [];
  let i = 0;
  const s = src.replace(/\*\*/g, '^').replace(/π/g, 'pi');
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
      if (!m) throw new Error(`Número mal escrito cerca de "${s.slice(i, i + 6)}"`);
      tokens.push({ type: 'num', value: parseFloat(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      const m = s.slice(i).match(/^[a-zA-Z_][a-zA-Z_0-9]*/);
      tokens.push({ type: 'id', value: m[0].toLowerCase() });
      i += m[0].length;
      continue;
    }
    if ('+-*/^(),'.includes(c)) { tokens.push({ type: 'op', value: c }); i++; continue; }
    throw new Error(`Carácter no reconocido: "${c}"`);
  }
  // Multiplicación implícita
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsValue = prev.type === 'num' || (prev.type === 'id' && !FUNCS[prev.value]) || (prev.type === 'op' && prev.value === ')');
      const startsValue = t.type === 'num' || t.type === 'id' || (t.type === 'op' && t.value === '(');
      if (prevEndsValue && startsValue) out.push({ type: 'op', value: '*' });
    }
    out.push(t);
  }
  return out;
}

export function compile(src, vars = ['t', 'x']) {
  if (!src || !src.trim()) throw new Error('Escribe una expresión.');
  const tokens = tokenize(src);
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (v) => peek() && peek().type === 'op' && peek().value === v;
  const expect = (v) => {
    if (!isOp(v)) throw new Error(`Se esperaba "${v}"`);
    pos++;
  };

  function parseExpr() {
    let left = parseTerm();
    while (isOp('+') || isOp('-')) {
      const op = tokens[pos++].value;
      const right = parseTerm();
      const l = left;
      left = op === '+' ? (env) => l(env) + right(env) : (env) => l(env) - right(env);
    }
    return left;
  }
  function parseTerm() {
    let left = parseUnary();
    while (isOp('*') || isOp('/')) {
      const op = tokens[pos++].value;
      const right = parseUnary();
      const l = left;
      left = op === '*' ? (env) => l(env) * right(env) : (env) => l(env) / right(env);
    }
    return left;
  }
  function parseUnary() {
    if (isOp('-')) { pos++; const u = parseUnary(); return (env) => -u(env); }
    if (isOp('+')) { pos++; return parseUnary(); }
    return parsePower();
  }
  function parsePower() {
    const base = parseAtom();
    if (isOp('^')) {
      pos++;
      const exp = parseUnary();
      return (env) => Math.pow(base(env), exp(env));
    }
    return base;
  }
  function parseAtom() {
    const t = peek();
    if (!t) throw new Error('La expresión termina de forma inesperada.');
    if (t.type === 'num') { pos++; const v = t.value; return () => v; }
    if (t.type === 'op' && t.value === '(') {
      pos++;
      const e = parseExpr();
      expect(')');
      return e;
    }
    if (t.type === 'id') {
      pos++;
      const name = t.value;
      if (FUNCS[name]) {
        expect('(');
        const arg = parseExpr();
        expect(')');
        const f = FUNCS[name];
        return (env) => f(arg(env));
      }
      if (name in CONSTS) { const v = CONSTS[name]; return () => v; }
      if (vars.includes(name)) return (env) => env[name];
      throw new Error(`"${name}" no es una variable ni función conocida.`);
    }
    throw new Error(`Símbolo inesperado "${t.value}"`);
  }

  const fn = parseExpr();
  if (pos < tokens.length) throw new Error(`Sobra "${tokens[pos].value}" al final.`);
  return (values) => fn(typeof values === 'number' ? Object.fromEntries(vars.map((v) => [v, values])) : values);
}
