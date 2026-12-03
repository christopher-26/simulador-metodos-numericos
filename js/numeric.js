// Núcleo numérico de la Unidad 4 (sin dependencias, funciona en navegador y en Node).
// Sistemas lineales: Gauss, LU, condición numérica, Jacobi, Gauss-Seidel, SOR.
// Transformadas: DFT, FFT, IFFT, espectro, series de Fourier.

// ---------- utilidades ----------
export const fmt = (x, d = 4) => {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (Math.abs(x) < 1e-12) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) {
    const [m, e] = x.toExponential(Math.max(1, d - 1)).split('e');
    const sup = String(+e).replace(/[-0-9]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]);
    return `${String(+m).replace('-', '−')}×10${sup}`;
  }
  return String(+x.toFixed(d)).replace('-', '−');
};

export const clone = (A) => A.map((r) => r.slice());
export const zeros = (n, m = n) => Array.from({ length: n }, () => new Array(m).fill(0));
export const identity = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const matVec = (A, x) => A.map((r) => r.reduce((s, a, j) => s + a * x[j], 0));
export const matMul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));
export const transpose = (A) => A[0].map((_, j) => A.map((r) => r[j]));
export const vecNormInf = (v) => v.reduce((m, a) => Math.max(m, Math.abs(a)), 0);
export const vecNorm2 = (v) => Math.sqrt(v.reduce((s, a) => s + a * a, 0));
export const normInf = (A) => Math.max(...A.map((r) => r.reduce((s, a) => s + Math.abs(a), 0)));
export const norm1 = (A) => normInf(transpose(A));
export const normFro = (A) => Math.sqrt(A.flat().reduce((s, a) => s + a * a, 0));
export const residual = (A, x, b) => matVec(A, x).map((v, i) => b[i] - v);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- lectura de datos ----------
export function parseNum(s) {
  if (typeof s === 'number') return s;
  const t = String(s).trim().replace(/−/g, '-').replace(',', '.');
  if (t === '') return NaN;
  if (t.includes('/')) {
    const [p, q] = t.split('/');
    return parseFloat(p) / parseFloat(q);
  }
  return Number(t);
}

/** Texto tipo "2 1 -1 | 8" por fila (o n columnas + 1 de b). */
export function parseMatrixText(text) {
  const rows = text.split(/\n|;/).map((r) => r.trim()).filter(Boolean);
  if (!rows.length) throw new Error('No hay filas.');
  const A = [];
  const b = [];
  rows.forEach((row, i) => {
    const [left, right] = row.split('|');
    const nums = left.trim().split(/[\s,]+/).filter(Boolean).map(parseNum);
    if (right !== undefined) {
      nums.push(parseNum(right.trim()));
    }
    if (nums.some((v) => !Number.isFinite(v))) throw new Error(`Fila ${i + 1}: hay un valor que no es número.`);
    b.push(nums.pop());
    A.push(nums);
  });
  const n = A.length;
  A.forEach((r, i) => {
    if (r.length !== n) throw new Error(`Fila ${i + 1}: se esperaban ${n} coeficientes y el término independiente (se leyeron ${r.length + 1} valores).`);
  });
  return { A, b };
}

/** Ecuaciones tipo "2x + 3y - z = 5". Devuelve {A, b, vars}. */
export function parseEquations(text) {
  const lines = text.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new Error('Escribe al menos una ecuación.');
  const parsed = lines.map((line, li) => {
    const parts = line.replace(/−/g, '-').split('=');
    if (parts.length !== 2) throw new Error(`Ecuación ${li + 1}: debe tener exactamente un signo "=".`);
    const L = parseSide(parts[0], li);
    const R = parseSide(parts[1], li);
    const coefs = { ...L.coefs };
    for (const [v, c] of Object.entries(R.coefs)) coefs[v] = (coefs[v] || 0) - c;
    return { coefs, rhs: R.k - L.k };
  });
  const vars = [...new Set(parsed.flatMap((p) => Object.keys(p.coefs)))].sort(varOrder);
  if (vars.length !== lines.length) {
    throw new Error(`Hay ${lines.length} ecuaciones y ${vars.length} incógnitas (${vars.join(', ')}). Deben ser iguales.`);
  }
  const A = parsed.map((p) => vars.map((v) => p.coefs[v] || 0));
  const b = parsed.map((p) => p.rhs);
  return { A, b, vars };
}

