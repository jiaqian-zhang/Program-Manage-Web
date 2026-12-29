import { writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { preview } from 'vite';
import { harness, freePort } from '../tests/pilot/harness.ts';
import { scanNext } from '../server/files.ts';

// Playwright kills this fixture without running its close handler on Windows, so
// clusters from earlier runs are swept here; a running cluster keeps its files locked
// and simply survives the sweep.
await mkdir('work', { recursive: true });
for (const entry of await readdir('work'))
  if (entry.startsWith('pilot-test-'))
    await rm(`work/${entry}`, { recursive: true, force: true }).catch(() => {});

// A protocol-compatible stand-in for clamd so browser tests exercise the real
// upload → quarantine → worker scan → available path. It flags the EICAR test
// string, which is what a real scanner would do; it is not a virus scanner.
const clamPort = await freePort();
const clamd = createServer((socket) => {
  let buffer = Buffer.alloc(0),
    started = false,
    body = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (!started) {
      const end = buffer.indexOf(0);
      if (end < 0) return;
      started = true;
      buffer = buffer.subarray(end + 1);
    }
    while (buffer.length >= 4) {
      const length = buffer.readUInt32BE(0);
      if (length === 0) {
        socket.end(
          body.includes('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR')
            ? 'stream: Eicar-Test-Signature FOUND\0'
            : 'stream: OK\0',
        );
        return;
      }
      if (buffer.length < 4 + length) return;
      body = Buffer.concat([body, buffer.subarray(4, 4 + length)]);
      buffer = buffer.subarray(4 + length);
    }
  });
});
await new Promise<void>((r) => clamd.listen(clamPort, '127.0.0.1', r));
const h = await harness({
  CLAMAV_HOST: '127.0.0.1',
  CLAMAV_PORT: String(clamPort),
});
await h.app.listen({ host: '127.0.0.1', port: 3001 });
await mkdir('work', { recursive: true });
await writeFile('work/pilot-e2e-sessions.json', JSON.stringify(h.sessions), {
  mode: 0o600,
});
let scanning = false;
const scanner = setInterval(async () => {
  if (scanning) return;
  scanning = true;
  try {
    while (await scanNext(h.pool, h.cfg)) {
      /* drain the queue */
    }
  } catch {
    /* the next tick retries */
  } finally {
    scanning = false;
  }
}, 300);
const web = await preview({
  mode: 'pilot',
  build: { outDir: 'dist-pilot' },
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
});
console.log(
  'Pilot browser fixture ready on http://127.0.0.1:4175 (test identities only, fake clamd)',
);
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  clearInterval(scanner);
  clamd.close();
  web.httpServer.close();
  await h.close();
  process.exit(0);
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
