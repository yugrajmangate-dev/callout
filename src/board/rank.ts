// Leaderboard rules: entries, ranking, the booth day, initials and CSV export. Pure functions.

export interface ScoreEntry {
  id: string;
  initials: string;
  score: number;
  medianMs: number | null;
  /** 0 to 1. */
  accuracy: number;
  bestStreak: number;
  /** Epoch ms. */
  at: number;
  /** Local date of the booth day, YYYY-MM-DD. */
  day: string;
}

/** Shown when a player walks away without entering initials. */
export const ANONYMOUS = '---';

export function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Highest score first; on a tie, whoever got there first. */
export function compareEntries(a: ScoreEntry, b: ScoreEntry): number {
  return b.score - a.score || a.at - b.at || a.id.localeCompare(b.id);
}

export function topEntries(entries: readonly ScoreEntry[], opts: { day?: string; limit?: number } = {}): ScoreEntry[] {
  const pool = opts.day ? entries.filter((e) => e.day === opts.day) : [...entries];
  pool.sort(compareEntries);
  return opts.limit === undefined ? pool : pool.slice(0, opts.limit);
}

/** 1-based place of an entry among the entries of its day. */
export function placeOf(entries: readonly ScoreEntry[], entry: ScoreEntry): number {
  return entries.filter((e) => e.day === entry.day && e.id !== entry.id && compareEntries(e, entry) < 0).length + 1;
}

/** Three-letter combinations kept off a public screen. */
const BLOCKED = new Set([
  'ASS', 'CUM', 'DIC', 'DIK', 'DCK', 'FAG', 'FCK', 'FKU', 'FUC', 'FUK', 'FUX', 'JIZ', 'KKK', 'KYS', 'NAZ',
  'NGR', 'NIG', 'PIS', 'PNS', 'SEX', 'SHT', 'SUK', 'TIT', 'TWT', 'VAG', 'WTF', 'XXX', 'HOE', 'BSD', 'MKC',
  'BKL', 'MCB',
]);

/** Upper-case A to Z, exactly three letters, not on the blocklist; otherwise null. */
export function cleanInitials(raw: string): string | null {
  const value = raw.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(value)) return null;
  return BLOCKED.has(value) ? null : value;
}

function csvField(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  return /[",\n\r]/.test(text) || /^[=+\-@]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(entries: readonly ScoreEntry[]): string {
  const header = ['day', 'time', 'initials', 'score', 'median_ms', 'accuracy_pct', 'best_streak'];
  const rows = topEntries(entries).map((e) => {
    const t = new Date(e.at);
    const time = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    return [e.day, time, e.initials, e.score, e.medianMs, Math.round(e.accuracy * 100), e.bestStreak];
  });
  return [header, ...rows].map((r) => r.map(csvField).join(',')).join('\n') + '\n';
}
