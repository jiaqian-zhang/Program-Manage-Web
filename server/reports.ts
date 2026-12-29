import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { projectAccess } from './auth.ts';
import type { DB } from './db.ts';

export function registerReports(app: FastifyInstance, pool: DB) {
  app.get('/api/v1/projects/:id/weekly', async (req) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const { date } = z.object({ date: z.iso.date() }).parse(req.query);
    await projectAccess(pool, req.person!, id);
    // Aggregate in PostgreSQL: the report must not silently stop at a list page.
    const summary = (
      await pool.query(
        `WITH bounds AS (
      SELECT date_trunc('week',$2::date)::date AS first_day
    ) SELECT count(*)::int AS total,
      count(*) FILTER(WHERE data->>'status'='阻塞')::int AS blocked,
      count(*) FILTER(WHERE data->>'status' NOT IN('已完成','已取消') AND (data->>'due')::date<$2::date)::int AS overdue,
      count(*) FILTER(WHERE (data->>'actualCompletedAt')::timestamptz >= first_day::timestamp AT TIME ZONE 'Asia/Shanghai' AND (data->>'actualCompletedAt')::timestamptz < (first_day+7)::timestamp AT TIME ZONE 'Asia/Shanghai')::int AS completed_this_week,
      to_char(min(first_day),'YYYY-MM-DD') AS week_start
      FROM records CROSS JOIN bounds WHERE kind='tasks' AND project_id=$1 AND deleted_at IS NULL`,
        [id, date],
      )
    ).rows[0];
    const risks = (
      await pool.query(
        `SELECT id,data->>'title' AS title,data->>'blockerReason' AS reason,data->>'due' AS due
      FROM records WHERE kind='tasks' AND project_id=$1 AND deleted_at IS NULL
      AND (data->>'status'='阻塞' OR data->>'status' NOT IN('已完成','已取消') AND (data->>'due')::date<$2::date)
      ORDER BY data->>'due',id LIMIT 51`,
        [id, date],
      )
    ).rows;
    const finance = req.person!.permissions.includes('view_project_finance')
      ? (
          await pool.query(
            `SELECT currency,sum(amount)::text AS received FROM payments
        WHERE project_id=$1 AND reversed_at IS NULL AND received_at>=date_trunc('week',$2::date)::date AND received_at<date_trunc('week',$2::date)::date+7 GROUP BY currency`,
            [id, date],
          )
        ).rows
      : [];
    return {
      date,
      summary,
      risks: risks.slice(0, 50),
      risksTruncated: risks.length > 50,
      finance,
      draft: true,
    };
  });
}
