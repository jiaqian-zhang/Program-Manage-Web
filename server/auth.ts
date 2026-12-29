import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import * as oauth from 'oauth4webapi';
import { z } from 'zod';
import { localLoginSchema, passwordChangeSchema } from '../shared/pilot.ts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Config } from './config.ts';
import { hash, transaction, audit, type DB, type Connection } from './db.ts';
import {
  effectivePermissionsFor,
  type PermissionKey,
  type StaffMember,
} from '../lib/access.ts';

export class HttpError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
export type Person = {
  id: string;
  name: string;
  tenant_key: string;
  approval_status: string;
  local_disabled: boolean;
  provider_status: string;
  role: string;
  grants: PermissionKey[];
  revokes: PermissionKey[];
  permissions: PermissionKey[];
  csrf: string;
  version: number;
  must_change_password?: boolean;
};
const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(value: string) {
  const salt = randomBytes(16);
  const key = await scrypt(value, salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}
export async function verifyPassword(value: string, stored: string | null) {
  const [scheme, n, salt, key] = (stored ?? '').split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const derived = await scrypt(value, Buffer.from(salt, 'base64'), 32, {
    ...SCRYPT,
    N: Number(n),
  });
  const expected = Buffer.from(key, 'base64');
  return (
    derived.length === expected.length && timingSafeEqual(derived, expected)
  );
}
export const generatePassword = () =>
  randomBytes(12).toString('base64url').replaceAll(/[-_]/g, 'x') + '9a';
export const providerOf = (p: Pick<Person, 'tenant_key'>) =>
  p.tenant_key === 'local' ? ('local' as const) : ('feishu' as const);
export function active(p: Person) {
  return (
    p.approval_status === 'approved' &&
    !p.local_disabled &&
    p.provider_status === 'active'
  );
}
export function need(p: Person, permission: PermissionKey) {
  if (!p.permissions.includes(permission))
    throw new HttpError(403, 'FORBIDDEN', '没有执行此操作的权限');
}
export const entry = (req: Pick<FastifyRequest, 'method' | 'url'>) =>
  `${req.method} ${req.url.split('?')[0]}`;
declare module 'fastify' {
  interface FastifyRequest {
    person: Person | null;
  }
}
export async function identity(pool: DB, req: FastifyRequest) {
  const token = req.cookies.gsai_session;
  if (!token) return null;
  const result = await pool.query(
    `SELECT p.*,s.csrf,r.permissions AS role_permissions FROM sessions s JOIN people p ON p.id=s.person_id JOIN roles r ON r.key=p.role WHERE s.token_hash=$1 AND s.last_seen>now()-interval '30 minutes' AND s.created_at>now()-interval '8 hours'`,
    [hash(token)],
  );
  if (!result.rowCount) return null;
  const p = result.rows[0];
  p.permissions = effectivePermissionsFor(
    {
      id: p.id,
      role: p.role,
      status: active(p) ? '在职' : '已停用',
    } as StaffMember,
    [
      {
        key: p.role,
        label: '',
        description: '',
        scope: '',
        permissions: p.role_permissions,
      },
    ],
    [
      {
        personId: p.id,
        grants: p.grants,
        revokes: p.revokes,
        updatedBy: '',
        updatedAt: '',
      },
    ],
  );
  // Background GET polling must not extend the idle timeout.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    await pool.query(
      'UPDATE sessions SET last_seen=now() WHERE token_hash=$1',
      [hash(token)],
    );
  }
  return p as Person;
}
export async function projectAccess(
  client: Pick<Connection, 'query'>,
  person: Person,
  projectId: string,
  write = false,
) {
  if (write) need(person, 'edit_project');
  const record = await client.query(
    "SELECT id FROM records WHERE id=$1 AND kind='projects' AND deleted_at IS NULL",
    [projectId],
  );
  if (!record.rowCount) throw new HttpError(404, 'NOT_FOUND', '项目不存在');
  if (
    person.permissions.includes('view_all_projects') &&
    (!write || person.permissions.includes('edit_project'))
  )
    return '项目负责人';
  const member = await client.query(
    'SELECT role FROM memberships WHERE project_id=$1 AND person_id=$2',
    [projectId, person.id],
  );
  if (!member.rowCount || (write && member.rows[0].role !== '项目负责人'))
    throw new HttpError(403, 'PROJECT_FORBIDDEN', '没有此项目的操作权限');
  return member.rows[0].role as string;
}
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export async function issueSession(pool: DB, id: string) {
  const token = randomBytes(32).toString('base64url'),
    csrf = randomBytes(32).toString('base64url');
  await pool.query(
    'INSERT INTO sessions(token_hash,person_id,csrf) VALUES ($1,$2,$3)',
    [hash(token), id, csrf],
  );
  return { token, csrf };
}
export function registerAuth(app: FastifyInstance, pool: DB, cfg: Config) {
  app.decorateRequest('person', null);
  app.addHook('onRequest', async (req) => {
    if (!req.url.startsWith('/api/v1/')) return;
    if (
      req.url.startsWith('/api/v1/auth/start') ||
      req.url.startsWith('/api/v1/auth/callback') ||
      req.url.startsWith('/api/v1/auth/providers') ||
      req.url.startsWith('/api/v1/auth/login')
    )
      return;
    req.person = await identity(pool, req);
    if (!req.person) throw new HttpError(401, 'UNAUTHENTICATED', '请先登录');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (
        req.headers.origin !== cfg.APP_ORIGIN ||
        !equal(String(req.headers['x-csrf-token'] ?? ''), req.person.csrf)
      )
        throw new HttpError(403, 'CSRF', '请求校验失败，请刷新后重试');
    }
    if (!req.url.startsWith('/api/v1/auth/') && !active(req.person))
      throw new HttpError(403, 'ACCOUNT_INACTIVE', '账号待审批或已停用');
  });
  const cookieOptions = {
    httpOnly: true,
    secure: cfg.APP_ORIGIN.startsWith('https:'),
    sameSite: 'lax' as const,
    path: '/',
  };
  app.get(
    '/api/v1/auth/start',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (_req, reply) => {
      if (
        !cfg.FEISHU_APP_ID ||
        !cfg.FEISHU_APP_SECRET ||
        !cfg.FEISHU_TENANT_KEY
      )
        throw new HttpError(503, 'SSO_NOT_CONFIGURED', '飞书登录尚未配置');
      const state = oauth.generateRandomState(),
        verifier = oauth.generateRandomCodeVerifier();
      await pool.query(
        "DELETE FROM oauth_states WHERE created_at<now()-interval '5 minutes'",
      );
      await pool.query(
        'INSERT INTO oauth_states(hash,verifier) VALUES ($1,$2)',
        [hash(state), verifier],
      );
      const url = new URL(
        'https://accounts.feishu.cn/open-apis/authen/v1/authorize',
      );
      url.search = new URLSearchParams({
        client_id: cfg.FEISHU_APP_ID,
        response_type: 'code',
        redirect_uri: `${cfg.APP_ORIGIN}/api/v1/auth/callback`,
        state,
        code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
      }).toString();
      reply.setCookie('gsai_oauth', state, { ...cookieOptions, maxAge: 300 });
      return reply.redirect(url.href);
    },
  );
  app.get('/api/v1/auth/callback', async (req, reply) => {
    reply.clearCookie('gsai_oauth', cookieOptions);
    const query = z
      .object({
        state: z.string().min(1),
        code: z.string().optional(),
        error: z.string().optional(),
      })
      .parse(req.query);
    if (!req.cookies.gsai_oauth || !equal(req.cookies.gsai_oauth, query.state))
      throw new HttpError(400, 'OAUTH_STATE', '登录校验失败，请重新登录');
    const saved = await pool.query(
      "DELETE FROM oauth_states WHERE hash=$1 AND created_at>now()-interval '5 minutes' RETURNING verifier",
      [hash(query.state)],
    );
    if (!saved.rowCount || query.error || !query.code)
      throw new HttpError(
        400,
        'OAUTH_DENIED',
        '授权未完成或已过期，请重新登录',
      );
    const server: oauth.AuthorizationServer = {
      issuer: 'https://accounts.feishu.cn',
      token_endpoint: 'https://accounts.feishu.cn/oauth/v3/token',
    };
    const client: oauth.Client = { client_id: cfg.FEISHU_APP_ID };
    const params = oauth.validateAuthResponse(
      server,
      client,
      new URL(`${cfg.APP_ORIGIN}${req.url}`),
      query.state,
    );
    const response = await oauth.authorizationCodeGrantRequest(
      server,
      client,
      oauth.ClientSecretPost(cfg.FEISHU_APP_SECRET),
      params,
      `${cfg.APP_ORIGIN}/api/v1/auth/callback`,
      saved.rows[0].verifier,
    );
    const token = await oauth.processAuthorizationCodeResponse(
      server,
      client,
      response,
    );
    const infoResponse = await fetch(
      'https://open.feishu.cn/open-apis/authen/v1/user_info',
      {
        headers: { Authorization: `Bearer ${token.access_token}` },
        signal: AbortSignal.timeout(10000),
      },
    );
    const info = z
      .object({
        code: z.literal(0),
        data: z.object({
          open_id: z.string().min(1),
          tenant_key: z.string().min(1),
          name: z.string().min(1),
        }),
      })
      .parse(await infoResponse.json());
    if (info.data.tenant_key !== cfg.FEISHU_TENANT_KEY)
      throw new HttpError(403, 'WRONG_TENANT', '此飞书组织未获准访问');
    const person = await transaction(pool, async (c) => {
      const r = await c.query(
        `INSERT INTO people(id,tenant_key,app_id,open_id,name) VALUES($1,$2,$3,$4,$5) ON CONFLICT(tenant_key,app_id,open_id) DO UPDATE SET name=excluded.name RETURNING *`,
        [
          randomUUID(),
          info.data.tenant_key,
          cfg.FEISHU_APP_ID,
          info.data.open_id,
          info.data.name,
        ],
      );
      await audit(
        c,
        r.rows[0],
        'login',
        r.rows[0].id,
        null,
        null,
        {
          provider: 'feishu',
        },
        { source: entry(req) },
      );
      return r.rows[0];
    });
    const session = await issueSession(pool, person.id);
    reply.setCookie('gsai_session', session.token, {
      ...cookieOptions,
      maxAge: 8 * 3600,
    });
    return reply.redirect('/');
  });
  const feishuConfigured = Boolean(
    cfg.FEISHU_APP_ID && cfg.FEISHU_APP_SECRET && cfg.FEISHU_TENANT_KEY,
  );
  const localEnabled = cfg.LOCAL_LOGIN_ENABLED === 'true';
  app.get('/api/v1/auth/providers', async () => ({
    feishu: feishuConfigured,
    local: localEnabled,
  }));
  app.post(
    '/api/v1/auth/login',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
          keyGenerator: (req) =>
            `${req.ip}:${String((req.body as { login?: unknown } | null)?.login ?? '').toLowerCase()}`,
        },
      },
    },
    async (req, reply) => {
      if (!localEnabled)
        throw new HttpError(503, 'LOCAL_LOGIN_DISABLED', '本地账号登录未启用');
      const body = localLoginSchema.parse(req.body);
      const invalid = () =>
        new HttpError(401, 'INVALID_LOGIN', '登录名或密码不正确');
      const person = (
        await pool.query('SELECT * FROM people WHERE lower(login)=lower($1)', [
          body.login,
        ])
      ).rows[0];
      if (!person) {
        // Burn the same time as a real check so a missing login cannot be probed.
        await scrypt(body.password, randomBytes(16), 32, SCRYPT);
        throw invalid();
      }
      if (person.locked_until && new Date(person.locked_until) > new Date())
        throw new HttpError(
          423,
          'LOGIN_LOCKED',
          '连续失败次数过多，账号已临时锁定 15 分钟',
        );
      if (!(await verifyPassword(body.password, person.password_hash))) {
        // Counted outside any transaction so the failure survives the thrown error.
        const failures = Number(
          (
            await pool.query(
              "UPDATE people SET failed_logins=failed_logins+1,locked_until=CASE WHEN failed_logins+1>=5 THEN now()+interval '15 minutes' ELSE locked_until END WHERE id=$1 RETURNING failed_logins",
              [person.id],
            )
          ).rows[0].failed_logins,
        );
        if (failures === 5)
          await transaction(pool, (c) =>
            audit(
              c,
              person,
              'login_locked',
              person.id,
              null,
              null,
              {
                provider: 'local',
                failures,
              },
              { source: entry(req) },
            ),
          );
        throw invalid();
      }
      await transaction(pool, async (c) => {
        await c.query(
          'UPDATE people SET failed_logins=0,locked_until=NULL WHERE id=$1',
          [person.id],
        );
        await audit(
          c,
          person,
          'login',
          person.id,
          null,
          null,
          {
            provider: 'local',
          },
          { source: entry(req) },
        );
      });
      const session = await issueSession(pool, person.id);
      reply.setCookie('gsai_session', session.token, {
        ...cookieOptions,
        maxAge: 8 * 3600,
      });
      return { ok: true, mustChangePassword: person.must_change_password };
    },
  );
  app.post('/api/v1/auth/password', async (req) => {
    const p = req.person!;
    if (providerOf(p) !== 'local')
      throw new HttpError(422, 'NOT_LOCAL', '飞书账号不使用本地密码');
    const body = passwordChangeSchema.parse(req.body);
    await transaction(pool, async (c) => {
      const row = (
        await c.query('SELECT * FROM people WHERE id=$1 FOR UPDATE', [p.id])
      ).rows[0];
      if (!(await verifyPassword(body.currentPassword, row.password_hash)))
        throw new HttpError(422, 'WRONG_PASSWORD', '当前密码不正确');
      if (await verifyPassword(body.newPassword, row.password_hash))
        throw new HttpError(422, 'SAME_PASSWORD', '新密码不能与当前密码相同');
      await c.query(
        'UPDATE people SET password_hash=$2,password_updated_at=now(),must_change_password=false,version=version+1 WHERE id=$1',
        [p.id, await hashPassword(body.newPassword)],
      );
      // Other devices must sign in again with the new password; this session stays valid.
      await c.query(
        'DELETE FROM sessions WHERE person_id=$1 AND token_hash<>$2',
        [p.id, hash(req.cookies.gsai_session!)],
      );
      await audit(
        c,
        p,
        'password_change',
        p.id,
        null,
        null,
        {
          provider: 'local',
        },
        { source: entry(req) },
      );
    });
    return { ok: true };
  });
  app.get('/api/v1/auth/session', async (req) => ({
    user: {
      id: req.person!.id,
      name: req.person!.name,
      approvalStatus: req.person!.approval_status,
      localDisabled: req.person!.local_disabled,
      providerStatus: req.person!.provider_status,
      permissions: req.person!.permissions,
      provider: providerOf(req.person!),
      mustChangePassword: Boolean(req.person!.must_change_password),
    },
    csrf: req.person!.csrf,
  }));
  app.post('/api/v1/auth/activity', async () => ({ ok: true }));
  app.post('/api/v1/auth/logout', async (req, reply) => {
    await pool.query('DELETE FROM sessions WHERE token_hash=$1', [
      hash(req.cookies.gsai_session!),
    ]);
    reply.clearCookie('gsai_session', cookieOptions);
    return { ok: true };
  });
}
