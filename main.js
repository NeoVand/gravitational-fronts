import { curve } from './crossover.js';
import { createScene } from './pulse.js';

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

let phase = 0;
let running = !calm.matches;
let visible = false;
let raf = 0;
let last = 0;
let input = maximum;

function paint() {
  scene.draw(phase, input);
}

function animate(now) {
  raf = 0;
  if (now - last >= 30) {
    if (last) phase = (phase + Math.min(85, now - last) / 6400) % 1;
    last = now;
    paint();
  }
  schedule();
}

function schedule() {
  if (running && visible && !document.hidden) {
    if (!raf) raf = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(raf);
    raf = last = 0;
  }
}

function setButton(button, icon, label) {
  button.querySelector('use').setAttribute('href', '#' + icon);
  button.setAttribute('aria-label', label);
  button.title = label;
}

function setRunning(value) {
  running = value;
  setButton(motion, running ? 'pause' : 'play', running ? 'Pause animation' : 'Play animation');
  schedule();
}

function updateTheme() {
  const night = root.dataset.theme === 'night';
  setButton(theme, night ? 'sun' : 'moon', night ? 'Switch to light theme' : 'Switch to dark theme');
  scene.resize(!night);
  paint();
}

function select(t) {
  input = t;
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
  paint();
}

slider.addEventListener('input', () => select(Number(slider.value) / 1000));
peak.addEventListener('click', () => {
  select(maximum);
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

new ResizeObserver(updateTheme).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(canvas);
document.addEventListener('visibilitychange', schedule);
updateTheme();
select(maximum);
setRunning(running);
