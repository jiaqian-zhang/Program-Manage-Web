import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { ZodError, z } from 'zod';
import { sql } from 'drizzle-orm';
import { orm } from './db.ts';
import { schemas } from '../shared/pilot.ts';
import type { DB } from './db.ts';
import type { Config } from './config.ts';
import { registerAuth, HttpError, need } from './auth.ts';
import { registerRecords } from './records.ts';
import { registerAdmin } from './admin.ts';
import { registerFinance } from './finance.ts';
import { registerReports } from './reports.ts';
import { registerFiles } from './files.ts';
import { registerPortfolio } from './portfolio.ts';
export async function buildApp(pool: DB, cfg: Config) {
  // Establish the bounded pool before readiness; concurrent users should not pay
  // repeated SCRAM handshakes on the first business request.
  await Promise.all(
    Array.from({ length: pool.options.max ?? 15 }, () =>
      pool.query('SELECT 1'),
    ),
  );
  const app = Fastify({
    bodyLimit: 1024 * 1024,
    requestTimeout: 120000,
    logger:
      cfg.NODE_ENV === 'production'
        ? {
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers.set-cookie',
            ],
            serializers: {
              req: (r) => ({ method: r.method, path: r.url?.split('?')[0] }),
            },
          }
        : false,
  });
  await app.register(cookie);
  await app.register(multipart, {
    limits: { fileSize: 100 * 1024 ** 2, files: 1 },
  });
  // preHandler runs after body parsing so login limits can key on the login name.
  await app.register(rateLimit, { global: false, hook: 'preHandler' });
  app.setErrorHandler((error, req, reply) => {
    if (error instanceof ZodError)
      return reply.code(422).send({
        code: 'VALIDATION',
        message: '请检查填写内容',
        fieldErrors: z.flattenError(error).fieldErrors,
        requestId: req.id,
      });
    if (error instanceof HttpError)
      return reply.code(error.statusCode).send({
        code: error.code,
        message: error.message,
        fieldErrors: {},
        requestId: req.id,
      });
    const status =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number(error.statusCode)
        : 500;
    req.log.error(
      {
        requestId: req.id,
        errorType: error instanceof Error ? error.name : 'unknown',
      },
      'request failed',
    );
    return reply.code(status >= 400 && status < 500 ? status : 503).send({
      code:
        status === 413
          ? 'FILE_TOO_LARGE'
          : status === 429
            ? 'RATE_LIMIT'
            : 'SERVICE_ERROR',
      message:
        status === 413
          ? '文件不能超过 100 MB'
          : status === 429
            ? '请求过于频繁，请稍后重试'
            : '服务暂时不可用，请稍后重试',
      fieldErrors: {},
      requestId: req.id,
    });
  });
  app.addHook('onSend', async (_req, reply, payload) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store');
    return payload;
  });
  app.get('/health/live', async () => ({ ok: true }));
  app.get('/health/ready', async () => {
    await orm(pool).execute(sql`SELECT 1`);
    return { ok: true };
  });
  registerAuth(app, pool, cfg);
  registerRecords(app, pool);
  registerAdmin(app, pool);
  registerFinance(app, pool);
  registerReports(app, pool);
  registerFiles(app, pool, cfg);
  registerPortfolio(app, pool);
  app.get('/api/v1/contracts', async () => ({
    schemas: Object.fromEntries(
      Object.entries(schemas).map(([key, schema]) => [
        key,
        z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }),
      ]),
    ),
  }));
  app.get('/api/v1/operations', async (req) => {
    need(req.person!, 'manage_accounts');
    return {
      workers: (await pool.query('SELECT * FROM worker_health')).rows,
      eventBacklog: (
        await pool.query(
          "SELECT count(*)::int AS count,extract(epoch FROM now()-min(received_at))::float AS oldest_seconds FROM identity_events WHERE state='pending'",
        )
      ).rows[0],
      files: (
        await pool.query('SELECT state,count(*)::int FROM files GROUP BY state')
      ).rows,
    };
  });
  return app;
}
