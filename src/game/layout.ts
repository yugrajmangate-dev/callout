// Where the spots are on a screen of a given size, and what a click lands on.

import { SPOTS, type SpotId } from './config.ts';
import type { Target } from './round.ts';

export interface Point {
  x: number;
  y: number;
}

export interface Layout {
  width: number;
  height: number;
  /** Radius of a target, in CSS pixels. */
  radius: number;
  center: Point;
  spots: Record<SpotId, Point>;
}

/** Clicks this much outside the drawn target still count, which keeps touch screens fair. */
export const HIT_SLACK = 1.2;

export function computeLayout(width: number, height: number): Layout {
  const radius = Math.max(26, Math.min(64, Math.min(width, height) * 0.055));
  const spots = {} as Record<SpotId, Point>;
  for (const s of SPOTS) spots[s.id] = { x: s.x * width, y: s.y * height };
  return { width, height, radius, center: { x: width / 2, y: height * 0.52 }, spots };
}

/** The visible target under a click, nearest first, or null. */
export function targetAt(layout: Layout, targets: readonly Target[], x: number, y: number): Target | null {
  let best: Target | null = null;
  let bestDistance = Infinity;
  for (const t of targets) {
    if (t.state !== 'up') continue;
    const p = layout.spots[t.spot];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= layout.radius * HIT_SLACK && d < bestDistance) {
      best = t;
      bestDistance = d;
    }
  }
  return best;
}
