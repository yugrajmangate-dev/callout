import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_MS, SPOT_IDS, phaseAt } from '../src/game/config.ts';
import { computeLayout, targetAt } from '../src/game/layout.ts';
import { Round, type RoundEvent, type Target } from '../src/game/round.ts';
import { emptyTally, hitPoints, median, multiplier, recordFault, recordHit, scoreCard, speedBonus } from '../src/game/scoring.ts';

/** Steps the round in 10 ms ticks until the predicate matches an event. */
function runUntil(round: Round, from: number, match: (e: RoundEvent) => boolean, limit = ROUND_MS + 1000): { now: number; event: RoundEvent } {
  for (let now = from; now <= limit; now += 10) {
    for (const e of round.update(now)) if (match(e)) return { now, event: e };
  }
  throw new Error('event never happened');
}

test('scoring: speed bonus, streak multiplier and penalties', () => {
  assert.equal(speedBonus(150), 100);
  assert.equal(speedBonus(300), 75);
  assert.equal(speedBonus(600), 0);
  assert.equal(multiplier(0), 1);
  assert.equal(multiplier(4), 1);
  assert.equal(multiplier(5), 1.5);
  assert.equal(multiplier(19), 2.5);
  assert.equal(multiplier(40), 3);
  assert.equal(hitPoints(300, 0), 175);
  assert.equal(hitPoints(300, 10), 350);

  const t = emptyTally();
  assert.equal(recordFault(t, 'miss'), 0, 'score never goes below zero');
  recordHit(t, 250);
  recordHit(t, 350);
  assert.equal(t.streak, 2);
  assert.equal(recordFault(t, 'decoy'), -50);
  assert.equal(t.streak, 0);
  assert.equal(t.bestStreak, 2);
  const card = scoreCard(t);
  assert.equal(card.hits, 2);
  assert.equal(card.attempts, 4);
  assert.equal(card.accuracy, 0.5);
  assert.equal(card.medianMs, 300);
  assert.equal(median([]), null);
  assert.equal(median([5, 1, 3]), 3);
});

test('phases: Hold, then Flick at 20 s, then Clutch at 40 s', () => {
  assert.equal(phaseAt(0), 'hold');
  assert.equal(phaseAt(19_999), 'hold');
  assert.equal(phaseAt(20_000), 'flick');
  assert.equal(phaseAt(40_000), 'clutch');
  assert.equal(phaseAt(59_999), 'clutch');
});

test('hold: one enemy at the called spot; a hit scores by reaction time', () => {
  const round = new Round(7, 0);
  const { event } = runUntil(round, 0, (e) => e.type === 'callout');
  assert.equal(event.type, 'callout');
  if (event.type !== 'callout') return;
  const c = event.callout;
  assert.equal(c.phase, 'hold');
  assert.equal(c.arrow, true);
  assert.equal(c.targets.length, 1);
  const enemy = c.targets[0] as Target;
  assert.equal(enemy.kind, 'enemy');
  assert.equal(enemy.spot, c.called[0]);

  const peek = runUntil(round, event.callout.at, (e) => e.type === 'peek');
  const clickAt = enemy.peekAt + 250;
  round.update(clickAt);
  const events = round.click(enemy.id, clickAt);
  const hit = events.find((e) => e.type === 'hit');
  assert.ok(hit && hit.type === 'hit');
  assert.equal(hit.reactionMs, 250);
  assert.equal(hit.points, 188, '100 + speed bonus (600 - 250) / 4');
  assert.equal(round.score, 188);
  assert.equal(round.callout, null, 'call is over once the enemy is hit');
  assert.ok(peek.now >= enemy.peekAt);
});

test('clicking empty space or a hidden target is a miss; an enemy left alone is late', () => {
  const round = new Round(11, 0);
  const { event } = runUntil(round, 0, (e) => e.type === 'callout');
  if (event.type !== 'callout') throw new Error('expected a callout');
  const enemy = event.callout.targets[0] as Target;
  const early = round.click(enemy.id, enemy.peekAt - 50);
  assert.equal(early[0]?.type, 'fault');
  assert.equal(early[0]?.type === 'fault' && early[0].kind, 'miss');
  const late = runUntil(round, event.callout.at, (e) => e.type === 'fault' && e.kind === 'late');
  assert.ok(late.now >= enemy.hideAt);
  assert.equal(round.card().attempts, 2);
  assert.equal(round.streak, 0);
});