function varOrder(a, b) {
  const order = 'xyzwuvabcdefghijklmnopqrst';
  const na = a.match(/^([a-z_]+)(\d*)$/i);
  const nb = b.match(/^([a-z_]+)(\d*)$/i);
  if (na && nb && na[1] === nb[1] && na[2] && nb[2]) return Number(na[2]) - Number(nb[2]);
  const ia = order.indexOf(a[0]);
  const ib = order.indexOf(b[0]);
  if (a.length === 1 && b.length === 1 && ia >= 0 && ib >= 0) return ia - ib;
  return a.localeCompare(b, 'es', { numeric: true });
}

function parseSide(side, li) {
  const s = side.replace(/\s+/g, '');
  if (!s) throw new Error(`Ecuación ${li + 1}: falta un lado de la igualdad.`);
  const terms = s.match(/[+-]?[^+-]+/g) || [];
  const coefs = {};
  let k = 0;
  for (const term of terms) {
    const m = term.match(/^([+-]?)(\d*\.?\d*(?:\/\d*\.?\d+)?)\*?([a-zA-Z_][a-zA-Z_0-9]*)?$/);
    if (!m || (m[2] === '' && !m[3])) throw new Error(`Ecuación ${li + 1}: no entiendo el término "${term}".`);
    const sign = m[1] === '-' ? -1 : 1;
    const c = m[2] === '' ? 1 : parseNum(m[2]);
    if (!Number.isFinite(c)) throw new Error(`Ecuación ${li + 1}: coeficiente inválido en "${term}".`);
    if (m[3]) coefs[m[3]] = (coefs[m[3]] || 0) + sign * c;
    else k += sign * c;
  }
  return { coefs, k };
}

// ---------- eliminación de Gauss ----------
const pivotTol = (A) => 1e-12 * Math.max(1, ...A.flat().map(Math.abs));

