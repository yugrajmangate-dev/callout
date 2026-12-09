// One 60-second round as a pure state machine: the page feeds it the clock and clicks, and draws what it reports.
// No DOM here, so the same code runs in the browser, in attract mode, in tests and in the soak test.

import { DECOY_JITTER_MS, ROUND_MS, SPOT_IDS, TIMING, phaseAt, type Phase, type SpotId } from './config.ts';
import { createRng, type Rng } from './rng.ts';
import { emptyTally, recordFault, recordHit, scoreCard, type ScoreCard, type Tally } from './scoring.ts';

export type TargetKind = 'enemy' | 'friend';
export type TargetState = 'waiting' | 'up' | 'hit' | 'gone';

export interface Target {
  id: number;
  spot: SpotId;
  kind: TargetKind;
  peekAt: number;
  hideAt: number;
  state: TargetState;
  hitAt: number | null;
}

export interface Callout {
  id: number;
  phase: Phase;
  /** Spots named in the call (two in a Clutch double). */
  called: SpotId[];
  /** Spots lit on screen: the called ones plus the teammate's. */
  lit: SpotId[];
  /** Whether an arrow points at the call (Hold only). */
  arrow: boolean;
  at: number;
  targets: Target[];
}

export type FaultKind = 'miss' | 'late' | 'decoy';

export type RoundEvent =
  | { type: 'phase'; phase: Phase; at: number }
  | { type: 'callout'; callout: Callout }
  | { type: 'peek'; target: Target }
  | { type: 'hide'; target: Target }
  | { type: 'hit'; target: Target; reactionMs: number; points: number; streak: number }
  | { type: 'fault'; kind: FaultKind; points: number; target: Target | null }
  | { type: 'end'; card: ScoreCard };

/** No new callout starts this close to the end, so every call can be answered. */
const LAST_CALL_MS = 1_500;
/** Pause between the start and the first call. */
const FIRST_CALL_MS = 600;

export class Round {
  readonly startAt: number;
  readonly endAt: number;
  private readonly rng: Rng;
  private readonly tally: Tally = emptyTally();
  private phase: Phase | null = null;
  private current: Callout | null = null;
  private lastSpot: SpotId | null = null;
  private nextCalloutAt: number;
  private nextId = 1;
  private ended = false;
  calloutCount = 0;

  constructor(seed: number, startAt: number) {
    this.rng = createRng(seed);
    this.startAt = startAt;
    this.endAt = startAt + ROUND_MS;
    this.nextCalloutAt = startAt + FIRST_CALL_MS;
  }

  get isOver(): boolean {
    return this.ended;
  }

  get callout(): Callout | null {
    return this.current;
  }

  get currentPhase(): Phase {
    return this.phase ?? 'hold';
  }

  get score(): number {
    return this.tally.score;
  }

  get streak(): number {
    return this.tally.streak;
  }

  card(): ScoreCard {
    return scoreCard(this.tally);
  }

  timeLeft(now: number): number {
    return Math.max(0, Math.min(ROUND_MS, this.endAt - now));
  }

  /** Targets that can be hit right now. */
  targetsUp(): Target[] {
    return this.current ? this.current.targets.filter((t) => t.state === 'up') : [];
  }

  update(now: number): RoundEvent[] {
    const events: RoundEvent[] = [];
    if (this.ended || now < this.startAt) return events;

    if (now >= this.endAt) {
      this.ended = true;
      this.current = null;
      events.push({ type: 'end', card: this.card() });
      return events;
    }

    const phase = phaseAt(now - this.startAt);
    if (phase !== this.phase) {
      this.phase = phase;
      events.push({ type: 'phase', phase, at: now });
    }

    const c = this.current;
    if (c) {
      for (const t of c.targets) {
        if (t.state === 'waiting' && now >= t.peekAt) {
          t.state = 'up';
          events.push({ type: 'peek', target: t });
        }
        if (t.state === 'up' && now >= t.hideAt) {
          t.state = 'gone';
          events.push({ type: 'hide', target: t });
          if (t.kind === 'enemy') events.push({ type: 'fault', kind: 'late', points: recordFault(this.tally, 'late'), target: t });
        }
      }
      this.settle(now, events);
    } else if (now >= this.nextCalloutAt && this.endAt - now >= LAST_CALL_MS) {
      const callout = this.makeCallout(now, phase);
      this.current = callout;
      this.calloutCount += 1;
      events.push({ type: 'callout', callout });
    }
    return events;
  }

