import { configuration } from './config.ts';
import { database } from './db.ts';
import { buildApp } from './app.ts';
const cfg = configuration(),
  pool = database(cfg.DATABASE_URL),
  app = await buildApp(pool, cfg);
await app.listen({ host: '0.0.0.0', port: cfg.PORT });
async function stop() {
  await app.close();
  await pool.end();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
