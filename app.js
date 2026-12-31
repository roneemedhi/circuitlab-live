import { simulate, ledSimulation, formatValue, clampInput, MAX_INPUT } from './logic.js';
const $ = id => document.querySelector('#' + id);

/* Profile (unchanged behaviour) */
const pn = $('profileName'), ps = $('profileState');
pn.value = localStorage.getItem('profileName') || '';
if (pn.value) ps.textContent = 'Welcome back, ' + pn.value + '. Free local profile active.';
$('saveProfile').onclick = () => {
  localStorage.setItem('profileName', pn.value.trim());
  ps.textContent = pn.value.trim()
    ? 'Welcome, ' + pn.value.trim() + '. Saved only in this browser.'
    : 'Free access, no account needed.';
};

/* Theme: class was set pre-paint in <head>; keep the toggle state in sync. */
const themeBtn = $('theme');
function syncTheme() {
  themeBtn.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')));
}
themeBtn.onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) { /* storage unavailable */ }
  syncTheme();
};

/* Decorative 3D bench: mirrors calc/quiz state only. The 2D diagram and
   readouts stay the accessible source of truth; bench is aria-hidden. */
const bench = $('bench');
function setBench(sim, mode) {
  if (!bench) return;
  const scale = Math.log10(Math.abs(sim.current) * 1000 + 1);
  bench.style.setProperty('--glow', sim.glow.toFixed(3));
  bench.style.setProperty('--pulse', Math.max(.45, 3.2 - scale).toFixed(2) + 's');
  bench.dataset.mode = mode;
  bench.dataset.state = sim.state;
}
function benchInvalid() { if (bench) bench.dataset.state = 'invalid'; }
function setStateBanner(state, title, body) {
  const banner = $('stateBanner');
  banner.dataset.state = state;
  $('stateTitle').textContent = title;
  $('stateBody').textContent = body;
  $('diagram').dataset.state = state;
  $('diagramState').textContent = title;
}
/* Topology is drawn, not just calculated: series is one loop, parallel is
   two branches (R1 upper, R2 lower) between common rails, in both the 3D
   bench and the 2D diagram, with a caption naming the layout shown. */
function applyTopology(mode) {
  if (bench) bench.dataset.mode = mode;
  $('diagram').dataset.mode = mode;
  $('topologyNote').textContent = mode === 'parallel'
    ? 'Parallel layout: R1 and R2 sit on separate branches between the same two rails. Bulb glow and electron flow follow the calculated current.'
    : 'Series layout: R1 and R2 share one loop. Bulb glow and electron flow follow the calculated current.';
}
syncTheme();

/* Full-range simulation: 0 to 1,000,000 on every field, negative
   voltage for reverse polarity, zero resistance for a short, and
   named states from off to fuse-burst. Values beyond the limit are
   clamped in the field and explained, never silently accepted. */
