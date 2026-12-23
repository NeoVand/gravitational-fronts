import { curve } from './crossover.js';
import { createScene } from './pulse.js?v=2';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const slider = $('#duration');
const plot = $('.plot');
const theme = $('#theme');
const motion = $('#motion');
const peak = $('#peak');
const canvas = $('#front');
const scene = createScene(canvas);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// A logarithmic horizontal scale from x_c = 0.001 to 3 covers the
// slow-tide plateau and the point where the ratio drops below unity.
const left = 0.001;
const right = 3;
const position = (x) => Math.log(x / left) / Math.log(right / left);
const maximum = position(0.16);
const height = (ratio) => 92 - 1.42 * ratio;
const points = curve.filter(([x]) => x <= right);
const path = points
  .map(([x, y]) => (320 * position(x)).toFixed(3) + ' ' + height(y).toFixed(3))
  .join(' L');
$('#curve').setAttribute('d', 'M' + path);
$('#fill').setAttribute('d', 'M' + path + ' V92 H0 Z');

// Between samples interpolate in log(x_c), the same coordinates as the graph.
function ratioAt(x) {
  const next = curve.findIndex(([at]) => at >= x);
  if (next === 0) return curve[0][1];
  const [a, ya] = curve[next - 1];
  const [b, yb] = curve[next];
  return ya + ((yb - ya) * Math.log(x / a)) / Math.log(b / a);
}

// Solve off the UI thread. Keep only the newest slider request while
// one integration is in flight.
const clock = $('#clock');
const frequency = $('#frequency');
const fieldLabel = canvas.getAttribute('aria-label');
const fieldCopy = $('#explain').textContent;
let time = clock.valueAsNumber;
let ell = 2;
let solution;
let pending = false;
let profile = false;
let running = !calm.matches;
let visible = false;
let raf = 0;
let last = 0;
let worker;

function progress(input) {
  const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
  input.style.setProperty('--progress', fraction * 100 + '%');
}

function percentage(fraction) {
  if (fraction < 0.0005) return '<0.1%';
  if (fraction > 0.9995) return '>99.9%';
  return (100 * fraction).toFixed(1) + '%';
}

function accept(result) {
  pending = false;
  if (ell !== result.ell || frequency.valueAsNumber !== result.omega) {
    compute();
    return;
  }
  solution = result;
  // When virtually nothing returns, the pulse leaves the display earlier.
  clock.max = result.absorbed > 0.999 ? 64 : 104;
  if (time > Number(clock.max)) time = Number(clock.max);
  $('#absorbed').textContent = percentage(result.absorbed);
  $('#reflected').textContent = percentage(result.reflected);
  $('.bar').style.setProperty('--share', result.absorbed * 100 + '%');
  $('.split').removeAttribute('aria-busy');
  seek(time);
  schedule();
}

function compute() {
  if (pending) return;
  pending = true;
  $('.split').setAttribute('aria-busy', 'true');
  const omega = frequency.valueAsNumber;
  if (worker) worker.postMessage({ ell, omega });
  else import('./solver.js').then(({ solve }) => accept(solve(ell, omega)));
}

if ('Worker' in window) {
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => accept(data);
    worker.onerror = () => {
      worker.terminate();
      worker = null;
      pending = false;
      compute();
    };
  } catch {
    worker = null;
  }
}

function configure() {
  $('#carrier').textContent = 'Mω₀ = ' + frequency.valueAsNumber.toFixed(2);
  progress(frequency);
  if (running && time > -6) seek(-28);
  compute();
}

frequency.addEventListener('input', configure);
const modes = document.querySelectorAll('#mode button');
for (const button of modes) {
  button.addEventListener('click', () => {
    if (ell === Number(button.dataset.mode)) return;
    ell = Number(button.dataset.mode);
    for (const option of modes) option.setAttribute('aria-pressed', option === button);
    configure();
  });
}

function paint() {
  if (solution) scene.draw(solution, time, root.dataset.theme === 'day', profile);
}

function seek(next) {
  time = next;
  clock.value = time;
  progress(clock);
  $('#instant').textContent = (time < -0.05 ? '−' : '') + Math.abs(time).toFixed(1) + ' M';
  paint();
}

function animate(now) {
  raf = 0;
  if (!last) last = now;
  const elapsed = now - last;
  if (elapsed >= 1000 / 34) {
    last = now;
    const next = time + Math.min(elapsed, 90) * 0.015;
    seek(next > Number(clock.max) ? Number(clock.min) : next);
  }
  schedule();
}

