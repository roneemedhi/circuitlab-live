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