export function gauss(A, b, { pivoting = 'partial' } = {}) {
  const n = A.length;
  const M = A.map((r, i) => [...r, b[i]]);
  const tol = pivotTol(A);
  const steps = [];
  let ops = 0;
  let swaps = 0;
  const snap = () => clone(M);
  steps.push({ kind: 'start', M: snap(), text: 'Se arma la matriz aumentada [A | b].' });

  for (let k = 0; k < n - 1; k++) {
    let p = k;
    if (pivoting === 'partial') {
      let mx = Math.abs(M[k][k]);
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > mx) { mx = Math.abs(M[i][k]); p = i; }
    } else if (Math.abs(M[k][k]) <= tol) {
      p = -1;
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > tol) { p = i; break; }
      if (p < 0) p = k;
    }
    if (p !== k) {
      [M[k], M[p]] = [M[p], M[k]];
      swaps++;
      steps.push({
        kind: 'swap', k, p, M: snap(),
        text: pivoting === 'partial'
          ? `Pivoteo parcial: se intercambian F${k + 1} ↔ F${p + 1}, porque |${fmt(M[k][k])}| es el mayor valor de la columna ${k + 1}.`
          : `El pivote era 0: se intercambian F${k + 1} ↔ F${p + 1}.`,
      });
    }
    if (Math.abs(M[k][k]) <= tol) {
      return { ok: false, steps, ops, error: `Pivote nulo en la columna ${k + 1}: la matriz es singular, el sistema no tiene solución única.` };
    }
    steps.push({ kind: 'pivot', k, M: snap(), text: `Pivote a${k + 1}${k + 1} = ${fmt(M[k][k])}. Se hacen ceros debajo de él.` });
    for (let i = k + 1; i < n; i++) {
      const f = M[i][k] / M[k][k];
      ops++;
      if (f === 0) continue;
      for (let j = k; j <= n; j++) { M[i][j] -= f * M[k][j]; ops += 2; }
      M[i][k] = 0;
      steps.push({ kind: 'elim', k, i, f, M: snap(), text: `F${i + 1} ← F${i + 1} − (${fmt(f)})·F${k + 1}` });
    }
  }
  if (Math.abs(M[n - 1][n - 1]) <= tol) {
    return { ok: false, steps, ops, error: 'El último pivote es 0: la matriz es singular, el sistema no tiene solución única.' };
  }
  steps.push({ kind: 'upper', M: snap(), text: 'La matriz ya es triangular superior. Empieza la sustitución regresiva.' });
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) { s -= M[i][j] * x[j]; ops += 2; }
    x[i] = s / M[i][i];
    ops++;
    const sum = i < n - 1 ? ` − (${M[i].slice(i + 1, n).map((a, j) => `${fmt(a)}·${fmt(x[i + 1 + j])}`).join(' + ')})` : '';
    steps.push({ kind: 'back', i, x: x.slice(), M: snap(), text: `x${i + 1} = (${fmt(M[i][n])}${sum}) / ${fmt(M[i][i])} = ${fmt(x[i])}` });
  }
  let det = swaps % 2 ? -1 : 1;
  for (let i = 0; i < n; i++) det *= M[i][i];
  return { ok: true, x, steps, ops, det, U: snap() };
}

// ---------- factorización LU (Doolittle con pivoteo parcial, PA = LU) ----------
export function lu(A) {
  const n = A.length;
  const U = clone(A);
  const L = zeros(n);
  const P = [...Array(n).keys()];
  const tol = pivotTol(A);
  let swaps = 0;
  const steps = [];
  const snapL = () => L.map((r, i) => r.map((v, j) => (i === j ? 1 : v)));
  steps.push({ k: -1, L: snapL(), U: clone(U), P: P.slice(), text: 'Inicio: L = I, U = A.' });
  for (let k = 0; k < n; k++) {
    let p = k;
    let mx = Math.abs(U[k][k]);
    for (let i = k + 1; i < n; i++) if (Math.abs(U[i][k]) > mx) { mx = Math.abs(U[i][k]); p = i; }
    if (p !== k) {
      [U[k], U[p]] = [U[p], U[k]];
      for (let j = 0; j < k; j++) [L[k][j], L[p][j]] = [L[p][j], L[k][j]];
      [P[k], P[p]] = [P[p], P[k]];
      swaps++;
      steps.push({ k, swap: [k, p], L: snapL(), U: clone(U), P: P.slice(), text: `Pivoteo: se intercambian las filas ${k + 1} y ${p + 1} (en U, en la parte ya calculada de L y en P).` });
    }
    if (Math.abs(U[k][k]) <= tol) return { ok: false, error: `Pivote nulo en la columna ${k + 1}: A es singular y no tiene factorización LU útil.`, steps };
    const mult = [];
    for (let i = k + 1; i < n; i++) {
      const l = U[i][k] / U[k][k];
      L[i][k] = l;
      mult.push(`l${i + 1}${k + 1} = ${fmt(l)}`);
      for (let j = k; j < n; j++) U[i][j] -= l * U[k][j];
      U[i][k] = 0;
    }
    if (mult.length) steps.push({ k, L: snapL(), U: clone(U), P: P.slice(), text: `Columna ${k + 1}: los multiplicadores ${mult.join(', ')} se guardan en L y se eliminan en U.` });
  }
  const Lf = snapL();
  let det = swaps % 2 ? -1 : 1;
  for (let i = 0; i < n; i++) det *= U[i][i];
  return { ok: true, L: Lf, U, P, swaps, det, steps };
}

