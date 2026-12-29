import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { transaction, audit, type DB } from './db.ts';
import {
  projectSchema,
  milestoneSchema,
  taskSchema,
  configurationSchema,
} from '../shared/pilot.ts';
type Shipped = {
  projects: {
    id: string;
    name: string;
    type: string;
    start: string;
    due: string;
    nature?: string;
    status: string;
    actual: number;
    planned: number;
    health: string;
    currency: string;
    contractAmount: number;
  }[];
  tasks: {
    id: string;
    title: string;
    projectId?: string;
    project: string;
    milestone: string;
    start: string;
    end: string;
    effort: number;
    status: string;
    responsibility: string;
  }[];
  milestones: Record<
    string,
    {
      name: string;
      start: string;
      due: string;
      weight: number;
      state: string;
      progress: number;
    }[]
  >;
  configurations: { name: string; category: string }[];
};
function demoDate(value: string, projectStart: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (!/^\d{2}\/\d{2}$/.test(value)) throw Error('演示日期格式无法识别');
  // Only shipped fictional fixtures use this convention. Never infer historical audit years.
  let candidate = `${projectStart.slice(0, 4)}-${value.replace('/', '-')}`;
  if (candidate < projectStart)
    candidate = `${Number(projectStart.slice(0, 4)) + 1}-${value.replace('/', '-')}`;
  return candidate;
}
export async function seedDemo(pool: DB, operatorId: string) {
  if (process.env.PILOT_DATA_MODE !== 'demo')
    throw Error('只允许在 PILOT_DATA_MODE=demo 的隔离环境导入演示数据');
  const data = JSON.parse(
    await readFile(new URL('./demo-seed.json', import.meta.url), 'utf8'),
  ) as Shipped;
  await transaction(pool, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(791906)');
    if ((await c.query('SELECT 1 FROM records LIMIT 1')).rowCount)
      throw Error('数据库已有业务数据；禁止覆盖或重复导入');
    if (
      !(
        await c.query(
          "SELECT 1 FROM people WHERE id=$1 AND approval_status='approved' AND role='super_admin' AND NOT local_disabled AND provider_status='active'",
          [operatorId],
        )
      ).rowCount
    )
      throw Error('导入操作员必须是已开通管理员');
    for (const config of data.configurations) {
      await c.query(
        "INSERT INTO records(id,kind,data) VALUES($1,'configuration',$2)",
        [
          randomUUID(),
          JSON.stringify(
            configurationSchema.parse({ ...config, enabled: true }),
          ),
        ],
      );
    }
    for (const [i, source] of data.projects.entries()) {
      const id = randomUUID(),
        internal = source.nature === '内部项目';
      const project = projectSchema.parse({
        name: `[演示] ${source.name}`,
        client: internal ? '' : `演示客户 ${i + 1}`,
        nature: internal ? '内部项目' : '客户项目',
        businessType: source.type,
        managerId: operatorId,
        start: source.start,
        due: source.due,
        status: source.status,
        actual: source.actual,
        planned: source.planned,
        health: source.health,
        currency: source.currency ?? 'CNY',
        contractAmount: internal ? '0' : String(source.contractAmount ?? 0),
        contractSignedAt: internal ? '' : source.start,
        firstPaymentAt: internal ? '' : source.start,
        goalScope:
          '来自交接包的演示数据。准入日期为测试占位；负责人由导入操作员显式承接，不绑定演示人物。',
      });
      await c.query(
        "INSERT INTO records(id,kind,data) VALUES($1,'projects',$2)",
        [id, JSON.stringify(project)],
      );
      await c.query(
        "INSERT INTO memberships(project_id,person_id,role) VALUES($1,$2,'项目负责人')",
        [id, operatorId],
      );
      const milestones = new Map<string, string>();
      for (const sourceMilestone of data.milestones[source.id] ?? []) {
        const mid = randomUUID();
        milestones.set(sourceMilestone.name, mid);
        const m = milestoneSchema.parse({
          name: sourceMilestone.name,
          start: demoDate(sourceMilestone.start, source.start),
          due: demoDate(sourceMilestone.due, source.start),
          weight: sourceMilestone.weight,
          state: sourceMilestone.state,
          progress: sourceMilestone.progress,
          ownerId: operatorId,
          approverId: operatorId,
          baselineDue: demoDate(sourceMilestone.due, source.start),
        });
        await c.query(
          "INSERT INTO records(id,kind,project_id,data) VALUES($1,'milestones',$2,$3)",
          [mid, id, JSON.stringify(m)],
        );
      }
      for (const task of data.tasks.filter(
        (t) => t.projectId === source.id || t.project === source.name,
      )) {
        const milestoneId = milestones.get(task.milestone);
        if (!milestoneId) continue;
        const t = taskSchema.parse({
          title: task.title,
          milestoneId,
          ownerId: operatorId,
          start: task.start,
          due: task.end,
          effort: task.effort,
          status: task.status,
          responsibility: task.responsibility,
          blockerReason: task.status === '阻塞' ? '演示阻塞，待实际确认' : '',
          blockerCategory: task.status === '阻塞' ? '演示' : '',
        });
        await c.query(
          "INSERT INTO records(id,kind,project_id,data) VALUES($1,'tasks',$2,$3)",
          [randomUUID(), id, JSON.stringify(t)],
        );
      }
      await audit(c, operatorId, 'demo_import', id, id, null, {
        sourceProject: source.id,
        demo: true,
      });
    }
    await c.query(
      "INSERT INTO settings(key,value) VALUES('demo_seeded','true')",
    );
  });
}
