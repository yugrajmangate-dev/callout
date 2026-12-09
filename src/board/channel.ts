// Messages between the game window and the leaderboard window on the same laptop. No network involved.

import type { Phase } from '../game/config.ts';
import type { ScoreEntry } from './rank.ts';

export type BoardMessage =
  | { type: 'score'; entry: ScoreEntry }
  | { type: 'live'; score: number; phase: Phase; msLeft: number; streak: number }
  | { type: 'idle' }
  | { type: 'reset'; day: string };

export const CHANNEL_NAME = 'callout-board';

export interface Channel {
  post(message: BoardMessage): void;
  onMessage(handler: (message: BoardMessage) => void): void;
}

export function openChannel(): Channel {
  if (typeof BroadcastChannel === 'undefined') return { post: () => {}, onMessage: () => {} };
  const ch = new BroadcastChannel(CHANNEL_NAME);
  return {
    post: (message) => ch.postMessage(message),
    onMessage: (handler) => {
      ch.onmessage = (e: MessageEvent<BoardMessage>) => handler(e.data);
    },
  };
}
