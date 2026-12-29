import { setTimeout } from 'node:timers/promises';
import { configuration } from './config.ts';
import { database } from './db.ts';
import { scanNext } from './files.ts';
import {
  enqueueIdentityEvent,
  processIdentityEvent,
  reconcilePeople,
} from './identity-events.ts';
const cfg = configuration(),
  pool = database(cfg.DATABASE_URL),
  mode = process.argv[2];
if (!['files', 'identity'].includes(mode))
  throw Error('worker 类型必须是 files 或 identity');
let running = true;
process.on('SIGTERM', () => {
  running = false;
});
process.on('SIGINT', () => {
  running = false;
});
let closeProvider: (() => void) | undefined;
if (mode === 'identity') {
  if (!cfg.FEISHU_APP_ID || !cfg.FEISHU_APP_SECRET || !cfg.FEISHU_TENANT_KEY)
    throw Error('身份 worker 缺少飞书配置');
  const sdkModule = '@larksuiteoapi/node-sdk';
  const { WSClient, EventDispatcher, LoggerLevel } = await import(sdkModule);
  const client = new WSClient({
    appId: cfg.FEISHU_APP_ID,
    appSecret: cfg.FEISHU_APP_SECRET,
    loggerLevel: LoggerLevel.error,
  });
  const dispatcher = new EventDispatcher({}).register({
    'contact.user.deleted_v3': async (event: unknown) =>
      enqueueIdentityEvent(pool, cfg, event),
    'contact.user.updated_v3': async (event: unknown) =>
      enqueueIdentityEvent(pool, cfg, event),
  });
  await client.start({ eventDispatcher: dispatcher });
  closeProvider = () => client.close();
}
let nextReconcile = 0;
let reconciliation: Promise<void> | undefined;
while (running) {
  try {
    if (mode === 'files') await scanNext(pool, cfg);
    else {
      // Drain revocations before scheduling directory checks. Checks run independently below.
      for (let i = 0; i < 100 && (await processIdentityEvent(pool)); i++) {
        /* bounded batch */
      }
      if (Date.now() > nextReconcile && !reconciliation) {
        nextReconcile = Date.now() + 15 * 60_000;
        reconciliation = reconcilePeople(pool, cfg)
          .then(() =>
            pool.query(
              "INSERT INTO worker_health(name,heartbeat,error) VALUES('identity-reconcile',now(),NULL) ON CONFLICT(name) DO UPDATE SET heartbeat=now(),error=NULL",
            ),
          )
          .catch(() =>
            pool
              .query(
                "INSERT INTO worker_health(name,error) VALUES('identity-reconcile','飞书状态复核失败') ON CONFLICT(name) DO UPDATE SET error=excluded.error",
              )
              .catch(() => {}),
          )
          .then(() => {
            reconciliation = undefined;
          });
      }
    }
    await pool.query(
      'INSERT INTO worker_health(name,heartbeat) VALUES($1,now()) ON CONFLICT(name) DO UPDATE SET heartbeat=now(),error=NULL',
      [mode],
    );
  } catch {
    await pool
      .query(
        'INSERT INTO worker_health(name,error) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET error=excluded.error',
        [mode, '后台任务失败，请检查数据库与外部服务'],
      )
      .catch(() => {});
  }
  await setTimeout(1000);
}
closeProvider?.();
await reconciliation;
await pool.end();
