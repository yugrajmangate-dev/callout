import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANONYMOUS, cleanInitials, dayKey, placeOf, toCsv, topEntries, type ScoreEntry } from '../src/board/rank.ts';
import { MemoryStore } from '../src/board/store.ts';

const day = '2027-01-09';
const entry = (id: string, score: number, at: number, over: Partial<ScoreEntry> = {}): ScoreEntry => ({
  id, initials: 'AAA', score, medianMs: 300, accuracy: 0.8, bestStreak: 5, at, day, ...over,
});

test('ranking: highest score first, earlier entry wins a tie, filtered by day', () => {
  const entries = [
    entry('a', 1200, 3), entry('b', 1500, 5), entry('c', 1500, 4), entry('d', 9000, 1, { day: '2027-01-08' }),
  ];
  assert.deepEqual(topEntries(entries, { day }).map((e) => e.id), ['c', 'b', 'a']);
  assert.deepEqual(topEntries(entries, { limit: 2 }).map((e) => e.id), ['d', 'c']);
  assert.equal(placeOf(entries, entries[0] as ScoreEntry), 3);
  assert.equal(placeOf(entries, entries[2] as ScoreEntry), 1);
  assert.equal(placeOf(entries, entries[3] as ScoreEntry), 1, "yesterday's best does not count today");
});

test('booth day uses the local date', () => {
  assert.match(dayKey(Date.now()), /^\d{4}-\d{2}-\d{2}$/);
  const local = new Date(2027, 0, 9, 23, 59);
  assert.equal(dayKey(local.getTime()), '2027-01-09');
});

test('initials: three letters, upper-cased, rude words refused', () => {
  assert.equal(cleanInitials('abc'), 'ABC');
  assert.equal(cleanInitials(' jfk '), 'JFK');
  assert.equal(cleanInitials('ab'), null);
  assert.equal(cleanInitials('a1c'), null);
  assert.equal(cleanInitials('ass'), null);
  assert.equal(cleanInitials('WTF'), null);
  assert.equal(cleanInitials(ANONYMOUS), null, 'the anonymous marker cannot be typed');
});

test('CSV export: header, ranked rows, and spreadsheet-safe fields', () => {
  const csv = toCsv([entry('a', 100, new Date(2027, 0, 9, 14, 5).getTime(), { initials: '=1+' }), entry('b', 900, 2)]);
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'day,time,initials,score,median_ms,accuracy_pct,best_streak');
  assert.ok(lines[1]?.includes(',900,'));
  assert.ok(lines[2]?.includes('"=1+"'), 'formula-like text is quoted');
  assert.ok(lines[2]?.startsWith('2027-01-09,14:05,'));
});

test('store: add, list and clear one day', async () => {
  const store = new MemoryStore();
  await store.add(entry('a', 1, 1));
  await store.add(entry('b', 2, 2, { day: '2027-01-10' }));
  assert.equal((await store.all()).length, 2);
  await store.clearDay(day);
  assert.deepEqual((await store.all()).map((e) => e.id), ['b']);
});
