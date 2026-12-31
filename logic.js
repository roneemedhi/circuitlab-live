function requireFinite(name, value) {
  if (!Number.isFinite(value)) throw new RangeError(name + ' must be a finite number');
}
export function circuit(v, r1, r2, mode) {
  requireFinite('voltage', v);
  requireFinite('r1', r1);
  requireFinite('r2', r2);
  if (r1 <= 0 || r2 <= 0) throw new RangeError('resistance must be greater than 0 ohms');
  const total = mode === 'parallel' ? (r1 * r2) / (r1 + r2) : r1 + r2;
  const current = v / total;
  return { total, current, power: v * current };
}
export function ledResistor(v, fv, ma) {
  requireFinite('voltage', v);
  requireFinite('led forward voltage', fv);
  requireFinite('led current', ma);
  if (ma <= 0) throw new RangeError('led current must be greater than 0 mA');
  return Math.max(0, (v - fv) / (ma / 1000));
}

/* ---- Full-range educational simulation, 0 to 1,000,000 ----
   Every number field accepts magnitudes up to one million. Voltage may
   also be negative (reversed polarity). The demo parts have stated
   educational ratings so extreme values have honest consequences:
   a 2 A fuse, resistors that overheat above about 2 W each, and
   insulation that arcs at 10,000 V. Simulation only; real high
   voltage can kill and must never be experimented with. */
export const MAX_INPUT = 1000000;
export const FUSE_AMPS = 2;
export const ARC_VOLTS = 10000;

export function clampInput(value, min, max) {
  if (value > max) return { value: max, clamped: true };
  if (value < min) return { value: min, clamped: true };
  return { value, clamped: false };
}

const PREFIXES = [
  [1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''],
  [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'],
];
/* Engineering notation: 1,000,000 V across 1 Ω reads 1 MA, 1 TW. */
export function formatValue(n, unit) {
  if (!Number.isFinite(n)) return (n < 0 ? '−∞ ' : '∞ ') + unit;
  if (n === 0) return '0 ' + unit;
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  for (const [factor, prefix] of PREFIXES) {
    if (abs >= factor) {
      const scaled = abs / factor;
      const text = scaled >= 100 ? scaled.toFixed(0)
        : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2);
      return sign + (text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text) + ' ' + prefix + unit;
    }
  }
  return sign + abs.toExponential(1) + ' ' + unit;
}

const STATES = {
  off: ['Off — no voltage',
    'The supply is 0 V, so no current flows and the bulb stays dark. Resistance does not matter until there is a voltage to push charge.'],
  open: ['Effectively open circuit',
    'Resistance is so large that only microamps flow, like a broken wire or an open switch. The bulb cannot light, and almost all the voltage sits across the gap.'],
  dim: ['Dim glow',
    'A small current flows, so the filament barely warms and glows faintly. More voltage or less resistance would brighten it.'],
  normal: ['Normal operation',
    'Current and power are inside the demo ratings. The bulb glows steadily, the resistors stay cool and the fuse is untroubled.'],
  bright: ['Bright — running hot',
    'Current is well above normal, so the bulb is very bright and the parts are heating up. Real components run like this age fast.'],
  reverse: ['Reverse polarity',
    'Voltage is negative, so current flows the opposite way round the loop. An incandescent bulb still glows, but an LED would block and stay dark, and polarised parts can be damaged.'],
  overheating: ['Overheating — smoke risk',
    'Power is far above the resistor ratings, so parts glow red, smoke and can melt or catch fire in real life. The fuse has not blown yet, which is why correct fuse sizing matters.'],
  burst: ['Fuse blown — circuit burst open',
    'Current or voltage went far beyond the demo ratings, so the fuse melts and breaks the circuit, the bulb flashes and dies, and sparks and smoke appear. In real life this energy can destroy parts and injure people.'],
  short: ['Short circuit — fuse blown',
    'Total resistance is zero, so the ideal current would be infinite. The fuse blows instantly to break the circuit. A real short can weld metal, start fires and explode batteries.'],
};

export function simulate(v, r1, r2, mode) {
  requireFinite('voltage', v);
  requireFinite('r1', r1);
  requireFinite('r2', r2);
  if (r1 < 0 || r2 < 0) throw new RangeError('resistance cannot be negative');
  const parallel = mode === 'parallel';
  const total = parallel
    ? (r1 === 0 || r2 === 0 ? 0 : (r1 * r2) / (r1 + r2))
    : r1 + r2;
  const short = total === 0 && v !== 0;
  const current = short ? Math.sign(v) * Infinity : total === 0 ? 0 : v / total;
  const power = Math.abs(v * current);
  const branch = parallel
    ? {
        r1: { v, i: r1 === 0 ? Math.sign(v) * Infinity : v / r1 },
        r2: { v, i: r2 === 0 ? Math.sign(v) * Infinity : v / r2 },
      }
    : { r1: { v: current * r1, i: current }, r2: { v: current * r2, i: current } };
  const resistorPower = [
    Math.abs(branch.r1.v * branch.r1.i),
    Math.abs(branch.r2.v * branch.r2.i),
  ];
  const amps = Math.abs(current);
  let state;
  if (v === 0) state = 'off';
  else if (short) state = 'short';
  else if (Math.abs(v) >= ARC_VOLTS || amps >= FUSE_AMPS) state = 'burst';
  else if (amps >= 0.5 || Math.max(...resistorPower) >= 2 || power >= 10) state = 'overheating';
  else if (amps < 0.00001) state = 'open';
  else if (v < 0) state = 'reverse';
  else if (amps < 0.01) state = 'dim';
  else if (amps >= 0.15) state = 'bright';
  else state = 'normal';
  const [title, explanation] = STATES[state];
  const flowing = !['off', 'open', 'burst', 'short'].includes(state);
  const glow = flowing
    ? Math.min(1, Math.max(0.06, Math.log10(amps * 1000 + 1) / 2.6)) : 0;
  return {
    mode, voltage: v, r1, r2, total, current, power, branch, resistorPower,
    state, title, explanation, flowing, glow,
    direction: v < 0 ? -1 : 1,
    fuseBlown: state === 'burst' || state === 'short',
    smoke: state === 'overheating' ? 1 : state === 'burst' || state === 'short' ? 2 : 0,
    bypassed: !parallel && (r1 === 0) !== (r2 === 0) && v !== 0,
  };
}

/* LED sizing across the same full range, edge cases named. */
export function ledSimulation(v, fv, ma) {
  requireFinite('voltage', v);
  requireFinite('led forward voltage', fv);
  requireFinite('led current', ma);
  if (fv < 0) return { state: 'invalid', resistor: NaN,
    note: 'LED forward voltage cannot be negative for a normal LED.' };
  if (ma < 0) return { state: 'invalid', resistor: NaN,
    note: 'LED current cannot be negative; a reversed LED blocks instead of lighting.' };
  if (ma === 0) return { state: 'open', resistor: Infinity,
    note: 'Zero LED current needs an infinite resistor, which is an open circuit. The LED stays off.' };
  if (v <= fv) return { state: 'blocked', resistor: 0,
    note: v < 0
      ? 'Supply polarity is reversed, so the LED blocks current and stays dark.'
      : 'Supply voltage does not exceed the LED forward voltage, so the LED cannot light.' };
  const resistor = (v - fv) / (ma / 1000);
  if (ma > 100) return { state: 'overcurrent', resistor,
    note: 'That LED current is far above a normal 20 mA LED and would destroy it without a properly rated driver.' };
  return { state: 'normal', resistor,
    note: 'Resistor drops the spare voltage so the LED sees its rated current.' };
}
