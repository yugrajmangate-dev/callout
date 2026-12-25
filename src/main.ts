import { App } from './app.ts';
import { openChannel } from './board/channel.ts';
import { IdbStore } from './board/store.ts';
import { registerOffline } from './offline.ts';
import { Sound } from './sound.ts';
import { watchReducedMotion } from './motion.ts';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game canvas');
watchReducedMotion(window.matchMedia?.bind(window));
new App(canvas, new IdbStore(), openChannel(), new Sound()).start();
registerOffline();