export function luSolve({ L, U, P }, b) {
  const n = L.length;
  const pb = P.map((i) => b[i]);
  const y = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = pb[i];
    for (let j = 0; j < i; j++) s -= L[i][j] * y[j];
    y[i] = s;
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j];
    x[i] = s / U[i][i];
  }
  return { pb, y, x };
}

export function permutationMatrix(P) {
  const n = P.length;
  return P.map((pi) => Array.from({ length: n }, (_, j) => (j === pi ? 1 : 0)));
}

export function inverse(A) {
  const f = lu(A);
  if (!f.ok) return null;
  const n = A.length;
  const cols = identity(n).map((e) => luSolve(f, e).x);
  return transpose(cols);
}

// ---------- condición numérica ----------
/** Valores propios de una matriz simétrica (método de rotaciones de Jacobi). */
export function symEigenvalues(S, maxSweeps = 100) {
  const n = S.length;
  const A = clone(S);
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
    if (off < 1e-24 * Math.max(1, normFro(A) ** 2)) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p];
          const akq = A[k][q];
          A[k][p] = c * akp - s * akq;
          A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k];
          const aqk = A[q][k];
          A[p][k] = c * apk - s * aqk;
          A[q][k] = s * apk + c * aqk;
        }
      }
    }
  }
  return A.map((r, i) => r[i]).sort((a, b) => a - b);
}

export function conditionInfo(A) {
  const inv = inverse(A);
  const nA = normInf(A);
  if (!inv) return { singular: true, normA: nA };
  const nInv = normInf(inv);
  const condInf = nA * nInv;
  const cond1 = norm1(A) * norm1(inv);
  const ev = symEigenvalues(matMul(transpose(A), A));
  const sMax = Math.sqrt(Math.max(ev[ev.length - 1], 0));
  const sMin = Math.sqrt(Math.max(ev[0], 0));
  const cond2 = sMin > 0 ? sMax / sMin : Infinity;
  return {
    singular: false, inv, normA: nA, normInv: nInv, condInf, cond1, cond2, sMax, sMin,
    digitsLost: Math.log10(condInf),
  };
}

export function conditionLabel(c) {
  if (!Number.isFinite(c)) return { level: 'singular', text: 'Singular: no hay solución única.' };
  if (c < 1e2) return { level: 'good', text: 'Bien condicionada: los errores de los datos casi no se amplifican.' };
  if (c < 1e5) return { level: 'warn', text: 'Condición moderada: se pierden algunas cifras significativas.' };
  return { level: 'bad', text: 'Mal condicionada: pequeños errores en los datos cambian mucho la solución.' };
}

// ---------- métodos iterativos ----------
function iterStep(A, b, xo, method, omega) {
  const n = A.length;
  if (method === 'jacobi') {
    return xo.map((_, i) => {
      let s = b[i];
      for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * xo[j];
      return s / A[i][i];
    });
  }
  const x = xo.slice();
  for (let i = 0; i < n; i++) {
    let s = b[i];
    for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
    const gs = s / A[i][i];
    x[i] = method === 'sor' ? (1 - omega) * xo[i] + omega * gs : gs;
  }
  return x;
}

