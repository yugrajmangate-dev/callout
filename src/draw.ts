// Canvas drawing for the play field. Original "sky" art made of shapes: no image files, no third-party assets.

import { SPOTS, type SpotId } from './game/config.ts';
import type { Layout, Point } from './game/layout.ts';
import type { TargetKind } from './game/round.ts';
import { blink } from './motion.ts';

export const COLORS = {
  skyTop: '#081430',
  skyMid: '#163768',
  skyLow: '#4f86c9',
  cloud: 'rgba(255,255,255,0.10)',
  platformTop: '#f2f6ff',
  platformBottom: '#9db3d9',
  platformEdge: '#6f87b3',
  enemy: '#ff5a3c',
  enemyDark: '#a3240f',
  friend: '#2fd3b4',
  friendDark: '#0f7a66',
  lit: '#ffd23f',
  text: '#ffffff',
  dim: 'rgba(255,255,255,0.62)',
  good: '#7dffb0',
  bad: '#ff7a6b',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';

/** Static sky, painted once per resize into an offscreen canvas. */
export function paintSky(width: number, height: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(width * dpr);
  c.height = Math.round(height * dpr);
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(dpr, dpr);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  const sun = g.createRadialGradient(width * 0.5, height * 1.05, 10, width * 0.5, height * 1.05, height * 0.7);
  sun.addColorStop(0, 'rgba(255,214,140,0.55)');
  sun.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, width, height);

  // A few fixed stars and far clouds; deterministic so every resize looks the same.
  let s = 7;
  const rand = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 70; i++) {
    const x = rand() * width;
    const y = rand() * height * 0.45;
    g.fillRect(x, y, 1.4, 1.4);
  }
  g.fillStyle = COLORS.cloud;
  for (let i = 0; i < 9; i++) cloud(g, rand() * width, height * (0.35 + rand() * 0.6), 60 + rand() * 140);
  return c;
}

function cloud(g: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  g.beginPath();
  g.ellipse(x, y, size, size * 0.32, 0, 0, Math.PI * 2);
  g.ellipse(x - size * 0.45, y + size * 0.05, size * 0.55, size * 0.25, 0, 0, Math.PI * 2);
  g.ellipse(x + size * 0.5, y + size * 0.08, size * 0.5, size * 0.22, 0, 0, Math.PI * 2);
  g.fill();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** The floating platform a target hides behind. Its top edge is at spot.y + 0.5 r. */
export function drawPlatform(g: CanvasRenderingContext2D, p: Point, r: number): void {
  const x = p.x - r * 1.45;
  const y = p.y + r * 0.5;
  const w = r * 2.9;
  const h = r * 1.15;
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, COLORS.platformTop);
  grad.addColorStop(1, COLORS.platformBottom);
  g.fillStyle = grad;
  roundRect(g, x, y, w, h, r * 0.35);
  g.fill();
  g.strokeStyle = COLORS.platformEdge;
  g.lineWidth = 2;
  g.stroke();
  // Hanging rock under the platform.
  g.fillStyle = COLORS.platformEdge;
  g.beginPath();
  g.moveTo(x + w * 0.2, y + h);
  g.lineTo(p.x, y + h + r * 0.7);
  g.lineTo(x + w * 0.8, y + h);
  g.closePath();
  g.fill();
}

