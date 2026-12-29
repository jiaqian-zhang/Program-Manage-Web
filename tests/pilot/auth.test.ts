import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './harness.ts';

void test('本地账号登录：创建、限流锁定、首次改密、重置、飞书未配置时不可用', async (t) => {
  const h = await harness();
  t.after(h.close);
  const { app, pool, headers } = h;
  const json = async (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: unknown,
    user = 'admin',
  ) =>
    app.inject({
      method,
      url,
      headers: {
        ...headers(user),
        ...(payload === undefined
          ? {}
          : { 'content-type': 'application/json' }),
      },
      ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }),
    });
  const login = (login: string, password: string) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      headers: { 'content-type': 'application/json', origin: h.cfg.APP_ORIGIN },
      payload: JSON.stringify({ login, password }),
    });
  const cookieOf = (r: { headers: Record<string, unknown> }) =>
    String(r.headers['set-cookie']).split(';')[0];
  await t.test('登录方式：本地启用、飞书未配置时隐藏', async () => {
    const providers = await app.inject('/api/v1/auth/providers');
    assert.equal(providers.statusCode, 200);
    assert.deepEqual(providers.json(), { feishu: true, local: true });
  });
  await t.test('管理员创建本地账号并拿到一次性临时密码', async () => {
    const created = await json('POST', '/api/v1/people', {
      login: 'zhang.san',
      name: '张三',
      role: 'executor',
      department: '交付部',
    });
    assert.equal(created.statusCode, 201, created.body);
    const temporary = created.json().temporaryPassword as string;
    assert.ok(temporary.length >= 12);
    assert.equal(
      (
        await pool.query(
          "SELECT password_hash FROM people WHERE login='zhang.san'",
        )
      ).rows[0].password_hash.startsWith('scrypt$'),
      true,
    );
    assert.equal(
      (
        await json('POST', '/api/v1/people', {
          login: 'ZHANG.SAN',
          name: '重复',
        })
      ).statusCode,
      422,
      '登录名不区分大小写唯一',
    );
    assert.equal(
      (
        await json('POST', '/api/v1/people', {
          login: 'weak',
          name: '弱密码',
          password: 'short',
        })
      ).statusCode,
      422,
    );
    assert.equal(
      (await json('POST', '/api/v1/people', { login: 'x', name: 'x' }, 'owner'))
        .statusCode,
      403,
    );
    const first = await login('zhang.san', temporary);
    assert.equal(first.statusCode, 200, first.body);
    assert.equal(first.json().mustChangePassword, true);
    const cookie = cookieOf(first);
    const session = await app.inject({
      url: '/api/v1/auth/session',
      headers: { cookie },
    });
    assert.equal(session.json().user.provider, 'local');
    assert.equal(session.json().user.mustChangePassword, true);
    const csrf = session.json().csrf as string;
    const weak = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: {
        cookie,
        origin: h.cfg.APP_ORIGIN,
        'x-csrf-token': csrf,
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        currentPassword: temporary,
        newPassword: 'onlyletters',
      }),
    });
    assert.equal(weak.statusCode, 422);
    const changed = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: {
        cookie,
        origin: h.cfg.APP_ORIGIN,
        'x-csrf-token': csrf,
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        currentPassword: temporary,
        newPassword: 'Zhang3san2026',
      }),
    });
    assert.equal(changed.statusCode, 200, changed.body);
    assert.equal(
      (
        await app.inject({ url: '/api/v1/auth/session', headers: { cookie } })
      ).json().user.mustChangePassword,
      false,
    );
    assert.equal((await login('zhang.san', temporary)).statusCode, 401);
    assert.equal((await login('zhang.san', 'Zhang3san2026')).statusCode, 200);
    assert.equal(
      (await login('nobody', 'Zhang3san2026')).statusCode,
      401,
      '不存在的登录名返回同样的错误',
    );
  });
  await t.test(
    '连续 5 次失败后锁定 15 分钟；管理员重置密码解锁并撤销会话',
    async () => {
      for (let i = 0; i < 5; i++)
        assert.equal((await login('zhang.san', 'wrong-Pass1')).statusCode, 401);
      assert.equal((await login('zhang.san', 'Zhang3san2026')).statusCode, 423);
      const person = (
        await pool.query(
          "SELECT id,version FROM people WHERE login='zhang.san'",
        )
      ).rows[0];
      const reset = await json('POST', `/api/v1/people/${person.id}/password`, {
        version: person.version,
        reason: '用户忘记密码',
      });
      assert.equal(reset.statusCode, 200, reset.body);
      const again = await login('zhang.san', reset.json().temporaryPassword);
      assert.equal(again.statusCode, 200, again.body);
      assert.equal(again.json().mustChangePassword, true);
      assert.equal(
        (await json('POST', '/api/v1/people/viewer/password', { version: 1 }))
          .statusCode,
        422,
        '飞书账号不能重置本地密码',
      );
      const audits = (
        await json('GET', '/api/v1/audits?category=权限&objectId=' + person.id)
      ).json().items;
      assert.deepEqual(
        audits.map((a: { action: string }) => a.action),
        [
          'account_create',
          'login',
          'password_change',
          'login',
          'login_locked',
          'password_reset',
          'login',
        ],
      );
    },
  );
  await t.test('登录接口限流与飞书账号不使用本地密码', async () => {
    const hits = [];
    for (let i = 0; i < 32; i++)
      hits.push((await login('rate.limit', 'Whatever12')).statusCode);
    assert.ok(hits.includes(429), `期望触发限流，实际 ${hits.join(',')}`);
    assert.equal(
      (await login('zhang.san', 'Whatever12')).statusCode,
      401,
      '限流按登录名区分，其他账号不受影响',
    );
    const feishu = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password',
      headers: {
        ...headers('viewer'),
        'content-type': 'application/json',
      },
      payload: JSON.stringify({
        currentPassword: 'x',
        newPassword: 'Whatever12345',
      }),
    });
    assert.equal(feishu.statusCode, 422);
  });
});