  /** A click or tap: the id of the target under it, or null for empty space. */
  click(targetId: number | null, now: number): RoundEvent[] {
    const events: RoundEvent[] = [];
    if (this.ended || now < this.startAt || now >= this.endAt) return events;
    const target = targetId === null ? undefined : this.current?.targets.find((t) => t.id === targetId && t.state === 'up');
    if (!target) {
      events.push({ type: 'fault', kind: 'miss', points: recordFault(this.tally, 'miss'), target: null });
      return events;
    }
    target.state = 'hit';
    target.hitAt = now;
    if (target.kind === 'friend') {
      events.push({ type: 'fault', kind: 'decoy', points: recordFault(this.tally, 'decoy'), target });
    } else {
      const reactionMs = Math.max(0, Math.round(now - target.peekAt));
      const points = recordHit(this.tally, reactionMs);
      events.push({ type: 'hit', target, reactionMs, points, streak: this.tally.streak });
    }
    this.settle(now, events);
    return events;
  }

  /** Once every enemy of the call is hit or gone, hide the rest and schedule the next call. */
  private settle(now: number, events: RoundEvent[]): void {
    const c = this.current;
    if (!c) return;
    if (c.targets.some((t) => t.kind === 'enemy' && (t.state === 'waiting' || t.state === 'up'))) return;
    for (const t of c.targets) {
      if (t.state === 'waiting' || t.state === 'up') {
        t.state = 'gone';
        events.push({ type: 'hide', target: t });
      }
    }
    this.current = null;
    this.nextCalloutAt = now + TIMING[c.phase].gapMs;
  }

  private makeCallout(now: number, phase: Phase): Callout {
    const timing = TIMING[phase];
    const id = this.nextId++;
    const isDouble = this.rng.chance(timing.doubleChance);
    const called: SpotId[] = [this.pickSpot([])];
    if (isDouble) called.push(this.pickSpot(called));
    const decoySpot = !isDouble && this.rng.chance(timing.decoyChance) ? this.pickSpot(called) : null;

    const peekAt = now + this.rng.between(timing.peekDelay[0], timing.peekDelay[1]);
    const peekMs = isDouble ? timing.doublePeekMs : timing.peekMs;
    const targets: Target[] = called.map((spot, i) => {
      const at = peekAt + (i === 0 ? 0 : this.rng.between(0, 200));
      return { id: this.nextId++, spot, kind: 'enemy', peekAt: at, hideAt: at + peekMs, state: 'waiting', hitAt: null };
    });
    if (decoySpot) {
      const at = Math.max(now + 200, peekAt + this.rng.between(-DECOY_JITTER_MS, DECOY_JITTER_MS));
      targets.push({ id: this.nextId++, spot: decoySpot, kind: 'friend', peekAt: at, hideAt: at + peekMs, state: 'waiting', hitAt: null });
    }
    this.lastSpot = called[0] ?? null;
    return { id, phase, called, lit: decoySpot ? [...called, decoySpot] : [...called], arrow: timing.arrow, at: now, targets };
  }

  /** A random spot, never one already used in this call and never the previous call's spot. */
  private pickSpot(exclude: readonly SpotId[]): SpotId {
    const options = SPOT_IDS.filter((s) => !exclude.includes(s) && s !== this.lastSpot);
    return this.rng.pick(options);
  }
}