/** Glow around a spot that is part of the current call. */
export function drawLit(g: CanvasRenderingContext2D, p: Point, r: number, now: number): void {
  g.strokeStyle = COLORS.lit;
  g.globalAlpha = blink(now, 120, 0.35 + 0.4 * 0.1, 0.75);
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(p.x, p.y + r * 0.5, r * 1.75, r * 0.55, 0, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * A target rising out from behind its platform. `out` is 0 (hidden) to 1 (fully out).
 * Enemies are red diamonds with an eye; teammates are teal circles with a check: shape and colour both differ.
 */
export function drawTarget(g: CanvasRenderingContext2D, p: Point, r: number, kind: TargetKind, out: number): void {
  const y = p.y + (1 - out) * r * 1.6;
  g.save();
  g.beginPath();
  g.rect(p.x - r * 2, p.y - r * 3, r * 4, r * 3.5);
  g.clip();
  if (kind === 'enemy') {
    g.fillStyle = COLORS.enemy;
    g.strokeStyle = COLORS.enemyDark;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(p.x, y - r);
    g.lineTo(p.x + r, y);
    g.lineTo(p.x, y + r);
    g.lineTo(p.x - r, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(p.x, y, r * 0.42, r * 0.28, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1b1b1b';
    g.beginPath();
    g.arc(p.x, y, r * 0.16, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = COLORS.friend;
    g.strokeStyle = COLORS.friendDark;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(p.x, y, r * 0.85, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(3, r * 0.14);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p.x - r * 0.38, y + r * 0.02);
    g.lineTo(p.x - r * 0.08, y + r * 0.3);
    g.lineTo(p.x + r * 0.42, y - r * 0.3);
    g.stroke();
  }
  g.restore();
}

/** Arrow from the centre towards a spot (Hold phase only). */
export function drawArrow(g: CanvasRenderingContext2D, from: Point, to: Point, r: number): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < r * 3) return;
  const ux = dx / len;
  const uy = dy / len;
  const start = { x: from.x + ux * r * 0.8, y: from.y + uy * r * 0.8 };
  const end = { x: to.x - ux * r * 1.9, y: to.y - uy * r * 1.9 };
  g.strokeStyle = COLORS.lit;
  g.fillStyle = COLORS.lit;
  g.lineWidth = Math.max(4, r * 0.14);
  g.lineCap = 'round';
  g.globalAlpha = 0.9;
  g.beginPath();
  g.moveTo(start.x, start.y);
  g.lineTo(end.x, end.y);
  g.stroke();
  const head = r * 0.55;
  g.beginPath();
  g.moveTo(end.x + ux * head, end.y + uy * head);
  g.lineTo(end.x - uy * head * 0.7, end.y + ux * head * 0.7);
  g.lineTo(end.x + uy * head * 0.7, end.y - ux * head * 0.7);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
}

export function drawCrosshair(g: CanvasRenderingContext2D, p: Point, size: number, color = '#ffffff'): void {
  const gap = size * 0.35;
  g.lineCap = 'round';
  for (const [w, c] of [
    [5, 'rgba(0,0,0,0.6)'],
    [2.2, color],
  ] as const) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p.x - size, p.y);
    g.lineTo(p.x - gap, p.y);
    g.moveTo(p.x + gap, p.y);
    g.lineTo(p.x + size, p.y);
    g.moveTo(p.x, p.y - size);
    g.lineTo(p.x, p.y - gap);
    g.moveTo(p.x, p.y + gap);
    g.lineTo(p.x, p.y + size);
    g.stroke();
  }
  g.fillStyle = color;
  g.beginPath();
  g.arc(p.x, p.y, 2, 0, Math.PI * 2);
  g.fill();
}

export function drawSpotLabels(g: CanvasRenderingContext2D, layout: Layout, alpha: number): void {
  g.font = `600 ${Math.round(layout.radius * 0.32)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillStyle = `rgba(20,34,64,${alpha})`;
  for (const s of SPOTS) {
    const p = layout.spots[s.id];
    g.fillText(s.label, p.x, p.y + layout.radius * 0.78);
  }
}

export function text(
  g: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  opts: { color?: string; weight?: number; align?: CanvasTextAlign; baseline?: CanvasTextBaseline; shadow?: boolean } = {},
): void {
  g.font = `${opts.weight ?? 700} ${Math.round(size)}px ${FONT}`;
  g.textAlign = opts.align ?? 'center';
  g.textBaseline = opts.baseline ?? 'middle';
  if (opts.shadow !== false) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText(value, x + 2, y + 3);
  }
  g.fillStyle = opts.color ?? COLORS.text;
  g.fillText(value, x, y);
}

export function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = 'rgba(6,14,34,0.82)';
  roundRect(g, x, y, w, h, 18);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 2;
  g.stroke();
}

export function button(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, primary: boolean): void {
  g.fillStyle = primary ? COLORS.lit : 'rgba(255,255,255,0.12)';
  roundRect(g, x, y, w, h, h / 2);
  g.fill();
  text(g, label, x + w / 2, y + h / 2 + 1, h * 0.42, { color: primary ? '#14213d' : COLORS.text, shadow: false });
}

export function spotPoint(layout: Layout, id: SpotId): Point {
  return layout.spots[id];
}
