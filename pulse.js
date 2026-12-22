// A schematic wave packet drawn on a mesh. The quantitative calculation
// lives in crossover.js. The widths here are compressed for visibility.
const tau = 2 * Math.PI;
const sq = (n) => n * n;

function sequence() {
  let seed = 1773;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function glow(ctx, x, y, radius, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

function atmosphere(ctx, cx, cy, r, day) {
  const random = sequence();
  const { width, height } = ctx.canvas;
  glow(ctx, cx, cy, 2.17 * r, [
    [0, day ? '#dac6ac70' : '#d18f553c'],
    [0.47, day ? '#f3c99748' : '#b3734536'],
    [1, '#904b2000']
  ]);
  glow(ctx, cx - 2.1 * r, cy, 2 * r, [
    [0, day ? '#75b4df45' : '#1965b038'],
    [1, '#226fbc00']
  ]);
  for (let i = 0; i < 2400; i++) {
    const x = random() * width,
      y = random() * height;
    const radius = ((0.13 + 0.72 * random() ** 6) * r) / 100;
    const fade = Math.max(0, 1 - sq((x - cx * 0.84) / (width * 0.51)) - sq((y - cy) / (0.52 * height)));
    ctx.globalAlpha = fade * (0.16 + 0.81 * random());
    ctx.fillStyle = day ? '#304d77' : random() < 0.17 ? '#fdd3ac' : '#d0e4ff';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Tangential flecks trace the change of direction close to the shadow.
  for (let k = 0; k < 3600; k++) {
    const a = random() * tau,
      d = 1 + random() ** 2 * 1.1;
    ctx.strokeStyle = day ? '#946d4b' : '#fdd9ae';
    ctx.globalAlpha = (0.025 + 0.36 * random() ** 4) * (2.1 - d);
    ctx.lineWidth = ((0.16 + 0.51 * random()) * r) / 100;
    ctx.beginPath();
    ctx.arc(cx, cy, r * d, a, a + (random() ** 4 * 0.1) / d);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function shadow(ctx, cx, cy, r, day) {
  const random = sequence();
  const ring = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  for (const [at, tone] of [
    [0, '#a4d9ff'],
    [0.26, '#fff5db'],
    [0.54, '#ffbf79'],
    [0.82, '#bd6739'],
    [1, '#ffe2ae']
  ]) {
    ring.addColorStop(at, tone);
  }
  ctx.strokeStyle = ring;
  for (let i = 0; i < 200; i++) {
    const a = random() * tau;
    const distance = 0.975 + 0.26 * random() ** 2;
    ctx.globalAlpha = 0.09 + 0.26 * random();
    ctx.lineWidth = ((0.1 + 0.5 * random()) * r) / 100;
    ctx.beginPath();
    ctx.arc(cx, cy, r * distance, a, a + random() ** 3 * 1.7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  glow(ctx, cx, cy, 1.62 * r, [
    [0, '#00000000'],
    [0.55, '#f18c2100'],
    [0.61, '#ffb26a8c'],
    [0.655, '#f9872545'],
    [0.78, '#f5a56d15'],
    [1, '#eb8d4400']
  ]);
  ctx.fillStyle = '#010307';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, tau);
  ctx.fill();
  ctx.strokeStyle = ring;
  for (const [size, alpha] of [
    [10, 0.08],
    [5, 0.12],
    [2, 0.7],
    [0.95, 1]
  ]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = (size * r) / 100;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  glow(ctx, cx, cy, 0.995 * r, [
    [0, '#010307'],
    [0.77, '#010307'],
    [0.915, '#0a0b0e'],
    [0.976, '#442719'],
    [1, day ? '#db8046' : '#ffb667']
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.958, -2.75, -0.23);
  ctx.lineWidth = (0.48 * r) / 100;
  ctx.strokeStyle = '#fff4e6a6';
  ctx.stroke();
}

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  const sky = document.createElement('canvas');
  const hole = document.createElement('canvas');
  const random = sequence();
  const sparks = Array.from({ length: 800 }, () => ({
    x: random(),
    y: random() * 2 - 1,
    intensity: random(),
    speed: 1 + Math.floor(random() * 2)
  }));
  const rows = 68,
    cols = 260;
  const mesh = Array.from({ length: rows + 1 }, () => new Float32Array((cols + 1) * 2));
  const point = new Float32Array(2);
  let day, w, h, r, cx, cy, ink;

  function resize(light) {
    const scale = Math.min(2, window.devicePixelRatio);
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (width === w && height === h && day === light) return;
    day = light;
    w = width;
    h = height;
    for (const surface of [canvas, sky, hole]) {
      surface.width = w;
      surface.height = h;
    }
    r = Math.min(h * 0.223, w * 0.142);
    cx = w * 0.626;
    cy = h * 0.5;
    atmosphere(sky.getContext('2d'), cx, cy, r, day);
    shadow(hole.getContext('2d'), cx, cy, r, day);
    ink = ctx.createLinearGradient(0, 0, w, 0);
    const colors = day
      ? ['#0073b900', '#2170b8', '#005497', '#174774', '#995822', '#c26f2c77', '#c26f2c00']
      : ['#337bd600', '#458de0', '#79cafc', '#d5f6ff', '#fdd095', '#f4a15da0', '#f5a15200'];
    [0, 0.14, 0.32, 0.49, 0.7, 0.86, 1].forEach((stop, i) => ink.addColorStop(stop, colors[i]));
  }

  function draw(phase, t) {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sky, 0, 0);
    const width = 1.35 - 1.0 * t;
    const period = 4.55;
    const front = -2.3 + period * phase;
    const shift = (x, depth) => {
      const dx = x - front + 0.42 * depth + 0.18 * depth * depth;
      const u = (dx - period * Math.floor(dx / period + 0.5)) / width;
      return Math.exp(-1.5 * u * u) * Math.cos(u * 4.15);
    };
    const strike = Math.max(0, shift(-1, 0));
    const packet = (x, depth, line, index) => {
      const bump = shift(x, depth);
      const envelope = Math.exp(-sq((x + 2.4) / 2.3));
      const y =
        depth * 0.92 +
        0.12 * Math.sin(x * 2.2 + depth * 2 + tau * phase) * envelope -
        (0.9 - 0.25 * depth * depth) * bump * envelope;
      const bend = 1.47 / (x * x + 0.82 * y * y + 0.68);
      line[index] = cx + r * x * (1 + 0.35 * bend);
      line[index + 1] = cy + r * y * (1 + bend);
    };
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = day ? 'source-over' : 'lighter';
    ctx.strokeStyle = ink;
    for (let i = 0; i <= rows; i++) {
      const depth = (2 * i) / rows - 1;
      const line = mesh[i];
      const strength =
        (1 - 0.65 * depth * depth) * (0.54 + 0.46 * sq(Math.cos(depth * 6.1 + phase * tau)));
      ctx.lineWidth = ((i % 9 === 0 ? 0.95 : 0.57) * r) / 100;
      ctx.globalAlpha = (day ? 0.68 : 0.77) * strength;
      ctx.beginPath();
      for (let j = 0; j <= cols; j++) {
        packet(-5.6 + (9.2 * j) / cols, depth, line, 2 * j);
        ctx.lineTo(line[2 * j], line[2 * j + 1]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = day ? 0.105 : 0.15;
    ctx.lineWidth = (0.48 * r) / 100;
    for (let j = 0; j <= cols; j += 3) {
      ctx.beginPath();
      for (const line of mesh) ctx.lineTo(line[2 * j], line[2 * j + 1]);
      ctx.stroke();
    }
    for (const s of sparks) {
      const x = -5.2 + 8.4 * ((s.x + phase * s.speed) % 1);
      packet(x, s.y, point, 0);
      const size = ((0.26 + s.intensity ** 4 * 0.96) * r) / 100;
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.32 + 0.68 * s.intensity;
      ctx.fillRect(point[0] - size / 2, point[1] - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(hole, 0, 0);
    if (strike > 0) {
      ctx.globalAlpha = 0.52 * strike;
      ctx.globalCompositeOperation = day ? 'source-over' : 'lighter';
      glow(ctx, cx - r, cy, r * 0.68, [
        [0, '#fff4cc'],
        [0.18, '#ffab6255'],
        [1, '#ee884000']
      ]);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }
  return { resize, draw };
}
