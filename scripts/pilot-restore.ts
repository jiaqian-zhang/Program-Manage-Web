import { harness } from '../tests/pilot/harness.ts';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { mkdir, writeFile, readFile, cp } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { database, hash } from '../server/db.ts';
const h = await harness();
try {
  const binaryPackage = createRequire(
    import.meta.resolve('embedded-postgres'),
  ).resolve(
    `@embedded-postgres/${process.platform === 'win32' ? 'windows' : process.platform}-${process.arch}`,
  );
  const bin =
      process.env.PG_BIN_DIR ??
      resolve(dirname(binaryPackage), '../native/bin'),
    url = new URL(h.cfg.DATABASE_URL);
  const run = async (name: string, args: string[]) =>
    new Promise<void>((ok, fail) => {
      const child = spawn(
        resolve(bin, `${name}${process.platform === 'win32' ? '.exe' : ''}`),
        args,
        {
          windowsHide: true,
          env: { ...process.env, PGPASSWORD: url.password },
          stdio: ['ignore', 'ignore', 'pipe'],
        },
      );
      let err = '';
      child.stderr.on('data', (v) => {
        err += v;
      });
      child.on('error', fail);
      child.on('exit', (code) =>
        code === 0 ? ok() : fail(Error(`${name} failed (${code}): ${err}`)),
      );
    });
  const fileId = randomUUID(),
    bytes = '真实备份恢复校验内容';
  await mkdir(resolve(h.cfg.FILE_ROOT, 'blobs'), { recursive: true });
  await writeFile(resolve(h.cfg.FILE_ROOT, 'blobs', fileId), bytes);
  await h.pool.query(
    "INSERT INTO records(id,kind,data) VALUES('restore-project','projects',$1)",
    [JSON.stringify({ name: '恢复验证', contractAmount: '0' })],
  );
  await h.pool.query(
    "INSERT INTO files(id,project_id,owner_id,name,mime,size,sha256,state) VALUES($1,'restore-project','admin','证据.txt','text/plain',$2,$3,'available')",
    [fileId, Buffer.byteLength(bytes), hash(bytes)],
  );
  const dump = resolve(h.root, 'backup.dump'),
    target = resolve(h.root, 'restored-files');
  await run('pg_dump', [
    '-h',
    url.hostname,
    '-p',
    url.port,
    '-U',
    url.username,
    '-d',
    'pilot_test',
    '-Fc',
    '-f',
    dump,
  ]);
  await cp(h.cfg.FILE_ROOT, target, { recursive: true });
  await h.pg.createDatabase('pilot_restore');
  await run('pg_restore', [
    '-h',
    url.hostname,
    '-p',
    url.port,
    '-U',
    url.username,
    '-d',
    'pilot_restore',
    '--no-owner',
    '--exit-on-error',
    dump,
  ]);
  const restoreUrl = new URL(url);
  restoreUrl.pathname = '/pilot_restore';
  const restored = database(restoreUrl.href);
  try {
    const records = await restored.query('SELECT * FROM files');
    assert.equal(records.rowCount, 1);
    for (const f of records.rows) {
      assert.equal(
        hash(await readFile(resolve(target, 'blobs', f.id), 'utf8')),
        f.sha256,
      );
      assert.equal(f.state, 'available');
    }
    assert.equal(
      (await restored.query('SELECT count(*)::int AS n FROM people')).rows[0].n,
      7,
    );
  } finally {
    await restored.end();
  }
  await mkdir('test-results', { recursive: true });
  await writeFile(
    'test-results/pilot-restore.json',
    JSON.stringify(
      {
        database: 'pg_dump + pg_restore',
        files: 'hash verified',
        scanState: 'verified',
        result: 'PASS',
        offsite: false,
      },
      null,
      2,
    ),
  );
  console.log(
    'PASS: PostgreSQL dump/restore, file bytes/hash, scan state and identities. Offsite recovery not tested.',
  );
} finally {
  await h.close();
}
