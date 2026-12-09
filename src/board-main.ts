// The leaderboard for the second monitor: today's top 10, the player on now, and a few records.
// Reads the same IndexedDB as the game and updates live over BroadcastChannel; no network needed.

import { openChannel } from './board/channel.ts';
import { dayKey, topEntries, type ScoreEntry } from './board/rank.ts';
import { IdbStore } from './board/store.ts';
import { PHASES } from './game/config.ts';
import { registerOffline } from './offline.ts';

const NEW_HIGHLIGHT_MS = 12_000;
const LIVE_STALE_MS = 3_000;
const fmt = (n: number): string => n.toLocaleString('en-US');

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

const store = new IdbStore();
const channel = openChannel();
const list = el<HTMLOListElement>('top');
const empty = el('empty');
let latest: { id: string; at: number } | null = null;
let lastLiveAt = 0;

function row(entry: ScoreEntry, place: number): HTMLLIElement {
  const li = document.createElement('li');
  if (latest && latest.id === entry.id && Date.now() - latest.at < NEW_HIGHLIGHT_MS) li.className = 'new';
  const cells: [string, string][] = [
    ['rank', String(place)],
    ['ini', entry.initials],
    ['score', fmt(entry.score)],
    ['meta', `${entry.medianMs === null ? '–' : `${entry.medianMs} ms`}  •  ${Math.round(entry.accuracy * 100)}%`],
  ];
  for (const [cls, text] of cells) {
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = text;
    li.append(span);
  }
  return li;
}

async function refresh(): Promise<void> {
  let all: ScoreEntry[];
  try {
    all = await store.all();
  } catch {
    empty.textContent = 'Scores could not be read in this browser.';
    return;
  }
  const today = all.filter((e) => e.day === dayKey(Date.now()));
  const top = topEntries(today, { limit: 10 });
  list.replaceChildren(...top.map((e, i) => row(e, i + 1)));
  empty.hidden = top.length > 0;
  const best = top[0];
  el('best').textContent = best ? `${best.initials}  ${fmt(best.score)}` : '–';
  el('count').textContent = String(today.length);
  const timed = today.filter((e) => e.medianMs !== null).sort((a, b) => (a.medianMs as number) - (b.medianMs as number));
  const fastest = timed[0];
  el('fastest').textContent = fastest ? `${fastest.initials}  ${fastest.medianMs} ms` : '–';
}

function setIdle(): void {
  el('live').classList.remove('on');
  el('live-score').textContent = '–';
  el('live-meta').textContent = 'Waiting for the next player';
  el('live-bar').style.width = '0%';
}

channel.onMessage((m) => {
  if (m.type === 'score') {
    latest = { id: m.entry.id, at: Date.now() };
    void refresh();
    setTimeout(() => void refresh(), NEW_HIGHLIGHT_MS + 100);
  } else if (m.type === 'live') {
    lastLiveAt = Date.now();
    el('live').classList.add('on');
    el('live-score').textContent = fmt(m.score);
    const phase = PHASES.find((p) => p.phase === m.phase)?.title ?? '';
    el('live-meta').textContent = `${phase}  •  0:${String(Math.ceil(m.msLeft / 1000)).padStart(2, '0')} left  •  ${m.streak} in a row`;
    el('live-bar').style.width = `${(m.msLeft / 600).toFixed(1)}%`;
  } else if (m.type === 'idle') {
    setIdle();
  } else if (m.type === 'reset') {
    latest = null;
    void refresh();
  }
});

function tick(): void {
  const now = new Date();
  el('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (lastLiveAt && Date.now() - lastLiveAt > LIVE_STALE_MS) {
    lastLiveAt = 0;
    setIdle();
  }
}

setIdle();
void refresh();
tick();
setInterval(tick, 1_000);
setInterval(() => void refresh(), 15_000);
registerOffline();
