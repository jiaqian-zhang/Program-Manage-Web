import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { harness } from './harness.ts';
import {
  enqueueIdentityEvent,
  processIdentityEvent,
} from '../../server/identity-events.ts';
import { filePath } from '../../server/files.ts';

void test('真实 PostgreSQL：授权、并发、财务、文件状态与撤权', async (t) => {
  const h = await harness();
  t.after(h.close);
  const { app, pool, headers } = h;
  const request = async (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: unknown,
    user = 'admin',
    extra: Record<string, string> = {},
  ) =>
    app.inject({
      method,
      url,
      headers: { ...headers(user), ...extra },
      ...(payload === undefined
        ? {}
        : {
            payload: JSON.stringify(payload),
            headers: {
              ...headers(user),
              'content-type': 'application/json',
              ...extra,
            },
          }),
    });
  let projectId = '',
    milestoneId = '',
    taskId = '',
    planId = '';
  const project = {
    name: '集成测试项目',
    nature: '客户项目',
    client: '脱敏客户',
    businessType: '交付',
    managerId: 'admin',
    start: '2026-09-01',
    due: '2026-10-01',
    currency: 'CNY',
    contractAmount: '100.00',
    contractSignedAt: '2026-09-01',
    firstPaymentAt: '2026-09-01',
  };
  await t.test('未登录、待审批、CSRF、非法输入均拒绝', async () => {
    assert.equal(
      (await app.inject('/api/v1/records/projects')).statusCode,
      401,
    );
    assert.equal(
      (await request('GET', '/api/v1/records/projects', undefined, 'pending'))
        .statusCode,
      403,
    );
    assert.equal(
      (
        await request(
          'POST',
          '/api/v1/records/projects',
          { data: project },
          'admin',
          { 'x-csrf-token': 'bad' },
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await request('POST', '/api/v1/records/projects', {
          data: { ...project, due: '2026-01-01' },
        })
      ).statusCode,
      422,
    );
    assert.equal(
      (
        await request('POST', '/api/v1/records/projects', {
          data: { ...project, actorId: 'forged' },
        })
      ).statusCode,
      422,
    );
  });
  await t.test('项目共享、范围隔离与财务字段隐藏', async () => {
    const r = await request('POST', '/api/v1/records/projects', {
      data: project,
    });
    assert.equal(r.statusCode, 201, r.body);
    projectId = r.json().id;
    for (const [personId, role] of [
      ['viewer', '只读成员'],
      ['executor', '执行人'],
    ])
      assert.equal(
        (
          await request('PUT', `/api/v1/projects/${projectId}/members`, {
            personId,
            role,
          })
        ).statusCode,
        200,
      );
    const viewer = await request(
      'GET',
      `/api/v1/records/projects/${projectId}`,
      undefined,
      'viewer',
    );
    assert.equal(viewer.statusCode, 200);
    assert.equal(viewer.json().data.contractAmount, undefined);
    assert.equal(
      (
        await request(
          'GET',
          `/api/v1/records/projects/${projectId}`,
          undefined,
          'outsider',
        )
      ).statusCode,
      403,
    );
    assert.deepEqual(
      (
        await request('GET', '/api/v1/records/projects', undefined, 'outsider')
      ).json().items,
      [],
    );
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/projects/${projectId}`,
          { version: 1, data: project },
          'viewer',
        )
      ).statusCode,
      403,
    );
  });
  await t.test('同版本并发编辑只有一个提交成功，失败不会追加审计', async () => {
    const pair = await Promise.all(
      ['甲', '乙'].map((name) =>
        request('PUT', `/api/v1/records/projects/${projectId}`, {
          version: 1,
          data: { ...project, name },
        }),
      ),
    );
    assert.deepEqual(
      pair.map((r) => r.statusCode).sort((a, b) => a - b),
      [200, 409],
    );
    assert.equal(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM audits WHERE object_id=$1 AND action='update'",
          [projectId],
        )
      ).rows[0].n,
      1,
    );
  });
  await t.test('任务阻塞校验、关联限制、父子关系与删除资料上移', async () => {
    const m = await request('POST', '/api/v1/records/milestones', {
      projectId,
      data: {
        name: '阶段一',
        ownerId: 'admin',
        approverId: 'admin',
        start: '2026-09-01',
        due: '2026-10-01',
        baselineDue: '2026-10-01',
        weight: 100,
        state: '进行中',
      },
    });
    assert.equal(m.statusCode, 201, m.body);
    milestoneId = m.json().id;
    const data = {
      title: '父任务',
      milestoneId,
      ownerId: 'executor',
      start: '2026-09-01',
      due: '2026-09-20',
      effort: 1,
      status: '进行中',
      responsibility: '内部',
    };
    const task = await request('POST', '/api/v1/records/tasks', {
      projectId,
      data,
    });
    assert.equal(task.statusCode, 201, task.body);
    taskId = task.json().id;
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/tasks/${taskId}`,
          { version: 1, data: { ...data, status: '阻塞' } },
          'executor',
        )
      ).statusCode,
      422,
    );
    const child = await request('POST', '/api/v1/records/tasks', {
      projectId,
      data: { ...data, title: '子任务', parentTaskId: taskId },
    });
    assert.equal(child.statusCode, 201, child.body);
    assert.equal(
      (
        await request('PUT', `/api/v1/records/tasks/${taskId}`, {
          version: 1,
          data: { ...data, parentTaskId: child.json().id },
        })
      ).statusCode,
      422,
    );
    assert.equal(
      (
        await request('DELETE', `/api/v1/records/tasks/${taskId}`, {
          version: 1,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      (await request('GET', `/api/v1/records/tasks/${child.json().id}`)).json()
        .data.parentTaskId,
      '',
    );
  });
  await t.test('回款幂等、分币种精度、并发超收保护与冲销留痕', async () => {
    const plan = await request('POST', '/api/v1/records/receivables', {
      projectId,
      data: {
        name: '尾款',
        plannedAmount: '100.00',
        due: '2026-10-01',
        ownerId: 'admin',
      },
    });
    assert.equal(plan.statusCode, 201, plan.body);
    planId = plan.json().id;
    const data = {
        projectId,
        receivableId: planId,
        amount: '0.10',
        receivedAt: '2026-09-19',
        referenceNo: 'integration-001',
        confirmed: true,
      },
      key = { 'idempotency-key': 'test-payment-first' };
    const first = await request('POST', '/api/v1/payments', data, 'admin', key);
    assert.equal(first.statusCode, 200, first.body);
    const again = await request('POST', '/api/v1/payments', data, 'admin', key);
    assert.equal(again.json().id, first.json().id);
    assert.equal(
      (
        await request(
          'POST',
          '/api/v1/payments',
          { ...data, amount: '0.20' },
          'admin',
          key,
        )
      ).statusCode,
      409,
    );
    const concurrent = await Promise.all(
      ['a', 'b'].map((s) =>
        request(
          'POST',
          '/api/v1/payments',
          { ...data, amount: '99.90', referenceNo: s },
          'admin',
          { 'idempotency-key': `test-payment-large-${s}` },
        ),
      ),
    );
    assert.deepEqual(
      concurrent.map((r) => r.statusCode).sort((a, b) => a - b),
      [200, 422],
    );
    assert.equal(
      (
        await pool.query(
          'SELECT sum(amount)::text AS total FROM payments WHERE project_id=$1',
          [projectId],
        )
      ).rows[0].total,
      '100.00',
    );
    const reversed = await request(
      'POST',
      `/api/v1/payments/${first.json().id}/reverse`,
      { version: 1, reason: '测试冲销' },
      'admin',
      { 'idempotency-key': 'test-reverse-first' },
    );
    assert.equal(reversed.statusCode, 200, reversed.body);
    assert.ok(reversed.json().reversed_at);
    assert.equal(
      (
        await request(
          'GET',
          `/api/v1/payments?projectId=${projectId}`,
          undefined,
          'viewer',
        )
      ).statusCode,
      403,
    );
  });
  await t.test('实际文件字节进入隔离区，扫描前不可下载或交付', async () => {
    const boundary = 'test-boundary-58239',
      body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="evidence.txt"\r\nContent-Type: text/plain\r\n\r\nactual evidence bytes\r\n--${boundary}--\r\n`;
    const upload = await app.inject({
      method: 'POST',
      url: `/api/v1/projects/${projectId}/files`,
      headers: {
        ...headers(),
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: body,
    });
    assert.equal(upload.statusCode, 202, upload.body);
    const id = upload.json().id;
    assert.equal(
      await readFile(filePath(h.cfg, id), 'utf8'),
      'actual evidence bytes',
    );
    assert.equal(
      (await request('GET', `/api/v1/files/${id}/download`)).statusCode,
      409,
    );
    assert.equal(
      (await request('GET', `/api/v1/files/${id}`, undefined, 'outsider'))
        .statusCode,
      403,
    );
    const doc = {
      title: '验收证据',
      category: '交付资料',
      associationType: '项目',
      fileId: id,
      accessScope: '项目成员',
      status: '已确认',
    };
    assert.equal(
      (
        await request('POST', '/api/v1/records/documents', {
          projectId,
          data: doc,
        })
      ).statusCode,
      422,
    );
    // Test-only fixture for a scanner result; this does NOT prove real ClamAV integration.
    await pool.query("UPDATE files SET state='available' WHERE id=$1", [id]);
    assert.equal(
      (
        await request('POST', '/api/v1/records/documents', {
          projectId,
          data: doc,
        })
      ).statusCode,
      201,
    );
    const download = await request(
      'GET',
      `/api/v1/files/${id}/download`,
      undefined,
      'viewer',
    );
    assert.equal(download.statusCode, 200);
    assert.equal(download.body, 'actual evidence bytes');
  });
  await t.test('个人禁止优先、会话即时撤销、最后管理员保护', async () => {
    const admin = (
      await pool.query("SELECT version FROM people WHERE id='admin'")
    ).rows[0];
    assert.equal(
      (
        await request('PUT', '/api/v1/people/admin', {
          version: admin.version,
          role: 'readonly',
          approvalStatus: 'approved',
          localDisabled: false,
          grants: [],
          revokes: [],
        })
      ).statusCode,
      422,
    );
    await pool.query(
      "UPDATE people SET grants=ARRAY['manage_project_config'],revokes=ARRAY['view_project_config'] WHERE id='viewer'",
    );
    assert.equal(
      (
        await request(
          'GET',
          '/api/v1/records/configuration',
          undefined,
          'viewer',
        )
      ).statusCode,
      403,
    );
  });
  await t.test('全局只读不能写入；组合筛选与列表范围一致', async () => {
    await pool.query(
      "UPDATE people SET grants=ARRAY['view_all_projects'] WHERE id='outsider'",
    );
    const rows = (
      await request('GET', '/api/v1/records/projects', undefined, 'outsider')
    ).json().items;
    assert.equal(rows[0].canEdit, false);
    const current = (
      await request('GET', `/api/v1/records/projects/${projectId}`)
    ).json();
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/projects/${projectId}`,
          {
            version: current.version,
            data: { ...project, name: '不允许的修改' },
          },
          'outsider',
        )
      ).statusCode,
      403,
    );
    const query = '?nature=内部项目&businessType=不存在';
    assert.equal(
      (await request('GET', `/api/v1/records/projects${query}`)).json().items
        .length,
      0,
    );
    const portfolio = await request('GET', `/api/v1/portfolio${query}`);
    assert.equal(portfolio.statusCode, 200, portfolio.body);
    assert.equal(portfolio.json().projects, 0);
    assert.deepEqual(portfolio.json().finance, []);
  });
  await t.test('配置模板生成节点且历史快照不受后续修改影响', async () => {
    const config = {
      name: '试用模板',
      category: '项目模板',
      enabled: true,
      nodes: [{ name: '启动', duration: 2, weight: 100, deliverable: '计划' }],
    };
    const template = await request('POST', '/api/v1/records/configuration', {
      data: config,
    });
    assert.equal(template.statusCode, 201, template.body);
    assert.equal(
      (await request('GET', '/api/v1/records/configuration')).statusCode,
      200,
    );
    const created = await request('POST', '/api/v1/records/projects', {
      data: { ...project, name: '模板项目', templateId: template.json().id },
    });
    assert.equal(created.statusCode, 201, created.body);
    const stages = (
      await request(
        'GET',
        `/api/v1/records/milestones?projectId=${created.json().id}`,
      )
    ).json().items;
    assert.equal(stages.length, 1);
    assert.equal(stages[0].data.due, '2026-09-02');
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/configuration/${template.json().id}`,
          { version: 1, data: { ...config, name: '修改后的模板' } },
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await request('GET', `/api/v1/records/projects/${created.json().id}`)
      ).json().data.templateSnapshot.name,
      '试用模板',
    );
    assert.equal(
      (
        await request(
          'DELETE',
          `/api/v1/records/configuration/${template.json().id}`,
          { version: 2 },
        )
      ).statusCode,
      422,
    );
  });
  await t.test('交付验证复核受权控制，重新提交证据重置复核', async () => {
    const draft = {
      name: '检查项',
      standard: '必须符合约定',
      ownerId: 'executor',
      result: '待验证',
      evidenceType: '文字记录',
    };
    const created = await request('POST', '/api/v1/records/quality', {
      projectId,
      data: draft,
    });
    assert.equal(created.statusCode, 201, created.body);
    const id = created.json().id,
      submitted = {
        ...draft,
        result: '通过',
        actualValue: '检查完成',
        evidence: '检查记录',
      };
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/quality/${id}`,
          { version: 1, data: submitted },
          'executor',
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await request(
          'PUT',
          `/api/v1/records/quality/${id}`,
          { version: 2, data: { ...submitted, reviewStatus: '已确认通过' } },
          'executor',
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await request('PUT', `/api/v1/records/quality/${id}`, {
          version: 2,
          data: { ...submitted, reviewStatus: '已确认通过' },
        })
      ).statusCode,
      200,
    );
    const again = await request(
      'PUT',
      `/api/v1/records/quality/${id}`,
      {
        version: 3,
        data: {
          ...submitted,
          reviewStatus: '已确认通过',
          evidence: '新的检查记录',
        },
      },
      'executor',
    );
    assert.equal(again.statusCode, 200, again.body);
    assert.equal(again.json().data.reviewStatus, '待复核');
    assert.equal(again.json().data.reviewedBy, undefined);
  });
  await t.test('飞书事件持久化幂等、乱序保护和 60 秒内会话撤销', async () => {
    const start = Date.now(),
      event = {
        event_id: 'event-frozen-1',
        create_time: start,
        tenant_key: 'test-tenant',
        app_id: 'test-app',
        event_type: 'contact.user.updated_v3',
        object: { open_id: 'viewer', status: { is_frozen: true } },
      };
    await enqueueIdentityEvent(pool, h.cfg, event);
    await enqueueIdentityEvent(pool, h.cfg, event);
    await processIdentityEvent(pool);
    assert.equal(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM identity_events WHERE id='event-frozen-1'",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await request('GET', '/api/v1/records/projects', undefined, 'viewer'))
        .statusCode,
      401,
    );
    await enqueueIdentityEvent(pool, h.cfg, {
      ...event,
      event_id: 'old-active',
      create_time: start - 1,
      object: {
        open_id: 'viewer',
        status: { is_frozen: false, is_resigned: false, is_activated: true },
      },
    });
    await processIdentityEvent(pool);
    assert.equal(
      (await pool.query("SELECT provider_status FROM people WHERE id='viewer'"))
        .rows[0].provider_status,
      'frozen',
    );
    await enqueueIdentityEvent(pool, h.cfg, {
      ...event,
      event_id: 'same-time-active',
      object: {
        open_id: 'viewer',
        status: { is_frozen: false, is_resigned: false, is_activated: true },
      },
    });
    await processIdentityEvent(pool);
    assert.equal(
      (await pool.query("SELECT provider_status FROM people WHERE id='viewer'"))
        .rows[0].provider_status,
      'frozen',
    );
    assert.ok(Date.now() - start < 60000);
  });
});
