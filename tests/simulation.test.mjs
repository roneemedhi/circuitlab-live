import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate, ledSimulation, formatValue, clampInput, MAX_INPUT }
  from '../logic.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const walk = readFileSync(new URL('../walkthrough.js', import.meta.url), 'utf8');

test('every state from off to burst is reachable', () => {
  assert.equal(simulate(0, 220, 330, 'series').state, 'off');
  assert.equal(simulate(9, 1e6, 1e6, 'series').state, 'open');
  assert.equal(simulate(3, 10000, 10000, 'series').state, 'dim');
  assert.equal(simulate(9, 220, 330, 'series').state, 'normal');
  assert.equal(simulate(12, 33, 33, 'series').state, 'bright');
  assert.equal(simulate(-9, 220, 330, 'series').state, 'reverse');
  assert.equal(simulate(24, 22, 22, 'series').state, 'overheating');
  assert.equal(simulate(230, 10, 10, 'series').state, 'burst');
  assert.equal(simulate(9, 0, 0, 'series').state, 'short');
});

test('million-scale values stay finite, formatted and explained', () => {
  const mega = simulate(1e6, 1e6, 1e6, 'series');
  assert.equal(mega.state, 'burst'); /* insulation arcs at 10 kV */
  assert.equal(mega.current, 0.5);
  assert.equal(formatValue(1e6, 'V'), '1 MV');
  assert.equal(formatValue(1e6, 'A'), '1 MA');
  assert.equal(formatValue(0.0164, 'A'), '16.4 mA');
  assert.equal(formatValue(-9, 'V'), '−9 V');
  assert.equal(formatValue(550, 'Ω'), '550 Ω');
  assert.equal(formatValue(350, 'Ω'), '350 Ω');
  assert.equal(formatValue(0.00015, 'A'), '150 µA');
  assert.equal(formatValue(Infinity, 'A'), '∞ A');
  const huge = simulate(1e6, 1, 1, 'parallel');
  assert.equal(huge.current, 2e6);
  assert.equal(formatValue(huge.power, 'W'), '2 TW');
});

test('zero resistance: short, bypass and parallel branch short', () => {
  const short = simulate(9, 0, 0, 'series');
  assert.equal(short.current, Infinity);
  assert.equal(short.fuseBlown, true);
  assert.equal(short.flowing, false);
  const bypass = simulate(9, 0, 330, 'series');
  assert.equal(bypass.bypassed, true);
  assert.ok(Math.abs(bypass.current - 9 / 330) < 1e-12);
  assert.equal(simulate(9, 0, 330, 'parallel').state, 'short');
  assert.equal(simulate(0, 0, 0, 'series').state, 'off');
});

test('negative polarity reverses current and flow direction', () => {
  const rev = simulate(-9, 220, 330, 'series');
  assert.ok(rev.current < 0);
  assert.equal(rev.direction, -1);
  assert.equal(rev.flowing, true);
  assert.throws(() => simulate(9, -1, 330, 'series'), RangeError);
});

test('clamping at one million is explicit', () => {
  assert.deepEqual(clampInput(5e6, 0, MAX_INPUT),
    { value: MAX_INPUT, clamped: true });
  assert.deepEqual(clampInput(-5e6, -MAX_INPUT, MAX_INPUT),
    { value: -MAX_INPUT, clamped: true });
  assert.deepEqual(clampInput(9, 0, MAX_INPUT),
    { value: 9, clamped: false });
  assert.match(app, /clamped to/);
  assert.match(html, /max="1000000"/);
  assert.match(html, /min="-1000000"/);
});

test('LED edge cases: blocked, open, overcurrent, invalid', () => {
  assert.equal(ledSimulation(9, 2, 20).resistor, 350);
  assert.equal(ledSimulation(-9, 2, 20).state, 'blocked');
  assert.equal(ledSimulation(2, 2, 20).state, 'blocked');
  assert.equal(ledSimulation(9, 2, 0).state, 'open');
  assert.equal(ledSimulation(9, 2, 0).resistor, Infinity);
  assert.equal(ledSimulation(9, 2, 1e6).state, 'overcurrent');
  assert.equal(ledSimulation(9, -2, 20).state, 'invalid');
  assert.equal(ledSimulation(9, 2, -20).state, 'invalid');
});

test('presets, banner and state visuals in bench, 2D and 3D', () => {
  for (const preset of ['off', 'dim', 'normal', 'bright', 'overheating',
    'burst', 'short', 'open', 'reverse', 'million']) {
    assert.match(html, new RegExp('data-preset="' + preset + '"'), preset);
    assert.match(app, new RegExp(preset + ': \\['), preset);
  }
  assert.match(html, /id="stateBanner"[^>]*role="status"/);
  assert.match(html, /Never experiment with real high voltage/);
  assert.match(html, /data-state="burst"/);
  assert.match(html, /fx-sparks/);
  assert.match(html, /FUSE 2A/);
  assert.match(walk, /state\.fuseBlown/);
  assert.match(walk, /state\.smoke/);
  assert.match(walk, /Circuit state/);
  assert.match(app, /from '\.\/logic\.js'/);
  assert.match(walk, /from '\.\/logic\.js'/);
});
