import { inner, outer, sample, potential } from './solver.js';

const tau = 2 * Math.PI;
const near = -16;
const far = 56;
const disk = 0.155;
const resolution = 2048;

// Diverging scale for signed amplitudes up to twice the incident peak.
function palette(light) {
  const colours = new Uint32Array(2 * resolution + 1);
  const base = light ? [247, 249, 251] : [8, 13, 22];
  const positive = light
    ? [base, [194, 224, 237], [104, 183, 215], [15, 108, 166], [8, 47, 98]]
    : [base, [13, 46, 82], [22, 108, 163], [68, 186, 225], [197, 242, 255]];
  const negative = light
    ? [base, [253, 225, 195], [246, 162, 103], [203, 82, 45], [114, 37, 25]]
    : [base, [75, 34, 36], [170, 66, 37], [243, 141, 68], [255, 232, 175]];
  for (let i = -resolution; i <= resolution; i++) {
    const ramp = i < 0 ? negative : positive;
    const a = Math.abs(i) / resolution;
    const index = (Math.asinh(16 * a) / Math.asinh(16)) * 4;
    const k = Math.min(3, Math.floor(index));
    const f = index - k;
    const [r, g, b] = ramp[k].map((v, c) =>
      Math.max(0, Math.min(255, Math.round(v * (1 - f) + ramp[k + 1][c] * f)))
    );
    colours[i + resolution] = r | (g << 8) | (b << 16) | (255 << 24);
  }
  return colours;
}

// Equatorial section of the real m=ℓ master field. At θ=π/2 the real
// spherical harmonic is proportional to cos(ℓφ). Screen radius is linear
// in r*, so inward and returning wavefronts can both be followed.
export function createScene(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let sheet, rgba, radial, angular, colours, light, degree, extent, scale;
  let slice;
  const radialSteps = 8192;
  const profile = new Float32Array(radialSteps + 1);

  function prepare(ell, day) {
    const size = Math.round(Math.min(1040, canvas.clientWidth * Math.min(2, devicePixelRatio)));
    if (!size) return;
    if (size === canvas.width && degree === ell && light === day) return;
    canvas.width = canvas.height = size;
    degree = ell;
    light = day;
    scale = size / 500;
    extent = size * 0.485;
    sheet = ctx.createImageData(size, size);
    rgba = new Uint32Array(sheet.data.buffer);
    radial = new Uint16Array(size * size);
    angular = new Float32Array(size * size);
    colours = palette(day);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const dx = x + 0.5 - size / 2,
          dy = y + 0.5 - size / 2;
        const distance = Math.sqrt(dx * dx + dy * dy) / extent;
        if (distance <= disk || distance >= 1) continue;
        radial[i] = Math.round(((distance - disk) / (1 - disk)) * radialSteps);
        const fade = Math.min(1, (1 - distance) / 0.095);
        angular[i] = Math.cos(ell * Math.atan2(dy, dx)) * fade * fade * (3 - 2 * fade);
      }
    }
  }

  function draw(solution, time, day, showProfile = false) {
    prepare(solution.ell, day);
    if (!sheet) return;
    if (slice?.length !== solution.nx) slice = new Float32Array(solution.nx);
    sample(solution, time, slice);
    const width = canvas.width;
    if (showProfile) {
      drawProfile(ctx, width, slice, solution, light);
      return;
    }
    for (let i = 0; i <= radialSteps; i++) {
      const x = near + ((far - near) * i) / radialSteps;
      const s = (x - inner) / solution.step;
      const k = Math.floor(s);
      profile[i] = (slice[k] + (s - k) * (slice[k + 1] - slice[k])) * (resolution / 2);
    }
    for (let i = 0; i < rgba.length; i++) {
      const value = Math.round(profile[radial[i]] * angular[i]);
      rgba[i] = colours[resolution + Math.min(resolution, Math.max(-resolution, value))];
    }
    ctx.putImageData(sheet, 0, 0);
    ctx.save();
    ctx.translate(width / 2, width / 2);
    ctx.lineWidth = Math.max(1, scale * 0.78);
    ctx.strokeStyle = light ? '#455e773a' : '#a4bed636';
    for (const x of [0, 20, 40]) {
      ctx.beginPath();
      ctx.setLineDash([scale * 1.7, scale * 4.2]);
      const r = extent * (disk + ((1 - disk) * (x - near)) / (far - near));
      ctx.arc(0, 0, r, 0, tau);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#020407';
    ctx.strokeStyle = light ? '#253047' : '#bbc6cd95';
    ctx.beginPath();
    ctx.arc(0, 0, extent * disk, 0, tau);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  return { draw };
}

function drawProfile(ctx, width, slice, solution, light) {
  const scale = width / 500;
  const ink = light ? '#33435a' : '#bdcadd';
  const muted = light ? '#53657b' : '#91a1b8';
  const wave = light ? '#066ca9' : '#86ccff';
  const potentialColour = light ? '#a64a06' : '#ffbe79';
  const x = (value) => 38 + (430 * (value - inner)) / (outer - inner);
  const y = (value) => 241 - value * 68;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = light ? '#f7f9fb' : '#080d16';
  ctx.fillRect(0, 0, 500, 500);
  ctx.font = '16px Manrope, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = light ? '#cbd6df' : '#314056';
  ctx.fillStyle = muted;
  ctx.lineWidth = 1;
  for (let q = -20; q <= 60; q += 20) {
    ctx.beginPath();
    ctx.moveTo(x(q), 100);
    ctx.lineTo(x(q), 382);
    ctx.stroke();
    ctx.fillText(q, x(q), 405);
  }
  ctx.fillText('Tortoise radius  r* / M', 250, 439);
  ctx.textAlign = 'right';
  for (const q of [-1, 0, 1]) ctx.fillText(q, 30, y(q) + 5);
  ctx.setLineDash([2, 5]);
  for (const q of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x(inner), y(q));
    ctx.lineTo(x(outer), y(q));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x(inner), y(0));
  ctx.lineTo(x(outer), y(0));
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.fillText('← Horizon', 38, 70);
  ctx.textAlign = 'right';
  ctx.fillText('Far field →', 473, 70);
  const barrier = solution.ell * (solution.ell + 1);
  // Solve dV/dr = 0 outside r = 2, then map the peak back to r*.
  const b = 6 * barrier + 18;
  const r = (b + Math.sqrt(b * b - 384 * barrier)) / (4 * barrier);
  const peak = potential(r + 2 * Math.log(r / 2 - 1), solution.ell);
  ctx.beginPath();
  for (let i = 0; i < slice.length; i += 3) {
    const radius = inner + i * solution.step;
    ctx.lineTo(x(radius), y(potential(radius, solution.ell) / peak));
  }
  ctx.strokeStyle = potentialColour;
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = wave;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < slice.length; i++) ctx.lineTo(x(inner + i * solution.step), y(slice[i]));
  ctx.stroke();
  ctx.restore();
}
