import { scalar } from '../lib/pilot-value.ts';
import { serializeCsv } from '../lib/export.ts';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import Decimal from 'decimal.js';
import { projectFilters } from './scope.ts';
import {
  schemas,
  createSchema,
  updateSchema,
  deleteSchema,
  listSchema,
  auditQuerySchema,
  reason as reasonSchema,
  type Kind,
  type AuditRow,
} from '../shared/pilot.ts';
import { transaction, audit, type DB, type Connection } from './db.ts';
import { HttpError, need, projectAccess, entry, type Person } from './auth.ts';

export const shanghaiToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(
    new Date(),
  );
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000)
    .toISOString()
    .slice(0, 10);
const transferKeys = [
  'sourceDocumentId',
  'sourceProjectId',
  'snapshotVersion',
  'transferredAt',
];
// Fields the server derives itself; clients echo them back on edit and must never override them.
const managedKeys = [
  'actualCompletedAt',
  'checkedBy',
  'checkedAt',
  'reviewedBy',
  'reviewedAt',
  'templateSnapshot',
  ...transferKeys,
];
function clientData(input: Record<string, unknown>) {
  const data = { ...input };
  for (const key of managedKeys) delete data[key];
  return data;
}
export const entity = (row: Record<string, unknown>) => ({
  id: row.id,
  kind: row.kind,
  projectId: row.project_id,
  data: row.data,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  ...(row.project_name === undefined ? {} : { projectName: row.project_name }),
  ...(row.document_count === undefined
    ? {}
    : { documentCount: row.document_count }),
});
function capabilities(
  row: {
    kind: string;
    data: Record<string, unknown>;
    membership_role?: string;
  },
  p: Person,
) {
  const manager =
    p.permissions.includes('edit_project') &&
    (p.permissions.includes('view_all_projects') ||
      row.membership_role === '项目负责人');
  const special =
    row.kind === 'configuration'
      ? p.permissions.includes('manage_project_config')
      : row.kind === 'receivables'
        ? p.permissions.includes('manage_receivable_plan')
        : manager;
  return {
    canEdit:
      special ||
      (['tasks', 'quality'].includes(row.kind) &&
        row.membership_role === '执行人' &&
        row.data.ownerId === p.id),
    canDelete: special && row.kind !== 'projects',
  };
}
export function kindOf(value: string): Kind {
  if (!Object.hasOwn(schemas, value))
    throw new HttpError(404, 'NOT_FOUND', '资源不存在');
  return value as Kind;
}
const conflict = () =>
  new HttpError(
    409,
    'VERSION_CONFLICT',
    '记录已被其他人修改，请保留草稿并刷新后重新提交',
  );
