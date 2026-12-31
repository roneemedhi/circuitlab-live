import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const walk = readFileSync(new URL('../walkthrough.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('walkthrough is external CSP-safe JS with no CDN or library', () => {
  assert.ok(existsSync(new URL('../walkthrough.js', import.meta.url)));
  assert.match(html, /<script type="module" src="walkthrough\.js"><\/script>/);
  assert.doesNotMatch(html, /https?:\/\/[^"']*(cdn|unpkg|jsdelivr|three)/i);
  assert.doesNotMatch(walk, /three/i);
  assert.match(walk, /from '\.\/logic\.js'/);
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /\bsrc=/);
    assert.equal(m[2].trim(), '');
  }
  assert.doesNotMatch(html, /\son(?:click|input|change|submit|load)=/i);
});

test('all six hotspot stations, tour, zoom, reset, minimap and progress exist', () => {
  for (const id of ['battery', 'r1', 'r2', 'bulb', 'switch', 'rails']) {
    assert.match(html, new RegExp('id="walkStation-' + id + '"'));
    assert.match(html, new RegExp('id="mm-' + id + '"'));
    assert.match(walk, new RegExp("id: '" + id + "'"));
  }
  for (const id of ['walkNext', 'walkPrev', 'walkZoomIn', 'walkZoomOut', 'walkReset',
    'walkProgress', 'walkPanelTitle', 'walkMetrics', 'walkViewport', 'walkCanvas']) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuemax="6"/);
});

test('orbit, pinch, wheel, pan and WASD/arrow exploration are wired', () => {
  assert.match(walk, /pointerdown/);
  assert.match(walk, /pointers\.size === 2/); /* pinch */
  assert.match(walk, /addEventListener\('wheel'/);
  assert.match(walk, /shiftKey/); /* pan */
  for (const key of ["'d'", "'w'", "'a'", "'s'", 'arrowright', 'arrowleft']) {
    assert.ok(walk.includes(key), key);
  }
  assert.match(walk, /target\.yaw/);
  assert.match(walk, /function resetView/);
});

test('info panel syncs to live values and series/parallel topology', () => {
  assert.match(app, /circuit:state/);
  assert.match(walk, /addEventListener\('circuit:state'/);
  assert.match(walk, /branch\.r1/);
  assert.match(walk, /branch\.r2/);
  assert.match(walk, /state\.mode === 'parallel'/);
  assert.match(walk, /Voltage between rails/);
});

test('reduced-motion, low-power and no-JS fallbacks retain the bench', () => {
  assert.match(walk, /prefers-reduced-motion: reduce/);
  assert.match(walk, /saveData/);
  assert.match(walk, /hardwareConcurrency/);
  assert.match(html, /id="walkStatic"/);
  assert.match(html, /Station guide/);
  assert.match(html, /id="walkControls"[^>]*hidden/);
  /* Existing bench, diagram, calculator and footer are retained. */
  for (const id of ['bench', 'diagram', 'calc', 'voltage', 'mode', 'out']) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
  assert.match(html, /© Ronee Medhi/);
});

test('walkthrough controls meet the 44px target rule via the 48px token', () => {
  assert.match(html, /--control:48px/);
  assert.match(html, /\.walk-row button\{[^}]*min-height:var\(--control\)/);
});
