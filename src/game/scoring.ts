// Points and the score card. Pure functions, shared by the game, the bot and the tests.

export const HIT_BASE = 100;
export const PENALTY = 50;
export const MAX_MULTIPLIER = 3;

/** Speed bonus: 100 at 200 ms or faster, falling to 0 at 600 ms. */
export function speedBonus(reactionMs: number): number {
  if (reactionMs <= 200) return 100;
  if (reactionMs >= 600) return 0;
  return Math.round((600 - reactionMs) / 4);
}

/** x1 for the first hits, +0.5 for every 5 in a row, capped at x3 (from the 20th hit in a row). */
export function multiplier(streakBeforeHit: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streakBeforeHit / 5) * 0.5);
}

export function hitPoints(reactionMs: number, streakBeforeHit: number): number {
  return Math.round((HIT_BASE + speedBonus(reactionMs)) * multiplier(streakBeforeHit));
}

export interface Tally {
  score: number;
  hits: number;
  /** Clicks on nothing, or before the target was out. */
  misses: number;
  /** Enemies that hid again without being hit. */
  lates: number;
  /** Teammates hit. */
  decoys: number;
  streak: number;
  bestStreak: number;
  reactionTimes: number[];
}

export function emptyTally(): Tally {
  return { score: 0, hits: 0, misses: 0, lates: 0, decoys: 0, streak: 0, bestStreak: 0, reactionTimes: [] };
}

export function recordHit(t: Tally, reactionMs: number): number {
  const points = hitPoints(reactionMs, t.streak);
  t.score += points;
  t.hits += 1;
  t.streak += 1;
  t.bestStreak = Math.max(t.bestStreak, t.streak);
  t.reactionTimes.push(reactionMs);
  return points;
}

export function recordFault(t: Tally, kind: 'miss' | 'late' | 'decoy'): number {
  if (kind === 'miss') t.misses += 1;
  else if (kind === 'late') t.lates += 1;
  else t.decoys += 1;
  t.streak = 0;
  const before = t.score;
  t.score = Math.max(0, t.score - PENALTY);
  return t.score - before;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

export interface ScoreCard {
  score: number;
  hits: number;
  attempts: number;
  /** Hits as a share of everything that counted: hits, misses, lates and teammates hit. 0 to 1. */
  accuracy: number;
  medianMs: number | null;
  bestStreak: number;
}

export function scoreCard(t: Tally): ScoreCard {
  const attempts = t.hits + t.misses + t.lates + t.decoys;
  return {
    score: t.score,
    hits: t.hits,
    attempts,
    accuracy: attempts ? t.hits / attempts : 0,
    medianMs: median(t.reactionTimes),
    bestStreak: t.bestStreak,
  };
}
