import { randomUUID, createHash } from 'node:crypto';
import { mkdir, rename, unlink, statfs } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { join } from 'node:path';
import { connect } from 'node:net';
import { once } from 'node:events';
import type { FastifyInstance } from 'fastify';
import type { Config } from './config.ts';
import { transaction, audit, type DB } from './db.ts';
import { projectAccess, HttpError, entry, type Person } from './auth.ts';
import { documentAllowed } from './records.ts';
import { z } from 'zod';
const uuid = z.uuid();
// Only types browsers render without active content are shown inline; everything else downloads.
const PREVIEW_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
]);
export function filePath(cfg: Config, id: string) {
  return join(cfg.FILE_ROOT, 'blobs', uuid.parse(id));
}
async function fileAccess(pool: DB, p: Person, id: string) {
  const f = (await pool.query('SELECT * FROM files WHERE id=$1', [id])).rows[0];
  if (!f) throw new HttpError(404, 'NOT_FOUND', '文件不存在');
  // Access follows every document or check that references the file, including transferred copies.
  const refs = (
    await pool.query(
      "SELECT project_id,kind,data->>'accessScope' AS scope FROM records WHERE kind IN('documents','quality') AND data->>'fileId'=$1 AND deleted_at IS NULL",
      [id],
    )
  ).rows as { project_id: string; kind: string; scope: string | null }[];
  const projects = new Set<string>([
    f.project_id,
    ...refs.map((r) => r.project_id),
  ]);
  for (const projectId of projects) {
    let role: string;
    try {
      role = await projectAccess(pool, p, projectId);
    } catch {
      continue;
    }
    if (projectId === f.project_id && f.owner_id === p.id) return f;
    if (
      refs.some(
        (r) =>
          r.project_id === projectId &&
          (r.kind === 'quality' || documentAllowed(r.scope ?? '', role, p)),
      )
    )
      return f;
  }
  throw new HttpError(403, 'FILE_FORBIDDEN', '没有访问文件的权限');
}
export function registerFiles(app: FastifyInstance, pool: DB, cfg: Config) {
  app.post('/api/v1/projects/:id/files', async (req, reply) => {
    const { id: projectId } = req.params as { id: string };
    const role = await projectAccess(pool, req.person!, projectId);
    if (role === '只读成员')
      throw new HttpError(403, 'FORBIDDEN', '只读成员不能上传文件');
    if (
      role === '项目负责人' &&
      !req.person!.permissions.includes('edit_project')
    )
      throw new HttpError(403, 'FORBIDDEN', '没有上传文件的权限');
    const part = await req.file({
      limits: { fileSize: 100 * 1024 ** 2, files: 1, fields: 0 },
    });
    if (!part) throw new HttpError(422, 'FILE_REQUIRED', '请选择文件');
    await mkdir(join(cfg.FILE_ROOT, 'quarantine'), { recursive: true });
    await mkdir(join(cfg.FILE_ROOT, 'blobs'), { recursive: true });
    const capacity = await statfs(cfg.FILE_ROOT);
    if (capacity.bavail / capacity.blocks < cfg.MIN_FREE_DISK_RATIO)
      throw new HttpError(507, 'DISK_FULL', '文件存储可用空间不足');
    const id = randomUUID(),
      temporary = join(cfg.FILE_ROOT, 'quarantine', id),
      digest = createHash('sha256');
    let size = 0;
    try {
      const meter = new Transform({
        transform(chunk, _encoding, done) {
          size += chunk.length;
          digest.update(chunk);
          done(null, chunk);
        },
      });
      await pipeline(
        part.file,
        meter,
        createWriteStream(temporary, { flags: 'wx' }),
      );
      if (part.file.truncated)
        throw new HttpError(413, 'FILE_TOO_LARGE', '单文件不能超过 100 MB');
      const fileHash = digest.digest('hex');
      await transaction(pool, async (c) => {
        await c.query('SELECT pg_advisory_xact_lock(791905)');
        const used = Number(
          (
            await c.query(
              'SELECT COALESCE(sum(size),0)::text AS size FROM files',
            )
          ).rows[0].size,
        );
        if (used + size > cfg.FILE_QUOTA_BYTES)
          throw new HttpError(507, 'QUOTA_EXCEEDED', '共享文件库配额不足');
        await rename(temporary, filePath(cfg, id));
        const name =
          Array.from(part.filename)
            .map((c) =>
              c.charCodeAt(0) < 32 || c === '/' || c === '\\' ? '_' : c,
            )
            .join('')
            .slice(0, 200) || '文件';
        await c.query(
          "INSERT INTO files(id,project_id,owner_id,name,mime,size,sha256,state) VALUES($1,$2,$3,$4,$5,$6,$7,'pending_scan')",
          [id, projectId, req.person!.id, name, part.mimetype, size, fileHash],
        );
        await audit(
          c,
          req.person!,
          'file_upload',
          id,
          projectId,
          null,
          {
            name,
            size,
            sha256: fileHash,
            state: 'pending_scan',
          },
          { source: entry(req) },
        );
      });
      reply.code(202);
      return { id, state: 'pending_scan' };
    } catch (error) {
      await unlink(temporary).catch(() => {});
      // A lost COMMIT response is ambiguous. Retain immutable bytes rather than
      // deleting a file whose metadata may already have committed.
      throw error;
    }
  });
  app.get('/api/v1/files/:id', async (req) => {
    const f = await fileAccess(
      pool,
      req.person!,
      (req.params as { id: string }).id,
    );
    return {
      id: f.id,
      name: f.name,
      mime: f.mime,
      state: f.state,
      error: f.error,
      size: Number(f.size),
      sha256: f.sha256,
      previewable: PREVIEW_TYPES.has(f.mime),
    };
  });
  app.get('/api/v1/files/:id/preview', async (req, reply) => {
    const f = await fileAccess(
      pool,
      req.person!,
      (req.params as { id: string }).id,
    );
    if (f.state !== 'available')
      throw new HttpError(409, 'FILE_NOT_READY', '文件未通过扫描，暂不可预览');
    if (!PREVIEW_TYPES.has(f.mime))
      return reply.redirect(
        `/api/v1/files/${encodeURIComponent(f.id)}/download`,
        303,
      );
    reply
      .header('Content-Type', f.mime)
      .header(
        'Content-Disposition',
        `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      )
      .header('X-Content-Type-Options', 'nosniff')
      .header(
        'Content-Security-Policy',
        f.mime === 'application/pdf'
          ? "default-src 'none'"
          : "sandbox; default-src 'none'",
      )
      .header('Cache-Control', 'no-store');
    return reply.send(createReadStream(filePath(cfg, f.id)));
  });
  app.get('/api/v1/files/:id/download', async (req, reply) => {
    const f = await fileAccess(
      pool,
      req.person!,
      (req.params as { id: string }).id,
    );
    if (f.state !== 'available')
      throw new HttpError(409, 'FILE_NOT_READY', '文件未通过扫描，暂不可下载');
    reply
      .header('Content-Type', 'application/octet-stream')
      .header(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      )
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "sandbox; default-src 'none'")
      .header('Cache-Control', 'no-store');
    return reply.send(createReadStream(filePath(cfg, f.id)));
  });
  app.post('/api/v1/files/:id/retry', async (req) => {
    const f = await fileAccess(
      pool,
      req.person!,
      (req.params as { id: string }).id,
    );
    if (f.owner_id !== req.person!.id)
      throw new HttpError(403, 'FORBIDDEN', '仅上传人可以重试');
    if (f.state !== 'scan_failed')
      throw new HttpError(409, 'SCAN_STATE', '当前文件不能重试');
    await pool.query(
      "UPDATE files SET state='pending_scan',error=NULL WHERE id=$1 AND state='scan_failed'",
      [f.id],
    );
    return { ok: true };
  });
}
export async function scan(cfg: Config, path: string) {
  const socket = connect({ host: cfg.CLAMAV_HOST, port: cfg.CLAMAV_PORT });
  let response = '';
  const result = new Promise<string>((resolve, reject) => {
    socket.on('data', (chunk) => {
      response += chunk.toString();
      if (response.includes('\0')) resolve(response);
    });
    socket.on('error', reject);
    socket.on('end', () => resolve(response));
    socket.setTimeout(60000, () => socket.destroy(new Error('扫描超时')));
  });
  // Attach a rejection handler immediately; connection may fail before the stream begins.
  void result.catch(() => {});
  try {
    await once(socket, 'connect');
    socket.write('zINSTREAM\0');
    for await (const chunk of createReadStream(path, {
      highWaterMark: 64 * 1024,
    })) {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(chunk.length);
      socket.write(length);
      if (!socket.write(chunk)) await once(socket, 'drain');
    }
    socket.write(Buffer.alloc(4));
    const answer = await result;
    if (answer.endsWith(': OK\0')) return 'available';
    if (answer.endsWith(' FOUND\0')) return 'rejected';
    throw new Error('扫描服务返回异常');
  } finally {
    socket.destroy();
  }
}
export async function scanNext(pool: DB, cfg: Config) {
  const file = await transaction(pool, async (c) => {
    const r = await c.query(
      "SELECT * FROM files WHERE state='pending_scan' OR state='scanning' AND lease_until<now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",
    );
    if (!r.rowCount) return null;
    await c.query(
      "UPDATE files SET state='scanning',lease_until=now()+interval '2 minutes',attempts=attempts+1 WHERE id=$1",
      [r.rows[0].id],
    );
    return r.rows[0];
  });
  if (!file) return false;
  let state: string = 'scan_failed',
    error: string | null = null;
  try {
    state = await scan(cfg, filePath(cfg, file.id));
    if (state === 'rejected') error = '文件未通过安全扫描';
  } catch {
    error = '扫描服务不可用或超时，请重试';
  }
  await transaction(pool, async (c) => {
    await c.query(
      'UPDATE files SET state=$1,error=$2,lease_until=NULL WHERE id=$3',
      [state, error, file.id],
    );
    await audit(
      c,
      null,
      'file_scan',
      file.id,
      file.project_id,
      { state: 'pending_scan' },
      { state, error },
    );
  });
  return true;
}
