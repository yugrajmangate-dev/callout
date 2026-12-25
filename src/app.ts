// The booth game: title, countdown, the round, the score card with initials, and attract mode when idle.
// Every new player starts from a fresh Round; nothing carries over between players.

import { PHASES, SPOTS, spotById, type SpotId } from './game/config.ts';
import { computeLayout, targetAt, type Layout, type Point } from './game/layout.ts';
import { Round, type RoundEvent, type Target } from './game/round.ts';
import { Bot } from './game/bot.ts';
import type { ScoreCard } from './game/scoring.ts';
import { ANONYMOUS, cleanInitials, dayKey, placeOf, toCsv, topEntries, type ScoreEntry } from './board/rank.ts';
import type { ScoreStore } from './board/store.ts';
import type { Channel } from './board/channel.ts';
import type { Sound } from './sound.ts';
import { Effects, RETREAT_MS } from './effects.ts';
import * as D from './draw.ts';
import { blink } from './motion.ts';

type Screen = 'title' | 'countdown' | 'play' | 'results' | 'saved' | 'attract';

const ATTRACT_AFTER_MS = 30_000;
const RESULTS_TIMEOUT_MS = 20_000;
const COUNTDOWN_STEP_MS = 700;
const SAVED_MS = 2_600;
const LIVE_EVERY_MS = 250;
const TITLE_GRACE_MS = 700;
const PEEK_MS = 90;
const BANNER_MS = 1_400;
const HINT_CYCLE_MS = 3_600;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  action: (now: number) => void;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const fmt = (n: number): string => n.toLocaleString('en-US');

