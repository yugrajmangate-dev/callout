// Fixed rules of a round. Times are in milliseconds; positions are fractions of the play area.

export const ROUND_MS = 60_000;

export type Phase = 'hold' | 'flick' | 'clutch';

export const PHASES: readonly { phase: Phase; from: number; title: string; hint: string }[] = [
  { phase: 'hold', from: 0, title: 'HOLD', hint: 'Follow the callout' },
  { phase: 'flick', from: 20_000, title: 'FLICK', hint: "Don't shoot your teammates" },
  { phase: 'clutch', from: 40_000, title: 'CLUTCH', hint: 'Faster. Sometimes two.' },
];

export function phaseAt(elapsed: number): Phase {
  let current: Phase = 'hold';
  for (const p of PHASES) if (elapsed >= p.from) current = p.phase;
  return current;
}

export type SpotId = 'left' | 'right' | 'top' | 'bottom' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export interface Spot {
  id: SpotId;
  /** The word called out, shown and spoken. */
  label: string;
  x: number;
  y: number;
}

export const SPOTS: readonly Spot[] = [
  { id: 'left', label: 'LEFT', x: 0.12, y: 0.52 },
  { id: 'right', label: 'RIGHT', x: 0.88, y: 0.52 },
  { id: 'top', label: 'TOP', x: 0.5, y: 0.2 },
  { id: 'bottom', label: 'BOTTOM', x: 0.5, y: 0.84 },
  { id: 'topLeft', label: 'TOP LEFT', x: 0.24, y: 0.27 },
  { id: 'topRight', label: 'TOP RIGHT', x: 0.76, y: 0.27 },
  { id: 'bottomLeft', label: 'BOTTOM LEFT', x: 0.24, y: 0.77 },
  { id: 'bottomRight', label: 'BOTTOM RIGHT', x: 0.76, y: 0.77 },
];

export const SPOT_IDS: readonly SpotId[] = SPOTS.map((s) => s.id);

export function spotById(id: SpotId): Spot {
  const spot = SPOTS.find((s) => s.id === id);
  if (!spot) throw new Error(`Unknown spot ${id}`);
  return spot;
}

export interface PhaseTiming {
  /** Delay from the callout to the peek, chosen uniformly in [min, max]. */
  peekDelay: [number, number];
  /** How long a target stays out. */
  peekMs: number;
  /** Pause after a callout is resolved, before the next one. */
  gapMs: number;
  /** Chance that a teammate peeks at a second lit spot (Flick and Clutch). */
  decoyChance: number;
  /** Chance of two enemies at two called spots (Clutch). */
  doubleChance: number;
  /** Peek time when two enemies are out. */
  doublePeekMs: number;
  /** Whether the arrow points at the called spot. */
  arrow: boolean;
}

export const TIMING: Record<Phase, PhaseTiming> = {
  hold: { peekDelay: [550, 1100], peekMs: 1000, gapMs: 450, decoyChance: 0, doubleChance: 0, doublePeekMs: 0, arrow: true },
  flick: { peekDelay: [450, 950], peekMs: 850, gapMs: 400, decoyChance: 1, doubleChance: 0, doublePeekMs: 0, arrow: false },
  clutch: { peekDelay: [300, 750], peekMs: 650, gapMs: 300, decoyChance: 0.4, doubleChance: 0.3, doublePeekMs: 950, arrow: false },
};

/** A teammate peeks within this window of the enemy, so the player must read the call, not the first movement. */
export const DECOY_JITTER_MS = 150;
