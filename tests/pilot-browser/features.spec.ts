import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function loginAsAdmin(
  context: Parameters<Parameters<typeof test>[2]>[0]['context'],
) {
  const sessions = JSON.parse(
    await readFile('work/pilot-e2e-sessions.json', 'utf8'),
  ) as Record<string, { token: string }>;
  await context.addCookies([
    {
      name: 'gsai_session',
      value: sessions.admin.token,
      url: 'http://127.0.0.1:4175',
    },
  ]);
}

test('检查模板生成、整改任务、我的任务状态更新、多项目甘特与审计对比导出', async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  await page.goto('/');
  await page.getByRole('button', { name: '配置与模板', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('浏览器业务类型');
  await page.getByLabel('业务编码', { exact: true }).fill('BT-E2E');
  await page.getByLabel('分类', { exact: true }).selectOption('业务类型');
  await page.getByLabel('启用', { exact: true }).check();
  await page.getByRole('button', { name: '添加检查项', exact: true }).click();
  await page.getByLabel('检查项名称', { exact: true }).fill('首页可访问');
  await page.getByLabel('检查标准', { exact: true }).fill('3 秒内打开');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '浏览器业务类型' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '项目总览', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('模板检查项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('内部项目');
  await page.getByLabel('业务类型', { exact: true }).fill('BT-E2E');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-12-31');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '模板检查项目' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '多项目甘特', exact: true }).click();
  await page.getByLabel('开始', { exact: true }).fill('2026-08-01');
  await page.getByLabel('结束', { exact: true }).fill('2027-01-31');
  await page
    .getByRole('button', { name: /^模板检查项目/ })
    .first()
    .click();
  await expect(page.getByText('当前项目：')).toBeVisible();
  await page.getByRole('button', { name: '交付验证', exact: true }).click();
  const check = page.locator('article').filter({
    has: page.getByRole('heading', { name: '首页可访问', exact: true }),
  });
  await expect(check).toBeVisible();
  await check.getByRole('button', { name: '编辑', exact: true }).click();
  await page.getByLabel('检测结果', { exact: true }).selectOption('不通过');
  await page.getByLabel('实际值', { exact: true }).fill('首页 9 秒');
  await page.getByLabel('证据说明', { exact: true }).fill('浏览器录屏');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(check.getByText('不通过', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '里程碑', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('整改阶段');
  await page.getByLabel('执行人', { exact: true }).selectOption('admin');
  await page.getByLabel('验收人', { exact: true }).selectOption('admin');
  for (const label of ['开始日期', '结束／到期日期', '原计划到期日'])
    await page.getByLabel(label, { exact: true }).fill('2026-12-31');
  await page.getByLabel('权重（%）', { exact: true }).fill('100');
  await page.getByLabel('状态', { exact: true }).selectOption('进行中');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByRole('heading', { name: '整改阶段' })).toBeVisible();
  await page.getByRole('button', { name: '交付验证', exact: true }).click();
  await check
    .getByRole('button', { name: '生成整改任务', exact: true })
    .click();
  await page
    .getByRole('combobox', { name: '整改任务所属里程碑' })
    .selectOption({ label: '整改阶段' });
  await page.getByLabel('整改截止', { exact: true }).fill('2026-12-31');
  await page.getByRole('button', { name: '生成整改任务', exact: true }).click();
  await expect(check.getByText('整改任务', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '我的任务', exact: true }).click();
  const task = page.locator('article').filter({
    has: page.getByRole('heading', { name: '整改：首页可访问', exact: true }),
  });
  await expect(task).toBeVisible();
  await task.getByRole('button', { name: '更新状态' }).click();
  await task.getByLabel('状态').selectOption('阻塞');
  await task.getByLabel('阻塞分类').fill('客户');
  await task.getByLabel('阻塞原因').fill('等待客户提供服务器');
  await task.getByRole('button', { name: '保存状态' }).click();
  await expect(task.getByText(/· 阻塞/)).toBeVisible();
  await page.getByRole('button', { name: '修改记录', exact: true }).click();
  await page.getByLabel('操作').first().selectOption('update');
  const row = page.locator('article').filter({ hasText: '修改 · 项目' }).last();
  await row.getByRole('button', { name: '查看修改前后' }).click();
  await expect(row.getByText('等待客户提供服务器')).toBeVisible();
  const href = await page
    .getByRole('link', { name: /导出 CSV/ })
    .getAttribute('href');
  const csv = await page.request.get(href ?? '');
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain('等待客户提供服务器');
});

test('成员角色调整与移除、资料移交与版本历史、自定义角色删除', async ({
  page,
  context,
}) => {
  await loginAsAdmin(context);
  await page.goto('/');
  for (const name of ['移交来源项目', '移交目标项目']) {
    await page.getByRole('button', { name: '新建', exact: true }).click();
    await page.getByLabel('名称', { exact: true }).fill(name);
    await page.getByLabel('项目性质', { exact: true }).selectOption('内部项目');
    await page.getByLabel('业务类型', { exact: true }).fill('内部研发');
    await page.getByLabel('负责人', { exact: true }).selectOption('admin');
    await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
    await page.getByLabel('结束／到期日期').fill('2026-10-01');
    await page.getByLabel('币种').selectOption('CNY');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await page
    .locator('article')
    .filter({
      has: page.getByRole('heading', { name: '移交来源项目', exact: true }),
    })
    .getByRole('button', { name: '打开项目' })
    .click();
  await page.getByRole('button', { name: '项目成员', exact: true }).click();
  await page
    .getByRole('combobox', { name: '人员', exact: true })
    .selectOption('executor');
  await page
    .getByRole('combobox', { name: '项目角色', exact: true })
    .selectOption('执行人');
  await page.getByRole('button', { name: '保存成员' }).click();
  await expect(page.getByText('测试executor · 执行人')).toBeVisible();
  await page
    .getByRole('combobox', { name: '调整 测试executor 的项目角色' })
    .selectOption('只读成员');
  await expect(page.getByText('测试executor · 只读成员')).toBeVisible();
  await page.getByRole('button', { name: '移除成员 测试executor' }).click();
  await expect(page.getByText('测试executor · 只读成员')).toHaveCount(0);
  await page.getByRole('button', { name: '资料库', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('标题', { exact: true }).fill('商机评估方案');
  await page.getByLabel('分类', { exact: true }).fill('商机评估');
  await page
    .getByLabel('GitHub 代码链接', { exact: true })
    .fill('https://github.com/example/proposal');
  await page.getByLabel('状态', { exact: true }).selectOption('已确认');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const doc = page.locator('article').filter({
    has: page.getByRole('heading', { name: '商机评估方案', exact: true }),
  });
  await expect(doc).toBeVisible();
  await doc.getByRole('button', { name: '移交到项目' }).click();
  await doc
    .getByRole('combobox', { name: '目标项目' })
    .selectOption({ label: '移交目标项目' });
  await doc.getByLabel('移交说明').fill('已签约');
  await doc.getByRole('button', { name: /确认移交/ }).click();
  await doc.getByRole('button', { name: '版本历史' }).click();
  await expect(doc.getByText(/资料移交/)).toBeVisible();
  await page.getByRole('button', { name: '返回项目总览' }).click();
  await page
    .locator('article')
    .filter({
      has: page.getByRole('heading', { name: '移交目标项目', exact: true }),
    })
    .getByRole('button', { name: '打开项目' })
    .click();
  await page.getByRole('button', { name: '资料库', exact: true }).click();
  await expect(page.getByText(/移交自项目/)).toBeVisible();
  await page.getByRole('button', { name: '角色权限', exact: true }).click();
  await page.getByRole('button', { name: '新建角色', exact: true }).click();
  await page.getByLabel('角色名称', { exact: true }).fill('待删除角色');
  await page.getByRole('button', { name: '保存角色', exact: true }).click();
  const role = page.locator('article').filter({ hasText: '待删除角色' });
  await expect(role).toBeVisible();
  await role.getByRole('button', { name: '删除角色', exact: true }).click();
  await role.getByRole('button', { name: '确认删除角色', exact: true }).click();
  await expect(page.getByText('待删除角色', { exact: true })).toHaveCount(0);
});