export function iterate(A, b, { method = 'jacobi', omega = 1.25, tol = 1e-6, maxIter = 100, x0 } = {}) {
  const n = A.length;
  for (let i = 0; i < n; i++) {
    if (A[i][i] === 0) return { ok: false, error: `a${i + 1}${i + 1} = 0: no se puede dividir entre la diagonal. Reordena las filas.` };
  }
  let x = x0 ? x0.slice() : new Array(n).fill(0);
  const hist = [{ k: 0, x: x.slice(), err: null, res: vecNormInf(residual(A, x, b)) }];
  let converged = false;
  let diverged = false;
  let k = 0;
  for (k = 1; k <= maxIter; k++) {
    const xo = x;
    x = iterStep(A, b, xo, method, omega);
    const dx = vecNormInf(x.map((v, i) => v - xo[i]));
    const err = dx / Math.max(vecNormInf(x), 1e-300);
    const res = vecNormInf(residual(A, x, b));
    hist.push({ k, x: x.slice(), err, res });
    if (!x.every(Number.isFinite) || vecNormInf(x) > 1e150) { diverged = true; break; }
    if (err < tol) { converged = true; break; }
  }
  return { ok: true, x, hist, converged, diverged, iterations: Math.min(k, maxIter) };
}

/** Matriz de iteración T (x_{k+1} = T x_k + c), columna j = un paso desde e_j con b = 0. */
export function iterationMatrix(A, method, omega = 1.25) {
  const n = A.length;
  const zero = new Array(n).fill(0);
  const cols = identity(n).map((e) => iterStep(A, zero, e, method, omega));
  return transpose(cols);
}

/** Radio espectral por la fórmula de Gelfand ρ = lim ‖T^k‖^(1/k), con k = 2^m por cuadrados sucesivos. */
export function spectralRadius(T, squarings = 24) {
  let nrm = normFro(T);
  if (nrm === 0) return 0;
  let M = T.map((r) => r.map((a) => a / nrm));
  let logScale = Math.log(nrm);
  for (let m = 1; m <= squarings; m++) {
    M = matMul(M, M);
    nrm = normFro(M);
    if (nrm < 1e-280) return 0;
    M = M.map((r) => r.map((a) => a / nrm));
    logScale = 2 * logScale + Math.log(nrm);
  }
  return Math.exp(logScale / 2 ** squarings);
}

export function diagDominance(A) {
  const rows = A.map((r, i) => {
    const off = r.reduce((s, a, j) => (j === i ? s : s + Math.abs(a)), 0);
    return { diag: Math.abs(r[i]), off, strict: Math.abs(r[i]) > off, weak: Math.abs(r[i]) >= off };
  });
  return { rows, strict: rows.every((r) => r.strict), weak: rows.every((r) => r.weak) };
}

/** Busca un orden de filas que haga la matriz diagonalmente dominante. */
export function reorderForDominance(A, b) {
  const n = A.length;
  const candidates = A.map((r) => {
    const total = r.reduce((s, a) => s + Math.abs(a), 0);
    return r.map((a) => Math.abs(a) > total - Math.abs(a));
  });
  const assign = new Array(n).fill(-1);
  const used = new Array(n).fill(false);
  function bt(col) {
    if (col === n) return true;
    for (let r = 0; r < n; r++) {
      if (!used[r] && candidates[r][col]) {
        used[r] = true; assign[col] = r;
        if (bt(col + 1)) return true;
        used[r] = false;
      }
    }
    return false;
  }
  if (!bt(0)) return null;
  return { A: assign.map((r) => A[r].slice()), b: assign.map((r) => b[r]), order: assign };
}

export function sorOptimalOmega(rhoJacobi) {
  if (!(rhoJacobi < 1)) return null;
  return 2 / (1 + Math.sqrt(1 - rhoJacobi * rhoJacobi));
}

// ---------- Fourier ----------
export const isPow2 = (n) => n > 0 && (n & (n - 1)) === 0;
export const nextPow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(1, n)));

export function dft(re, im = new Array(re.length).fill(0)) {
  const N = re.length;
  const R = new Float64Array(N);
  const I = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    let sr = 0;
    let si = 0;
    for (let n = 0; n < N; n++) {
      const ang = (-2 * Math.PI * k * n) / N;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      sr += re[n] * c - im[n] * s;
      si += re[n] * s + im[n] * c;
    }
    R[k] = sr;
    I[k] = si;
  }
  return { re: R, im: I, ops: N * N };
}

