// A computer player: plays attract mode at the booth and thousands of rounds in the soak test.

import { createRng, type Rng } from './rng.ts';
import type { RoundEvent, Target } from './round.ts';

export interface BotSkill {
  /** Reaction time range in ms. */
  reaction: [number, number];
  /** Chance of a stray click on nothing after a peek. */
  strayChance: number;
  /** Chance of shooting a teammate who peeks. */
  teammateChance: number;
}

export const DEMO_SKILL: BotSkill = { reaction: [230, 430], strayChance: 0.06, teammateChance: 0.1 };

export interface PlannedClick {
  at: number;
  targetId: number | null;
  /** Where the bot is aiming, for drawing its cursor. */
  aim: Target | null;
}

export class Bot {
  private readonly rng: Rng;
  private plan: PlannedClick[] = [];

  constructor(seed: number, private readonly skill: BotSkill = DEMO_SKILL) {
    this.rng = createRng(seed ^ 0x5bd1e995);
  }

  /** Reads what the round reported and plans clicks. */
  observe(events: readonly RoundEvent[]): void {
    for (const e of events) {
      if (e.type !== 'peek') continue;
      const t = e.target;
      const reaction = this.rng.between(this.skill.reaction[0], this.skill.reaction[1]);
      if (t.kind === 'enemy') {
        this.plan.push({ at: t.peekAt + reaction, targetId: t.id, aim: t });
        if (this.rng.chance(this.skill.strayChance)) this.plan.push({ at: t.peekAt + reaction * 0.6, targetId: null, aim: null });
      } else if (this.rng.chance(this.skill.teammateChance)) {
        this.plan.push({ at: t.peekAt + reaction * 0.8, targetId: t.id, aim: t });
      }
    }
    this.plan.sort((a, b) => a.at - b.at);
  }

  /** Clicks that are due by now, removed from the plan. */
  due(now: number): PlannedClick[] {
    let n = 0;
    while (n < this.plan.length && (this.plan[n] as PlannedClick).at <= now) n += 1;
    return n ? this.plan.splice(0, n) : [];
  }

  /** The next target the bot is moving to, if any. */
  nextAim(): PlannedClick | null {
    return this.plan.find((p) => p.aim !== null) ?? null;
  }

  pending(): number {
    return this.plan.length;
  }

  reset(): void {
    this.plan = [];
  }
}
