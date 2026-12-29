import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './harness.ts';

void test('周报跨页聚合、上海自然周边界、项目隔离与日期无偏移', async (t) => {
  const h = await harness();
  t.after(h.close);
  await h.pool.query(
    "INSERT INTO records(id,kind,data) VALUES('report-project','projects','{}')",
  );
  await h.pool.query(`INSERT INTO records(id,kind,project_id,data)
    SELECT 'report-task-'||n,'tasks','report-project',jsonb_build_object('title','测试任务'||n,'status','已完成','due','2026-09-18','actualCompletedAt','2026-09-13T16:00:00.000Z') FROM generate_series(1,205) n`);
  await h.pool.query(
    `INSERT INTO records(id,kind,project_id,data) VALUES('last-week','tasks','report-project','{"title":"上周任务","status":"已完成","due":"2026-09-18","actualCompletedAt":"2026-09-13T15:59:59.000Z"}')`,
  );
  await h.pool.query(
    "INSERT INTO audits(actor_id,action,object_id,project_id) VALUES('outsider','update','report-task-1','report-project')",
  );
  const hiddenHistory = await h.app.inject({
    url: '/api/v1/audits',
    headers: h.headers('outsider'),
  });
  assert.equal(hiddenHistory.statusCode, 200);
  assert.equal(
    hiddenHistory.json().items.length,
    0,
    '撤销项目范围后本人历史操作也不能泄露项目记录',
  );
  const response = await h.app.inject({
    url: '/api/v1/projects/report-project/weekly?date=2026-09-19',
    headers: h.headers('admin'),
  });
  assert.equal(response.statusCode, 200, response.body);
  assert.equal(response.json().summary.total, 206);
  assert.equal(response.json().summary.completed_this_week, 205);
  assert.equal(response.json().summary.week_start, '2026-09-14');
  assert.equal(
    (
      await h.app.inject({
        url: '/api/v1/projects/report-project/weekly?date=2026-09-19',
        headers: h.headers('outsider'),
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await h.app.inject({
        url: '/api/v1/projects/report-project/weekly?date=2026-02-30',
        headers: h.headers('admin'),
      })
    ).statusCode,
    422,
  );
  assert.equal(
    (await h.pool.query("SELECT '2026-09-19'::date AS day")).rows[0].day,
    '2026-09-19',
  );
  await h.pool.query(
    "UPDATE sessions SET last_seen=now()-interval '29 minutes' WHERE person_id='admin'",
  );
  await h.app.inject({
    url: '/api/v1/auth/session',
    headers: h.headers('admin'),
  });
  assert.ok(
    (
      await h.pool.query(
        "SELECT extract(epoch FROM now()-last_seen)::int AS age FROM sessions WHERE person_id='admin'",
      )
    ).rows[0].age > 1700,
  );
  await h.pool.query(
    "UPDATE sessions SET last_seen=now()-interval '31 minutes' WHERE person_id='admin'",
  );
  assert.equal(
    (
      await h.app.inject({
        url: '/api/v1/auth/session',
        headers: h.headers('admin'),
      })
    ).statusCode,
    401,
  );
});
