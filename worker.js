import { solve } from './solver.js';

self.onmessage = ({ data: { ell, omega } }) => {
  const result = solve(ell, omega);
  self.postMessage(result, [result.frames.buffer]);
};
