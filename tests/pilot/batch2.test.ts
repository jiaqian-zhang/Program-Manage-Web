import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { harness, freePort } from './harness.ts';
import { scan } from '../../server/files.ts';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

void test('多人试用第二批：审计对比与导出、角色与成员、任务交付、检查模板与整改、资料移交与版本、财务字段与四卡', async (t) => {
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
      headers: {
        ...headers(user),
        ...extra,
        ...(payload === undefined
          ? {}
          : { 'content-type': 'application/json' }),
      },
      ...(payload === undefined ? {} : { payload: JSON.stringify(payload) }),
    });
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
  }).format(new Date());
  const day = (offset: number) =>
    new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000)
      .toISOString()
      .slice(0, 10);
  let projectId = '',
    milestoneId = '',
    typeId = '',
    customerId = '';
  await t.test('业务类型编码唯一、模板引用约束、KPI 汇总', async () => {
    const type = await request('POST', '/api/v1/records/configuration', {
      data: {
        name: '出海交付',
        code: 'BT-EXPORT',
        category: '业务类型',
        enabled: true,
        sort: 10,
        checks: [
          { name: '独立站可访问', standard: 'HTTPS 与首页 3 秒内打开' },
          { name: '广告账户开通', standard: '账户状态正常且已充值' },
        ],
      },
    });
    assert.equal(type.statusCode, 201, type.body);
    typeId = type.json().id;
    assert.equal(
      (
        await request('POST', '/api/v1/records/configuration', {
          data: {
            name: '重复编码',
            code: 'BT-EXPORT',
            category: '业务类型',
            enabled: true,
          },
        })
      ).statusCode,
      422,
    );
    const template = await request('POST', '/api/v1/records/configuration', {
      data: {
        name: '出海模板',
        category: '项目模板',
        enabled: true,
        businessType: '出海交付',
        nodes: [
          {
            name: '启动',
            duration: 3,
            weight: 40,
            deliverable: '启动会纪要',
            responsibility: '客户',
            acceptanceCriteria: '客户确认范围',
          },
          { name: '交付', duration: 5, weight: 60, deliverable: '验收报告' },
        ],
      },
    });
    assert.equal(template.statusCode, 201, template.body);
    assert.equal(
      (
        await request('PUT', `/api/v1/records/configuration/${typeId}`, {
          version: 1,
          data: {
            name: '出海交付',
            code: 'BT-EXPORT',
            category: '业务类型',
            enabled: false,
          },
        })
      ).statusCode,
      422,
      '被启用模板引用的业务类型不能停用',
    );
    assert.equal(
      (
        await request('POST', '/api/v1/records/configuration', {
          data: {
            name: '孤儿模板',
            category: '项目模板',
            enabled: true,
            businessType: '不存在的类型',
          },
        })
      ).statusCode,
      422,
    );
    const filtered = await request(
      'GET',
      '/api/v1/records/configuration?category=业务类型&enabled=true',
    );
    assert.equal(filtered.json().items.length, 1);
    const summary = await request('GET', '/api/v1/configuration/summary');
    assert.equal(summary.statusCode, 200, summary.body);
    const row = summary
      .json()
      .items.find((i: { category: string }) => i.category === '业务类型');
    assert.equal(row.total, 1);
    assert.equal(row.linked, 1);
    assert.equal(row.created_this_month, 1);
  });
  await t.test('新项目按业务类型生成检查项，模板节点写入验收标准', async () => {
    const created = await request('POST', '/api/v1/records/projects', {
      data: {
        name: '第二批集成项目',
        nature: '内部项目',
        businessType: 'BT-EXPORT',
        managerId: 'admin',
        start: day(0),
        due: day(30),
        currency: 'CNY',
        templateId: (
          await request(
            'GET',
            '/api/v1/records/configuration?category=项目模板',
          )
        ).json().items[0].id,
      },
    });
    assert.equal(created.statusCode, 201, created.body);
    projectId = created.json().id;
    const checks = (
      await request('GET', `/api/v1/records/quality?projectId=${projectId}`)
    ).json().items;
    assert.deepEqual(
      checks.map((c: { data: { name: string } }) => c.data.name).sort(),
      ['广告账户开通', '独立站可访问'],
    );
    const stages = (
      await request('GET', `/api/v1/records/milestones?projectId=${projectId}`)
    ).json().items;
    assert.equal(stages.length, 2);
    const kickoff = stages.find(
      (m: { data: { name: string } }) => m.data.name === '启动',
    );
    milestoneId = kickoff.id;
    assert.equal(kickoff.data.acceptanceCriteria, '客户确认范围');
    assert.equal(kickoff.data.clientAcceptance, true);
    assert.equal(
      (await request('GET', `/api/v1/audits?projectId=${projectId}`))
        .json()
        .items.filter(
          (a: { action: string }) => a.action === 'template_quality',
        ).length,
      2,
    );
  });
  await t.test('异常检查项一键生成整改任务并保留关联；正常项拒绝', async () => {
    const checks = (
      await request('GET', `/api/v1/records/quality?projectId=${projectId}`)
    ).json().items;
    const check = checks.find(
      (c: { data: { name: string } }) => c.data.name === '独立站可访问',
    );
    assert.equal(
      (
        await request(
          'POST',
          `/api/v1/records/quality/${check.id}/remediation`,
          { version: check.version, milestoneId },
        )
      ).statusCode,
      422,
      '待验证的检查项不能生成整改任务',
    );
    const failed = await request('PUT', `/api/v1/records/quality/${check.id}`, {
      version: check.version,
      data: {
        ...check.data,
        result: '不通过',
        actualValue: '首页 8 秒',
        evidence: '截图见附件',
      },
    });
    assert.equal(failed.statusCode, 200, failed.body);
    const remediation = await request(
      'POST',
      `/api/v1/records/quality/${check.id}/remediation`,
      { version: failed.json().version, milestoneId, reason: '性能不达标' },
    );
    assert.equal(remediation.statusCode, 201, remediation.body);
    const task = remediation.json().task;
    assert.equal(task.data.title, '整改：独立站可访问');
    assert.equal(remediation.json().quality.data.remediationTaskId, task.id);
    assert.equal(
      (
        await request(
          'POST',
          `/api/v1/records/quality/${check.id}/remediation`,
          { version: remediation.json().quality.version, milestoneId },
        )
      ).statusCode,
      422,
      '不能重复生成',
    );
  });
  await t.test('本人任务跨项目筛选、必交资料未关联时禁止完成', async () => {
    await request('PUT', `/api/v1/projects/${projectId}/members`, {
      personId: 'executor',
      role: '执行人',
    });
    const created = await request('POST', '/api/v1/records/tasks', {
      projectId,
      data: {
        title: '必交资料任务',
        milestoneId,
        ownerId: 'executor',
        start: day(0),
        due: day(5),
        effort: 2,
        status: '进行中',
        responsibility: '内部',
        deliverableRequirement: '必须提交',
      },
    });
    assert.equal(created.statusCode, 201, created.body);
    const taskId = created.json().id;
    const mine = await request(
      'GET',
      '/api/v1/records/tasks?mine=1&statuses=进行中',
      undefined,
      'executor',
    );
    assert.equal(mine.statusCode, 200, mine.body);
    assert.deepEqual(
      mine.json().items.map((i: { id: string }) => i.id),
      [taskId],
    );
    assert.equal(mine.json().items[0].projectName, '第二批集成项目');
    assert.equal(mine.json().items[0].documentCount, 0);
    assert.equal(
      (await request('GET', '/api/v1/records/tasks?mine=1', undefined, 'admin'))
        .json()
        .items.some((i: { id: string }) => i.id === taskId),
      false,
      'mine 只返回本人负责或协作的任务',
    );
    const done = await request(
      'PUT',
      `/api/v1/records/tasks/${taskId}`,
      { version: 1, data: { ...created.json().data, status: '已完成' } },
      'executor',
    );
    assert.equal(done.statusCode, 422);
    assert.equal(done.json().code, 'DELIVERABLE_REQUIRED');
    const doc = await request('POST', '/api/v1/records/documents', {
      projectId,
      data: {
        title: '任务交付物',
        category: '交付资料',
        associationType: '任务',
        associationId: taskId,
        githubUrl: 'https://github.com/example/repo/releases/tag/v1',
        accessScope: '项目成员',
        status: '已确认',
      },
    });
    assert.equal(doc.statusCode, 201, doc.body);
    const finished = await request(
      'PUT',
      `/api/v1/records/tasks/${taskId}`,
      { version: 1, data: { ...created.json().data, status: '已完成' } },
      'executor',
    );
    assert.equal(finished.statusCode, 200, finished.body);
    assert.ok(finished.json().data.actualCompletedAt);
    assert.equal(
      (
        await request(
          'GET',
          `/api/v1/records/tasks?projectId=${projectId}&statuses=已完成`,
        )
      ).json().items[0].documentCount,
      1,
    );
  });
  await t.test(
    '审计带前后值、原因、来源与角色；筛选、受限资料与财务脱敏；CSV 导出',
    async () => {
      const project = (
        await request('GET', `/api/v1/records/projects/${projectId}`)
      ).json();
      const renamed = await request(
        'PUT',
        `/api/v1/records/projects/${projectId}`,
        {
          version: project.version,
          data: { ...project.data, name: '第二批集成项目（更名）' },
          reason: '客户要求更名',
        },
      );
      assert.equal(renamed.statusCode, 200, renamed.body);
      const audits = await request(
        'GET',
        `/api/v1/audits?projectId=${projectId}&action=update&objectId=${projectId}`,
      );
      assert.equal(audits.statusCode, 200, audits.body);
      const row = audits.json().items.at(-1);
      assert.equal(row.reason, '客户要求更名');
      assert.equal(row.actor_role, 'super_admin');
      assert.equal(row.actor_name, '测试admin');
      assert.equal(row.category, '项目');
      assert.equal(row.source, `PUT /api/v1/records/projects/${projectId}`);
      assert.equal(row.before_data.name, '第二批集成项目');
      assert.equal(row.after_data.name, '第二批集成项目（更名）');
      assert.equal(
        (await request('GET', '/api/v1/audits?category=配置'))
          .json()
          .items.every((a: { category: string }) => a.category === '配置'),
        true,
      );
      assert.equal(
        (await request('GET', `/api/v1/audits?from=${day(1)}`)).json().items
          .length,
        0,
        '按上海日期过滤',
      );
      await request('POST', '/api/v1/records/documents', {
        projectId,
        data: {
          title: '仅负责人可见',
          category: '客户资料',
          associationType: '项目',
          githubUrl: 'https://github.com/example/private',
          accessScope: '项目负责人',
          status: '已确认',
        },
      });
      const executorView = await request(
        'GET',
        `/api/v1/audits?projectId=${projectId}`,
        undefined,
        'executor',
      );
      assert.equal(executorView.statusCode, 200, executorView.body);
      const restricted = executorView
        .json()
        .items.filter((a: { restricted?: boolean }) => a.restricted);
      assert.ok(restricted.length >= 1, '受限资料对执行人隐藏内容');
      assert.ok(
        executorView
          .json()
          .items.every(
            (a: {
              before_data?: { contractAmount?: string } | null;
              after_data?: { contractAmount?: string } | null;
            }) =>
              a.before_data?.contractAmount === undefined &&
              a.after_data?.contractAmount === undefined,
          ),
        '无财务权限看不到合同金额',
      );
      const csv = await request(
        'GET',
        `/api/v1/audits/export?projectId=${projectId}&action=update`,
      );
      assert.equal(csv.statusCode, 200);
      assert.match(csv.headers['content-type'] as string, /text\/csv/);
      assert.ok(csv.body.startsWith('﻿'));
      assert.match(csv.body, /客户要求更名/);
      assert.equal(
        (
          await pool.query(
            "SELECT count(*)::int AS n FROM audits WHERE action='audit_export'",
          )
        ).rows[0].n,
        1,
      );
    },
  );
  await t.test('自定义角色删除保护；成员角色版本冲突与移除', async () => {
    const role = await request('PUT', '/api/v1/roles/custom_reviewer', {
      name: '复核员',
      permissions: ['view_all_projects'],
      version: 0,
    });
    assert.equal(role.statusCode, 200, role.body);
    assert.equal(
      (await request('DELETE', '/api/v1/roles/pmo', { version: 1 })).statusCode,
      422,
      '内置角色不可删除',
    );
    const viewer = (
      await pool.query("SELECT version FROM people WHERE id='viewer'")
    ).rows[0];
    assert.equal(
      (
        await request('PUT', '/api/v1/people/viewer', {
          version: viewer.version,
          role: 'custom_reviewer',
          approvalStatus: 'approved',
          localDisabled: false,
          grants: [],
          revokes: [],
          reason: '临时复核',
        })
      ).statusCode,
      200,
    );
    const inUse = await request('DELETE', '/api/v1/roles/custom_reviewer', {
      version: role.json().version,
    });
    assert.equal(inUse.statusCode, 422);
    assert.equal(inUse.json().code, 'ROLE_IN_USE');
    assert.equal(
      (await request('GET', '/api/v1/roles'))
        .json()
        .items.find((r: { key: string }) => r.key === 'custom_reviewer')
        .members,
      1,
    );
    const viewer2 = (
      await pool.query("SELECT version FROM people WHERE id='viewer'")
    ).rows[0];
    await request('PUT', '/api/v1/people/viewer', {
      version: viewer2.version,
      role: 'readonly',
      approvalStatus: 'approved',
      localDisabled: false,
      grants: [],
      revokes: [],
    });
    assert.equal(
      (
        await request('DELETE', '/api/v1/roles/custom_reviewer', {
          version: role.json().version,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await pool.query(
          "SELECT count(*)::int AS n FROM audits WHERE action='role_delete' AND category='权限'",
        )
      ).rows[0].n,
      1,
    );
    await request('PUT', `/api/v1/projects/${projectId}/members`, {
      personId: 'viewer',
      role: '只读成员',
    });
    const members = (
      await request('GET', `/api/v1/projects/${projectId}/members`)
    ).json().items;
    const viewerMember = members.find(
      (m: { person_id: string }) => m.person_id === 'viewer',
    );
    assert.equal(viewerMember.version, 1);
    assert.equal(
      (
        await request('PUT', `/api/v1/projects/${projectId}/members`, {
          personId: 'viewer',
          role: '执行人',
          version: 99,
        })
      ).statusCode,
      409,
    );
    const promoted = await request(
      'PUT',
      `/api/v1/projects/${projectId}/members`,
      { personId: 'viewer', role: '执行人', version: 1 },
    );
    assert.equal(promoted.statusCode, 200, promoted.body);
    assert.equal(promoted.json().version, 2);
    const openTask = await request('POST', '/api/v1/records/tasks', {
      projectId,
      data: {
        title: '执行人未完成任务',
        milestoneId,
        ownerId: 'executor',
        start: day(0),
        due: day(3),
        effort: 1,
        status: '进行中',
        responsibility: '内部',
      },
    });
    assert.equal(openTask.statusCode, 201, openTask.body);
    const blocked = await request(
      'DELETE',
      `/api/v1/projects/${projectId}/members/executor`,
      { version: 1 },
    );
    assert.equal(blocked.statusCode, 422, '仍负责未完成任务的成员不能移除');
    assert.equal(blocked.json().code, 'MEMBER_IN_USE');
    const open = (
      await request(
        'GET',
        `/api/v1/records/tasks?projectId=${projectId}&ownerId=executor`,
      )
    ).json().items;
    for (const task of open)
      if (task.data.status !== '已完成')
        assert.equal(
          (
            await request('PUT', `/api/v1/records/tasks/${task.id}`, {
              version: task.version,
              data: { ...task.data, ownerId: 'admin' },
              reason: '移交任务后移除成员',
            })
          ).statusCode,
          200,
        );
    assert.equal(
      (
        await request(
          'DELETE',
          `/api/v1/projects/${projectId}/members/executor`,
          { version: 1 },
        )
      ).statusCode,
      200,
      '移交未完成任务后可以移除',
    );
    assert.equal(
      (
        await request('DELETE', `/api/v1/projects/${projectId}/members/admin`, {
          version: 1,
        })
      ).statusCode,
      422,
      '最后一位项目负责人不能移除',
    );
  });
  await t.test('资料移交固定版本、版本历史与安全预览', async () => {
    const other = await request('POST', '/api/v1/records/projects', {
      data: {
        name: '已签约项目',
        nature: '客户项目',
        client: '脱敏客户',
        businessType: '出海交付',
        managerId: 'admin',
        start: day(0),
        due: day(60),
        currency: 'USD',
        contractAmount: '1000.00',
        contractSignedAt: day(-1),
        firstPaymentAt: day(0),
      },
    });
    assert.equal(other.statusCode, 201, other.body);
    customerId = other.json().id;
    const boundary = 'transfer-boundary-1',
      body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="proposal.txt"\r\nContent-Type: text/plain\r\n\r\nproposal v1\r\n--${boundary}--\r\n`;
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
    const fileId = upload.json().id;
    assert.equal(
      (await request('GET', `/api/v1/files/${fileId}/preview`)).statusCode,
      409,
      '未扫描通过不能预览',
    );
    await pool.query("UPDATE files SET state='available' WHERE id=$1", [
      fileId,
    ]);
    const doc = await request('POST', '/api/v1/records/documents', {
      projectId,
      data: {
        title: '商机方案',
        category: '商机评估',
        associationType: '项目',
        fileId,
        accessScope: '项目成员',
        status: '已确认',
      },
    });
    assert.equal(doc.statusCode, 201, doc.body);
    const preview = await request('GET', `/api/v1/files/${fileId}/preview`);
    assert.equal(preview.statusCode, 200);
    assert.match(preview.headers['content-disposition'] as string, /^inline/);
    assert.match(
      preview.headers['content-security-policy'] as string,
      /sandbox/,
    );
    assert.equal(preview.body, 'proposal v1');
    const transferred = await request(
      'POST',
      `/api/v1/records/documents/${doc.json().id}/transfer`,
      { version: 1, targetProjectId: customerId, reason: '商机已签约' },
    );
    assert.equal(transferred.statusCode, 201, transferred.body);
    assert.equal(transferred.json().projectId, customerId);
    assert.equal(transferred.json().data.sourceDocumentId, doc.json().id);
    assert.equal(transferred.json().data.snapshotVersion, 1);
    assert.equal(transferred.json().data.fileId, fileId);
    assert.equal(
      (
        await request(
          'POST',
          `/api/v1/records/documents/${doc.json().id}/transfer`,
          { version: 1, targetProjectId: customerId },
        )
      ).statusCode,
      422,
      '不能重复移交',
    );
    const edited = await request(
      'PUT',
      `/api/v1/records/documents/${doc.json().id}`,
      {
        version: 1,
        data: { ...doc.json().data, title: '商机方案 v2' },
        reason: '更新标题',
      },
    );
    assert.equal(edited.statusCode, 200, edited.body);
    assert.equal(
      (
        await request(
          'GET',
          `/api/v1/records/documents/${transferred.json().id}`,
        )
      ).json().data.title,
      '商机方案',
      '移交副本不随源资料变化',
    );
    const versions = await request(
      'GET',
      `/api/v1/records/documents/${doc.json().id}/versions`,
    );
    assert.equal(versions.statusCode, 200, versions.body);
    assert.deepEqual(
      versions.json().versions.map((v: { action: string }) => v.action),
      ['create', 'document_transfer', 'update'],
    );
    assert.equal(versions.json().versions[2].reason, '更新标题');
    const copyEdit = await request(
      'PUT',
      `/api/v1/records/documents/${transferred.json().id}`,
      {
        version: 1,
        data: {
          ...doc.json().data,
          title: '尝试改写来源',
          sourceDocumentId: 'forged',
        },
      },
    );
    assert.equal(
      copyEdit.statusCode,
      200,
      '编辑移交副本时，来源字段由服务端保留',
    );
    assert.equal(copyEdit.json().data.sourceDocumentId, doc.json().id);
    assert.equal(copyEdit.json().data.title, '尝试改写来源');
    const targetDownload = await request(
      'GET',
      `/api/v1/files/${fileId}/download`,
      undefined,
      'outsider',
    );
    assert.equal(targetDownload.statusCode, 403, '非成员仍不能下载');
    await request('PUT', `/api/v1/projects/${customerId}/members`, {
      personId: 'outsider',
      role: '只读成员',
    });
    const memberDownload = await request(
      'GET',
      `/api/v1/files/${fileId}/download`,
      undefined,
      'outsider',
    );
    assert.equal(
      memberDownload.statusCode,
      200,
      '目标项目成员可通过移交副本下载源项目文件',
    );
    assert.equal(memberDownload.body, 'proposal v1');
  });
  await t.test(
    '回款字段：触发条件、预计日调整原因、方式与凭证确认；项目四卡与组合经营视图',
    async () => {
      const plan = await request('POST', '/api/v1/records/receivables', {
        projectId: customerId,
        data: {
          name: '首付款',
          trigger: '合同签署后 7 日',
          plannedAmount: '400.00',
          due: day(-10),
          expectedDate: day(-20),
          ownerId: 'admin',
        },
      });
      assert.equal(plan.statusCode, 422, '预计日早于合同应收日必须填写原因');
      const first = await request('POST', '/api/v1/records/receivables', {
        projectId: customerId,
        data: {
          name: '首付款',
          trigger: '合同签署后 7 日',
          plannedAmount: '400.00',
          due: day(-10),
          expectedDate: day(-5),
          ownerId: 'admin',
        },
      });
      assert.equal(first.statusCode, 201, first.body);
      const second = await request('POST', '/api/v1/records/receivables', {
        projectId: customerId,
        data: {
          name: '尾款',
          trigger: '验收通过',
          plannedAmount: '600.00',
          due: day(40),
          expectedDate: day(3),
          adjustmentReason: '客户承诺提前支付',
          ownerId: 'admin',
        },
      });
      assert.equal(second.statusCode, 201, second.body);
      const unconfirmed = await request(
        'POST',
        '/api/v1/payments',
        {
          projectId: customerId,
          receivableId: first.json().id,
          amount: '100.00',
          receivedAt: day(0),
          referenceNo: 'batch2-001',
          method: '支票',
          confirmed: false,
        },
        'admin',
        { 'idempotency-key': 'batch2-payment-unconfirmed' },
      );
      assert.equal(unconfirmed.statusCode, 422, '未勾选凭证核对不能登记');
      const paid = await request(
        'POST',
        '/api/v1/payments',
        {
          projectId: customerId,
          receivableId: first.json().id,
          amount: '100.00',
          receivedAt: day(0),
          referenceNo: 'batch2-001',
          method: '支票',
          confirmed: true,
        },
        'admin',
        { 'idempotency-key': 'batch2-payment-first' },
      );
      assert.equal(paid.statusCode, 200, paid.body);
      assert.equal(paid.json().method, '支票');
      const finance = await request(
        'GET',
        `/api/v1/projects/${customerId}/finance?date=${day(0)}`,
      );
      assert.equal(finance.statusCode, 200, finance.body);
      const f = finance.json();
      assert.equal(f.contractAmount, '1000.00');
      assert.equal(f.collected, '100.00');
      assert.equal(f.overdueAmount, '300.00');
      assert.equal(f.overdueCount, 1);
      assert.equal(f.nextPlan.name, '首付款');
      const portfolio = await request('GET', '/api/v1/portfolio');
      assert.equal(portfolio.statusCode, 200, portfolio.body);
      const usd = portfolio
        .json()
        .finance.find((x: { currency: string }) => x.currency === 'USD');
      assert.equal(usd.contract, '1000.00');
      assert.equal(usd.received, '100.00');
      assert.equal(usd.overdue, '300.00');
      assert.equal(usd.projects, 1);
      assert.equal(
        portfolio
          .json()
          .finance.some((x: { currency: string }) => x.currency === 'CNY'),
        false,
        '内部项目不计入经营视图',
      );
      assert.equal(
        (
          await request('GET', '/api/v1/portfolio', undefined, 'outsider')
        ).json().finance.length,
        0,
        '无财务权限不返回经营数据',
      );
      const internal = await request(
        'GET',
        `/api/v1/projects/${projectId}/finance`,
      );
      assert.equal(internal.json().customer, false);
      const customer = (
        await request('GET', `/api/v1/records/projects/${customerId}`)
      ).json();
      const noReason = await request(
        'PUT',
        `/api/v1/records/projects/${customerId}`,
        {
          version: customer.version,
          data: { ...customer.data, contractAmount: '1200.00' },
        },
      );
      assert.equal(noReason.statusCode, 422);
      assert.equal(noReason.json().code, 'REASON_REQUIRED');
      const raised = await request(
        'PUT',
        `/api/v1/records/projects/${customerId}`,
        {
          version: customer.version,
          data: { ...customer.data, contractAmount: '1200.00' },
          reason: '补充签署增补协议',
        },
      );
      assert.equal(raised.statusCode, 200, raised.body);
      const contractAudit = (
        await request(
          'GET',
          `/api/v1/audits?objectId=${customerId}&action=update`,
        )
      )
        .json()
        .items.at(-1);
      assert.equal(contractAudit.reason, '补充签署增补协议');
      assert.equal(contractAudit.before_data.contractAmount, '1000.00');
      assert.equal(contractAudit.after_data.contractAmount, '1200.00');
    },
  );
  await t.test('多项目甘特时间窗口与资源投入明细', async () => {
    const timeline = await request(
      'GET',
      `/api/v1/portfolio/timeline?from=${day(-5)}&to=${day(20)}`,
    );
    assert.equal(timeline.statusCode, 200, timeline.body);
    const items = timeline.json().items;
    assert.ok(items.some((i: { id: string }) => i.id === projectId));
    assert.equal(
      items.find((i: { id: string }) => i.id === projectId).milestones.length,
      2,
    );
    assert.equal(
      (
        await request(
          'GET',
          `/api/v1/portfolio/timeline?from=${day(100)}&to=${day(120)}`,
        )
      ).json().items.length,
      0,
    );
    const denied = await request(
      'GET',
      '/api/v1/resources',
      undefined,
      'outsider',
    );
    assert.equal(denied.statusCode, 403);
    await request('POST', '/api/v1/records/tasks', {
      projectId,
      data: {
        title: '投入任务',
        milestoneId,
        ownerId: 'admin',
        start: day(0),
        due: day(4),
        effort: 3,
        status: '进行中',
        responsibility: '内部',
      },
    });
    const resources = await request(
      'GET',
      `/api/v1/resources?from=${day(0)}&to=${day(7)}`,
    );
    assert.equal(resources.statusCode, 200, resources.body);
    const admin = resources
      .json()
      .items.find((i: { personId: string }) => i.personId === 'admin');
    assert.ok(admin.totalEffort >= 3);
    assert.equal(resources.json().conflictAnalysis, 'deferred');
  });
  await t.test('ClamAV INSTREAM 协议：通过、发现病毒与服务不可用', async () => {
    const results = ['stream: OK\0', 'stream: Eicar-Test-Signature FOUND\0'];
    const server = createServer((socket) => {
      const answer = results.shift() ?? 'stream: OK\0';
      socket.on('data', (chunk) => {
        if (chunk.includes(Buffer.alloc(4))) socket.end(answer);
      });
    });
    const port = await freePort();
    await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
    const sample = resolve(h.root, 'sample.bin');
    await writeFile(sample, 'x'.repeat(200 * 1024));
    const cfg = { ...h.cfg, CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: port };
    try {
      assert.equal(await scan(cfg, sample), 'available');
      assert.equal(await scan(cfg, sample), 'rejected');
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
    const closedPort = await freePort();
    await assert.rejects(() =>
      scan({ ...cfg, CLAMAV_PORT: closedPort }, sample),
    );
  });
});