const fields = [
  ['voltage', 'Voltage', -MAX_INPUT, MAX_INPUT],
  ['r1', 'R1', -MAX_INPUT, MAX_INPUT],
  ['r2', 'R2', -MAX_INPUT, MAX_INPUT],
  ['ledv', 'LED forward voltage', -MAX_INPUT, MAX_INPUT],
  ['ledi', 'LED current', -MAX_INPUT, MAX_INPUT],
];
const PRESETS = {
  off: [0, 220, 330, 'series'],
  dim: [3, 10000, 10000, 'series'],
  normal: [9, 220, 330, 'series'],
  bright: [12, 33, 33, 'series'],
  overheating: [24, 22, 22, 'series'],
  burst: [230, 10, 10, 'series'],
  short: [9, 0, 0, 'series'],
  open: [9, 1000000, 1000000, 'series'],
  reverse: [-9, 220, 330, 'series'],
  million: [1000000, 1000000, 1000000, 'series'],
};
function calc() {
  applyTopology($('mode').value);
  const values = {};
  let problem = '';
  const clampedNotes = [];
  for (const [id, name, min, max] of fields) {
    const el = $(id);
    const raw = el.value.trim();
    let value = raw === '' ? NaN : Number(raw);
    let valid = Number.isFinite(value);
    if (valid) {
      const clamped = clampInput(value, min, max);
      if (clamped.clamped) {
        value = clamped.value;
        el.value = String(value);
        clampedNotes.push(name + ' clamped to ' +
          value.toLocaleString('en-GB') + ', the ' +
          (value < 0 ? 'minimum' : 'maximum') + ' this simulator accepts.');
      }
    }
    /* Negative resistance / LED values are illustrated as an invalid
       protected state with the reason, not silently turned into 0. */
    if (valid && (id === 'r1' || id === 'r2') && value < 0) {
      valid = false;
      if (!problem) problem = name + ' cannot be negative. A passive resistor ' +
        'only opposes current; negative resistance would need an active circuit. ' +
        'Try 0 Ω for a short circuit instead.';
    }
    el.setAttribute('aria-invalid', String(!valid));
    if (valid) values[id] = value;
    else if (!problem) problem = name + ' must be a number. Voltage accepts ' +
      '−1,000,000 to 1,000,000; resistance and LED fields accept 0 to 1,000,000.';
  }
  $('rangeNote').textContent = clampedNotes.length ? clampedNotes.join(' ')
    : 'Type any value from 0 to 1,000,000. Voltage can also be negative for ' +
      'reverse polarity. Values beyond the limit are clamped and explained.';
  $('formError').textContent = problem;
  if (problem) {
    benchInvalid();
    setStateBanner('invalid', 'Protected — invalid value', problem);
    document.dispatchEvent(new CustomEvent('circuit:state', { detail: { valid: false } }));
    return;
  }
  const mode = $('mode').value;
  const sim = simulate(values.voltage, values.r1, values.r2, mode);
  const led = ledSimulation(values.voltage, values.ledv, values.ledi);
  if (led.state === 'invalid') {
    $('formError').textContent = led.note;
    $('ledv').setAttribute('aria-invalid', String(values.ledv < 0));
    $('ledi').setAttribute('aria-invalid', String(values.ledi < 0));
  }
  const currentText = Number.isFinite(sim.current)
    ? formatValue(sim.current, 'A')
    : '∞ A ideal, fuse blows';
  $('out').innerHTML = [
    ['Total resistance', formatValue(sim.total, 'Ω')],
    ['Current', currentText],
    ['Power', Number.isFinite(sim.power) ? formatValue(sim.power, 'W') : '∞ W ideal'],
    ['LED resistor', Number.isNaN(led.resistor) ? '—' : formatValue(led.resistor, 'Ω')],
    ['Circuit state', sim.title.split(' — ')[0]],
    ['LED state', led.state === 'normal' ? 'Lit safely' : led.state],
  ].map(([k, v]) => `<div class="card"><small class="readout-label">${k}</small><div class="readout">${v}</div></div>`).join('');
  let body = sim.explanation;
  if (sim.bypassed) body += ' One resistor is 0 Ω, so it is bypassed and the other resistor limits the current.';
  if (sim.state === 'burst' && Math.abs(values.voltage) >= 10000) {
    body += ' At ' + formatValue(values.voltage, 'V') +
      ' the insulation itself arcs, even if the resistors are huge.';
  }
  body += ' LED: ' + led.note;
  setStateBanner(sim.state, sim.title, body);
  setBench(sim, mode);
  document.dispatchEvent(new CustomEvent('circuit:state', {
    detail: { valid: true, mode, voltage: values.voltage, r1: values.r1, r2: values.r2,
      total: sim.total, currentMa: sim.current * 1000, power: sim.power,
      state: sim.state, stateTitle: sim.title, stateBody: body },
  }));
  $('diagram').setAttribute('aria-label',
    `Circuit diagram: ${mode} layout, ${formatValue(values.voltage, 'volts')}, ` +
    `R1 ${formatValue(values.r1, 'ohms')}, R2 ${formatValue(values.r2, 'ohms')}. ` +
    `State: ${sim.title}. Current ${currentText}.`);
}
document.querySelectorAll('[data-preset]').forEach(btn => {
  btn.onclick = () => {
    const [v, r1, r2, mode] = PRESETS[btn.dataset.preset];
    $('voltage').value = v; $('r1').value = r1; $('r2').value = r2;
    $('mode').value = mode;
    document.querySelectorAll('[data-preset]').forEach(b =>
      b.setAttribute('aria-pressed', String(b === btn)));
    calc();
  };
});
$('calc').onclick = calc;
document.querySelectorAll('#voltage,#r1,#r2,#mode,#ledv,#ledi')
  .forEach(e => e.addEventListener('input', calc));
$('quiz').onclick = () => {
  const v = [5, 9, 12][Math.floor(Math.random() * 3)];
  const r = [100, 220, 470][Math.floor(Math.random() * 3)];
  $('quizOut').textContent = `Quiz: ${v}V across ${r}Ω. Answer: ${(v / r * 1000).toFixed(1)} mA.`;
  if (bench) {
    bench.classList.remove('quiz-flash');
    void bench.offsetWidth;
    bench.classList.add('quiz-flash');
    setTimeout(() => bench.classList.remove('quiz-flash'), 800);
  }
};
/* Bench motion guards: flat on low-power/data-saver, paused off-screen or
   in a hidden tab, pointer tilt only for fine pointers without reduced motion. */
if (bench) {
  const lowPower = (navigator.connection && navigator.connection.saveData) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2);
  if (lowPower) bench.classList.add('bench-flat');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!lowPower && !reduced.matches &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let ticking = false;
    bench.addEventListener('pointermove', e => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const r = bench.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - .5;
        const ny = (e.clientY - r.top) / r.height - .5;
        bench.style.setProperty('--tilt-y', (nx * 7).toFixed(2) + 'deg');
        bench.style.setProperty('--tilt-x', (-ny * 5).toFixed(2) + 'deg');
        ticking = false;
      });
    });
    bench.addEventListener('pointerleave', () => {
      bench.style.setProperty('--tilt-x', '0deg');
      bench.style.setProperty('--tilt-y', '0deg');
    });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      bench.classList.toggle('paused', !entries[0].isIntersecting || document.hidden);
    }, { threshold: .05 }).observe(bench);
  }
  document.addEventListener('visibilitychange', () => {
    bench.classList.toggle('paused', document.hidden);
  });
}
calc();
