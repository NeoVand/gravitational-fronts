import assert from 'node:assert/strict';
import test from 'node:test';
import { sample, solve, startTime, endTime, inner, outer } from './solver.js';

// Each row is [ℓ, Mω₀, expected transmitted fraction]. Independent
// frequency-domain quadrature of the paper's r22_gamma_grids.npz
// weighted by ω² (exp(-72(ω-ω₀)²) + exp(-72(ω+ω₀)²))².
const reference = [
  [2, 0.2, 0.025112898627],
  [2, 0.36, 0.50471881605],
  [2, 0.45, 0.87262856618],
  [2, 0.65, 0.9994678375],
  [2, 0.85, 0.9999986821],
  [3, 0.2, 9.0960910059e-6],
  [3, 0.36, 0.0027677597334],
  [3, 0.45, 0.039920337915],
  [3, 0.65, 0.77460887188],
  [3, 0.85, 0.9986299027],
  [4, 0.2, 2.4851430536e-9],
  [4, 0.36, 1.4756670246e-6],
  [4, 0.45, 4.1600777045e-5],
  [4, 0.65, 0.029221090369],
  [4, 0.85, 0.72641383197]
];

test('wave packets match transmission integrals and conserve energy', () => {
  for (const [ell, omega, expected] of reference) {
    const { absorbed, reflected } = solve(ell, omega);
    const id = 'ℓ=' + ell + ', Mω₀=' + omega;
    assert.ok(absorbed >= 0 && reflected >= 0, id);
    assert.ok(Math.abs(absorbed + reflected - 1) < 1e-10, id);
    assert.ok(Math.abs(absorbed - expected) < 0.0005, id);
  }
});

test('refining the grid reduces the largest benchmark discrepancy', () => {
  const [ell, omega, expected] = reference.at(-1);
  const errors = [0.32, 0.16, 0.08].map((step) => Math.abs(solve(ell, omega, step).absorbed - expected));
  assert.ok(errors[0] > errors[1] && errors[1] > errors[2]);
  assert.ok(errors[2] < 0.0001);
});

test('the stored packet moves inward and time interpolation stays in bounds', () => {
  const result = solve(2, 0.36);
  const { step, nx, frames } = result;
  const slice = new Float32Array(nx);
  assert.equal(nx, Math.round((outer - inner) / step) + 1);
  assert.equal(frames.length, (1 + Math.round((endTime - startTime) / step)) * nx);
  sample(result, startTime, slice);
  assert.deepEqual(slice, frames.subarray(0, nx));
  sample(result, endTime, slice);
  assert.deepEqual(slice, frames.subarray(-nx));
  for (const t of [-60, -40, -20]) {
    sample(result, t, slice);
    const peak = Math.max(...slice);
    const radius = inner + slice.indexOf(peak) * step;
    assert.ok(peak > 0.95 && Math.abs(radius + t) < 2);
  }
  sample(result, startTime + step / 2, slice);
  for (let i = 0; i < nx; i++) assert.ok(Math.abs(slice[i] - (frames[i] + frames[i + nx]) / 2) < 1e-6);
});
