import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './harness.ts';

void test('多人试用第三批：人员资料与检索、授权关系、标准节点与字段选项约束、模板节点来源、资料筛选、编码检索', async (t) => {
  const h = await harness();
  t.after(h.close);
  const { app, pool, headers } = h;
  const request = async (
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
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
  }).format(new Date());
  const day = (offset: number) =>
    new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000)
      .toISOString()
      .slice(0, 10);
  const account = (id: string) =>
    pool
      .query('SELECT version FROM people WHERE id=$1', [id])
      .then((r) => r.rows[0].version as number);
  const base = {
    approvalStatus: 'approved',
    localDisabled: false,
    role: 'executor',
    grants: [],
    revokes: [],
  };
  await t.test('人员资料字段、企微绑定唯一、仅资料修改不撤销会话', async () => {
    const profile = await request('PUT', '/api/v1/people/executor', {
      ...base,
      version: await account('executor'),
      department: '交付部',
      title: '实施顾问',
      email: 'executor@example.com',
      wecomId: 'wx-executor',
    });
    assert.equal(profile.statusCode, 200, profile.body);
    assert.equal(profile.json().department, '交付部');
    assert.equal(profile.json().sessionsRevoked, false);
    assert.equal(
      (await request('GET', '/api/v1/auth/session', undefined, 'executor'))
        .statusCode,
      200,
      '仅修改资料时执行人的会话保持有效',
    );
    assert.equal(
      (
        await request('PUT', '/api/v1/people/executor', {
          ...base,
          version: await account('executor'),
          email: 'not-an-email',
        })
      ).statusCode,
      422,
    );
    const duplicate = await request('PUT', '/api/v1/people/viewer', {
      ...base,
      role: 'readonly',
      version: await account('viewer'),
      wecomId: 'wx-executor',
    });
    assert.equal(duplicate.statusCode, 422);
    assert.equal(duplicate.json().code, 'DUPLICATE_BINDING');
    const revoked = await request('PUT', '/api/v1/people/executor', {
      ...base,
      version: await account('executor'),
      department: '交付部',
      title: '实施顾问',
      email: 'executor@example.com',
      wecomId: 'wx-executor',
      grants: ['view_resources'],
    });
    assert.equal(revoked.statusCode, 200, revoked.body);
    assert.equal(revoked.json().sessionsRevoked, true);
    assert.equal(
      (await request('GET', '/api/v1/auth/session', undefined, 'executor'))
        .statusCode,
      401,
      '权限变化后会话撤销',
    );
    const audits = (
      await request('GET', '/api/v1/audits?category=权限&objectId=executor')
    ).json().items;
    assert.deepEqual(
      audits.map((a: { action: string }) => a.action),
      ['account_profile', 'account_update'],
    );
    assert.equal(audits[0].after_data.department, '交付部');
  });
  await t.test(
    '人员按姓名/邮箱、部门、角色、状态检索；授权关系查询',
    async () => {
      const byDepartment = await request(
        'GET',
        '/api/v1/people?department=交付',
      );
      assert.deepEqual(
        byDepartment.json().items.map((p: { id: string }) => p.id),
        ['executor'],
      );
      assert.equal(
        (await request('GET', '/api/v1/people?q=executor@example')).json().items
          .length,
        1,
      );
      assert.equal(
        (await request('GET', '/api/v1/people?status=pending')).json().items[0]
          .id,
        'pending',
      );
      assert.equal(
        (await request('GET', '/api/v1/people?role=super_admin')).json()
          .items[0].id,
        'admin',
      );
      assert.ok(
        (await request('GET', '/api/v1/people')).json().items[0].open_id,
        '返回飞书 open_id 供绑定状态展示',
      );
      const project = await request('POST', '/api/v1/records/projects', {
        data: {
          name: '授权关系项目',
          nature: '内部项目',
          businessType: '内部研发',
          managerId: 'admin',
          start: day(0),
          due: day(10),
          currency: 'CNY',
        },
      });
      assert.equal(project.statusCode, 201, project.body);
      await request('PUT', `/api/v1/projects/${project.json().id}/members`, {
        personId: 'executor',
        role: '执行人',
      });
      const memberships = await request(
        'GET',
        '/api/v1/people/executor/memberships',
      );
      assert.equal(memberships.statusCode, 200, memberships.body);
      assert.deepEqual(
        memberships
          .json()
          .items.map((m: { project_name: string; role: string }) => [
            m.project_name,
            m.role,
          ]),
        [['授权关系项目', '执行人']],
      );
      assert.equal(
        (
          await request(
            'GET',
            '/api/v1/people/executor/memberships',
            undefined,
            'viewer',
          )
        ).statusCode,
        403,
      );
    },
  );
  await t.test(
    '标准节点字段、模板引用约束与节点来源；字段选项引用保护；编码检索',
    async () => {
      const node = await request('POST', '/api/v1/records/configuration', {
        data: {
          name: '需求确认',
          code: 'SN-REQ',
          category: '标准节点',
          group: '前期',
          enabled: true,
          duration: 5,
          deliverable: '需求确认书',
          acceptanceCriteria: '客户签字',
          responsibility: '客户',
          skippable: false,
          applicableTo: '客户项目',
        },
      });
      assert.equal(node.statusCode, 201, node.body);
      const nodeId = node.json().id;
      const template = await request('POST', '/api/v1/records/configuration', {
        data: {
          name: '引用标准节点的模板',
          category: '项目模板',
          enabled: true,
          nodes: [
            {
              name: '需求确认',
              category: '前期',
              duration: 5,
              weight: 100,
              deliverable: '需求确认书',
              acceptanceCriteria: '客户签字',
              responsibility: '客户',
              documentCategory: '前期资料',
              sourceId: nodeId,
            },
          ],
        },
      });
      assert.equal(template.statusCode, 201, template.body);
      const disable = await request(
        'PUT',
        `/api/v1/records/configuration/${nodeId}`,
        {
          version: 1,
          data: { ...node.json().data, enabled: false },
        },
      );
      assert.equal(disable.statusCode, 422);
      assert.equal(disable.json().code, 'NODE_IN_USE');
      const remove = await request(
        'DELETE',
        `/api/v1/records/configuration/${nodeId}`,
        { version: 1 },
      );
      assert.equal(remove.statusCode, 422);
      assert.equal(remove.json().code, 'REFERENCED');
      assert.equal(
        (await request('GET', '/api/v1/records/configuration?q=SN-REQ')).json()
          .items[0].id,
        nodeId,
        '按编码检索',
      );
      const option = await request('POST', '/api/v1/records/configuration', {
        data: {
          name: '客户原因',
          category: '字段选项',
          group: 'blocker_category',
          enabled: true,
          sort: 1,
        },
      });
      assert.equal(option.statusCode, 201, option.body);
      const catalog = await request(
        'GET',
        '/api/v1/options',
        undefined,
        'viewer',
      );
      assert.equal(catalog.statusCode, 200, catalog.body);
      assert.deepEqual(catalog.json().options.blocker_category, ['客户原因']);
      assert.equal(
        (
          await request(
            'GET',
            '/api/v1/records/configuration?category=字段选项&group=blocker_category',
          )
        ).json().items.length,
        1,
      );
      const project = (
        await request('GET', '/api/v1/records/projects?q=授权关系项目')
      ).json().items[0];
      const milestone = await request('POST', '/api/v1/records/milestones', {
        projectId: project.id,
        data: {
          name: '阶段',
          ownerId: 'admin',
          approverId: 'admin',
          start: day(0),
          due: day(10),
          baselineDue: day(8),
          weight: 100,
          state: '进行中',
        },
      });
      assert.equal(milestone.statusCode, 201, milestone.body);
      const blocked = await request('POST', '/api/v1/records/tasks', {
        projectId: project.id,
        data: {
          title: '被客户阻塞',
          milestoneId: milestone.json().id,
          ownerId: 'admin',
          start: day(0),
          due: day(3),
          effort: 1,
          status: '阻塞',
          responsibility: '内部',
          blockerCategory: '客户原因',
          blockerReason: '等待客户资料',
        },
      });
      assert.equal(blocked.statusCode, 201, blocked.body);
      const optionRemove = await request(
        'DELETE',
        `/api/v1/records/configuration/${option.json().id}`,
        { version: 1 },
      );
      assert.equal(optionRemove.statusCode, 422, '被任务引用的选项不能删除');
      const optionDisable = await request(
        'PUT',
        `/api/v1/records/configuration/${option.json().id}`,
        { version: 1, data: { ...option.json().data, enabled: false } },
      );
      assert.equal(optionDisable.statusCode, 200, '被引用的选项可以停用');
      const timeline = await request(
        'GET',
        `/api/v1/portfolio/timeline?from=${day(-1)}&to=${day(20)}`,
      );
      const row = timeline
        .json()
        .items.find((i: { id: string }) => i.id === project.id);
      assert.equal(row.milestones[0].baseline_due, day(8));
      const documents = await request('POST', '/api/v1/records/documents', {
        projectId: project.id,
        data: {
          title: '重要正式交付物',
          category: '交付资料',
          associationType: '项目',
          githubUrl: 'https://github.com/example/deliverable',
          accessScope: '项目成员',
          status: '已确认',
          important: true,
          formalDeliverable: true,
        },
      });
      assert.equal(documents.statusCode, 201, documents.body);
      await request('POST', '/api/v1/records/documents', {
        projectId: project.id,
        data: {
          title: '普通资料',
          category: '前期资料',
          associationType: '项目',
          githubUrl: 'https://github.com/example/notes',
          accessScope: '项目成员',
          status: '草稿',
        },
      });
      assert.equal(
        (
          await request(
            'GET',
            `/api/v1/records/documents?projectId=${project.id}&important=true`,
          )
        ).json().items.length,
        1,
      );
      assert.equal(
        (
          await request(
            'GET',
            `/api/v1/records/documents?projectId=${project.id}&formal=true&category=交付资料`,
          )
        ).json().items[0].data.title,
        '重要正式交付物',
      );
    },
  );
});
