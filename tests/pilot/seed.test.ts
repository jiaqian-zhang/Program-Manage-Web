import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './harness.ts';
import { seedDemo } from '../../server/seed.ts';
void test('演示导入复用交接数据且拒绝覆盖已有业务库', async (t) => {
  const h = await harness();
  t.after(h.close);
  await assert.rejects(() => seedDemo(h.pool, 'admin'), /PILOT_DATA_MODE/);
  process.env.PILOT_DATA_MODE = 'demo';
  try {
    await seedDemo(h.pool, 'admin');
    await assert.rejects(() => seedDemo(h.pool, 'admin'), /已有业务数据/);
  } finally {
    delete process.env.PILOT_DATA_MODE;
  }
  const projects = (
    await h.pool.query("SELECT data FROM records WHERE kind='projects'")
  ).rows;
  assert.ok(projects.length >= 5);
  assert.ok(projects.every((p) => p.data.name.startsWith('[演示]')));
  assert.equal(
    (await h.pool.query('SELECT count(*)::int AS n FROM people')).rows[0].n,
    7,
  );
});
