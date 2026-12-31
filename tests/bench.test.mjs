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
