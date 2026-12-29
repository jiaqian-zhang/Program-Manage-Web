import { test, expect, type BrowserContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function login(context: BrowserContext, who = 'admin') {
  const sessions = JSON.parse(
    await readFile('work/pilot-e2e-sessions.json', 'utf8'),
  ) as Record<string, { token: string }>;
  await context.addCookies([
    {
      name: 'gsai_session',
      value: sessions[who].token,
      url: 'http://127.0.0.1:4175',
    },
  ]);
}

test('总览交付/经营切换、健康度、无权限者无新建入口、周报草稿下载', async ({
  page,
  context,
}) => {
  await login(context);
  await page.goto('/');
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('经营视图客户项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('客户项目');
  await page.getByLabel('客户', { exact: true }).fill('演示客户');
  await page.getByLabel('业务类型', { exact: true }).fill('交付');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  for (const label of ['开始日期', '合同签署日', '首付款到账日'])
    await page.getByLabel(label, { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-12-31');
  await page.getByLabel('合同金额').fill('500.00');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByLabel('健康度', { exact: true }).selectOption('预警');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '经营视图客户项目' }),
  ).toBeVisible();
  const health = page.getByLabel('健康度分布');
  await expect(health).toContainText('预警 1');
  await page.getByRole('button', { name: '经营', exact: true }).click();
  await expect(page.getByText('签约合同金额 500.00')).toBeVisible();
  await expect(page.getByText(/CNY · \d+ 个客户项目/)).toBeVisible();
  await page.getByRole('button', { name: '交付', exact: true }).click();
  await expect(page.getByText('进度偏差（%）')).toBeVisible();
  await page
    .locator('article')
    .filter({
      has: page.getByRole('heading', { name: '经营视图客户项目', exact: true }),
    })
    .getByRole('button', { name: '打开项目' })
    .click();
  await page.getByRole('button', { name: '周报草稿', exact: true }).click();
  await expect(page.getByText(/周报草稿$/).first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载草稿' }).click();
  expect((await download).suggestedFilename()).toMatch(/^周报草稿-.*\.txt$/);
  await context.clearCookies();
  await login(context, 'viewer');
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: '项目总览', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '新建', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: '资源投入' })).toHaveCount(0);
});

