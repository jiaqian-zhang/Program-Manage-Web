import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
await mkdir('work', { recursive: true });
await build({
  entryPoints: ['app/page.tsx'],
  outfile: 'work/demo-source.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  loader: { '.css': 'empty' },
  jsx: 'automatic',
});
const demoModule = await import(
  pathToFileURL(resolve('work/demo-source.mjs')).href
);
await writeFile(
  'server/demo-seed.json',
  JSON.stringify(demoModule.getShippedDemoData(), null, 2),
);
console.log('Exported shipped sample data; no browser storage was read.');