function schedule() {
  if (solution && running && visible && !document.hidden) {
    if (!raf) raf = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(raf);
    raf = last = 0;
  }
}

clock.addEventListener('input', () => {
  setRunning(false);
  seek(clock.valueAsNumber);
});
$('#restart').addEventListener('click', () => {
  seek(Number(clock.min));
  setRunning(true);
});

function view(radial) {
  profile = radial;
  $('#field').setAttribute('aria-pressed', !profile);
  $('#profile').setAttribute('aria-pressed', profile);
  $('#field-key').hidden = profile;
  $('#profile-key').hidden = !profile;
  $('#explain').textContent = profile
    ? 'The dashed curve marks the potential barrier. Watch the wave split as it meets the barrier.'
    : fieldCopy;
  canvas.setAttribute(
    'aria-label',
    profile ? 'Radial wave amplitude and scaled Regge–Wheeler potential' : fieldLabel
  );
  paint();
}
$('#field').addEventListener('click', () => view(false));
$('#profile').addEventListener('click', () => view(true));

// Normalized Schwarzschild moments from r22_output.txt, Table 2.
// These are multimode front responses, independent of the packet above.
const moments = [1, 2.8430777, 20.021541, 131.44437, 851.8714, 5510.1604, 35680.99, 231519.4];
const orders = document.querySelectorAll('.orders button');
function compare(k) {
  const sphere = (k * (2 * k + 5)) / ((k + 1) * (2 * k + 3));
  const hole = moments[k] ** 2 / (moments[k - 1] * moments[k + 1]);
  for (const button of orders) button.setAttribute('aria-pressed', Number(button.textContent) === k);
  for (const [name, value] of Object.entries({ sphere, hole })) {
    $('#' + name).textContent = value.toFixed(4);
    $('.row.' + name).style.setProperty('--extent', (value / 1.2) * 100 + '%');
  }
  $('#finding').textContent =
    hole > 1
      ? 'At k = ' +
        k +
        ', the black hole exceeds the matter limit by ' +
        ((hole - 1) * 100).toFixed(2) +
        '%. No distribution of matter with nonnegative averaged null energy can reproduce these three moments.'
      : 'At k = ' +
        k +
        ', both bodies fall below the limit. A single order cannot establish that the full sequence is consistent with ordinary matter.';
}
for (const button of orders) button.addEventListener('click', () => compare(Number(button.textContent)));
compare(2);

function setButton(button, icon, label) {
  button.querySelector('use').setAttribute('href', '#' + icon);
  button.setAttribute('aria-label', label);
  button.title = label;
}

function setRunning(value) {
  running = value;
  setButton(motion, running ? 'pause' : 'play', running ? 'Pause simulation' : 'Play simulation');
  schedule();
}

function updateTheme() {
  const night = root.dataset.theme === 'night';
  setButton(theme, night ? 'sun' : 'moon', night ? 'Switch to light theme' : 'Switch to dark theme');
  paint();
}

function selectFlyby(t) {
  slider.value = Math.round(t * 1000);
  const x = left * (right / left) ** t;
  const ratio = ratioAt(x);
  const factor = ratio.toFixed(ratio >= 10 ? 1 : 2);
  const duration = Number((1 / x).toPrecision(3));
  $('#time').textContent = duration + ' GM/c³';
  $('#ratio').textContent = factor + '×';
  slider.setAttribute(
    'aria-valuetext',
    duration + ' GM over c cubed, ' + factor + ' times the slow-tide prediction'
  );
  plot.style.setProperty('--at', t * 100 + '%');
  plot.style.setProperty('--height', height(ratio) + '%');
  $('#guide').setAttribute('d', 'M' + t * 320 + ' ' + height(ratio) + ' V92');
  peak.classList.toggle('available', Math.abs(t - maximum) > 0.001);
}

slider.addEventListener('input', () => selectFlyby(Number(slider.value) / 1000));
peak.addEventListener('click', () => {
  selectFlyby(maximum);
  slider.focus({ preventScroll: true });
});
motion.addEventListener('click', () => setRunning(!running));
calm.addEventListener('change', () => setRunning(!calm.matches));
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'day' ? 'night' : 'day';
  try {
    localStorage.setItem('fronts-theme', root.dataset.theme);
  } catch {}
  updateTheme();
});

new ResizeObserver(paint).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(canvas);
document.addEventListener('visibilitychange', schedule);
updateTheme();
selectFlyby(maximum);
setRunning(running);
seek(time);
configure();
