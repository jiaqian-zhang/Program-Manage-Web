import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
// SQL DATE is a calendar date, not a local midnight instant.
pg.types.setTypeParser(1082, (value) => value);
export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export function database(url: string) {
  return new pg.Pool({
    connectionString: url,
    max: 15,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
  });
}
export type DB = ReturnType<typeof database>;
export type Connection = pg.PoolClient;
export const orm = (pool: DB) => drizzle(pool);
export async function transaction<T>(
  pool: DB,
  fn: (client: Connection) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
export async function migrate(pool: DB) {
  const files = (await readdir(new URL('./migrations/', import.meta.url)))
    .filter((f) => /^\d+\.sql$/.test(f))
    .sort((a, b) => a.localeCompare(b));
  for (const file of files) {
    const source = await readFile(
      new URL(`./migrations/${file}`, import.meta.url),
      'utf8',
    );
    const id = file.replace('.sql', '');
    await transaction(pool, async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(791903)');
      await client.query(
        'CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, hash text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())',
      );
      const existing = await client.query(
        'SELECT hash FROM schema_migrations WHERE id=$1',
        [id],
      );
      if (existing.rowCount) {
        if (existing.rows[0].hash !== hash(source))
          throw Error('已执行迁移的内容发生变化');
        return;
      }
      await client.query(source);
      await client.query(
        'INSERT INTO schema_migrations(id,hash) VALUES ($1,$2)',
        [id, hash(source)],
      );
    });
  }
}
export type Actor = string | null | { id: string; role?: string | null };
export type AuditExtra = {
  reason?: string;
  source?: string;
  category?: string;
};
export function auditCategory(action: string) {
  if (action.startsWith('payment')) return '财务';
  if (action.startsWith('file')) return '文件';
  if (
    /^(account_|role_|membership_|bootstrap_|provider_|login|password_)/.test(
      action,
    )
  )
    return '权限';
  return '项目';
}
export async function audit(
  client: Connection,
  actor: Actor,
  action: string,
  objectId: string,
  projectId: string | null,
  before: unknown,
  after: unknown,
  extra: AuditExtra = {},
) {
  await client.query(
    'INSERT INTO audits(actor_id,action,object_id,project_id,before_data,after_data,category,actor_role,reason,source) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [
      typeof actor === 'string' ? actor : (actor?.id ?? null),
      action,
      objectId,
      projectId,
      JSON.stringify(before ?? null),
      JSON.stringify(after ?? null),
      extra.category ?? auditCategory(action),
      typeof actor === 'object' && actor ? (actor.role ?? null) : null,
      extra.reason ?? '',
      extra.source ?? '',
    ],
  );
}
