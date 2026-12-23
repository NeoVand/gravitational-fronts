// Odd-parity Schwarzschild perturbations in units G = M = c = 1.
// The waveform is the Cunningham–Price–Moncrief master variable. Its
// asymptotic energy flux is proportional to the squared time derivative.
export const startTime = -80;
export const endTime = 104;
export const inner = -32;
export const outer = 80;
export const sigma = 12;

export function potential(x, ell) {
  // Invert x = r + 2 log(r/2 - 1) using z = log(r/2 - 1).
  // Retaining exp(z) avoids losing precision right at the horizon.
  const y = x / 2 - 1;
  let z = y < 0 ? y : Math.log1p(y);
  for (let i = 0; i < 8; i++) {
    const w = Math.exp(z);
    z -= (z + w - y) / (1 + w);
  }
  const w = Math.exp(z);
  const r = 2 * (1 + w);
  return ((w / (1 + w)) * (ell * (ell + 1) - 6 / r)) / (r * r);
}

// The diamond update conserves the sum of the squared differences
// along the edges plus a potential term along each constant-x diagonal.
// The initial edge owns its lower endpoint, the final edges their upper
// endpoints. The one shared corner is counted only once.
function flux(signal, weight, origin, direction, incoming = false) {
  // Common factors (including the grid spacing) cancel in the ratios.
  let sum = 0;
  for (let j = 1; j < signal.length; j++) {
    const i = incoming ? j - 1 : j;
    const w = weight[origin + direction * i];
    sum += (signal[j] - signal[j - 1]) ** 2 + ((2 * (1 - w)) / w) * signal[i] ** 2;
  }
  return sum;
}

export function solve(ell, omega, step = 0.16) {
  // u=t-x, v=t+x. Supply an inward packet on u=u0 and no outgoing
  // radiation on v=v0. Both future boundaries are pure outflow.
  const u0 = -960,
    u1 = 200,
    v0 = -112,
    v1 = 400;
  const count = (distance) => Math.round(distance / step);
  const nu = count(u1 - u0),
    nv = count(v1 - v0);
  const psi = new Float64Array(nv + 1);
  const reflected = new Float64Array(nu + 1);
  const weight = new Float64Array(nu + nv + 1);
  for (let j = 0; j <= nv; j++) {
    const v = v0 + j * step;
    psi[j] = Math.exp(-0.5 * (v / sigma) ** 2) * Math.cos(omega * v);
  }
  for (let i = 0; i < weight.length; i++) {
    const x = (v0 - u1 + i * step) / 2;
    weight[i] = 1 - (step * step * potential(x, ell)) / 8;
  }

  const incidentEnergy = flux(psi, weight, nu, 1, true);

  // Store only a small rectangle of the solution for scrubbing in time.
  // Each constant-time slice is a diagonal through the characteristic grid.
  const nx = count(outer - inner) + 1,
    nt = count(endTime - startTime) + 1;
  const frames = new Float32Array(nt * nx);
  const firstTime = count(2 * startTime - u0 - v0);
  const firstRadius = count(2 * inner - v0 + u0);
  for (let i = 1; i <= nu; i++) {
    let south = psi[0];
    let east = 0;
    const offset = nu - i;
    for (let j = 1; j <= nv; j++) {
      // Integrate 4 ψ_uv = -V ψ over a null diamond. The two side
      // vertices sample the field symmetrically about its centre.
      const west = psi[j];
      east = (east + west) * weight[offset + j] - south;
      psi[j] = east;
      south = west;
    }
    reflected[i] = psi[nv];
    const begin = Math.max(firstTime - i, firstRadius + i);
    const finish = Math.min(firstTime - i + 2 * (nt - 1), firstRadius + i + 2 * (nx - 1));
    let index = ((i + begin - firstTime) / 2) * nx + (begin - i - firstRadius) / 2;
    for (let j = begin; j <= finish; j += 2) {
      frames[index] = psi[j];
      index += nx + 1;
    }
  }
  // Both outgoing edges contain the last corner of the grid.
  const shared = ((2 * (1 - weight[nv])) / weight[nv]) * psi[nv] ** 2;
  return {
    ell,
    omega,
    step,
    nx,
    frames,
    absorbed: flux(psi, weight, 0, 1) / incidentEnergy,
    reflected: (flux(reflected, weight, nu + nv, -1) - shared) / incidentEnergy
  };
}

export function sample(solution, time, slice) {
  const { nx, step, frames } = solution;
  const position = Math.max(0, Math.min((time - startTime) / step, frames.length / nx - 1));
  const row = Math.min(Math.floor(position), frames.length / nx - 2);
  const from = row * nx;
  const fraction = position - row;
  for (let i = 0; i < nx; i++) {
    slice[i] = frames[from + i] * (1 - fraction) + frames[from + nx + i] * fraction;
  }
}
