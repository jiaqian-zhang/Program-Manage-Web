export {};
const origin = process.env.SMOKE_ORIGIN;
if (!origin) throw Error('设置 SMOKE_ORIGIN 指向待验证的环境');
for (const path of ['/health/live', '/health/ready']) {
  const r = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error(`${path}: HTTP ${r.status}`);
  console.log(`${path}: PASS`);
}
const denied = await fetch(new URL('/api/v1/records/projects', origin));
if (denied.status !== 401) throw Error('未登录项目接口应返回 401');
console.log('unauthenticated access: PASS');