export async function record(
  c: Pick<Connection, 'query'>,
  id: string,
  lock = false,
) {
  const r = await c.query(
    `SELECT * FROM records WHERE id=$1 AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`,
    [id],
  );
  if (!r.rowCount) throw new HttpError(404, 'NOT_FOUND', '记录不存在');
  return r.rows[0];
}
export function documentAllowed(scope: string, role: string, p: Person) {
  return (
    scope === '项目成员' ||
    (scope === '项目负责人' && role === '项目负责人') ||
    (scope === '管理层' && p.permissions.includes('view_all_projects')) ||
    (scope === '财务可见' && p.permissions.includes('view_project_finance'))
  );
}
async function authorize(
  c: Connection,
  p: Person,
  k: Kind,
  projectId: string | null,
  write: boolean,
  data?: Record<string, unknown>,
) {
  if (k === 'configuration') {
    need(p, write ? 'manage_project_config' : 'view_project_config');
    return;
  }
  if (!projectId) throw new HttpError(422, 'PROJECT_REQUIRED', '必须关联项目');
  const role = await projectAccess(c, p, projectId);
  if (k === 'receivables')
    need(p, write ? 'manage_receivable_plan' : 'view_project_finance');
  else if (write) {
    const ownExecution =
      (k === 'tasks' || k === 'quality') &&
      role === '执行人' &&
      data?.ownerId === p.id;
    if (!ownExecution) await projectAccess(c, p, projectId, true);
  }
  if (
    k === 'documents' &&
    data &&
    !documentAllowed(scalar(data.accessScope), role, p)
  )
    throw new HttpError(403, 'FORBIDDEN', '没有访问此资料的权限');
}
async function businessTypeOf(c: Pick<Connection, 'query'>, value: string) {
  if (!value) return null;
  const r = await c.query(
    "SELECT id,data FROM records WHERE kind='configuration' AND deleted_at IS NULL AND data->>'category'='业务类型' AND (data->>'enabled')::boolean AND (data->>'name'=$1 OR data->>'code'=$1) ORDER BY id LIMIT 1",
    [value],
  );
  return r.rows[0] ?? null;
}
const optionUsage: Record<string, [string, string][]> = {
  blocker_category: [['tasks', 'blockerCategory']],
  acceptance_method: [['milestones', 'acceptanceMethod']],
  document_category: [['documents', 'category']],
  milestone_category: [],
};
async function optionReferenced(
  c: Pick<Connection, 'query'>,
  group: string,
  name: string,
) {
  for (const [kind, field] of optionUsage[group] ?? [])
    if (
      (
        await c.query(
          'SELECT 1 FROM records WHERE kind=$1 AND deleted_at IS NULL AND data->>$2=$3 LIMIT 1',
          [kind, field, name],
        )
      ).rowCount
    )
      return true;
  const nodeField =
    group === 'milestone_category'
      ? 'category'
      : group === 'document_category'
        ? 'documentCategory'
        : '';
  if (
    nodeField &&
    (
      await c.query(
        "SELECT 1 FROM records r, jsonb_array_elements(r.data->'nodes') n WHERE r.kind='configuration' AND r.deleted_at IS NULL AND n->>$1=$2 LIMIT 1",
        [nodeField, name],
      )
    ).rowCount
  )
    return true;
  return (
    group === 'milestone_category' &&
    Boolean(
      (
        await c.query(
          "SELECT 1 FROM records WHERE kind='configuration' AND deleted_at IS NULL AND data->>'category'='标准节点' AND data->>'group'=$1 LIMIT 1",
          [name],
        )
      ).rowCount,
    )
  );
}
async function standardNodeReferenced(
  c: Pick<Connection, 'query'>,
  id: string,
  enabledOnly: boolean,
) {
  return Boolean(
    (
      await c.query(
        "SELECT 1 FROM records r, jsonb_array_elements(r.data->'nodes') n WHERE r.kind='configuration' AND r.deleted_at IS NULL AND r.data->>'category'='项目模板' AND ($2::boolean=false OR (r.data->>'enabled')::boolean) AND n->>'sourceId'=$1 LIMIT 1",
        [id, enabledOnly],
      )
    ).rowCount,
  );
}
async function validateRelations(
  c: Connection,
  p: Person,
  k: Kind,
  projectId: string | null,
  data: Record<string, unknown>,
  id: string,
  old?: Record<string, unknown>,
) {
  if (k === 'configuration') {
    if (
      data.category === '标准节点' &&
      old?.enabled &&
      !data.enabled &&
      (await standardNodeReferenced(c, id, true))
    )
      throw new HttpError(
        422,
        'NODE_IN_USE',
        '仍有启用中的项目模板引用该标准里程碑，不能停用',
      );
    if (data.category === '业务类型') {
      if (
        data.code &&
        (
          await c.query(
            "SELECT 1 FROM records WHERE kind='configuration' AND deleted_at IS NULL AND id<>$1 AND data->>'category'='业务类型' AND data->>'code'=$2 LIMIT 1",
            [id, data.code],
          )
        ).rowCount
      )
        throw new HttpError(422, 'DUPLICATE_CODE', '业务编码已被使用');
      if (
        old?.enabled &&
        !data.enabled &&
        (
          await c.query(
            "SELECT 1 FROM records WHERE kind='configuration' AND deleted_at IS NULL AND data->>'category'='项目模板' AND (data->>'enabled')::boolean AND data->>'businessType'=ANY($1::text[]) LIMIT 1",
            [[old.name, old.code].filter(Boolean)],
          )
        ).rowCount
      )
        throw new HttpError(
          422,
          'TYPE_IN_USE',
          '仍有启用中的项目模板引用该业务类型，不能停用',
        );
    }
    if (
      data.category === '项目模板' &&
      data.enabled &&
      data.businessType &&
      !(await businessTypeOf(c, scalar(data.businessType)))
    )
      throw new HttpError(
        422,
        'TYPE_DISABLED',
        '启用的模板必须引用启用中的业务类型',
      );
    return;
  }
  if (k === 'projects') {
    if (old && data.contractAmount !== old.contractAmount)
      need(p, 'manage_receivable_plan');
    if (!old && new Decimal(scalar(data.contractAmount)).greaterThan(0))
      need(p, 'manage_receivable_plan');
    if (old) {
      const paid = (
        await c.query(
          'SELECT COALESCE(sum(amount),0)::text AS total,count(*)::int AS count FROM payments WHERE project_id=$1 AND reversed_at IS NULL',
          [id],
        )
      ).rows[0];
      const planned = (
        await c.query(
          "SELECT COALESCE(sum((data->>'plannedAmount')::numeric),0)::text AS total FROM records WHERE kind='receivables' AND project_id=$1 AND deleted_at IS NULL",
          [id],
        )
      ).rows[0];
      if (
        new Decimal(scalar(data.contractAmount)).lessThan(paid.total) ||
        new Decimal(scalar(data.contractAmount)).lessThan(planned.total)
      )
        throw new HttpError(
          422,
          'CONTRACT_BELOW_COMMITMENTS',
          '合同金额不能低于已收款或回款计划合计',
        );
      if (
        data.currency !== old.currency &&
        (paid.count > 0 || new Decimal(planned.total).greaterThan(0))
      )
        throw new HttpError(
          422,
          'CURRENCY_LOCKED',
          '有回款或计划后不能更换项目币种',
        );
    }
    const manager = await c.query(
      "SELECT id FROM people WHERE id=$1 AND approval_status='approved' AND NOT local_disabled AND provider_status='active'",
      [data.managerId],
    );
    if (!manager.rowCount)
      throw new HttpError(422, 'INVALID_MANAGER', '负责人必须是已激活人员');
    return;
  }
  if (k === 'receivables') {
    const project = await record(c, projectId!);
    if (project.data.nature !== '客户项目')
      throw new HttpError(
        422,
        'CUSTOMER_PROJECT_REQUIRED',
        '内部项目不能创建回款计划',
      );
    const other = (
      await c.query(
        "SELECT COALESCE(sum((data->>'plannedAmount')::numeric),0)::text AS total FROM records WHERE kind='receivables' AND project_id=$1 AND id<>$2 AND deleted_at IS NULL",
        [projectId, id],
      )
    ).rows[0].total;
    const paid = (
      await c.query(
        'SELECT COALESCE(sum(amount),0)::text AS total FROM payments WHERE receivable_id=$1 AND reversed_at IS NULL',
        [id],
      )
    ).rows[0].total;
    if (
      new Decimal(scalar(data.plannedAmount))
        .plus(other)
        .greaterThan(project.data.contractAmount) ||
      new Decimal(scalar(data.plannedAmount)).lessThan(paid)
    )
      throw new HttpError(
        422,
        'INVALID_PLAN_AMOUNT',
        '计划金额不能小于已收款，计划合计不能超过合同金额',
      );
  }
  const links: Record<string, string> = {
    milestoneId: 'milestones',
    parentTaskId: 'tasks',
    dependencyId: k === 'milestones' ? 'milestones' : 'tasks',
    taskId: 'tasks',
    remediationTaskId: 'tasks',
  };
  for (const [field, kind] of Object.entries(links)) {
    if (!data[field]) continue;
    const linked = await record(c, scalar(data[field]));
    if (
      linked.project_id !== projectId ||
      linked.kind !== kind ||
      linked.id === id
    )
      throw new HttpError(
        422,
        'INVALID_REFERENCE',
        `${field} 必须引用同一项目中的有效记录`,
      );
    if (field === 'parentTaskId' || field === 'dependencyId') {
      const cycle = await c.query(
        `WITH RECURSIVE chain AS (SELECT id,data,ARRAY[id] AS visited FROM records WHERE id=$1 UNION ALL SELECT r.id,r.data,chain.visited||r.id FROM records r JOIN chain ON r.id=chain.data->>$2 WHERE NOT r.id=ANY(chain.visited)) SELECT 1 FROM chain WHERE id=$3`,
        [data[field], field, id],
      );
      if (cycle.rowCount)
        throw new HttpError(422, 'CYCLE', '关联关系不能形成循环');
    }
  }
  if (data.ownerId) {
    const owner = await c.query(
      "SELECT 1 FROM people p JOIN memberships m ON m.person_id=p.id WHERE p.id=$1 AND m.project_id=$2 AND p.approval_status='approved' AND NOT p.local_disabled AND p.provider_status='active'",
      [data.ownerId, projectId],
    );
    if (!owner.rowCount)
      throw new HttpError(422, 'INVALID_OWNER', '执行人必须是有效项目成员');
  }
  if (
    k === 'tasks' &&
    old &&
    old.ownerId === p.id &&
    !p.permissions.includes('edit_project')
  ) {
    const role = await projectAccess(c, p, projectId!);
    if (
      role !== '项目负责人' &&
      (data.ownerId !== old.ownerId ||
        data.milestoneId !== old.milestoneId ||
        JSON.stringify(data.collaboratorIds) !==
          JSON.stringify(old.collaboratorIds))
    )
      throw new HttpError(403, 'FORBIDDEN', '执行人不能改变任务分配');
  }
  if (
    k === 'tasks' &&
    data.status === '已完成' &&
    data.deliverableRequirement === '必须提交' &&
    !(
      await c.query(
        "SELECT 1 FROM records WHERE kind='documents' AND project_id=$1 AND data->>'associationType'='任务' AND data->>'associationId'=$2 AND deleted_at IS NULL AND data->>'status'<>'已作废' LIMIT 1",
        [projectId, id],
      )
    ).rowCount
  )
    throw new HttpError(
      422,
      'DELIVERABLE_REQUIRED',
      '该任务要求必须提交交付资料，请先在资料库关联到此任务',
    );
  if (
    k === 'quality' &&
    data.reviewStatus !== '待复核' &&
    old?.reviewStatus !== data.reviewStatus
  ) {
    await projectAccess(c, p, projectId!, true);
    data.reviewedBy = p.id;
    data.reviewedAt = new Date().toISOString();
  }
  if (
    k === 'quality' &&
    old &&
    ['result', 'actualValue', 'evidence', 'fileId', 'evidenceType'].some(
      (key) => data[key] !== old[key],
    )
  ) {
    data.reviewStatus = '待复核';
    delete data.reviewedBy;
    delete data.reviewedAt;
  }
  if (data.fileId) {
    // A transferred copy keeps referencing the immutable file of its source project.
    const projects = [projectId, old?.sourceProjectId].filter(Boolean);
    const file = await c.query(
      "SELECT id,owner_id FROM files WHERE id=$1 AND project_id=ANY($2::text[]) AND state='available'",
      [data.fileId, projects],
    );
    if (!file.rowCount)
      throw new HttpError(
        422,
        'FILE_UNAVAILABLE',
        '文件必须属于当前项目且扫描通过',
      );
    if (file.rows[0].owner_id !== p.id) {
      const role = await projectAccess(c, p, projectId!);
      const docs = await c.query(
        "SELECT data FROM records WHERE project_id=$1 AND kind='documents' AND data->>'fileId'=$2 AND deleted_at IS NULL",
        [projectId, data.fileId],
      );
      if (!docs.rows.some((d) => documentAllowed(d.data.accessScope, role, p)))
        throw new HttpError(403, 'FILE_FORBIDDEN', '没有关联此文件的权限');
    }
  }
  if (k === 'documents' && data.associationType !== '项目') {
    const linked = await record(c, scalar(data.associationId));
    if (
      linked.project_id !== projectId ||
      linked.kind !== (data.associationType === '任务' ? 'tasks' : 'milestones')
    )
      throw new HttpError(
        422,
        'INVALID_REFERENCE',
        '资料关联对象不属于当前项目',
      );
  }
  if (
    k === 'quality' &&
    data.result !== '待验证' &&
    (!scalar(data.actualValue).trim() ||
      (!data.fileId && !scalar(data.evidence).trim()))
  )
    throw new HttpError(
      422,
      'EVIDENCE_REQUIRED',
      '检测结果必须包含实际值和证据',
    );
}
async function listAudits(
  pool: DB,
  p: Person,
  q: z.infer<typeof auditQuerySchema>,
) {
  const finance = p.permissions.includes('view_project_finance');
  const r = await pool.query(
    `SELECT a.id::text,a.action,a.category,a.object_id,a.project_id,a.actor_id,pe.name AS actor_name,a.actor_role,a.reason,a.source,a.created_at,a.before_data,a.after_data,(SELECT role FROM memberships m WHERE m.project_id=a.project_id AND m.person_id=$3) AS membership_role FROM audits a LEFT JOIN people pe ON pe.id=a.actor_id WHERE a.id>$1::bigint AND ($2::boolean OR a.actor_id=$3 OR a.project_id IS NOT NULL) AND (a.project_id IS NULL OR $6::boolean OR EXISTS(SELECT 1 FROM memberships scope_member WHERE scope_member.person_id=$3 AND scope_member.project_id=a.project_id)) AND ($4::text IS NULL OR a.project_id=$4) AND ($7::text='' OR a.category=$7) AND ($8::text='' OR a.action=$8) AND ($9::text='' OR a.object_id=$9) AND ($10::text='' OR a.actor_id=$10) AND ($11::date IS NULL OR a.created_at>=($11::date)::timestamp AT TIME ZONE 'Asia/Shanghai') AND ($12::date IS NULL OR a.created_at<($12::date+1)::timestamp AT TIME ZONE 'Asia/Shanghai') AND ($13::boolean OR a.category<>'财务') ORDER BY a.id LIMIT $5`,
    [
      q.cursor || '0',
      p.permissions.includes('manage_accounts'),
      p.id,
      q.projectId ?? null,
      q.limit + 1,
      p.permissions.includes('view_all_projects'),
      q.category,
      q.action,
      q.objectId,
      q.actorId,
      q.from || null,
      q.to || null,
      finance,
    ],
  );
  const items: (AuditRow & { restricted?: boolean })[] = r.rows
    .slice(0, q.limit)
    .map((row) => {
      const { membership_role, ...rest } = row;
      const role =
        membership_role ??
        (p.permissions.includes('view_all_projects') ? '项目负责人' : '');
      const scopes = [rest.before_data, rest.after_data]
        .map((d) => d?.accessScope)
        .filter(Boolean);
      if (scopes.some((s) => !documentAllowed(String(s), role, p)))
        return {
          ...rest,
          before_data: null,
          after_data: null,
          restricted: true,
        };
      if (!finance)
        for (const d of [rest.before_data, rest.after_data])
          if (d && typeof d === 'object') delete d.contractAmount;
      return rest;
    });
  return {
    items,
    nextCursor: r.rows.length > q.limit ? items.at(-1)!.id : null,
  };
}
export function registerRecords(app: FastifyInstance, pool: DB) {
  app.get('/api/v1/records/:kind', async (req) => {
    const k = kindOf((req.params as { kind: string }).kind),
      q = listSchema.parse(req.query),
      p = req.person!;
    if (k === 'configuration') need(p, 'view_project_config');
    if (k === 'receivables') need(p, 'view_project_finance');
    const params: unknown[] = [
      k,
      p.id,
      p.permissions.includes('view_all_projects'),
      q.cursor,
      q.limit + 1,
      q.q,
      q.projectId ?? null,
    ];
    let scope =
      k === 'configuration'
        ? '($2::text IS NOT NULL AND $3::boolean IS NOT NULL)'
        : `($3::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=COALESCE(r.project_id,r.id) AND m.person_id=$2))`;
    if (k === 'documents') {
      params.push(p.permissions.includes('view_project_finance'));
      scope += ` AND (r.data->>'accessScope'='项目成员' OR r.data->>'accessScope'='项目负责人' AND ($3::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=r.project_id AND m.person_id=$2 AND m.role='项目负责人')) OR r.data->>'accessScope'='管理层' AND $3::boolean OR r.data->>'accessScope'='财务可见' AND $8::boolean)`;
    }
    let filter = k === 'projects' ? projectFilters(q, params) : '';
    const where = (clause: string, value: unknown) => {
      params.push(value);
      filter += ` AND ${clause.replaceAll('$$', `$${params.length}`)}`;
    };
    if (k === 'tasks') {
      if (q.mine === '1')
        where(
          `(r.data->>'ownerId'=$$::text OR r.data->'collaboratorIds' ? $$::text)`,
          p.id,
        );
      else if (q.ownerId) where(`r.data->>'ownerId'=$$`, q.ownerId);
      if (q.milestoneId) where(`r.data->>'milestoneId'=$$`, q.milestoneId);
      if (q.statuses)
        where(`r.data->>'status'=ANY($$::text[])`, q.statuses.split(','));
    }
    if (k === 'documents') {
      if (q.category) where(`r.data->>'category'=$$`, q.category);
      if (q.associationId)
        where(`r.data->>'associationId'=$$`, q.associationId);
      if (q.important === 'true')
        where(`(r.data->>'important')::boolean=$$::boolean`, true);
      if (q.formal === 'true')
        where(`(r.data->>'formalDeliverable')::boolean=$$::boolean`, true);
    }
    if (k === 'configuration') {
      if (q.category) where(`r.data->>'category'=$$`, q.category);
      if (q.group) where(`r.data->>'group'=$$`, q.group);
      if (q.businessType) where(`r.data->>'businessType'=$$`, q.businessType);
      if (q.enabled)
        where(
          `(r.data->>'enabled')::boolean=$$::boolean`,
          q.enabled === 'true',
        );
    }
    const extra =
      k === 'tasks'
        ? `,(SELECT pr.data->>'name' FROM records pr WHERE pr.id=r.project_id) AS project_name,(SELECT count(*)::int FROM records d WHERE d.kind='documents' AND d.project_id=r.project_id AND d.data->>'associationType'='任务' AND d.data->>'associationId'=r.id AND d.deleted_at IS NULL AND d.data->>'status'<>'已作废') AS document_count`
        : '';
    const result = await pool.query(
      `SELECT r.*,(SELECT role FROM memberships m WHERE m.project_id=COALESCE(r.project_id,r.id) AND m.person_id=$2) AS membership_role${extra} FROM records r WHERE r.kind=$1 AND r.deleted_at IS NULL AND ${scope} AND r.id>$4 AND ($6='' OR COALESCE(r.data->>'name',r.data->>'title','') ILIKE '%'||$6||'%' OR COALESCE(r.data->>'code','') ILIKE '%'||$6||'%') AND ($7::text IS NULL OR r.project_id=$7) ${filter} ORDER BY r.id LIMIT $5`,
      params,
    );
    const rows = result.rows.slice(0, q.limit).map((row) => {
      if (k === 'projects' && !p.permissions.includes('view_project_finance')) {
        row.data = { ...row.data };
        delete row.data.contractAmount;
      }
      return { ...entity(row), ...capabilities(row, p) };
    });
    return {
      items: rows,
      nextCursor: result.rows.length > q.limit ? scalar(rows.at(-1)!.id) : null,
    };
  });
  app.get('/api/v1/records/:kind/:id', async (req) =>
    transaction(pool, async (c) => {
      const { kind, id } = req.params as { kind: string; id: string },
        k = kindOf(kind),
        r = await record(c, id);
      if (r.kind !== k) throw new HttpError(404, 'NOT_FOUND', '记录不存在');
      await authorize(
        c,
        req.person!,
        k,
        k === 'projects' ? r.id : r.project_id,
        false,
        r.data,
      );
      if (
        k === 'projects' &&
        !req.person!.permissions.includes('view_project_finance')
      )
        delete r.data.contractAmount;
      const membership = await c.query(
        'SELECT role FROM memberships WHERE project_id=$1 AND person_id=$2',
        [k === 'projects' ? r.id : r.project_id, req.person!.id],
      );
      return {
        ...entity(r),
        ...capabilities(
          { ...r, membership_role: membership.rows[0]?.role },
          req.person!,
        ),
      };
    }),
  );
  app.post('/api/v1/records/:kind', async (req, reply) => {
    const k = kindOf((req.params as { kind: string }).kind),
      body = createSchema.parse(req.body),
      data: Record<string, unknown> = schemas[k].parse(clientData(body.data)),
      p = req.person!,
      source = entry(req);
    const result = await transaction(pool, async (c) => {
      const id = randomUUID(),
        projectId =
          k === 'projects' || k === 'configuration'
            ? null
            : (body.projectId ?? null);
      if (k === 'projects') need(p, 'create_project');
      else await authorize(c, p, k, projectId, true, data);
      if (projectId) await record(c, projectId, true);
      await validateRelations(c, p, k, projectId, data, id);
      if (data.status === '已完成' || data.state === '已完成') {
        data.actualCompletedAt = new Date().toISOString();
        if (k === 'milestones') data.progress = 100;
      }
      if (k === 'projects' && data.templateId) {
        const template = await record(c, scalar(data.templateId));
        if (
          template.kind !== 'configuration' ||
          template.data.category !== '项目模板' ||
          !template.data.enabled
        )
          throw new HttpError(422, 'INVALID_TEMPLATE', '模板不可用');
        data.templateVersion = template.version;
        data.templateSnapshot = template.data;
      }
      const r = await c.query(
        'INSERT INTO records(id,kind,project_id,data) VALUES ($1,$2,$3,$4) RETURNING *',
        [id, k, projectId, JSON.stringify(data)],
      );
      if (k === 'projects') {
        for (const personId of new Set([p.id, scalar(data.managerId)]))
          await c.query(
            "INSERT INTO memberships(project_id,person_id,role) VALUES ($1,$2,'项目负责人')",
            [id, personId],
          );
        const snapshot = data.templateSnapshot as
          | {
              nodes?: {
                name: string;
                category?: string;
                duration: number;
                weight: number;
                deliverable: string;
                acceptanceCriteria?: string;
                responsibility?: string;
              }[];
            }
          | undefined;
        let start = scalar(data.start);
        for (const node of snapshot?.nodes ?? []) {
          const due = addDays(start, node.duration - 1);
          const milestone = schemas.milestones.parse({
            name: node.name,
            ownerId: data.managerId,
            approverId: data.managerId,
            start,
            due,
            baselineDue: due,
            weight: node.weight,
            state: '未开始',
            deliverable: node.deliverable,
            acceptanceCriteria: node.acceptanceCriteria ?? '',
            clientAcceptance: node.responsibility === '客户',
          });
          const milestoneId = randomUUID();
          await c.query(
            "INSERT INTO records(id,kind,project_id,data) VALUES($1,'milestones',$2,$3)",
            [milestoneId, id, JSON.stringify(milestone)],
          );
          await audit(
            c,
            p,
            'template_milestone',
            milestoneId,
            id,
            null,
            milestone,
            {
              source,
            },
          );
          start = addDays(due, 1);
        }
        // Delivery checks are fixed by business type; a later template edit must not rewrite them.
        const type = await businessTypeOf(c, scalar(data.businessType));
        for (const check of (type?.data.checks ?? []) as {
          name: string;
          standard: string;
        }[]) {
          const quality = schemas.quality.parse({
            name: check.name,
            standard: check.standard,
            ownerId: data.managerId,
            result: '待验证',
            evidenceType: '文字记录',
          });
          const qualityId = randomUUID();
          await c.query(
            "INSERT INTO records(id,kind,project_id,data) VALUES($1,'quality',$2,$3)",
            [qualityId, id, JSON.stringify(quality)],
          );
          await audit(c, p, 'template_quality', qualityId, id, null, quality, {
            source,
          });
        }
      }
      await audit(
        c,
        p,
        'create',
        id,
        projectId ?? (k === 'projects' ? id : null),
        null,
        data,
        { source, category: k === 'configuration' ? '配置' : '项目' },
      );
      return entity(r.rows[0]);
    });
    reply.code(201);
    return result;
  });
  app.put('/api/v1/records/:kind/:id', async (req) => {
    const { kind, id } = req.params as { kind: string; id: string },
      k = kindOf(kind),
      body = updateSchema.parse(req.body),
      data: Record<string, unknown> = schemas[k].parse(clientData(body.data)),
      p = req.person!;
    return transaction(pool, async (c) => {
      const snapshot = await record(c, id);
      const projectId = k === 'projects' ? id : snapshot.project_id;
      if (projectId) await record(c, projectId, true);
      const before = await record(c, id, true);
      if (before.kind !== k)
        throw new HttpError(404, 'NOT_FOUND', '记录不存在');
      await authorize(c, p, k, projectId, true, before.data);
      if (before.version !== body.version) throw conflict();
      if (
        k === 'projects' &&
        !p.permissions.includes('view_project_finance') &&
        !Object.hasOwn(body.data, 'contractAmount')
      )
        data.contractAmount = before.data.contractAmount;
      if (
        k === 'projects' &&
        data.contractAmount !== before.data.contractAmount &&
        !body.reason
      )
        throw new HttpError(
          422,
          'REASON_REQUIRED',
          '调整签约合同金额必须填写原因',
        );
      await validateRelations(c, p, k, projectId, data, id, before.data);
      if (k === 'projects') {
        data.templateSnapshot = before.data.templateSnapshot;
        data.templateVersion = before.data.templateVersion;
        data.templateId = before.data.templateId;
      }
      if (k === 'documents')
        for (const key of transferKeys)
          if (before.data[key] !== undefined) data[key] = before.data[key];
      if (data.status === '已完成' || data.state === '已完成') {
        data.actualCompletedAt =
          before.data.actualCompletedAt ?? new Date().toISOString();
        if (k === 'milestones') data.progress = 100;
      }
      if (k === 'quality') {
        data.checkedBy = p.id;
        data.checkedAt = new Date().toISOString();
        if (data.reviewStatus === before.data.reviewStatus) {
          data.reviewedBy = before.data.reviewedBy;
          data.reviewedAt = before.data.reviewedAt;
        }
      }
      const after = await c.query(
        'UPDATE records SET data=$1,version=version+1,updated_at=now() WHERE id=$2 RETURNING *',
        [JSON.stringify(data), id],
      );
      if (k === 'projects' && before.data.managerId !== data.managerId) {
        await c.query(
          "INSERT INTO memberships(project_id,person_id,role) VALUES ($1,$2,'项目负责人') ON CONFLICT(project_id,person_id) DO UPDATE SET role=excluded.role,version=memberships.version+1",
          [id, data.managerId],
        );
      }
      await audit(c, p, 'update', id, projectId, before.data, data, {
        reason: body.reason,
        source: entry(req),
        category: k === 'configuration' ? '配置' : '项目',
      });
      return entity(after.rows[0]);
    });
  });
  app.delete('/api/v1/records/:kind/:id', async (req) => {
    const { kind, id } = req.params as { kind: string; id: string },
      k = kindOf(kind),
      body = deleteSchema.parse(req.body),
      p = req.person!;
    return transaction(pool, async (c) => {
      const initial = await record(c, id),
        projectId = k === 'projects' ? id : initial.project_id;
      if (projectId) await record(c, projectId, true);
      const r = await record(c, id, true);
      if (r.kind !== k) throw new HttpError(404, 'NOT_FOUND', '记录不存在');
      await authorize(c, p, k, projectId, true, r.data);
      if (projectId) await projectAccess(c, p, projectId, true);
      if (r.version !== body.version) throw conflict();
      if (k === 'projects')
        throw new HttpError(422, 'ARCHIVE_ONLY', '项目请使用取消状态保留记录');
      if (
        k === 'receivables' &&
        (
          await c.query(
            'SELECT 1 FROM payments WHERE receivable_id=$1 LIMIT 1',
            [id],
          )
        ).rowCount
      )
        throw new HttpError(422, 'REFERENCED', '存在回款历史，不能删除');
      if (k === 'configuration') {
        const keys = [r.data.name, r.data.code].filter(Boolean);
        const referenced =
          r.data.category === '项目模板'
            ? (
                await c.query(
                  "SELECT 1 FROM records WHERE deleted_at IS NULL AND kind='projects' AND data->>'templateId'=$1 LIMIT 1",
                  [id],
                )
              ).rowCount
            : r.data.category === '业务类型'
              ? (
                  await c.query(
                    "SELECT 1 FROM records WHERE deleted_at IS NULL AND id<>$1 AND kind IN('projects','configuration') AND data->>'businessType'=ANY($2::text[]) LIMIT 1",
                    [id, keys],
                  )
                ).rowCount
              : r.data.category === '标准节点'
                ? await standardNodeReferenced(c, id, false)
                : await optionReferenced(
                    c,
                    scalar(r.data.group),
                    scalar(r.data.name),
                  );
        if (referenced)
          throw new HttpError(
            422,
            'REFERENCED',
            '配置已被项目、模板或记录引用，只能停用，不能删除',
          );
      }
      if (k === 'milestones') {
        await c.query(
          "UPDATE records SET deleted_at=now(),version=version+1 WHERE project_id=$1 AND kind='tasks' AND data->>'milestoneId'=$2 AND deleted_at IS NULL",
          [projectId, id],
        );
        await c.query(
          "UPDATE records SET data=jsonb_set(jsonb_set(data,'{associationType}','\"项目\"'),'{associationId}','\"\"'),version=version+1 WHERE project_id=$1 AND kind='documents' AND (data->>'associationId'=$2 OR data->>'associationId' IN(SELECT id FROM records WHERE kind='tasks' AND data->>'milestoneId'=$2))",
          [projectId, id],
        );
      }
      if (k === 'tasks') {
        await c.query(
          "UPDATE records SET data=jsonb_set(data,'{parentTaskId}','\"\"'),version=version+1 WHERE project_id=$1 AND kind='tasks' AND data->>'parentTaskId'=$2",
          [projectId, id],
        );
        await c.query(
          "UPDATE records SET data=jsonb_set(jsonb_set(data,'{associationType}','\"里程碑\"'),'{associationId}',to_jsonb($3::text)),version=version+1 WHERE project_id=$1 AND kind='documents' AND data->>'associationId'=$2",
          [projectId, id, r.data.milestoneId],
        );
      }
      await c.query(
        'UPDATE records SET deleted_at=now(),version=version+1 WHERE id=$1',
        [id],
      );
      await audit(c, p, 'delete', id, projectId, r.data, null, {
        reason: body.reason,
        source: entry(req),
        category: k === 'configuration' ? '配置' : '项目',
      });
      return { ok: true };
    });
  });
  app.post('/api/v1/records/quality/:id/remediation', async (req, reply) => {
    const { id } = req.params as { id: string },
      body = z
        .strictObject({
          version: z.number().int().positive(),
          milestoneId: z.string().min(1),
          due: z.union([z.iso.date(), z.literal('')]).default(''),
          reason: reasonSchema,
        })
        .parse(req.body),
      p = req.person!,
      source = entry(req);
    const result = await transaction(pool, async (c) => {
      const check = await record(c, id, true);
      if (check.kind !== 'quality')
        throw new HttpError(404, 'NOT_FOUND', '检查项不存在');
      await projectAccess(c, p, check.project_id, true);
      if (check.version !== body.version) throw conflict();
      if (!['警告', '不通过'].includes(check.data.result))
        throw new HttpError(
          422,
          'NOT_ABNORMAL',
          '只有检测结论为警告或不通过的检查项可以生成整改任务',
        );
      if (check.data.remediationTaskId)
        throw new HttpError(
          422,
          'ALREADY_LINKED',
          '该检查项已关联整改任务，请勿重复生成',
        );
      const project = await record(c, check.project_id, true);
      const today = shanghaiToday(),
        due = body.due || addDays(today, 7);
      if (due < today)
        throw new HttpError(422, 'INVALID_DUE', '整改截止日不能早于今天');
      const ownerActive = await c.query(
        "SELECT 1 FROM people p JOIN memberships m ON m.person_id=p.id WHERE p.id=$1 AND m.project_id=$2 AND p.approval_status='approved' AND NOT p.local_disabled AND p.provider_status='active'",
        [check.data.ownerId, check.project_id],
      );
      const taskId = randomUUID();
      const task = schemas.tasks.parse({
        title: `整改：${check.data.name}`,
        milestoneId: body.milestoneId,
        ownerId: ownerActive.rowCount
          ? check.data.ownerId
          : project.data.managerId,
        start: today,
        due,
        effort: 1,
        status: '未开始',
        responsibility: '内部',
        note: `来源检查项：${check.data.name}\n检查标准：${check.data.standard}`,
        deliverable: '整改完成后重新人工检测并上传新证据',
        deliverableRequirement: '建议提交',
      });
      await validateRelations(c, p, 'tasks', check.project_id, task, taskId);
      const created = await c.query(
        "INSERT INTO records(id,kind,project_id,data) VALUES($1,'tasks',$2,$3) RETURNING *",
        [taskId, check.project_id, JSON.stringify(task)],
      );
      const after = { ...check.data, remediationTaskId: taskId };
      const updated = await c.query(
        'UPDATE records SET data=$1,version=version+1,updated_at=now() WHERE id=$2 RETURNING *',
        [JSON.stringify(after), id],
      );
      await audit(
        c,
        p,
        'remediation_task',
        taskId,
        check.project_id,
        null,
        task,
        {
          reason: body.reason,
          source,
        },
      );
      await audit(c, p, 'update', id, check.project_id, check.data, after, {
        reason: body.reason || '异常检查项生成整改任务',
        source,
      });
      return {
        task: entity(created.rows[0]),
        quality: entity(updated.rows[0]),
      };
    });
    reply.code(201);
    return result;
  });
  app.post('/api/v1/records/documents/:id/transfer', async (req, reply) => {
    const { id } = req.params as { id: string },
      body = z
        .strictObject({
          version: z.number().int().positive(),
          targetProjectId: z.string().min(1),
          reason: reasonSchema,
        })
        .parse(req.body),
      p = req.person!,
      source = entry(req);
    const result = await transaction(pool, async (c) => {
      const doc = await record(c, id, true);
      if (doc.kind !== 'documents')
        throw new HttpError(404, 'NOT_FOUND', '资料不存在');
      await authorize(c, p, 'documents', doc.project_id, false, doc.data);
      if (doc.version !== body.version) throw conflict();
      if (doc.data.status === '已作废')
        throw new HttpError(422, 'VOIDED', '已作废的资料不能移交');
      if (body.targetProjectId === doc.project_id)
        throw new HttpError(422, 'SAME_PROJECT', '资料已属于该项目');
      const target = await record(c, body.targetProjectId, true);
      if (target.kind !== 'projects')
        throw new HttpError(404, 'NOT_FOUND', '目标项目不存在');
      await projectAccess(c, p, target.id, true);
      if (
        (
          await c.query(
            "SELECT 1 FROM records WHERE kind='documents' AND project_id=$1 AND data->>'sourceDocumentId'=$2 AND deleted_at IS NULL LIMIT 1",
            [target.id, id],
          )
        ).rowCount
      )
        throw new HttpError(
          422,
          'ALREADY_TRANSFERRED',
          '该资料已移交到目标项目',
        );
      const data = {
        ...schemas.documents.parse({
          ...doc.data,
          associationType: '项目',
          associationId: '',
        }),
        sourceDocumentId: id,
        sourceProjectId: doc.project_id,
        snapshotVersion: doc.version,
        transferredAt: new Date().toISOString(),
      };
      const newId = randomUUID();
      const created = await c.query(
        "INSERT INTO records(id,kind,project_id,data) VALUES($1,'documents',$2,$3) RETURNING *",
        [newId, target.id, JSON.stringify(data)],
      );
      await audit(c, p, 'document_transfer', newId, target.id, null, data, {
        reason: body.reason,
        source,
      });
      await audit(
        c,
        p,
        'document_transfer',
        id,
        doc.project_id,
        doc.data,
        {
          transferredTo: target.id,
          documentId: newId,
          snapshotVersion: doc.version,
        },
        { reason: body.reason, source },
      );
      return entity(created.rows[0]);
    });
    reply.code(201);
    return result;
  });
  app.get('/api/v1/records/documents/:id/versions', async (req) =>
    transaction(pool, async (c) => {
      const { id } = req.params as { id: string },
        doc = await record(c, id),
        p = req.person!;
      if (doc.kind !== 'documents')
        throw new HttpError(404, 'NOT_FOUND', '资料不存在');
      await authorize(c, p, 'documents', doc.project_id, false, doc.data);
      const rows = (
        await c.query(
          "SELECT a.id::text,a.action,a.created_at,a.actor_id,pe.name AS actor_name,a.reason,a.after_data FROM audits a LEFT JOIN people pe ON pe.id=a.actor_id WHERE a.object_id=$1 AND a.action IN('create','update','document_transfer') ORDER BY a.id",
          [id],
        )
      ).rows;
      return {
        current: entity(doc),
        source: doc.data.sourceDocumentId
          ? {
              documentId: doc.data.sourceDocumentId,
              projectId: doc.data.sourceProjectId,
              snapshotVersion: doc.data.snapshotVersion,
              transferredAt: doc.data.transferredAt,
            }
          : null,
        versions: rows.map((row, index) => ({
          version: index + 1,
          auditId: row.id,
          action: row.action,
          at: row.created_at,
          actorId: row.actor_id,
          actorName: row.actor_name,
          reason: row.reason,
          title: row.after_data?.title ?? null,
          fileId: row.after_data?.fileId ?? null,
          githubUrl: row.after_data?.githubUrl ?? null,
          status: row.after_data?.status ?? null,
        })),
      };
    }),
  );
  app.get('/api/v1/options', async () => {
    const rows = (
      await pool.query(
        "SELECT data->>'category' AS category,data->>'name' AS name,data->>'code' AS code,data->>'group' AS grp FROM records WHERE kind='configuration' AND deleted_at IS NULL AND (data->>'enabled')::boolean AND data->>'category' IN('业务类型','字段选项') ORDER BY (data->>'sort')::int,data->>'name'",
      )
    ).rows as { category: string; name: string; code: string; grp: string }[];
    const options: Record<string, string[]> = {};
    for (const row of rows)
      if (row.category === '字段选项' && row.grp)
        (options[row.grp] ??= []).push(row.name);
    return {
      businessTypes: rows
        .filter((r) => r.category === '业务类型')
        .map((r) => ({ name: r.name, code: r.code })),
      options,
    };
  });
  app.get('/api/v1/configuration/summary', async (req) => {
    need(req.person!, 'view_project_config');
    const r = await pool.query(
      `SELECT data->>'category' AS category,count(*)::int AS total,count(*) FILTER(WHERE (data->>'enabled')::boolean)::int AS enabled,count(*) FILTER(WHERE created_at>=date_trunc('month',now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')::int AS created_this_month,count(*) FILTER(WHERE data->>'category'='业务类型' AND EXISTS(SELECT 1 FROM records t WHERE t.kind='configuration' AND t.deleted_at IS NULL AND t.data->>'category'='项目模板' AND (t.data->>'businessType'=r.data->>'name' OR (r.data->>'code'<>'' AND t.data->>'businessType'=r.data->>'code'))))::int AS linked FROM records r WHERE kind='configuration' AND deleted_at IS NULL GROUP BY 1 ORDER BY 1`,
    );
    return { items: r.rows };
  });
  app.get('/api/v1/audits', async (req) =>
    listAudits(pool, req.person!, auditQuerySchema.parse(req.query)),
  );
  app.get('/api/v1/audits/export', async (req, reply) => {
    const p = req.person!,
      q = { ...auditQuerySchema.parse(req.query), limit: 200 };
    const rows: Record<string, unknown>[] = [];
    let cursor = q.cursor;
    while (rows.length < 10000) {
      const page = await listAudits(pool, p, { ...q, cursor });
      for (const a of page.items)
        rows.push({
          编号: a.id,
          时间: new Intl.DateTimeFormat('zh-CN', {
            timeZone: 'Asia/Shanghai',
            dateStyle: 'short',
            timeStyle: 'medium',
          }).format(new Date(a.created_at)),
          分类: a.category,
          操作: a.action,
          对象: a.object_id,
          项目: a.project_id ?? '',
          操作人: a.actor_name ?? a.actor_id ?? '系统',
          角色: a.actor_role ?? '',
          原因: a.reason,
          来源: a.source,
          修改前: a.restricted ? '（无权查看）' : JSON.stringify(a.before_data),
          修改后: a.restricted ? '（无权查看）' : JSON.stringify(a.after_data),
        });
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    await transaction(pool, (c) =>
      audit(
        c,
        p,
        'audit_export',
        'audits',
        q.projectId ?? null,
        null,
        {
          rows: rows.length,
          filters: { ...q, cursor: undefined },
        },
        { source: entry(req) },
      ),
    );
    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(`修改记录-${shanghaiToday()}.csv`)}`,
      );
    return serializeCsv(rows);
  });
}
