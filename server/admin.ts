import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  permission,
  reason,
  peopleQuerySchema,
  personProfileSchema,
  loginName,
  password as passwordSchema,
} from '../shared/pilot.ts';
import { transaction, audit, type DB } from './db.ts';
import {
  need,
  projectAccess,
  HttpError,
  entry,
  hashPassword,
  generatePassword,
} from './auth.ts';
import { randomUUID } from 'node:crypto';
export function registerAdmin(app: FastifyInstance, pool: DB) {
  app.get('/api/v1/people', async (req) => {
    need(req.person!, 'manage_accounts');
    const q = peopleQuerySchema.parse(req.query);
    const r = await pool.query(
      `SELECT id,name,open_id,login,tenant_key,department,title,email,wecom_id,approval_status,local_disabled,provider_status,role,grants,revokes,version,provider_checked_at,provider_error,created_at,locked_until FROM people WHERE id>$1 AND ($3='' OR name ILIKE '%'||$3||'%' OR email ILIKE '%'||$3||'%') AND ($4='' OR department ILIKE '%'||$4||'%') AND ($5='' OR role=$5) AND ($6='' OR CASE $6 WHEN 'pending' THEN approval_status='pending' WHEN 'active' THEN approval_status='approved' AND NOT local_disabled AND provider_status='active' WHEN 'disabled' THEN local_disabled OR provider_status<>'active' ELSE true END) ORDER BY id LIMIT $2`,
      [q.cursor, q.limit + 1, q.q, q.department, q.role, q.status],
    );
    return {
      items: r.rows.slice(0, q.limit),
      nextCursor: r.rows.length > q.limit ? r.rows[q.limit - 1].id : null,
    };
  });
  app.post('/api/v1/people', async (req, reply) => {
    const p = req.person!;
    need(p, 'manage_accounts');
    const body = z
      .strictObject({
        login: loginName,
        name: z.string().trim().min(1).max(200),
        role: z.string().min(1).default('readonly'),
        password: z.union([passwordSchema, z.literal('')]).default(''),
        ...personProfileSchema.shape,
      })
      .parse(req.body);
    const result = await transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      if (
        !(await c.query('SELECT 1 FROM roles WHERE key=$1', [body.role]))
          .rowCount
      )
        throw new HttpError(422, 'INVALID_ROLE', '角色不存在');
      if (
        (
          await c.query('SELECT 1 FROM people WHERE lower(login)=lower($1)', [
            body.login,
          ])
        ).rowCount
      )
        throw new HttpError(422, 'DUPLICATE_LOGIN', '登录名已被使用');
      const temporary = body.password || generatePassword();
      const id = randomUUID();
      const row = (
        await c.query(
          "INSERT INTO people(id,tenant_key,app_id,open_id,name,login,password_hash,password_updated_at,must_change_password,approval_status,role,department,title,email,wecom_id) VALUES($1,'local','local',$2,$3,$2,$4,now(),true,'approved',$5,$6,$7,$8,$9) RETURNING id,name,login,role,approval_status,local_disabled,provider_status,department,title,email,wecom_id,version",
          [
            id,
            body.login,
            body.name,
            await hashPassword(temporary),
            body.role,
            body.department,
            body.title,
            body.email,
            body.wecomId,
          ],
        )
      ).rows[0];
      await audit(
        c,
        p,
        'account_create',
        id,
        null,
        null,
        {
          login: body.login,
          name: body.name,
          role: body.role,
          provider: 'local',
        },
        { source: entry(req) },
      );
      // The temporary password is shown exactly once; only its hash is stored.
      return { ...row, temporaryPassword: temporary };
    });
    reply.code(201);
    return result;
  });
  app.post('/api/v1/people/:id/password', async (req) => {
    const p = req.person!;
    need(p, 'manage_accounts');
    const { id } = req.params as { id: string };
    const body = z
      .strictObject({ version: z.number().int().positive(), reason })
      .parse(req.body ?? {});
    return transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      const before = (
        await c.query('SELECT * FROM people WHERE id=$1 FOR UPDATE', [id])
      ).rows[0];
      if (!before) throw new HttpError(404, 'NOT_FOUND', '人员不存在');
      if (before.tenant_key !== 'local')
        throw new HttpError(422, 'NOT_LOCAL', '飞书账号不使用本地密码');
      if (before.version !== body.version)
        throw new HttpError(409, 'VERSION_CONFLICT', '人员信息已变更，请刷新');
      const temporary = generatePassword();
      await c.query(
        'UPDATE people SET password_hash=$2,password_updated_at=now(),must_change_password=true,failed_logins=0,locked_until=NULL,version=version+1 WHERE id=$1',
        [id, await hashPassword(temporary)],
      );
      await c.query('DELETE FROM sessions WHERE person_id=$1', [id]);
      await audit(
        c,
        p,
        'password_reset',
        id,
        null,
        null,
        {
          provider: 'local',
        },
        { reason: body.reason, source: entry(req) },
      );
      return {
        ok: true,
        version: before.version + 1,
        temporaryPassword: temporary,
      };
    });
  });
  app.get('/api/v1/people/options', async (req) => {
    const p = req.person!;
    const r = await pool.query(
      `SELECT DISTINCT p.id,p.name,p.department FROM people p WHERE p.approval_status='approved' AND NOT p.local_disabled AND p.provider_status='active' AND ($1::boolean OR p.id=$2 OR EXISTS(SELECT 1 FROM memberships a JOIN memberships b ON a.project_id=b.project_id WHERE a.person_id=$2 AND b.person_id=p.id)) ORDER BY p.name LIMIT 200`,
      [
        p.permissions.includes('assign_members') ||
          p.permissions.includes('manage_accounts'),
        p.id,
      ],
    );
    return { items: r.rows };
  });
  app.get('/api/v1/people/:id/memberships', async (req) => {
    const p = req.person!;
    if (
      !p.permissions.includes('manage_accounts') &&
      !p.permissions.includes('assign_members')
    )
      throw new HttpError(403, 'FORBIDDEN', '没有查看授权关系的权限');
    const { id } = req.params as { id: string };
    const r = await pool.query(
      `SELECT m.project_id,r.data->>'name' AS project_name,r.data->>'status' AS project_status,m.role,m.version FROM memberships m JOIN records r ON r.id=m.project_id AND r.deleted_at IS NULL WHERE m.person_id=$1 AND ($2::boolean OR EXISTS(SELECT 1 FROM memberships own WHERE own.project_id=m.project_id AND own.person_id=$3 AND own.role='项目负责人')) ORDER BY r.data->>'name'`,
      [
        id,
        p.permissions.includes('view_all_projects') ||
          p.permissions.includes('manage_accounts'),
        p.id,
      ],
    );
    return { items: r.rows };
  });
  app.put('/api/v1/people/:id', async (req) => {
    const p = req.person!;
    need(p, 'manage_accounts');
    const { id } = req.params as { id: string };
    const body = z
      .strictObject({
        version: z.number().int().positive(),
        approvalStatus: z.enum(['pending', 'approved']),
        localDisabled: z.boolean(),
        role: z.string().min(1),
        grants: z.array(permission),
        revokes: z.array(permission),
        reason,
        ...personProfileSchema.shape,
      })
      .parse(req.body);
    return transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      const before = (
        await c.query('SELECT * FROM people WHERE id=$1 FOR UPDATE', [id])
      ).rows[0];
      if (!before) throw new HttpError(404, 'NOT_FOUND', '人员不存在');
      if (before.version !== body.version)
        throw new HttpError(409, 'VERSION_CONFLICT', '人员权限已变更，请刷新');
      if (
        !(await c.query('SELECT 1 FROM roles WHERE key=$1', [body.role]))
          .rowCount
      )
        throw new HttpError(422, 'INVALID_ROLE', '角色不存在');
      if (
        before.role === 'super_admin' &&
        (body.role !== 'super_admin' ||
          body.localDisabled ||
          body.approvalStatus !== 'approved' ||
          body.revokes.includes('manage_accounts'))
      ) {
        const others = await c.query(
          "SELECT id FROM people WHERE id<>$1 AND role='super_admin' AND approval_status='approved' AND NOT local_disabled AND provider_status='active' AND NOT ('manage_accounts'=ANY(revokes))",
          [id],
        );
        if (!others.rowCount)
          throw new HttpError(
            422,
            'LAST_ADMIN',
            '不能手工移除最后一位有效管理员',
          );
      }
      if (
        body.wecomId &&
        (
          await c.query(
            'SELECT 1 FROM people WHERE wecom_id=$1 AND id<>$2 LIMIT 1',
            [body.wecomId, id],
          )
        ).rowCount
      )
        throw new HttpError(
          422,
          'DUPLICATE_BINDING',
          '企业微信 ID 已绑定其他人员',
        );
      const after = (
        await c.query(
          'UPDATE people SET approval_status=$1,local_disabled=$2,role=$3,grants=$4,revokes=$5,department=$7,title=$8,email=$9,wecom_id=$10,version=version+1 WHERE id=$6 RETURNING id,name,open_id,department,title,email,wecom_id,approval_status,local_disabled,provider_status,role,grants,revokes,version,provider_checked_at,provider_error',
          [
            body.approvalStatus,
            body.localDisabled,
            body.role,
            body.grants,
            body.revokes,
            id,
            body.department,
            body.title,
            body.email,
            body.wecomId,
          ],
        )
      ).rows[0];
      const sorted = (values: string[]) =>
        JSON.stringify([...values].sort((a, b) => a.localeCompare(b)));
      const authorizationChanged =
        before.approval_status !== body.approvalStatus ||
        before.local_disabled !== body.localDisabled ||
        before.role !== body.role ||
        sorted(before.grants) !== sorted(body.grants) ||
        sorted(before.revokes) !== sorted(body.revokes);
      // Authorization edits invalidate that user's sessions; profile-only edits keep them signed in.
      if (authorizationChanged)
        await c.query('DELETE FROM sessions WHERE person_id=$1', [id]);
      const snapshot = (row: typeof before) => ({
        role: row.role,
        approvalStatus: row.approval_status,
        localDisabled: row.local_disabled,
        grants: row.grants,
        revokes: row.revokes,
        department: row.department,
        title: row.title,
        email: row.email,
        wecomId: row.wecom_id,
      });
      await audit(
        c,
        p,
        authorizationChanged ? 'account_update' : 'account_profile',
        id,
        null,
        snapshot(before),
        snapshot(after),
        { reason: body.reason, source: entry(req) },
      );
      return { ...after, sessionsRevoked: authorizationChanged };
    });
  });
  app.get('/api/v1/roles', async (req) => {
    need(req.person!, 'manage_accounts');
    return {
      items: (
        await pool.query(
          'SELECT r.*,(SELECT count(*)::int FROM people p WHERE p.role=r.key) AS members FROM roles r ORDER BY key',
        )
      ).rows,
    };
  });
  app.put('/api/v1/roles/:key', async (req) => {
    need(req.person!, 'manage_accounts');
    const { key } = req.params as { key: string };
    if (key === 'super_admin')
      throw new HttpError(422, 'LOCKED_ROLE', '内置管理员角色不可修改');
    const data = z
      .strictObject({
        name: z.string().trim().min(1).max(100),
        permissions: z.array(permission),
        version: z.number().int().nonnegative(),
        reason,
      })
      .parse(req.body);
    return transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      const old = (
        await c.query('SELECT * FROM roles WHERE key=$1 FOR UPDATE', [key])
      ).rows[0];
      if ((old?.version ?? 0) !== data.version)
        throw new HttpError(409, 'VERSION_CONFLICT', '角色已变化');
      if (!old && !/^custom_[a-z0-9_]{1,60}$/.test(key))
        throw new HttpError(422, 'ROLE_KEY', '新角色必须使用 custom_ 前缀');
      const after = (
        await c.query(
          'INSERT INTO roles(key,name,permissions) VALUES($1,$2,$3) ON CONFLICT(key) DO UPDATE SET name=excluded.name,permissions=excluded.permissions,version=roles.version+1 RETURNING *',
          [key, data.name, data.permissions],
        )
      ).rows[0];
      await c.query(
        'DELETE FROM sessions WHERE person_id IN(SELECT id FROM people WHERE role=$1)',
        [key],
      );
      await audit(c, req.person!, 'role_update', key, null, old, after, {
        reason: data.reason,
        source: entry(req),
      });
      return after;
    });
  });
  app.delete('/api/v1/roles/:key', async (req) => {
    need(req.person!, 'manage_accounts');
    const { key } = req.params as { key: string };
    const body = z
      .strictObject({ version: z.number().int().positive(), reason })
      .parse(req.body);
    if (!key.startsWith('custom_'))
      throw new HttpError(422, 'LOCKED_ROLE', '内置角色不可删除');
    return transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      const old = (
        await c.query('SELECT * FROM roles WHERE key=$1 FOR UPDATE', [key])
      ).rows[0];
      if (!old) throw new HttpError(404, 'NOT_FOUND', '角色不存在');
      if (old.version !== body.version)
        throw new HttpError(409, 'VERSION_CONFLICT', '角色已变化');
      const used = await c.query(
        'SELECT count(*)::int AS n FROM people WHERE role=$1',
        [key],
      );
      if (used.rows[0].n > 0)
        throw new HttpError(
          422,
          'ROLE_IN_USE',
          `仍有 ${used.rows[0].n} 位人员使用该角色，请先调整其角色`,
        );
      await c.query('DELETE FROM roles WHERE key=$1', [key]);
      await audit(c, req.person!, 'role_delete', key, null, old, null, {
        reason: body.reason,
        source: entry(req),
      });
      return { ok: true };
    });
  });
  app.get('/api/v1/projects/:id/members', async (req) => {
    const { id } = req.params as { id: string };
    await projectAccess(pool, req.person!, id);
    return {
      items: (
        await pool.query(
          'SELECT m.*,p.name FROM memberships m JOIN people p ON p.id=m.person_id WHERE project_id=$1 ORDER BY p.name',
          [id],
        )
      ).rows,
    };
  });
  app.put('/api/v1/projects/:id/members', async (req) => {
    const p = req.person!;
    need(p, 'assign_members');
    const { id } = req.params as { id: string };
    const data = z
      .strictObject({
        personId: z.string(),
        role: z.enum(['项目负责人', '执行人', '只读成员']),
        version: z.number().int().nonnegative().optional(),
        reason,
      })
      .parse(req.body);
    return transaction(pool, async (c) => {
      await projectAccess(c, p, id, true);
      await c.query('SELECT id FROM records WHERE id=$1 FOR UPDATE', [id]);
      if (
        !(
          await c.query(
            "SELECT 1 FROM people WHERE id=$1 AND approval_status='approved' AND NOT local_disabled AND provider_status='active'",
            [data.personId],
          )
        ).rowCount
      )
        throw new HttpError(422, 'INACTIVE_MEMBER', '成员尚未激活');
      const before = (
        await c.query(
          'SELECT * FROM memberships WHERE project_id=$1 AND person_id=$2 FOR UPDATE',
          [id, data.personId],
        )
      ).rows[0];
      if (data.version !== undefined && (before?.version ?? 0) !== data.version)
        throw new HttpError(
          409,
          'VERSION_CONFLICT',
          '成员授权已被他人修改，请刷新后重试',
        );
      if (
        before?.role === '项目负责人' &&
        data.role !== '项目负责人' &&
        !(
          await c.query(
            "SELECT 1 FROM memberships WHERE project_id=$1 AND person_id<>$2 AND role='项目负责人'",
            [id, data.personId],
          )
        ).rowCount
      )
        throw new HttpError(422, 'LAST_OWNER', '不能移除最后一位项目负责人');
      const after = (
        await c.query(
          'INSERT INTO memberships(project_id,person_id,role) VALUES($1,$2,$3) ON CONFLICT(project_id,person_id) DO UPDATE SET role=excluded.role,version=memberships.version+1 RETURNING *',
          [id, data.personId, data.role],
        )
      ).rows[0];
      await audit(
        c,
        p,
        'membership_update',
        data.personId,
        id,
        before ?? null,
        after,
        { reason: data.reason, source: entry(req) },
      );
      return after;
    });
  });
  app.delete('/api/v1/projects/:id/members/:personId', async (req) => {
    const p = req.person!;
    need(p, 'assign_members');
    const { id, personId } = req.params as { id: string; personId: string };
    const body = z
      .strictObject({
        version: z.number().int().positive().optional(),
        reason,
      })
      .parse(req.body ?? {});
    return transaction(pool, async (c) => {
      await projectAccess(c, p, id, true);
      await c.query('SELECT id FROM records WHERE id=$1 FOR UPDATE', [id]);
      const before = (
        await c.query(
          'SELECT * FROM memberships WHERE project_id=$1 AND person_id=$2 FOR UPDATE',
          [id, personId],
        )
      ).rows[0];
      if (!before) throw new HttpError(404, 'NOT_FOUND', '成员不存在');
      if (body.version !== undefined && before.version !== body.version)
        throw new HttpError(
          409,
          'VERSION_CONFLICT',
          '成员授权已被他人修改，请刷新后重试',
        );
      if (
        before.role === '项目负责人' &&
        !(
          await c.query(
            "SELECT 1 FROM memberships WHERE project_id=$1 AND person_id<>$2 AND role='项目负责人'",
            [id, personId],
          )
        ).rowCount
      )
        throw new HttpError(422, 'LAST_OWNER', '不能移除最后一位项目负责人');
      if (
        (
          await c.query(
            "SELECT 1 FROM records WHERE deleted_at IS NULL AND (id=$1 AND data->>'managerId'=$2 OR project_id=$1 AND data->>'ownerId'=$2 AND data->>'status' NOT IN('已完成','已取消')) LIMIT 1",
            [id, personId],
          )
        ).rowCount
      )
        throw new HttpError(
          422,
          'MEMBER_IN_USE',
          '请先移交该成员负责的项目、未完成任务或检查项',
        );
      await c.query(
        'DELETE FROM memberships WHERE project_id=$1 AND person_id=$2',
        [id, personId],
      );
      await audit(c, p, 'membership_remove', personId, id, before, null, {
        reason: body.reason,
        source: entry(req),
      });
      return { ok: true };
    });
  });
}
