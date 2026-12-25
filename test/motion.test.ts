import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blink, motion, watchReducedMotion } from '../src/motion.ts';
import { Effects } from '../src/effects.ts';

/** Records where sparks and text are drawn; enough of a 2D context for Effects.draw. */
function recorder() {
  const rects: Array<[number, number]> = [];
  const texts: Array<[string, number]> = [];
  const g = {
    globalAlpha: 1, fillStyle: '', font: '', textAlign: '', textBaseline: '',
    fillRect: (x: number, y: number) => rects.push([x, y]),
    fillText: (t: string, _x: number, y: number) => texts.push([t, y]),
  };
  return { g: g as unknown as CanvasRenderingContext2D, rects, texts };
}

test('reduced motion: follows the system setting, including later changes', () => {
  let listener: ((e: { matches: boolean }) => void) | undefined;
  watchReducedMotion(() => ({ matches: true, addEventListener: (_t, l) => { listener = l; } }));
  assert.equal(motion.reduced, true);
  listener?.({ matches: false });
  assert.equal(motion.reduced, false);
  watchReducedMotion(undefined);
  assert.equal(motion.reduced, false, 'no matchMedia leaves the default');
});

test('reduced motion: blinking becomes steady; otherwise it pulses in the same range as before', () => {
  motion.reduced = false;
  const values = [0, 200, 400, 600, 800, 1000].map((t) => blink(t, 260, 0.1));
  assert.ok(Math.min(...values) < 0.5 && Math.max(...values) > 0.8, 'pulses');
  for (const v of values) assert.ok(v >= 0.1 && v <= 1);
  motion.reduced = true;
  assert.deepEqual([0, 333, 999].map((t) => blink(t, 260, 0.1)), [0.9, 0.9, 0.9]);
  motion.reduced = false;
});

test('reduced motion: hit sparks fade in place and score text does not rise', () => {
  motion.reduced = true;
  const fx = new Effects();
  fx.burst(100, 100, '#f00', 0);
  fx.floater('+188', 100, 50, '#0f0', 20, 0);
  const early = recorder();
  fx.draw(early.g, 50);
  const late = recorder();
  fx.draw(late.g, 300);
  assert.equal(early.rects.length, 4, 'a few sparks, not a full burst');
  assert.deepEqual(late.rects, early.rects, 'sparks stay where they are');
  assert.equal(late.texts.at(-1)?.[1], 50, 'text stays at its start height');

  motion.reduced = false;
  const moving = new Effects();
  moving.burst(100, 100, '#f00', 0);
  moving.floater('+188', 100, 50, '#0f0', 20, 0);
  const a = recorder();
  moving.draw(a.g, 50);
  const b = recorder();
  moving.draw(b.g, 300);
  assert.equal(a.rects.length, 16);
  assert.notDeepEqual(b.rects, a.rects, 'sparks fly outward');
  assert.ok((b.texts.at(-1)?.[1] ?? 50) < 50, 'text rises');
});
