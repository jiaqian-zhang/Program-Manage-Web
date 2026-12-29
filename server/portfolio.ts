import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { listSchema } from '../shared/pilot.ts';
import type { DB } from './db.ts';
import { need, HttpError } from './auth.ts';
import { projectFilters } from './scope.ts';
import { shanghaiToday, addDays } from './records.ts';
const windowSchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export function registerPortfolio(app: FastifyInstance, pool: DB) {
  app.get('/api/v1/portfolio/timeline', async (req) => {
    const p = req.person!,
      q = listSchema.parse(req.query),
      w = windowSchema.parse(req.query),
      today = shanghaiToday(),
      from = w.from ?? addDays(today, -30),
      to = w.to ?? addDays(today, 90);
    if (to < from) return { from, to, today, items: [], nextCursor: null };
    const params: unknown[] = [
      p.permissions.includes('view_all_projects'),
      p.id,
      q.q,
      from,
      to,
      q.cursor,
      q.limit + 1,
    ];
    const filter = projectFilters(q, params);
    const projects = await pool.query(
      `SELECT r.id,r.data,(SELECT name FROM people pe WHERE pe.id=r.data->>'managerId') AS manager_name FROM records r WHERE r.kind='projects' AND r.deleted_at IS NULL AND ($1::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=r.id AND m.person_id=$2)) AND ($3='' OR r.data->>'name' ILIKE '%'||$3||'%') AND r.data->>'start'<=$5 AND r.data->>'due'>=$4 AND r.id>$6 ${filter} ORDER BY r.data->>'start',r.id LIMIT $7`,
      params,
    );
    const page = projects.rows.slice(0, q.limit);
    const milestones = page.length
      ? (
          await pool.query(
            "SELECT id,project_id,data->>'name' AS name,data->>'due' AS due,data->>'state' AS state,data->>'baselineDue' AS baseline_due,(data->>'clientAcceptance')::boolean AS client_acceptance FROM records WHERE kind='milestones' AND deleted_at IS NULL AND project_id=ANY($1::text[]) ORDER BY data->>'due'",
            [page.map((r) => r.id)],
          )
        ).rows
      : [];
    return {
      from,
      to,
      today,
      items: page.map((r) => ({
        id: r.id,
        name: r.data.name,
        nature: r.data.nature,
        status: r.data.status,
        health: r.data.health,
        start: r.data.start,
        due: r.data.due,
        actual: r.data.actual,
        planned: r.data.planned,
        managerName: r.manager_name ?? '未分配',
        milestones: milestones
          .filter((m) => m.project_id === r.id)
          .map(({ project_id: _project, ...m }) => m),
      })),
      nextCursor: projects.rows.length > q.limit ? page.at(-1)!.id : null,
    };
  });
  app.get('/api/v1/resources', async (req) => {
    const p = req.person!;
    need(p, 'view_resources');
    const w = windowSchema.parse(req.query),
      today = shanghaiToday(),
      from = w.from ?? today,
      to = w.to ?? addDays(today, 13);
    if (to < from)
      throw new HttpError(422, 'INVALID_RANGE', '结束日期不能早于开始日期');
    type TaskRow = {
      id: string;
      project_id: string;
      project_name: string;
      title: string;
      owner_id: string;
      owner_name: string | null;
      start: string;
      due: string;
      effort: string;
      status: string;
    };
    const tasks = (
      await pool.query(
        `SELECT t.id,t.project_id,pr.data->>'name' AS project_name,t.data->>'title' AS title,t.data->>'ownerId' AS owner_id,pe.name AS owner_name,t.data->>'start' AS start,t.data->>'due' AS due,(t.data->>'effort')::numeric AS effort,t.data->>'status' AS status FROM records t JOIN records pr ON pr.id=t.project_id AND pr.deleted_at IS NULL LEFT JOIN people pe ON pe.id=t.data->>'ownerId' WHERE t.kind='tasks' AND t.deleted_at IS NULL AND t.data->>'status' NOT IN('已完成','已取消') AND t.data->>'start'<=$4 AND t.data->>'due'>=$3 AND ($1::boolean OR EXISTS(SELECT 1 FROM memberships m WHERE m.project_id=t.project_id AND m.person_id=$2)) ORDER BY pe.name,t.data->>'due',t.id LIMIT 5000`,
        [p.permissions.includes('view_all_projects'), p.id, from, to],
      )
    ).rows as TaskRow[];
    const people = new Map<
      string,
      {
        personId: string;
        name: string;
        totalEffort: number;
        projects: Set<string>;
        tasks: TaskRow[];
      }
    >();
    for (const t of tasks) {
      const bucket = people.get(t.owner_id) ?? {
        personId: t.owner_id,
        name: t.owner_name ?? '未分配',
        totalEffort: 0,
        projects: new Set<string>(),
        tasks: [],
      };
      bucket.totalEffort += Number(t.effort);
      bucket.projects.add(t.project_id);
      if (bucket.tasks.length < 100) bucket.tasks.push(t);
      people.set(t.owner_id, bucket);
    }
    return {
      from,
      to,
      today,
      // Capacity, leave and parallel-effort weighting are deferred by decision; only raw task detail is shown.
      conflictAnalysis: 'deferred',
      items: [...people.values()]
        .map((b) => ({
          personId: b.personId,
          name: b.name,
          totalEffort: b.totalEffort,
          projectCount: b.projects.size,
          taskCount: tasks.filter((t) => t.owner_id === b.personId).length,
          tasks: b.tasks.map((t) => ({
            id: t.id,
            projectId: t.project_id,
            projectName: t.project_name,
            title: t.title,
            start: t.start,
            due: t.due,
            effort: Number(t.effort),
            status: t.status,
          })),
        }))
        .sort((a, b) => b.totalEffort - a.totalEffort),
    };
  });
}
