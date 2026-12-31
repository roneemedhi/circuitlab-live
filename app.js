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
function setBench(currentMa, mode) {
  if (!bench) return;
  const scale = Math.log10(Math.max(currentMa, 0) + 1);
  bench.style.setProperty('--glow', Math.min(1, Math.max(.08, scale / 2.2)).toFixed(3));
  bench.style.setProperty('--pulse', Math.max(.7, 3.2 - scale).toFixed(2) + 's');
  bench.dataset.mode = mode;
  bench.dataset.state = 'valid';
}
function benchInvalid() { if (bench) bench.dataset.state = 'invalid'; }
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

/* Circuit maths (unchanged formulas; invalid inputs are rejected by calc). */
function circuit(v, r1, r2, mode) {
  const total = mode === 'parallel' ? (r1 * r2) / (r1 + r2) : r1 + r2;
  const current = v / total;
  return { total, current, power: v * current };
}
function ledResistor(v, fv, ma) { return Math.max(0, (v - fv) / (ma / 1000)); }

/* Validation: every field must be a finite number in range, so results can
   never show Infinity or NaN. The last valid results stay on screen. */
const fields = [
  ['voltage', 'Voltage', v => v >= 1 && v <= 48, 'between 1 and 48 volts'],
  ['r1', 'R1', v => v > 0, 'greater than 0 ohms'],
  ['r2', 'R2', v => v > 0, 'greater than 0 ohms'],
  ['ledv', 'LED forward voltage', v => v >= 0, '0 volts or more'],
  ['ledi', 'LED current', v => v > 0, 'greater than 0 mA'],
];
function calc() {
  applyTopology($('mode').value);
  const values = {};
  let problem = '';
  for (const [id, name, ok, rule] of fields) {
    const el = $(id);
    const raw = el.value.trim();
    const value = raw === '' ? NaN : Number(raw);
    const valid = Number.isFinite(value) && ok(value);
    el.setAttribute('aria-invalid', String(!valid));
    if (valid) values[id] = value;
    else if (!problem) problem = name + ' must be a number ' + rule + '.';
  }
  $('formError').textContent = problem;
  if (problem) {
    benchInvalid();
    document.dispatchEvent(new CustomEvent('circuit:state', { detail: { valid: false } }));
    return;
  }
  const mode = $('mode').value;
  const r = circuit(values.voltage, values.r1, values.r2, mode);
  const led = ledResistor(values.voltage, values.ledv, values.ledi);
  if (![r.total, r.current, r.power, led].every(Number.isFinite)) {
    $('formError').textContent = 'Those values are too large to calculate. Try smaller numbers.';
    benchInvalid();
    document.dispatchEvent(new CustomEvent('circuit:state', { detail: { valid: false } }));
    return;
  }
  $('out').innerHTML = [
    ['Total resistance', r.total.toFixed(1) + ' Ω'],
    ['Current', (r.current * 1000).toFixed(1) + ' mA'],
    ['Power', r.power.toFixed(2) + ' W'],
    ['LED resistor', led.toFixed(0) + ' Ω'],
  ].map(([k, v]) => `<div class="card"><small class="readout-label">${k}</small><div class="readout">${v}</div></div>`).join('');
  setBench(r.current * 1000, mode);
  document.dispatchEvent(new CustomEvent('circuit:state', {
    detail: { valid: true, mode, voltage: values.voltage, r1: values.r1, r2: values.r2,
      total: r.total, currentMa: r.current * 1000, power: r.power },
  }));
  $('diagram').setAttribute('aria-label',
    `Circuit diagram: ${mode} layout, ${values.voltage} volts, R1 ${values.r1} ohms, R2 ${values.r2} ohms.`);
}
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
