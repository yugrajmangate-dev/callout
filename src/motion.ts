// Honours the player's "reduce motion" system setting: no flying sparks, no rising score text, no blinking.
// The game still shows every hit and every call; only the movement is taken out.

export const motion = { reduced: false };

interface MotionQuery {
  matches: boolean;
  addEventListener?: (type: 'change', listener: (e: { matches: boolean }) => void) => void;
}

/** Reads the setting once and follows later changes (a player can switch it while the booth runs). */
export function watchReducedMotion(matchMedia: ((query: string) => MotionQuery) | undefined): void {
  const query = matchMedia?.('(prefers-reduced-motion: reduce)');
  if (!query) return;
  motion.reduced = query.matches;
  query.addEventListener?.('change', (e) => {
    motion.reduced = e.matches;
  });
}

/** Opacity for blinking text and glows: a slow pulse, or steady when motion is reduced. */
export function blink(now: number, periodMs: number, low = 0.55, high = 1): number {
  if (motion.reduced) return high * 0.9;
  return low + (high - low) * (0.5 + 0.5 * Math.sin(now / periodMs));
}
