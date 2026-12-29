import EmbeddedPostgres from 'embedded-postgres';
import { createServer } from 'node:net';
import { randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { mkdir, rm } from 'node:fs/promises';
import { database, migrate } from '../../server/db.ts';
import { configuration } from '../../server/config.ts';
import { buildApp } from '../../server/app.ts';
import { issueSession, hashPassword } from '../../server/auth.ts';
export async function freePort() {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>((r) => server.close(() => r()));
  return port;
}
export async function harness(overrides: Record<string, string> = {}) {
  const port = await freePort(),
    password = randomBytes(24).toString('hex'),
    root = resolve('work', `pilot-test-${randomUUID()}`);
  await mkdir(root, { recursive: true });
  const pg = new EmbeddedPostgres({
    databaseDir: resolve(root, 'postgres'),
    port,
    user: 'pilot',
    password,
    persistent: true,
    authMethod: 'scram-sha-256',
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: [
      '-h',
      '127.0.0.1',
      '-c',
      'shared_buffers=16MB',
      '-c',
      'max_connections=30',
    ],
    onLog: () => {},
    onError: () => {},
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('pilot_test');
  const pool = database(
    `postgresql://pilot:${password}@127.0.0.1:${port}/pilot_test`,
  );
  const cfg = configuration({
    DATABASE_URL: `postgresql://pilot:${password}@127.0.0.1:${port}/pilot_test`,
    APP_ORIGIN: 'http://127.0.0.1:4175',
    NODE_ENV: 'test',
    MIN_FREE_DISK_RATIO: '0.01',
    FILE_ROOT: resolve(root, 'files'),
    FEISHU_APP_ID: 'test-app',
    FEISHU_APP_SECRET: 'test-only',
    FEISHU_TENANT_KEY: 'test-tenant',
    LOCAL_LOGIN_ENABLED: 'true',
    ...overrides,
  });
  try {
    await migrate(pool);
  } catch (e) {
    await pool.end();
    await pg.stop();
    throw e;
  }
  for (const [id, role, approval] of [
    ['admin', 'super_admin', 'approved'],
    ['owner', 'project_owner', 'approved'],
    ['viewer', 'readonly', 'approved'],
    ['executor', 'executor', 'approved'],
    ['outsider', 'readonly', 'approved'],
    ['pending', 'readonly', 'pending'],
  ]) {
    await pool.query(
      'INSERT INTO people(id,tenant_key,app_id,open_id,name,role,approval_status) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [id, 'test-tenant', 'test-app', id, `测试${id}`, role, approval],
    );
  }
  await pool.query(
    "INSERT INTO people(id,tenant_key,app_id,open_id,name,login,password_hash,password_updated_at,must_change_password,role,approval_status,grants) VALUES('local','local','local','local.admin','本地管理员','local.admin',$1,now(),false,'pmo','approved',ARRAY['manage_accounts'])",
    [await hashPassword('LocalPass2026')],
  );
  const sessions: Record<string, { token: string; csrf: string }> = {};
  for (const id of [
    'admin',
    'owner',
    'viewer',
    'executor',
    'outsider',
    'pending',
  ])
    sessions[id] = await issueSession(pool, id);
  const app = await buildApp(pool, cfg);
  await app.ready();
  const headers = (id = 'admin') => ({
    cookie: `gsai_session=${sessions[id].token}`,
    origin: cfg.APP_ORIGIN,
    'x-csrf-token': sessions[id].csrf,
  });
  return {
    app,
    pool,
    cfg,
    pg,
    root,
    sessions,
    headers,
    close: async () => {
      await app.close();
      await pool.end();
      await pg.stop();
      // Each run creates a throwaway cluster; keep the workspace from accumulating them.
      await rm(root, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 300,
      }).catch(() => {});
    },
  };
}
