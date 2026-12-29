import { randomUUID } from 'node:crypto';
import Decimal from 'decimal.js';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import { listSchema, paymentSchema } from '../shared/pilot.ts';
import { calculateReceivableSummary } from '../lib/receivables.ts';
import { transaction, audit, hash, type DB, type Connection } from './db.ts';
import { need, projectAccess, HttpError, entry } from './auth.ts';
import { record, shanghaiToday } from './records.ts';
import { projectFilters } from './scope.ts';
async function idempotent(
  c: Connection,
  actor: string,
  key: string,
  fingerprint: string,
  action: () => Promise<unknown>,
) {
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
    `${actor}:${key}`,
  ]);
  const prior = await c.query(
    'SELECT * FROM idempotency WHERE actor_id=$1 AND key=$2',
    [actor, key],
  );
  if (prior.rowCount) {
    if (prior.rows[0].fingerprint !== fingerprint)
      throw new HttpError(
        409,
        'IDEMPOTENCY_CONFLICT',
        '同一幂等键不能提交不同内容',
      );
    return prior.rows[0].response;
  }
  const result = await action();
  await c.query(
    'INSERT INTO idempotency(actor_id,key,fingerprint,response) VALUES($1,$2,$3,$4)',
    [actor, key, fingerprint, JSON.stringify(result)],
  );
  return result;
}
type PlanRow = { id: string; project_id: string; data: Record<string, string> };
type PaymentRow = {
  project_id: string;
  receivable_id: string;
  amount: string;
  received_at: string;
};
const fixed = (value: number) => new Decimal(value).toFixed(2);
export function projectFinance(
  project: { id: string; contractAmount: string },
  plans: PlanRow[],
  payments: PaymentRow[],
  date: string,
) {
  const summary = calculateReceivableSummary(
    { id: project.id, contractAmount: Number(project.contractAmount) },
    plans.map((plan) => ({
      id: plan.id,
      projectId: plan.project_id,
      name: plan.data.name,
      plannedAmount: Number(plan.data.plannedAmount),
      contractDueDate: plan.data.due,
      expectedDate: plan.data.expectedDate || plan.data.due,
    })),
    payments.map((payment) => ({
      projectId: payment.project_id,
      receivableId: payment.receivable_id,
      amount: Number(payment.amount),
      receivedAt: payment.received_at,
      status: '已确认' as const,
    })),
    date,
  );
  return {
    contractAmount: fixed(summary.contractAmount),
    scheduledAmount: fixed(summary.scheduledAmount),
    collected: fixed(summary.collected),
    outstanding: fixed(summary.outstanding),
    currentMonthCollected: fixed(summary.currentMonthCollected),
    dueByMonthEnd: fixed(summary.dueByMonthEnd),
    nextMonthExpected: fixed(summary.nextMonthExpected),
    overdueAmount: fixed(summary.overdueAmount),
    overdueCount: summary.overdueCount,
    collectionProgress: summary.collectionProgress,
    nextPlan: summary.nextPlan
      ? {
          id: summary.nextPlan.plan.id,
          name: summary.nextPlan.plan.name,
          expectedDate: summary.nextPlan.plan.expectedDate,
          remaining: fixed(summary.nextPlan.remaining),
        }
      : null,
  };
}
async function financeInputs(pool: DB, projectIds: string[]) {
  if (!projectIds.length)
    return { plans: [] as PlanRow[], payments: [] as PaymentRow[] };
  const plans = await pool.query(
    "SELECT id,project_id,data FROM records WHERE kind='receivables' AND deleted_at IS NULL AND project_id=ANY($1::text[])",
    [projectIds],
  );
  const payments = await pool.query(
    'SELECT project_id,receivable_id,amount::text,received_at FROM payments WHERE reversed_at IS NULL AND project_id=ANY($1::text[])',
    [projectIds],
  );
  return {
    plans: plans.rows as PlanRow[],
    payments: payments.rows as PaymentRow[],
  };
}
export function registerFinance(app: FastifyInstance, pool: DB) {
  app.get('/api/v1/payments', async (req) => {
    const p = req.person!;
    need(p, 'view_project_finance');
    const q = listSchema.parse(req.query);
    const r = await pool.query(
      `SELECT p.*,pe.name AS actor_name FROM payments p LEFT JOIN people pe ON pe.id=p.actor_id WHERE ($1::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=p.project_id AND m.person_id=$2)) AND ($3::text IS NULL OR p.project_id=$3) AND p.id>$4 ORDER BY p.id LIMIT $5`,
      [
        p.permissions.includes('view_all_projects'),
        p.id,
        q.projectId ?? null,
        q.cursor,
        q.limit + 1,
      ],
    );
    return {
      items: r.rows.slice(0, q.limit),
      nextCursor: r.rows.length > q.limit ? r.rows[q.limit - 1].id : null,
    };
  });
  app.post('/api/v1/payments', async (req) => {
    const p = req.person!;
    need(p, 'record_payment');
    const data = paymentSchema.parse(req.body);
    const key = z
      .string()
      .min(16)
      .max(100)
      .parse(req.headers['idempotency-key']);
    return transaction(pool, (c) =>
      idempotent(c, p.id, key, hash(JSON.stringify(data)), async () => {
        await projectAccess(c, p, data.projectId);
        const project = await record(c, data.projectId, true),
          plan = await record(c, data.receivableId, true);
        if (
          project.data.nature !== '客户项目' ||
          plan.project_id !== data.projectId ||
          plan.kind !== 'receivables'
        )
          throw new HttpError(
            422,
            'INVALID_RECEIVABLE',
            '回款必须对应客户项目的有效计划',
          );
        const totals = await c.query(
          'SELECT COALESCE(sum(amount) FILTER(WHERE receivable_id=$2),0)::text AS plan,COALESCE(sum(amount),0)::text AS project FROM payments WHERE project_id=$1 AND reversed_at IS NULL',
          [data.projectId, data.receivableId],
        );
        const amount = new Decimal(data.amount);
        if (
          !amount.greaterThan(0) ||
          amount
            .plus(totals.rows[0].plan)
            .greaterThan(plan.data.plannedAmount) ||
          amount
            .plus(totals.rows[0].project)
            .greaterThan(project.data.contractAmount)
        )
          throw new HttpError(
            422,
            'OVERPAYMENT',
            '金额须大于零，且不能超过计划或合同未收余额',
          );
        const r = await c.query(
          'INSERT INTO payments(id,project_id,receivable_id,amount,currency,received_at,reference_no,actor_id,method) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
          [
            randomUUID(),
            data.projectId,
            data.receivableId,
            amount.toFixed(2),
            project.data.currency,
            data.receivedAt,
            data.referenceNo,
            p.id,
            data.method,
          ],
        );
        await audit(
          c,
          p,
          'payment_confirm',
          r.rows[0].id,
          data.projectId,
          null,
          r.rows[0],
          { source: entry(req), reason: '已核对凭证并确认实际到账' },
        );
        return r.rows[0];
      }),
    );
  });
  app.post('/api/v1/payments/:id/reverse', async (req) => {
    const p = req.person!;
    need(p, 'reverse_payment');
    const { id } = req.params as { id: string };
    const body = z
        .strictObject({
          version: z.number().int().positive(),
          reason: z.string().trim().min(1).max(2000),
        })
        .parse(req.body),
      key = z.string().min(16).max(100).parse(req.headers['idempotency-key']);
    return transaction(pool, (c) =>
      idempotent(
        c,
        p.id,
        key,
        hash(JSON.stringify({ id, ...body })),
        async () => {
          const r = await c.query('SELECT * FROM payments WHERE id=$1', [id]);
          if (!r.rowCount) throw new HttpError(404, 'NOT_FOUND', '回款不存在');
          await projectAccess(c, p, r.rows[0].project_id);
          await record(c, r.rows[0].project_id, true);
          const locked = (
            await c.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE', [id])
          ).rows[0];
          if (locked.version !== body.version || locked.reversed_at)
            throw new HttpError(409, 'VERSION_CONFLICT', '回款已变化或已冲销');
          const after = (
            await c.query(
              'UPDATE payments SET reversed_at=now(),reverse_reason=$1,version=version+1 WHERE id=$2 RETURNING *',
              [body.reason, id],
            )
          ).rows[0];
          await audit(
            c,
            p,
            'payment_reverse',
            id,
            locked.project_id,
            locked,
            after,
            { reason: body.reason, source: entry(req) },
          );
          return after;
        },
      ),
    );
  });
  app.get('/api/v1/projects/:id/finance', async (req) => {
    const p = req.person!,
      { id } = req.params as { id: string },
      { date } = z
        .object({ date: z.iso.date().default(shanghaiToday) })
        .parse(req.query);
    need(p, 'view_project_finance');
    await projectAccess(pool, p, id);
    const project = await record(pool, id);
    if (project.data.nature !== '客户项目')
      return { date, currency: project.data.currency, customer: false };
    const { plans, payments } = await financeInputs(pool, [id]);
    return {
      date,
      currency: project.data.currency,
      customer: true,
      ...projectFinance(
        { id, contractAmount: project.data.contractAmount },
        plans,
        payments,
        date,
      ),
    };
  });
  app.get('/api/v1/portfolio', async (req) => {
    const p = req.person!,
      q = listSchema.parse(req.query),
      params: unknown[] = [
        p.permissions.includes('view_all_projects'),
        p.id,
        q.q,
      ];
    const scope = `WITH permitted AS(SELECT r.id,r.data FROM records r WHERE r.kind='projects' AND r.deleted_at IS NULL AND ($1::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=r.id AND m.person_id=$2)) AND ($3='' OR r.data->>'name' ILIKE '%'||$3||'%') ${projectFilters(q, params)})`;
    const summary = await pool.query(
      `${scope} SELECT count(*)::int AS projects,count(*) FILTER(WHERE data->>'status'='进行中')::int AS active,COALESCE(round(avg((data->>'actual')::numeric)),0)::int AS actual,COALESCE(round(avg((data->>'planned')::numeric)),0)::int AS planned,count(*) FILTER(WHERE data->>'health'='正常')::int AS healthy,count(*) FILTER(WHERE data->>'health'='预警')::int AS warning,count(*) FILTER(WHERE data->>'health'='严重')::int AS critical,(SELECT count(*)::int FROM records m JOIN permitted p ON p.id=m.project_id WHERE m.kind='milestones' AND m.deleted_at IS NULL AND m.data->>'state' NOT IN('已完成','已取消') AND (m.data->>'due')::date BETWEEN (now() AT TIME ZONE 'Asia/Shanghai')::date AND (now() AT TIME ZONE 'Asia/Shanghai')::date+14) AS upcoming,(SELECT count(*)::int FROM permitted p WHERE EXISTS(SELECT 1 FROM records t WHERE t.project_id=p.id AND t.kind='tasks' AND t.deleted_at IS NULL AND t.data->>'status'='阻塞')) AS blocked,(SELECT count(*)::int FROM (SELECT data->>'managerId' FROM permitted WHERE data->>'status' IN('进行中','阻塞') GROUP BY data->>'managerId' HAVING count(*)>=3) owners) AS multi_owner FROM permitted`,
      params,
    );
    let finance: unknown[] = [];
    if (p.permissions.includes('view_project_finance')) {
      const customers = (
        await pool.query(
          `${scope} SELECT id,data->>'currency' AS currency,data->>'contractAmount' AS contract FROM permitted WHERE data->>'nature'='客户项目'`,
          params,
        )
      ).rows as { id: string; currency: string; contract: string }[];
      const { plans, payments } = await financeInputs(
        pool,
        customers.map((c) => c.id),
      );
      const today = shanghaiToday(),
        byCurrency = new Map<string, Record<string, Decimal>>();
      for (const project of customers) {
        const f = projectFinance(
          { id: project.id, contractAmount: project.contract },
          plans.filter((plan) => plan.project_id === project.id),
          payments.filter((payment) => payment.project_id === project.id),
          today,
        );
        const bucket = byCurrency.get(project.currency) ?? {
          contract: new Decimal(0),
          received: new Decimal(0),
          dueByMonthEnd: new Decimal(0),
          nextMonthExpected: new Decimal(0),
          overdue: new Decimal(0),
        };
        bucket.contract = bucket.contract.plus(f.contractAmount);
        bucket.received = bucket.received.plus(f.collected);
        bucket.dueByMonthEnd = bucket.dueByMonthEnd.plus(f.dueByMonthEnd);
        bucket.nextMonthExpected = bucket.nextMonthExpected.plus(
          f.nextMonthExpected,
        );
        bucket.overdue = bucket.overdue.plus(f.overdueAmount);
        byCurrency.set(project.currency, bucket);
      }
      finance = [...byCurrency.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, b]) => ({
          currency,
          projects: customers.filter((c) => c.currency === currency).length,
          contract: b.contract.toFixed(2),
          received: b.received.toFixed(2),
          dueByMonthEnd: b.dueByMonthEnd.toFixed(2),
          nextMonthExpected: b.nextMonthExpected.toFixed(2),
          overdue: b.overdue.toFixed(2),
        }));
    }
    return { ...summary.rows[0], finance };
  });
}
