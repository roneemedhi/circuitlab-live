import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('3D bench is decorative, 2D diagram stays source of truth', () => {
  assert.match(html, /id="bench" class="bench" aria-hidden="true"/);
  assert.match(html, /id="diagram"[^>]*role="img"/);
  assert.match(html, /id="out"[^>]*aria-live="polite"/);
  for (const id of ['voltage', 'r1', 'r2', 'mode', 'ledv', 'ledi', 'calc', 'quiz', 'theme']) {
    assert.match(html, new RegExp('id="' + id + '"'), id + ' preserved');
  }
  assert.match(html, /© Ronee Medhi/);
});

test('bench fallbacks: reduced motion, small screen, pause, low power', () => {
  assert.match(html, /prefers-reduced-motion:reduce\)\{[^}]*\.bench-scene\{transform:none/);
  assert.match(html, /@media\(max-width:560px\)\{\s*\.bench\{aspect-ratio:4\/3\}/);
  assert.match(html, /\.bench\.paused \*\{animation-play-state:paused/);
  assert.match(app, /bench-flat/);
  assert.match(app, /IntersectionObserver/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /hover: hover.*pointer: fine/);
});

test('bench state follows current, mode, invalid input and quiz', () => {
  assert.match(app, /setBench\(r\.current \* 1000, mode\)/);
  assert.match(app, /benchInvalid\(\)/);
  assert.match(app, /quiz-flash/);
  assert.match(html, /data-mode="parallel"/);
});

test('parallel draws true branches in bench and 2D diagram, caption accurate', () => {
  // 3D bench: two branch wires + four junction nodes, loop wires hidden
  assert.match(html, /wire-branch wire-branch-a/);
  assert.match(html, /wire-branch wire-branch-b/);
  assert.equal((html.match(/class="junction junction-/g) || []).length, 4);
  assert.match(html, /\.bench\[data-mode="parallel"\] \.wire-top,\s*\.bench\[data-mode="parallel"\] \.wire-bottom\{display:none\}/);
  assert.match(html, /\.bench\[data-mode="parallel"\] \.chip-r1\{left:40\.5%;top:30\.5%\}/);
  assert.match(html, /\.bench\[data-mode="parallel"\] \.chip-r2\{left:40\.5%;top:60\.5%/);
  // 2D diagram: separate series loop and parallel branch groups, toggled by data-mode
  assert.match(html, /id="diagram" data-mode="series"/);
  assert.match(html, /class="topology-series"/);
  assert.match(html, /class="topology-parallel"/);
  assert.match(html, /#diagram\[data-mode="parallel"\] \.topology-series\{display:none\}/);
  assert.match(html, /M80 55 V205 M520 55 V205 M80 75 H520 M80 185 H520/);
  // caption + wiring: topology applied on every calc, before validation returns
  assert.match(html, /id="topologyNote">Series layout: R1 and R2 share one loop\./);
  assert.match(app, /function applyTopology\(mode\)/);
  assert.match(app, /Parallel layout: R1 and R2 sit on separate branches/);
  assert.match(app, /function calc\(\) \{\s*applyTopology\(\$\('mode'\)\.value\);/);
});
