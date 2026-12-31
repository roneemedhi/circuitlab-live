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
  if (problem) return;
  const mode = $('mode').value;
  const r = circuit(values.voltage, values.r1, values.r2, mode);
  const led = ledResistor(values.voltage, values.ledv, values.ledi);
  if (![r.total, r.current, r.power, led].every(Number.isFinite)) {
    $('formError').textContent = 'Those values are too large to calculate. Try smaller numbers.';
    return;
  }
  $('out').innerHTML = [
    ['Total resistance', r.total.toFixed(1) + ' Ω'],
    ['Current', (r.current * 1000).toFixed(1) + ' mA'],
    ['Power', r.power.toFixed(2) + ' W'],
    ['LED resistor', led.toFixed(0) + ' Ω'],
  ].map(([k, v]) => `<div class="card"><small class="readout-label">${k}</small><div class="readout">${v}</div></div>`).join('');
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
};
calc();