export class App {
  private readonly g: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private layout: Layout = computeLayout(1, 1);
  private sky: HTMLCanvasElement | null = null;
  private screen: Screen = 'title';
  private screenAt = 0;
  private lastInputAt = 0;
  private round: Round | null = null;
  private bot: Bot | null = null;
  private seed: number;
  private readonly pointer = { x: 0, y: 0, visible: false };
  private botCursor: Point = { x: 0, y: 0 };
  private readonly fx = new Effects();
  private banner: { title: string; hint: string; at: number } | null = null;
  private card: ScoreCard | null = null;
  private place = 1;
  private initials: string[] = ['', '', ''];
  private initialsError = '';
  private saved: { entry: ScoreEntry; place: number } | null = null;
  private entries: ScoreEntry[] = [];
  private buttons: Button[] = [];
  private toast: { text: string; at: number } | null = null;
  private resetArmedAt = -Infinity;
  private lastLiveAt = 0;
  private countdownStep = -1;
  private hintFired = -1;
  /** Reused every frame: which spot shows which target, and how far out. */
  private readonly out = new Map<SpotId, { kind: Target['kind']; out: number }>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly store: ScoreStore,
    private readonly channel: Channel,
    private readonly sound: Sound,
  ) {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('Canvas 2D is not available');
    this.g = g;
    this.seed = (Date.now() % 1_000_000) ^ 0x2f6b;
  }

  start(): void {
    this.resize();
    addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.canvas.addEventListener('pointerleave', () => (this.pointer.visible = false));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this.onKey(e));
    void this.refreshEntries();
    this.go('title', performance.now());
    const loop = (now: number): void => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---- state ----

  private go(screen: Screen, now: number): void {
    this.screen = screen;
    this.screenAt = now;
    this.lastInputAt = now;
    this.buttons = [];
    this.canvas.style.cursor = screen === 'play' ? 'none' : 'default';
    switch (screen) {
      case 'title':
        this.round = null;
        this.bot = null;
        this.banner = null;
        this.card = null;
        this.saved = null;
        this.sound.setQuiet(false);
        this.fx.clear();
        this.channel.post({ type: 'idle' });
        break;
      case 'countdown':
        this.countdownStep = -1;
        this.sound.setQuiet(false);
        this.fx.clear();
        break;
      case 'play':
        this.round = new Round(this.seed++, now);
        this.bot = null;
        this.banner = null;
        this.fx.clear();
        break;
      case 'attract':
        this.round = new Round(this.seed++, now + 800);
        this.bot = new Bot(this.seed);
        this.banner = null;
        this.botCursor = { ...this.layout.center };
        this.sound.setQuiet(true);
        this.fx.clear();
        break;
      case 'results': {
        const card = this.round?.card() ?? null;
        this.card = card;
        this.initials = ['', '', ''];
        this.initialsError = '';
        if (card) this.place = placeOf([...this.entries, this.entryFor(card, 'AAA')], this.entryFor(card, 'AAA'));
        this.channel.post({ type: 'idle' });
        break;
      }
      case 'saved':
        break;
    }
  }

  private entryFor(card: ScoreCard, initials: string): ScoreEntry {
    const at = Date.now();
    return {
      id: 'pending', initials, score: card.score, medianMs: card.medianMs, accuracy: card.accuracy, bestStreak: card.bestStreak, at, day: dayKey(at),
    };
  }

  private async refreshEntries(): Promise<void> {
    try {
      this.entries = await this.store.all();
    } catch {
      this.showToast('Scores could not be read on this browser', performance.now());
    }
  }

  private frame(now: number): void {
    switch (this.screen) {
      case 'title':
        if (now - this.lastInputAt > ATTRACT_AFTER_MS) this.go('attract', now);
        break;
      case 'countdown': {
        const step = Math.floor((now - this.screenAt) / COUNTDOWN_STEP_MS);
        if (step !== this.countdownStep) {
          this.countdownStep = step;
          if (step < 3) this.sound.tick();
          else {
            this.sound.go();
            this.go('play', now);
          }
        }
        break;
      }
      case 'play': {
        const round = this.round;
        if (!round) break;
        this.handle(round.update(now), now, true);
        if (this.screen === 'play' && now - this.lastLiveAt >= LIVE_EVERY_MS) {
          this.lastLiveAt = now;
          this.channel.post({ type: 'live', score: round.score, phase: round.currentPhase, msLeft: round.timeLeft(now), streak: round.streak });
        }
        break;
      }
      case 'attract': {
        const round = this.round;
        const bot = this.bot;
        if (!round || !bot) break;
        const events = round.update(now);
        bot.observe(events);
        this.handle(events, now, false);
        for (const click of bot.due(now)) {
          const clickEvents = round.click(click.targetId, now);
          bot.observe(clickEvents);
          this.handle(clickEvents, now, false);
        }
        const aim = bot.nextAim();
        const goal = aim?.aim ? this.layout.spots[aim.aim.spot] : this.layout.center;
        this.botCursor.x += (goal.x - this.botCursor.x) * 0.16;
        this.botCursor.y += (goal.y - this.botCursor.y) * 0.16;
        if (round.isOver) this.go('title', now);
        break;
      }
      case 'results':
        if (now - this.lastInputAt > RESULTS_TIMEOUT_MS) void this.save(ANONYMOUS, now);
        break;
      case 'saved':
        if (now - this.screenAt > SAVED_MS) this.go('title', now);
        break;
    }
    this.fx.tick(now);
    this.render(now);
  }

  private handle(events: readonly RoundEvent[], now: number, live: boolean): void {
    const r = this.layout.radius;
    const base = Math.min(this.width, this.height);
    for (const e of events) {
      switch (e.type) {
        case 'phase': {
          const p = PHASES.find((x) => x.phase === e.phase);
          if (p) this.banner = { title: p.title, hint: p.hint, at: now };
          if (live && e.phase !== 'hold') this.sound.phase();
          break;
        }
        case 'callout':
          if (live) this.sound.callout(e.callout.called.map((id) => spotById(id).label).join(', '));
          break;
        case 'hit': {
          const p = this.layout.spots[e.target.spot];
          this.fx.burst(p.x, p.y, D.COLORS.enemy, now);
          this.fx.floater(`+${e.points}`, p.x, p.y - r * 1.5, D.COLORS.good, base * 0.045, now);
          this.fx.floater(`${e.reactionMs} ms`, p.x, p.y - r * 0.75, D.COLORS.text, base * 0.026, now);
          if (live) this.sound.hit(e.streak);
          break;
        }
        case 'fault':
          if (e.kind === 'miss') {
            if (live && this.pointer.x) this.fx.floater(e.points ? `${e.points}` : 'MISS', this.pointer.x, this.pointer.y - 20, D.COLORS.bad, base * 0.03, now);
            if (live) this.sound.miss();
          } else if (e.target) {
            const p = this.layout.spots[e.target.spot];
            const label = e.kind === 'late' ? 'TOO LATE' : 'TEAMMATE!';
            this.fx.floater(`${label}${e.points ? ` ${e.points}` : ''}`, p.x, p.y - r * 1.4, D.COLORS.bad, base * 0.032, now);
            if (e.kind === 'decoy') this.fx.burst(p.x, p.y, D.COLORS.friend, now, 10);
            if (live) {
              if (e.kind === 'late') this.sound.late();
              else this.sound.teammate();
            }
          }
          break;
        case 'hide':
          if (e.target.state === 'gone') this.fx.retreat(e.target.spot, e.target.kind, now);
          break;
        case 'end':
          if (this.screen === 'play') {
            this.sound.end();
            this.go('results', now);
          }
          break;
        case 'peek':
          break;
      }
    }
  }

  private async save(initials: string, now: number): Promise<void> {
    if (this.screen !== 'results' || !this.card) return;
    const at = Date.now();
    const entry: ScoreEntry = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${at}-${Math.random().toString(36).slice(2)}`,
      initials,
      score: this.card.score,
      medianMs: this.card.medianMs,
      accuracy: this.card.accuracy,
      bestStreak: this.card.bestStreak,
      at,
      day: dayKey(at),
    };
    this.saved = { entry, place: placeOf([...this.entries, entry], entry) };
    this.go('saved', now);
    try {
      await this.store.add(entry);
      this.channel.post({ type: 'score', entry });
    } catch {
      this.showToast('This score could not be saved', performance.now());
    }
    await this.refreshEntries();
  }

  private submitInitials(now: number): void {
    if (this.initials.some((c) => !c)) {
      this.initialsError = 'Three letters, please';
      return;
    }
    const clean = cleanInitials(this.initials.join(''));
    if (!clean) {
      this.initialsError = 'Try other letters';
      this.initials = ['', '', ''];
      return;
    }
    void this.save(clean, now);
  }

  private cycleLetter(i: number, step: number): void {
    const current = this.initials[i] ?? '';
    const index = current ? LETTERS.indexOf(current) : step > 0 ? -1 : 0;
    this.initials[i] = LETTERS[(index + step + LETTERS.length) % LETTERS.length] as string;
    this.initialsError = '';
  }

  // ---- input ----

  /** Pointer position in canvas CSS pixels (clientX minus the canvas box works for mouse, touch and pen alike). */
  private pointAt(e: PointerEvent): Point {
    const box = this.canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  private onPointerDown(e: PointerEvent): void {
    const now = performance.now();
    e.preventDefault();
    const at = this.pointAt(e);
    this.pointer.x = at.x;
    this.pointer.y = at.y;
    this.pointer.visible = e.pointerType === 'mouse';
    this.lastInputAt = now;
    this.sound.unlock();

    const hit = this.buttons.find((b) => at.x >= b.x && at.x <= b.x + b.w && at.y >= b.y && at.y <= b.y + b.h);
    if (hit) {
      hit.action(now);
      return;
    }
    switch (this.screen) {
      case 'title':
        if (now - this.screenAt > TITLE_GRACE_MS) this.go('countdown', now);
        break;
      case 'attract':
        this.go('countdown', now);
        break;
      case 'play': {
        const round = this.round;
        if (!round) break;
        const target = targetAt(this.layout, round.targetsUp(), at.x, at.y);
        this.handle(round.click(target?.id ?? null, now), now, true);
        break;
      }
      default:
        break;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    const at = this.pointAt(e);
    this.pointer.x = at.x;
    this.pointer.y = at.y;
    this.pointer.visible = e.pointerType === 'mouse';
    if (this.screen !== 'play' && this.screen !== 'attract') this.lastInputAt = performance.now();
  }

  private onKey(e: KeyboardEvent): void {
    const now = performance.now();
    if (e.ctrlKey && e.altKey) {
      e.preventDefault();
      void this.staff(e.code, now);
      return;
    }
    this.lastInputAt = now;
    if (this.screen === 'results') {
      const letter = /^Key([A-Z])$/.exec(e.code)?.[1];
      const free = this.initials.indexOf('');
      if (letter && free >= 0) {
        this.initials[free] = letter;
        this.initialsError = '';
      } else if (e.code === 'Backspace') {
        const last = this.initials.map((c) => !!c).lastIndexOf(true);
        if (last >= 0) this.initials[last] = '';
      } else if (e.code === 'Enter') this.submitInitials(now);
      return;
    }
    if ((this.screen === 'title' || this.screen === 'attract') && (e.code === 'Space' || e.code === 'Enter')) {
      this.sound.unlock();
      this.go('countdown', now);
    }
  }

  /** Staff keys, held with Ctrl+Alt so players never hit them by accident. */
  private async staff(code: string, now: number): Promise<void> {
    if (code === 'KeyR') {
      if (now - this.resetArmedAt < 3_000) {
        const day = dayKey(Date.now());
        this.resetArmedAt = -Infinity;
        await this.store.clearDay(day);
        this.channel.post({ type: 'reset', day });
        await this.refreshEntries();
        this.showToast("Today's board is cleared", now);
      } else {
        this.resetArmedAt = now;
        this.showToast("Press Ctrl+Alt+R again to clear today's board", now);
      }
    } else if (code === 'KeyE') {
      await this.refreshEntries();
      const url = URL.createObjectURL(new Blob([toCsv(this.entries)], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `callout-scores-${dayKey(Date.now())}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5_000);
      this.showToast(`Exported ${this.entries.length} scores`, now);
    } else if (code === 'KeyM') {
      this.sound.muted = !this.sound.muted;
      this.showToast(this.sound.muted ? 'Sound off' : 'Sound on', now);
    } else if (code === 'KeyB') {
      window.open('board.html', 'callout-board');
      this.showToast('Leaderboard opened: drag it to the second screen', now);
    } else if (code === 'KeyF') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => {});
    } else if (code === 'KeyD') {
      if (this.screen === 'title' || this.screen === 'attract') this.go('attract', now);
    } else if (code === 'KeyH') {
      this.showToast('Staff: Ctrl+Alt + B board, F fullscreen, M sound, D demo, E export CSV, R R clear today', now);
    }
  }

  private showToast(text: string, now: number): void {
    this.toast = { text, at: now };
  }

  private resize(): void {
    this.width = Math.max(1, innerWidth);
    this.height = Math.max(1, innerHeight);
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.layout = computeLayout(this.width, this.height);
    this.sky = D.paintSky(this.width, this.height, this.dpr);
  }

  // ---- drawing ----

  private render(now: number): void {
    const g = this.g;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const r = this.layout.radius;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.sky) g.drawImage(this.sky, 0, 0, w, h);
    this.buttons = [];

    const callout = this.round?.callout ?? null;
    const showRound = this.screen === 'play' || this.screen === 'attract';

    if (showRound && callout) for (const id of callout.lit) D.drawLit(g, this.layout.spots[id], r, now);

    // Targets first, then each platform in front of them.
    const out = this.out;
    out.clear();
    if (showRound && callout) {
      for (const t of callout.targets) if (t.state === 'up') out.set(t.spot, { kind: t.kind, out: clamp01((now - t.peekAt) / PEEK_MS) });
    }
    for (const rt of this.fx.retreats) {
      if (rt.active && !out.has(rt.spot)) out.set(rt.spot, { kind: rt.kind, out: 1 - clamp01((now - rt.at) / RETREAT_MS) });
    }
    if (this.screen === 'title') this.titleHint(now, out);
    for (const spot of SPOTS) {
      const p = this.layout.spots[spot.id];
      const t = out.get(spot.id);
      if (t) D.drawTarget(g, p, r, t.kind, t.out);
      D.drawPlatform(g, p, r);
    }
    D.drawSpotLabels(g, this.layout, 0.55);

    if (showRound && callout) {
      const first = callout.called[0];
      const enemyOpen = callout.targets.some((t) => t.kind === 'enemy' && t.state !== 'hit');
      if (callout.arrow && first && enemyOpen) D.drawArrow(g, this.layout.center, this.layout.spots[first], r);
      D.text(g, callout.called.map((id) => spotById(id).label).join(' + '), w / 2, h * 0.075, base * 0.07, { color: D.COLORS.lit, weight: 800 });
    }

    if (showRound && this.round) this.hud(now, this.round);
    if (this.banner && showRound && now - this.banner.at < BANNER_MS) {
      const k = (now - this.banner.at) / BANNER_MS;
      g.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2;
      D.text(g, this.banner.title, w / 2, h * 0.46, base * 0.11, { weight: 900 });
      D.text(g, this.banner.hint, w / 2, h * 0.56, base * 0.035, { color: D.COLORS.lit });
      g.globalAlpha = 1;
    }

    this.fx.draw(g, now);

    switch (this.screen) {
      case 'title':
        this.titleScreen(now);
        break;
      case 'countdown': {
        const n = 3 - Math.floor((now - this.screenAt) / COUNTDOWN_STEP_MS);
        D.text(g, n > 0 ? String(n) : 'GO', w / 2, h * 0.5, base * 0.2, { weight: 900, color: n > 0 ? D.COLORS.text : D.COLORS.lit });
        D.text(g, 'Listen for the callout', w / 2, h * 0.64, base * 0.035, { color: D.COLORS.dim });
        break;
      }
      case 'results':
        this.resultsScreen(now);
        break;
      case 'saved':
        this.savedScreen();
        break;
      case 'attract':
        this.attractOverlay(now);
        break;
      default:
        break;
    }

    if (this.screen === 'play' && this.pointer.visible) D.drawCrosshair(g, this.pointer, base * 0.025);
    if (this.screen === 'attract') D.drawCrosshair(g, this.botCursor, base * 0.025, D.COLORS.lit);

    if (this.toast && now - this.toast.at < 2_800) {
      D.text(g, this.toast.text, w / 2, h - base * 0.04, base * 0.026, { color: D.COLORS.lit });
    }
  }

  private hud(now: number, round: Round): void {
    const g = this.g;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const left = round.timeLeft(now);
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(0, 0, w, 5);
    g.fillStyle = left < 10_000 ? D.COLORS.bad : D.COLORS.lit;
    g.fillRect(0, 0, (w * left) / 60_000, 5);
    D.text(g, fmt(round.score), base * 0.04, h * 0.065, base * 0.06, { align: 'left', weight: 900 });
    const mult = Math.min(3, 1 + Math.floor(round.streak / 5) * 0.5);
    D.text(g, `${round.streak} in a row${mult > 1 ? `  x${mult}` : ''}`, base * 0.04, h * 0.065 + base * 0.055, base * 0.028, {
      align: 'left', color: mult > 1 ? D.COLORS.lit : D.COLORS.dim, weight: 600,
    });
    const s = Math.ceil(left / 1000);
    D.text(g, `0:${String(s).padStart(2, '0')}`, w - base * 0.04, h * 0.065, base * 0.06, { align: 'right', weight: 900, color: s <= 10 ? D.COLORS.bad : D.COLORS.text });
    const phase = PHASES.find((p) => p.phase === round.currentPhase);
    if (phase) D.text(g, phase.title, w - base * 0.04, h * 0.065 + base * 0.055, base * 0.028, { align: 'right', color: D.COLORS.dim, weight: 600 });
  }

  /** The 4-second "how to play" loop on the title screen: call, arrow, peek, click. */
  private titleHint(now: number, out: Map<SpotId, { kind: Target['kind']; out: number }>): void {
    const t = (now - this.screenAt) % HINT_CYCLE_MS;
    const cycle = Math.floor((now - this.screenAt) / HINT_CYCLE_MS);
    const p = this.layout.spots.left;
    if (t >= 800 && t < 1400) out.set('left', { kind: 'enemy', out: clamp01((t - 800) / PEEK_MS) });
    if (t >= 1400 && this.hintFired !== cycle) {
      this.hintFired = cycle;
      this.fx.burst(p.x, p.y, D.COLORS.enemy, now);
      this.fx.floater('+188', p.x, p.y - this.layout.radius * 1.5, D.COLORS.good, Math.min(this.width, this.height) * 0.045, now);
    }
  }

  private titleScreen(now: number): void {
    const g = this.g;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const t = (now - this.screenAt) % HINT_CYCLE_MS;
    const p = this.layout.spots.left;
    if (t > 300 && t < 1500) {
      D.text(g, 'LEFT', w / 2, h * 0.075, base * 0.07, { color: D.COLORS.lit, weight: 800 });
      if (t < 1400) D.drawArrow(g, { x: w * 0.36, y: p.y }, p, this.layout.radius);
    }
    if (t > 850 && t < 1650) {
      const k = clamp01((t - 850) / 450);
      const ease = 1 - (1 - k) ** 3;
      const from = { x: w * 0.42, y: h * 0.62 };
      D.drawCrosshair(g, { x: from.x + (p.x - from.x) * ease, y: from.y + (p.y - from.y) * ease }, base * 0.025, D.COLORS.lit);
    }

    D.text(g, 'CALLOUT', w / 2, h * 0.39, base * 0.14, { weight: 900 });
    D.text(g, 'Hear the call. Snap to it. Click the enemy.', w / 2, h * 0.48, base * 0.036, { weight: 600 });
    g.globalAlpha = blink(now, 260, 0.1);
    D.text(g, 'CLICK OR TAP TO PLAY', w / 2, h * 0.565, base * 0.04, { color: D.COLORS.lit, weight: 800 });
    g.globalAlpha = 1;
    D.text(g, '60 seconds  •  mouse or touch  •  red = enemy, teal = teammate', w / 2, h * 0.62, base * 0.024, { color: D.COLORS.dim, weight: 500 });
    const best = topEntries(this.entries, { day: dayKey(Date.now()), limit: 1 })[0];
    if (best) D.text(g, `TODAY'S BEST  ${best.initials}  ${fmt(best.score)}`, w / 2, h * 0.67, base * 0.03, { color: D.COLORS.text, weight: 700 });
  }

  private attractOverlay(now: number): void {
    const g = this.g;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const top = topEntries(this.entries, { day: dayKey(Date.now()), limit: 5 });
    const pw = Math.min(w * 0.36, base * 0.62);
    const ph = base * (0.16 + top.length * 0.045);
    const x = (w - pw) / 2;
    const y = h * 0.52 - ph / 2;
    D.panel(g, x, y, pw, ph);
    g.globalAlpha = blink(now, 260, 0.1);
    D.text(g, 'DEMO  •  CLICK TO PLAY', w / 2, y + base * 0.05, base * 0.032, { color: D.COLORS.lit, weight: 800 });
    g.globalAlpha = 1;
    if (top.length === 0) D.text(g, 'Be the first on the board today', w / 2, y + base * 0.11, base * 0.026, { color: D.COLORS.dim });
    top.forEach((e, i) => {
      const yy = y + base * (0.115 + i * 0.045);
      D.text(g, `${i + 1}`, x + pw * 0.12, yy, base * 0.028, { color: D.COLORS.dim });
      D.text(g, e.initials, x + pw * 0.35, yy, base * 0.03);
      D.text(g, fmt(e.score), x + pw * 0.82, yy, base * 0.03, { align: 'right' });
    });
  }

  private resultsScreen(now: number): void {
    const g = this.g;
    const card = this.card;
    if (!card) return;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const pw = Math.min(w * 0.92, base * 1.05);
    const ph = Math.min(h * 0.94, base * 0.92);
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    const u = ph / 100;
    D.panel(g, x, y, pw, ph);
    D.text(g, 'ROUND OVER', w / 2, y + u * 7, u * 4, { color: D.COLORS.dim, weight: 700 });
    D.text(g, fmt(card.score), w / 2, y + u * 17, u * 12, { weight: 900 });
    D.text(g, `#${this.place} TODAY`, w / 2, y + u * 27, u * 4.6, { color: D.COLORS.lit, weight: 800 });
    const stats = [
      ['Reaction', card.medianMs === null ? '–' : `${card.medianMs} ms`],
      ['Accuracy', `${Math.round(card.accuracy * 100)}%`],
      ['Best streak', `${card.bestStreak}`],
    ] as const;
    stats.forEach(([label, value], i) => {
      const cx = x + (pw * (i + 0.5)) / 3;
      D.text(g, value, cx, y + u * 37, u * 5.4, { weight: 800 });
      D.text(g, label, cx, y + u * 43, u * 2.8, { color: D.COLORS.dim, weight: 600 });
    });

    D.text(g, 'YOUR INITIALS FOR THE BOARD', w / 2, y + u * 52, u * 3.2, { color: D.COLORS.dim, weight: 700 });
    const slotW = u * 11;
    const gap = u * 3;
    const sx = w / 2 - (slotW * 3 + gap * 2) / 2;
    const firstFree = this.initials.indexOf('');
    for (let i = 0; i < 3; i++) {
      const cx = sx + i * (slotW + gap);
      const cy = y + u * 58;
      g.fillStyle = i === firstFree ? 'rgba(255,210,63,0.22)' : 'rgba(255,255,255,0.10)';
      g.beginPath();
      g.roundRect(cx, cy + u * 4, slotW, u * 13, 10);
      g.fill();
      D.text(g, this.initials[i] || '_', cx + slotW / 2, cy + u * 10.8, u * 9, { weight: 900 });
      this.arrowButton(cx, cy - u * 1, slotW, u * 5, '▲', () => this.cycleLetter(i, 1));
      this.arrowButton(cx, cy + u * 17.5, slotW, u * 5, '▼', () => this.cycleLetter(i, -1));
    }
    if (this.initialsError) D.text(g, this.initialsError, w / 2, y + u * 84, u * 3, { color: D.COLORS.bad, weight: 700 });

    const bw = u * 22;
    const bh = u * 8;
    const by = y + ph - u * 12;
    D.button(g, w / 2 - bw - u, by, bw, bh, 'SAVE', true);
    this.buttons.push({ x: w / 2 - bw - u, y: by, w: bw, h: bh, action: (t) => this.submitInitials(t) });
    D.button(g, w / 2 + u, by, bw, bh, 'SKIP', false);
    this.buttons.push({ x: w / 2 + u, y: by, w: bw, h: bh, action: (t) => void this.save(ANONYMOUS, t) });
    const left = Math.ceil((RESULTS_TIMEOUT_MS - (now - this.lastInputAt)) / 1000);
    D.text(g, `Type or tap letters  •  back to start in ${left} s`, w / 2, y + ph - u * 2.2, u * 2.4, { color: D.COLORS.dim, weight: 500, shadow: false });
  }

  private arrowButton(x: number, y: number, w: number, h: number, label: string, action: () => void): void {
    D.text(this.g, label, x + w / 2, y + h / 2, h * 0.7, { color: D.COLORS.dim, shadow: false });
    this.buttons.push({ x, y, w, h, action: () => action() });
  }

  private savedScreen(): void {
    const g = this.g;
    const saved = this.saved;
    if (!saved) return;
    const { width: w, height: h } = this;
    const base = Math.min(w, h);
    const pw = Math.min(w * 0.8, base * 0.8);
    const ph = base * 0.42;
    D.panel(g, (w - pw) / 2, (h - ph) / 2, pw, ph);
    D.text(g, saved.entry.initials === ANONYMOUS ? 'SCORE SAVED' : `NICE ONE, ${saved.entry.initials}`, w / 2, h / 2 - base * 0.1, base * 0.05, { weight: 800 });
    D.text(g, fmt(saved.entry.score), w / 2, h / 2, base * 0.09, { weight: 900 });
    D.text(g, `#${saved.place} today  •  check the leaderboard`, w / 2, h / 2 + base * 0.1, base * 0.032, { color: D.COLORS.lit, weight: 700 });
  }
}
