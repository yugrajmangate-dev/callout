import { App } from './app.ts';
import { openChannel } from './board/channel.ts';
import { IdbStore } from './board/store.ts';
import { registerOffline } from './offline.ts';
import { Sound } from './sound.ts';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game canvas');
new App(canvas, new IdbStore(), openChannel(), new Sound()).start();
registerOffline();