test('资料上传经真实扫描队列后关联并下载、拖拽区、分类与重要筛选、我的任务页内上传后完成必交任务', async ({
  page,
  context,
}) => {
  await login(context);
  await page.goto('/');
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('资料流程项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('内部项目');
  await page.getByLabel('业务类型', { exact: true }).fill('内部研发');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-12-31');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await page
    .locator('article')
    .filter({
      has: page.getByRole('heading', { name: '资料流程项目', exact: true }),
    })
    .getByRole('button', { name: '打开项目' })
    .click();
  await page.getByRole('button', { name: '资料库', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('标题', { exact: true }).fill('扫描后的交付物');
  await page.getByLabel('分类', { exact: true }).fill('交付资料');
  await page.getByLabel('重要资料', { exact: true }).check();
  await expect(page.getByText('将文件拖到此处')).toBeVisible();
  await page.getByLabel('上传文件').setInputFiles({
    name: 'deliverable.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('scanned deliverable bytes'),
  });
  await expect(page.getByText('扫描通过，可关联')).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole('button', { name: '使用此文件', exact: true }).click();
  await page.getByLabel('状态', { exact: true }).selectOption('已确认');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const doc = page.locator('article').filter({
    has: page.getByRole('heading', { name: '扫描后的交付物', exact: true }),
  });
  await expect(doc).toBeVisible();
  const href = await doc
    .getByRole('link', { name: '下载文件' })
    .getAttribute('href');
  const downloaded = await page.request.get(href ?? '');
  expect(downloaded.status()).toBe(200);
  expect(await downloaded.text()).toBe('scanned deliverable bytes');
  const preview = await page.request.get(
    href!.replace('/download', '/preview'),
  );
  expect(preview.headers()['content-disposition']).toMatch(/^inline/);
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('标题', { exact: true }).fill('普通链接资料');
  await page.getByLabel('分类', { exact: true }).fill('前期资料');
  await page
    .getByLabel('GitHub 代码链接', { exact: true })
    .fill('https://github.com/example/notes');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '普通链接资料', exact: true }),
  ).toBeVisible();
  await page.getByLabel('仅重要资料').check();
  await expect(
    page.getByRole('heading', { name: '普通链接资料', exact: true }),
  ).toHaveCount(0);
  await expect(doc).toBeVisible();
  await page.getByLabel('仅重要资料').uncheck();
  await page.getByLabel('资料分类').fill('前期资料');
  await expect(
    page.getByRole('heading', { name: '普通链接资料', exact: true }),
  ).toBeVisible();
  await expect(doc).toHaveCount(0);
  await page.getByRole('button', { name: '里程碑', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('交付阶段');
  await page.getByLabel('执行人', { exact: true }).selectOption('admin');
  await page.getByLabel('验收人', { exact: true }).selectOption('admin');
  for (const label of ['开始日期', '结束／到期日期', '原计划到期日'])
    await page.getByLabel(label, { exact: true }).fill('2026-12-31');
  await page.getByLabel('权重（%）', { exact: true }).fill('100');
  await page.getByLabel('状态', { exact: true }).selectOption('进行中');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await page.getByRole('button', { name: '任务', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('标题', { exact: true }).fill('必交资料任务');
  await page.getByLabel('里程碑', { exact: true }).selectOption({
    label: '交付阶段',
  });
  await page.getByLabel('执行人', { exact: true }).selectOption('admin');
  await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-12-31');
  await page.getByLabel('净投入（天）', { exact: true }).fill('1');
  await page.getByLabel('状态', { exact: true }).selectOption('进行中');
  await page
    .getByLabel('资料提交要求', { exact: true })
    .selectOption('必须提交');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByText(/必须提交交付资料：尚未关联资料/)).toBeVisible();
  await page.getByRole('button', { name: '我的任务', exact: true }).click();
  const task = page.locator('article').filter({
    has: page.getByRole('heading', { name: '必交资料任务', exact: true }),
  });
  await task.getByRole('button', { name: '更新状态' }).click();
  await task.getByLabel('状态').selectOption('已完成');
  await task.getByRole('button', { name: '保存状态' }).click();
  await expect(task.getByRole('alert')).toContainText('必须提交交付资料');
  await task.getByRole('button', { name: '取消' }).click();
  await task.getByRole('button', { name: '上传资料' }).click();
  await task.getByLabel('上传文件').setInputFiles({
    name: 'result.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('task result'),
  });
  await expect(task.getByText('扫描通过，可关联')).toBeVisible({
    timeout: 15000,
  });
  await task.getByRole('button', { name: '关联到此任务' }).click();
  await expect(task.getByText(/必须提交交付资料：尚未关联/)).toHaveCount(0);
  await task.getByRole('button', { name: '更新状态' }).click();
  await task.getByLabel('状态').selectOption('已完成');
  await task.getByRole('button', { name: '保存状态' }).click();
  await expect(task.getByText(/· 已完成/)).toBeVisible();
});

test('人员资料与检索、授权关系；标准里程碑加入模板并排序、复制模板、引用约束提示', async ({
  page,
  context,
}) => {
  await login(context);
  await page.goto('/');
  await page.getByRole('button', { name: '人员审批', exact: true }).click();
  const executor = page
    .locator('strong')
    .filter({ hasText: /^测试executor$/ })
    .locator('../..');
  await executor.getByRole('button', { name: '编辑权限' }).click();
  const form = page.locator('form');
  await form.getByLabel('部门', { exact: true }).fill('交付部');
  await form.getByLabel('职位', { exact: true }).fill('实施顾问');
  await form.getByLabel('邮箱', { exact: true }).fill('executor@example.com');
  await page.getByRole('button', { name: '保存权限', exact: true }).click();
  await expect(
    executor.getByText('交付部 · 实施顾问 · executor@example.com'),
  ).toBeVisible();
  await expect(executor.getByText(/飞书 ID：executor/)).toBeVisible();
  await page.locator('#people-department').fill('交付');
  await expect(
    page.locator('strong').filter({ hasText: /^测试admin$/ }),
  ).toHaveCount(0);
  await expect(executor).toBeVisible();
  await page.locator('#people-department').fill('');
  await executor.getByRole('button', { name: '项目授权', exact: true }).click();
  await expect(
    executor.getByText(/尚未授权任何项目|· 执行人|· 只读成员|· 项目负责人/),
  ).toBeVisible();
  await page.getByRole('button', { name: '配置与模板', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('标准需求确认');
  await page.getByLabel('分类', { exact: true }).selectOption('标准节点');
  await page.getByLabel('启用', { exact: true }).check();
  await page.getByLabel('周期（天）', { exact: true }).fill('5');
  await page.getByLabel('交付要求', { exact: true }).fill('需求确认书');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '标准需求确认', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('排序模板');
  await page.getByLabel('分类', { exact: true }).selectOption('项目模板');
  await page.getByLabel('启用', { exact: true }).check();
  await page.getByRole('button', { name: '添加节点', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).nth(1).fill('手工节点');
  await page
    .getByRole('combobox', { name: '从标准里程碑添加' })
    .selectOption({ label: '标准需求确认' });
  await expect(page.getByText('来自标准里程碑')).toBeVisible();
  await page.getByRole('button', { name: '上移第 2 个节点' }).click();
  await expect(page.getByLabel('名称', { exact: true }).nth(1)).toHaveValue(
    '标准需求确认',
  );
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const template = page.locator('article').filter({
    has: page.getByRole('heading', { name: '排序模板', exact: true }),
  });
  await expect(template).toBeVisible();
  await template.getByRole('button', { name: '复制', exact: true }).click();
  await expect(page.getByLabel('名称', { exact: true }).first()).toHaveValue(
    '排序模板（副本）',
  );
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '排序模板（副本）', exact: true }),
  ).toBeVisible();
  await page.getByLabel('配置分类').selectOption('标准节点');
  const node = page.locator('article').filter({
    has: page.getByRole('heading', { name: '标准需求确认', exact: true }),
  });
  await node.getByRole('button', { name: '删除', exact: true }).click();
  await page.getByRole('button', { name: '确认删除', exact: true }).click();
  await expect(page.getByRole('alert').last()).toContainText(
    '只能停用，不能删除',
  );
});

test('使用项目模板创建的项目能正常打开甘特与交付路线（模板快照不影响渲染）', async ({
  page,
  context,
}) => {
  await login(context);
  await page.goto('/');
  // 业务类型（带检查项）+ 引用它的项目模板
  await page.getByRole('button', { name: '配置与模板', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('甘特回归业务类型');
  await page.getByLabel('业务编码', { exact: true }).fill('BT-GANTT');
  await page.getByLabel('分类', { exact: true }).selectOption('业务类型');
  await page.getByLabel('启用', { exact: true }).check();
  await page.getByRole('button', { name: '添加检查项', exact: true }).click();
  await page.getByLabel('检查项名称', { exact: true }).fill('甘特检查项');
  await page.getByLabel('检查标准', { exact: true }).fill('渲染正常');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '甘特回归业务类型', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('甘特回归模板');
  await page.getByLabel('分类', { exact: true }).selectOption('项目模板');
  await page.getByLabel('启用', { exact: true }).check();
  await page
    .getByLabel('业务类型', { exact: true })
    .fill('甘特回归业务类型');
  await page.getByRole('button', { name: '添加节点', exact: true }).click();
  // 名称：第 1 个是模板名称，第 2 个是节点名称；周期与权重只存在于节点内。
  await page.getByLabel('名称', { exact: true }).nth(1).fill('启动阶段');
  await page.getByLabel('周期（天）', { exact: true }).first().fill('3');
  await page.getByLabel('权重（%）', { exact: true }).first().fill('100');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '甘特回归模板', exact: true }),
  ).toBeVisible();

  // 用该模板创建项目：服务端会写入 templateSnapshot 并生成里程碑
  await page.getByRole('button', { name: '项目总览', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('模板生成的项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('内部项目');
  await page.getByLabel('业务类型', { exact: true }).fill('甘特回归业务类型');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  await page.getByLabel('项目模板', { exact: true }).selectOption({
    label: '甘特回归模板',
  });
  await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-12-31');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '模板生成的项目' }),
  ).toBeVisible();

  await page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: '模板生成的项目' }) })
    .getByRole('button', { name: '打开项目' })
    .click();
  // 模板节点生成了里程碑，并按业务类型生成了检查项
  await expect(page.getByText('启动阶段').first()).toBeVisible();
  await page.getByRole('button', { name: '交付验证', exact: true }).click();
  await expect(page.getByText('甘特检查项').first()).toBeVisible();

  // 关键断言：甘特可打开且没有被渲染错误兜底替换
  await page.getByRole('button', { name: '里程碑', exact: true }).click();
  await page.getByRole('button', { name: '项目甘特与交付路线', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '项目甘特与交付路线' }),
  ).toBeVisible();
  await expect(page.getByText('此视图渲染失败')).toHaveCount(0);
});