/** FFT radix-2 iterativa (Cooley–Tukey). N debe ser potencia de 2. */
export function fft(reIn, imIn) {
  const N = reIn.length;
  if (!isPow2(N)) throw new Error('La FFT radix-2 necesita N potencia de 2.');
  const re = Float64Array.from(reIn);
  const im = imIn ? Float64Array.from(imIn) : new Float64Array(N);
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k];
        const ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br;
        im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br;
        im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
  return { re, im, ops: (N / 2) * Math.log2(N) };
}

export function ifft(re, im) {
  const N = re.length;
  const r = fft(re, Float64Array.from(im, (v) => -v));
  return { re: r.re.map((v) => v / N), im: r.im.map((v) => -v / N) };
}

export const hann = (N) => Float64Array.from({ length: N }, (_, n) => 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1))));

/** Espectro de amplitud de un lado (unidades de la señal). */
export function amplitudeSpectrum(signal, fs, { window = 'none' } = {}) {
  const N = signal.length;
  let x = Float64Array.from(signal);
  let gain = 1;
  if (window === 'hann') {
    const w = hann(N);
    x = x.map((v, i) => v * w[i]);
    gain = 0.5;
  }
  const X = isPow2(N) ? fft(x) : dft(x);
  const half = Math.floor(N / 2);
  const freqs = [];
  const amp = [];
  for (let k = 0; k <= half; k++) {
    freqs.push((k * fs) / N);
    const m = Math.hypot(X.re[k], X.im[k]) / N / gain;
    amp.push(k === 0 || (k === half && N % 2 === 0) ? m : 2 * m);
  }
  return { freqs, amp, X };
}

export function findPeaks(freqs, amp, { count = 5, minRel = 0.08 } = {}) {
  const max = Math.max(...amp.slice(1));
  const peaks = [];
  for (let k = 1; k < amp.length - 1; k++) {
    if (amp[k] >= amp[k - 1] && amp[k] >= amp[k + 1] && amp[k] >= minRel * max) peaks.push({ f: freqs[k], a: amp[k], k });
  }
  return peaks.sort((p, q) => q.a - p.a).slice(0, count);
}

/** Coeficientes de Fourier de f en un periodo [-L, L] por Simpson compuesto. */
export function fourierCoefficients(f, L, N, M = 2000) {
  const h = (2 * L) / M;
  const simpson = (g) => {
    let s = g(-L) + g(L);
    for (let i = 1; i < M; i++) s += (i % 2 ? 4 : 2) * g(-L + i * h);
    return (s * h) / 3;
  };
  const a0 = simpson(f) / L;
  const a = [a0];
  const b = [0];
  for (let n = 1; n <= N; n++) {
    a.push(simpson((t) => f(t) * Math.cos((n * Math.PI * t) / L)) / L);
    b.push(simpson((t) => f(t) * Math.sin((n * Math.PI * t) / L)) / L);
  }
  return { a, b, L };
}

export function fourierPartialSum({ a, b, L }, N, t) {
  let s = a[0] / 2;
  for (let n = 1; n <= N && n < a.length; n++) s += a[n] * Math.cos((n * Math.PI * t) / L) + b[n] * Math.sin((n * Math.PI * t) / L);
  return s;
}

/** DFT de un trazo 2D (x + iy) ordenada por amplitud, para epiciclos. */
export function epicycleTerms(points) {
  const N = points.length;
  const X = dft(points.map((p) => p[0]), points.map((p) => p[1]));
  const terms = [];
  for (let k = 0; k < N; k++) {
    const re = X.re[k] / N;
    const im = X.im[k] / N;
    terms.push({ freq: k <= N / 2 ? k : k - N, amp: Math.hypot(re, im), phase: Math.atan2(im, re) });
  }
  return terms.sort((p, q) => q.amp - p.amp);
}
