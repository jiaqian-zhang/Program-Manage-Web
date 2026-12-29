import { performance } from 'node:perf_hooks';
import { writeFile, mkdir } from 'node:fs/promises';
import { harness, freePort } from '../tests/pilot/harness.ts';
const h = await harness();
try {
  await h.pool.query(
    `INSERT INTO records(id,kind,data) SELECT 'load-project-'||lpad(i::text,4,'0'),'projects',jsonb_build_object('name','规模项目'||i,'nature','内部项目','managerId','admin','businessType','测试','start','2026-09-01','due','2026-10-01','currency','CNY','contractAmount','0','status','进行中') FROM generate_series(1,1000) i`,
  );
  await h.pool.query(
    `INSERT INTO records(id,kind,project_id,data) SELECT 'load-task-'||lpad(i::text,6,'0'),'tasks','load-project-'||lpad(((i-1)/100+1)::text,4,'0'),jsonb_build_object('title','任务'||i,'ownerId','admin','status','进行中','start','2026-09-01','due','2026-10-01','effort',1) FROM generate_series(1,100000) i`,
  );
  await h.pool.query('ANALYZE records');
  const port = await freePort();
  await h.app.listen({ host: '127.0.0.1', port });
  const reports: Record<string, unknown> = {
    node: process.version,
    platform: process.platform,
    projects: 1000,
    tasks: 100000,
    concurrency: 30,
  };
  for (const [name, path, limit] of [
    ['read', '/api/v1/records/tasks', 500],
    ['aggregate', '/api/v1/portfolio', 2000],
  ] as const) {
    const timings: number[] = [];
    await Promise.all(
      Array.from({ length: 30 }, async () => {
        for (let i = 0; i < 5; i++) {
          const start = performance.now();
          const r = await fetch(`http://127.0.0.1:${port}${path}`, {
            headers: h.headers(),
          });
          await r.arrayBuffer();
          if (!r.ok) throw Error(`${name} HTTP ${r.status}`);
          timings.push(performance.now() - start);
        }
      }),
    );
    timings.sort((a, b) => a - b);
    const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
    reports[name] = {
      requests: timings.length,
      p95Ms: Math.round(p95),
      targetMs: limit,
      passed: p95 <= limit,
    };
    if (p95 > limit) process.exitCode = 1;
  }
  const timings: number[] = [];
  await Promise.all(
    Array.from({ length: 30 }, async (_, i) => {
      const id = `load-project-${String(i + 1).padStart(4, '0')}`,
        data = (
          await h.pool.query('SELECT data FROM records WHERE id=$1', [id])
        ).rows[0].data;
      const start = performance.now();
      const r = await fetch(
        `http://127.0.0.1:${port}/api/v1/records/projects/${id}`,
        {
          method: 'PUT',
          headers: { ...h.headers(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: 1,
            data: { ...data, name: `更新项目${i}` },
          }),
        },
      );
      await r.arrayBuffer();
      if (!r.ok) throw Error(`write HTTP ${r.status}`);
      timings.push(performance.now() - start);
    }),
  );
  timings.sort((a, b) => a - b);
  const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
  reports.write = {
    requests: 30,
    p95Ms: Math.round(p95),
    targetMs: 1000,
    passed: p95 <= 1000,
  };
  if (p95 > 1000) process.exitCode = 1;
  await mkdir('test-results', { recursive: true });
  await writeFile(
    'test-results/pilot-load.json',
    JSON.stringify(reports, null, 2),
  );
  console.log(JSON.stringify(reports, null, 2));
} finally {
  await h.close();
}
