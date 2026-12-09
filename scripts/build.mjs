// Builds the game into dist/. `--serve`: dev server with rebuild on save. `--preview`: production build served locally.
import * as esbuild from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { watch } from 'node:fs';

const serve = process.argv.includes('--serve');
const preview = process.argv.includes('--preview');
const prod = !serve;
const port = Number(process.env.PORT ?? 8000);
const version = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

const options = {
  entryPoints: { game: 'src/main.ts', board: 'src/board-main.ts' },
  bundle: true,
  outdir: 'dist',
  format: 'esm',
  target: 'es2022',
  sourcemap: true,
  minify: prod,
  define: { __PROD__: String(prod), __VERSION__: JSON.stringify(version) },
  logLevel: 'info',
};

async function copyPublic() {
  await mkdir('dist', { recursive: true });
  await cp('public', 'dist', { recursive: true });
  const sw = await readFile('public/sw.js', 'utf8');
  await writeFile('dist/sw.js', sw.replace('__VERSION__', version));
}

await rm('dist', { recursive: true, force: true });
await copyPublic();

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  await ctx.serve({ servedir: 'dist', port });
  watch('public', { recursive: true }, () => void copyPublic());
  console.log(`\nGame:        http://localhost:${port}/\nLeaderboard: http://localhost:${port}/board.html\n`);
} else {
  await esbuild.build(options);
  if (preview) {
    const ctx = await esbuild.context({});
    await ctx.serve({ servedir: 'dist', port });
    console.log(`\nProduction build (offline cache on):\nGame:        http://localhost:${port}/\nLeaderboard: http://localhost:${port}/board.html\n`);
  }
}
