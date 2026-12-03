import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../js/numeric.js';
import { compile } from '../js/expr.js';

const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`);
const closeVec = (u, v, tol) => u.forEach((a, i) => close(a, v[i], tol));

const A3 = [[3, -0.1, -0.2], [0.1, 7, -0.3], [0.3, -0.2, 10]];
const b3 = [7.85, -19.3, 71.4];

test('Gauss con pivoteo resuelve el ejemplo de Chapra', () => {
  const r = N.gauss(A3, b3);
  assert.ok(r.ok);
  closeVec(r.x, [3, -2.5, 7]);
});

test('Gauss necesita pivoteo cuando a11 = 0', () => {
  const r = N.gauss([[0, 2, 1], [1, 1, 1], [2, 1, 0]], [3, 3, 3]);
  assert.ok(r.ok);
  closeVec(r.x, [1, 1, 1]);
  assert.ok(r.steps.some((s) => s.kind === 'swap'));
});

test('Gauss detecta matriz singular', () => {
  const r = N.gauss([[1, 2], [2, 4]], [3, 6]);
  assert.equal(r.ok, false);
});

test('LU: PA = LU y resuelve', () => {
  const A = [[0, 2, 1], [1, 1, 1], [2, 1, 0]];
  const f = N.lu(A);
  assert.ok(f.ok);
  const PA = N.matMul(N.permutationMatrix(f.P), A);
  const LU = N.matMul(f.L, f.U);
  PA.forEach((r, i) => closeVec(r, LU[i], 1e-12));
  closeVec(N.luSolve(f, [3, 3, 3]).x, [1, 1, 1]);
  const g = N.gauss(A, [3, 3, 3]);
  close(f.det, g.det, 1e-9);
  close(f.det, 3, 1e-9); // det calculado a mano
});

test('Inversa y condición', () => {
  const inv = N.inverse([[4, 7], [2, 6]]);
  closeVec(inv[0], [0.6, -0.7]);
  closeVec(inv[1], [-0.2, 0.4]);
  const c = N.conditionInfo([[1, 0], [0, 1e-3]]);
  close(c.cond2, 1000, 1e-6);
  const H = Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => 1 / (i + j + 1)));
  const ch = N.conditionInfo(H);
  assert.ok(ch.condInf > 2e4 && ch.condInf < 3e4, String(ch.condInf)); // 28375
});

test('Valores propios simétricos', () => {
  closeVec(N.symEigenvalues([[2, 1], [1, 2]]), [1, 3]);
  closeVec(N.symEigenvalues([[4, 1, 0], [1, 3, 1], [0, 1, 2]]), [1.2679491924, 3, 4.7320508076], 1e-8);
});

test('Jacobi y Gauss-Seidel convergen en matriz dominante', () => {
  const j = N.iterate(A3, b3, { method: 'jacobi', tol: 1e-10 });
  const g = N.iterate(A3, b3, { method: 'gs', tol: 1e-10 });
  assert.ok(j.converged && g.converged);
  closeVec(j.x, [3, -2.5, 7]);
  closeVec(g.x, [3, -2.5, 7]);
  assert.ok(g.iterations < j.iterations);
});

test('Caso clásico: Jacobi converge y Gauss-Seidel diverge', () => {
  const A = [[1, 2, -2], [1, 1, 1], [2, 2, 1]];
  const b = [7, 2, 5];
  close(N.spectralRadius(N.iterationMatrix(A, 'jacobi')), 0, 1e-3);
  close(N.spectralRadius(N.iterationMatrix(A, 'gs')), 2, 1e-2);
  const j = N.iterate(A, b, { method: 'jacobi', tol: 1e-10, maxIter: 50 });
  assert.ok(j.converged);
  closeVec(j.x, [1, 2, -1]);
});

test('Reordenar filas para dominancia diagonal', () => {
  const r = N.reorderForDominance([[1, 5, 1], [6, 1, 2], [1, 1, 4]], [1, 2, 3]);
  assert.deepEqual(r.order, [1, 0, 2]);
});

test('Parser de ecuaciones', () => {
  const { A, b, vars } = N.parseEquations('2x + 3y - z = 5\n -x + y = 2z + 1\n x/2... = 0'.replace('x/2... = 0', '0.5x + y + z = 4'));
  assert.deepEqual(vars, ['x', 'y', 'z']);
  assert.deepEqual(A, [[2, 3, -1], [-1, 1, -2], [0.5, 1, 1]]);
  assert.deepEqual(b, [5, 1, 4]);
  const r = N.parseEquations('x1 + x2 = 3\nx1 - x2 = 1');
  assert.deepEqual(r.vars, ['x1', 'x2']);
});

test('Parser de texto matricial', () => {
  const { A, b } = N.parseMatrixText('2 1 | 3\n1 3 | 5');
  assert.deepEqual(A, [[2, 1], [1, 3]]);
  assert.deepEqual(b, [3, 5]);
  assert.deepEqual(N.parseMatrixText('1, 2, 3\n4 5 6').b, [3, 6]);
});

test('FFT coincide con DFT e IFFT invierte', () => {
  const x = Array.from({ length: 64 }, (_, n) => Math.sin(n) + 0.3 * Math.cos(3 * n));
  const F = N.fft(x);
  const D = N.dft(x);
  closeVec(Array.from(F.re), Array.from(D.re), 1e-9);
  closeVec(Array.from(F.im), Array.from(D.im), 1e-9);
  const back = N.ifft(F.re, F.im);
  closeVec(Array.from(back.re), x, 1e-12);
});

test('Espectro encuentra amplitud y frecuencia', () => {
  const fs = 1000;
  const n = 1000;
  const x = Array.from({ length: n }, (_, i) => 2 * Math.sin(2 * Math.PI * 50 * i / fs) + 0.5 * Math.sin(2 * Math.PI * 120 * i / fs));
  const s = N.amplitudeSpectrum(x, fs);
  const p = N.findPeaks(s.freqs, s.amp);
  close(p[0].f, 50, 1e-9); close(p[0].a, 2, 1e-6);
  close(p[1].f, 120, 1e-9); close(p[1].a, 0.5, 1e-6);
});

test('Serie de Fourier de onda cuadrada', () => {
  const sq = (t) => (t >= 0 ? 1 : -1);
  const c = N.fourierCoefficients(sq, Math.PI, 5);
  close(c.b[1], 4 / Math.PI, 1e-3);
  close(c.b[2], 0, 1e-3);
  close(c.b[3], 4 / (3 * Math.PI), 1e-3);
});

test('Expresiones', () => {
  close(compile('2sin(pi t/2) + t^2')(1), 3);
  close(compile('-t^2')(3), -9);
  close(compile('3(t+1)(t-1)')(2), 9);
  close(compile('e^(0) + ln(e) + raiz(16)')(0), 6);
  assert.throws(() => compile('foo(t)'));
});
