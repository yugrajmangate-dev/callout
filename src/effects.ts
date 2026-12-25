// Hit sparks, floating score text and targets sliding back behind cover.
// Fixed-size pools: a booth runs for hours, so nothing here allocates per frame or grows.

import type { SpotId } from './game/config.ts';
import type { TargetKind } from './game/round.ts';
import { FONT } from './draw.ts';
import { motion } from './motion.ts';

interface Floater {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  born: number;
  life: number;
}

interface Spark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  color: string;
  /** Downward pull; 0 when motion is reduced. */
  fall: number;
}

export interface Retreat {
  active: boolean;
  spot: SpotId;
  kind: TargetKind;
  at: number;
}

export const RETREAT_MS = 120;

function pool<T extends { active: boolean }>(size: number, make: () => T): T[] {
  return Array.from({ length: size }, make);
}

/** A free slot, or the oldest one when all are busy. */
function slot<T extends { active: boolean; born?: number; at?: number }>(items: T[]): T {
  const free = items.find((i) => !i.active);
  if (free) return free;
  let oldest = items[0] as T;
  for (const i of items) if ((i.born ?? i.at ?? 0) < (oldest.born ?? oldest.at ?? 0)) oldest = i;
  return oldest;
}

export class Effects {
  private readonly floaters = pool<Floater>(24, () => ({ active: false, x: 0, y: 0, text: '', color: '', size: 0, born: 0, life: 0 }));
  private readonly sparks = pool<Spark>(160, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, born: 0, life: 0, color: '', fall: 0 }));
  readonly retreats = pool<Retreat>(8, () => ({ active: false, spot: 'left', kind: 'enemy', at: 0 }));

  floater(text: string, x: number, y: number, color: string, size: number, now: number, life = 800): void {
    Object.assign(slot(this.floaters), { active: true, text, x, y, color, size, born: now, life });
  }

  burst(x: number, y: number, color: string, now: number, count = 16): void {
    // Reduced motion: a few sparks that fade where they are, so a hit is still visible.
    const still = motion.reduced;
    const n = still ? Math.min(count, 4) : count;
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (still ? 0 : Math.random() * 0.4);
      const speed = still ? 0 : 0.18 + Math.random() * 0.28;
      const offset = still ? 10 : 0;
      Object.assign(slot(this.sparks), {
        active: true, x: x + Math.cos(angle) * offset, y: y + Math.sin(angle) * offset,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, born: now, life: 380 + Math.random() * 200, color, fall: still ? 0 : 0.0004,
      });
    }
  }

  retreat(spot: SpotId, kind: TargetKind, now: number): void {
    Object.assign(slot(this.retreats), { active: true, spot, kind, at: now });
  }

  clear(): void {
    for (const f of this.floaters) f.active = false;
    for (const s of this.sparks) s.active = false;
    for (const r of this.retreats) r.active = false;
  }

  /** Expires retreats; drawing them is done with the targets, behind the platforms. */
  tick(now: number): void {
    for (const r of this.retreats) if (r.active && now - r.at > RETREAT_MS) r.active = false;
  }

  draw(g: CanvasRenderingContext2D, now: number): void {
    for (const s of this.sparks) {
      if (!s.active) continue;
      const age = now - s.born;
      if (age > s.life) {
        s.active = false;
        continue;
      }
      const k = 1 - age / s.life;
      g.globalAlpha = k;
      g.fillStyle = s.color;
      g.fillRect(s.x + s.vx * age - 3, s.y + s.vy * age + s.fall * age * age - 3, 6 * k + 2, 6 * k + 2);
    }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const f of this.floaters) {
      if (!f.active) continue;
      const age = now - f.born;
      if (age > f.life) {
        f.active = false;
        continue;
      }
      const k = age / f.life;
      const rise = motion.reduced ? 0 : k * 40;
      g.globalAlpha = 1 - k * k;
      g.font = `800 ${Math.round(f.size)}px ${FONT}`;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillText(f.text, f.x + 2, f.y - rise + 2);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y - rise);
    }
    g.globalAlpha = 1;
  }
}