test('flick: a teammate peeks at a second lit spot; hitting them costs points but the call goes on', () => {
  const round = new Round(3, 0);
  let flick: RoundEvent | null = null;
  for (let now = 0; now < ROUND_MS && !flick; now += 10) {
    for (const e of round.update(now)) {
      if (e.type === 'peek' && e.target.kind === 'enemy') round.click(e.target.id, now + 1);
      if (e.type === 'callout' && e.callout.phase === 'flick') flick = e;
    }
  }
  assert.ok(flick && flick.type === 'callout');
  const c = flick.callout;
  assert.equal(c.arrow, false);
  assert.equal(c.lit.length, 2);
  const friend = c.targets.find((t) => t.kind === 'friend') as Target;
  const enemy = c.targets.find((t) => t.kind === 'enemy') as Target;
  assert.ok(friend && enemy);
  assert.notEqual(friend.spot, enemy.spot);
  assert.ok(Math.abs(friend.peekAt - enemy.peekAt) <= 150 || friend.peekAt === c.at + 200);

  const scoreBefore = round.score;
  const both = Math.max(friend.peekAt, enemy.peekAt) + 1;
  round.update(both);
  const decoy = round.click(friend.id, both);
  assert.equal(decoy[0]?.type === 'fault' && decoy[0].kind, 'decoy');
  assert.equal(round.score, Math.max(0, scoreBefore - 50));
  assert.notEqual(round.callout, null, 'the enemy is still out');
  const hit = round.click(enemy.id, both + 100);
  assert.equal(hit[0]?.type, 'hit');
  assert.equal(round.callout, null);
});

test('clutch has doubles: two enemies at two called spots', () => {
  let sawDouble = false;
  for (let seed = 1; seed < 40 && !sawDouble; seed++) {
    const round = new Round(seed, 0);
    for (let now = 0; now <= ROUND_MS && !sawDouble; now += 10) {
      for (const e of round.update(now)) {
        if (e.type === 'peek' && e.target.kind === 'enemy') round.click(e.target.id, now + 1);
        if (e.type === 'callout' && e.callout.called.length === 2) {
          sawDouble = true;
          assert.equal(e.callout.phase, 'clutch');
          assert.equal(e.callout.targets.filter((t) => t.kind === 'enemy').length, 2);
        }
      }
    }
  }
  assert.ok(sawDouble);
});

test('a round ends at 60 s, starts no call in the last 1.5 s, and ignores clicks after the end', () => {
  const round = new Round(5, 1000);
  let lastCallout = 0;
  let end: RoundEvent | null = null;
  for (let now = 1000; now <= 1000 + ROUND_MS + 50 && !end; now += 10) {
    for (const e of round.update(now)) {
      if (e.type === 'callout') lastCallout = now;
      if (e.type === 'end') end = e;
    }
  }
  assert.ok(end && end.type === 'end');
  assert.equal(round.isOver, true);
  assert.ok(lastCallout <= 1000 + ROUND_MS - 1500);
  assert.deepEqual(round.click(null, 1000 + ROUND_MS + 100), []);
  assert.equal(round.timeLeft(1000 + ROUND_MS + 100), 0);
});

test('the same seed plays the same round', () => {
  const trace = (seed: number): string[] => {
    const round = new Round(seed, 0);
    const out: string[] = [];
    for (let now = 0; now <= ROUND_MS; now += 16) {
      for (const e of round.update(now)) if (e.type === 'callout') out.push(e.callout.called.join('+'));
    }
    return out;
  };
  assert.deepEqual(trace(42), trace(42));
  assert.notDeepEqual(trace(42), trace(43));
});

test('the same spot is never called twice in a row', () => {
  const round = new Round(9, 0);
  let previous: string | null = null;
  for (let now = 0; now <= ROUND_MS; now += 10) {
    for (const e of round.update(now)) {
      if (e.type === 'peek' && e.target.kind === 'enemy') round.click(e.target.id, now + 1);
      if (e.type === 'callout') {
        assert.notEqual(e.callout.called[0], previous);
        previous = e.callout.called[0] ?? null;
      }
    }
  }
});

test('layout: every spot is on screen and clicks hit the nearest visible target', () => {
  const layout = computeLayout(1280, 720);
  for (const id of SPOT_IDS) {
    const p = layout.spots[id];
    assert.ok(p.x > layout.radius && p.x < 1280 - layout.radius, id);
    assert.ok(p.y > layout.radius && p.y < 720 - layout.radius, id);
  }
  const up: Target = { id: 1, spot: 'left', kind: 'enemy', peekAt: 0, hideAt: 1, state: 'up', hitAt: null };
  const hidden: Target = { ...up, id: 2, spot: 'right', state: 'waiting' };
  const left = layout.spots.left;
  assert.equal(targetAt(layout, [up, hidden], left.x + layout.radius, left.y)?.id, 1);
  assert.equal(targetAt(layout, [up, hidden], left.x + layout.radius * 2, left.y), null);
  const right = layout.spots.right;
  assert.equal(targetAt(layout, [up, hidden], right.x, right.y), null, 'a target behind cover cannot be hit');
  assert.ok(computeLayout(320, 568).radius >= 26, 'targets stay big enough to tap on a phone');
});
