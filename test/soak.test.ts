// Booth soak test: hundreds of full rounds back to back by the bot, as a long day at the booth would run them.
// Checks that every round ends on time, nothing piles up, scores stay sane and a round simulates quickly.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_MS } from '../src/game/config.ts';
import { Bot } from '../src/game/bot.ts';
import { Round } from '../src/game/round.ts';

const ROUNDS = 500;
const FRAME_MS = 1000 / 60;

test(`${ROUNDS} bot rounds back to back`, () => {
  let clock = 0;
  let slowest = 0;
  const scores: number[] = [];
  for (let i = 0; i < ROUNDS; i++) {
    const t0 = performance.now();
    const round = new Round(1000 + i, clock);
    const bot = new Bot(i);
    let ended = false;
    let maxUp = 0;
    for (let now = clock; now <= clock + ROUND_MS + FRAME_MS; now += FRAME_MS) {
      const events = round.update(now);
      bot.observe(events);
      for (const click of bot.due(now)) bot.observe(round.click(click.targetId, now));
      maxUp = Math.max(maxUp, round.targetsUp().length);
      if (events.some((e) => e.type === 'end')) ended = true;
      assert.ok(bot.pending() < 20, 'planned clicks do not pile up');
    }
    assert.ok(ended, `round ${i} ended`);
    assert.ok(maxUp <= 3, 'at most three targets out at once');
    const card = round.card();
    assert.ok(card.score >= 0);
    assert.ok(card.hits > 20, `round ${i}: the bot hits plenty (${card.hits})`);
    assert.ok(card.accuracy > 0 && card.accuracy <= 1);
    assert.ok(round.calloutCount > 30 && round.calloutCount < 120, `round ${i}: ${round.calloutCount} callouts`);
    scores.push(card.score);
    slowest = Math.max(slowest, performance.now() - t0);
    clock += ROUND_MS + 20_000; // score screen and the next player
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  console.log(`soak: ${ROUNDS} rounds, average bot score ${Math.round(avg)}, slowest round simulated in ${slowest.toFixed(1)} ms`);
  assert.ok(slowest < 250, 'a full round of game logic costs well under a frame budget per tick');
});
