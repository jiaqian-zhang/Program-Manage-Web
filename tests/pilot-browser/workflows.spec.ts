import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
test('登录边界、实际数据库项目创建、表单失败保留、刷新和窄屏', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('link', { name: '使用飞书登录' })).toBeVisible();
  const sessions = JSON.parse(
    await readFile('work/pilot-e2e-sessions.json', 'utf8'),
  ) as Record<string, { token: string }>;
  await context.addCookies([
    {
      name: 'gsai_session',
      value: sessions.pending.token,
      url: 'http://127.0.0.1:4175',
    },
  ]);
  await page.reload();
  await expect(
    page.getByText('已完成身份认证，请等待管理员审批。'),
  ).toBeVisible();
  await context.addCookies([
    {
      name: 'gsai_session',
      value: sessions.admin.token,
      url: 'http://127.0.0.1:4175',
    },
  ]);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '项目总览', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('浏览器多人项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('内部项目');
  await page.getByLabel('业务类型', { exact: true }).fill('内部研发');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  await page.getByLabel('开始日期', { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-08-01');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByText('结束日期不能早于开始日期')).toBeVisible();
  await expect(page.getByLabel('名称', { exact: true })).toHaveValue(
    '浏览器多人项目',
  );
  await page.getByLabel('结束／到期日期').fill('2026-10-01');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '浏览器多人项目' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '浏览器多人项目' }),
  ).toBeVisible();
  await page
    .locator('article')
    .filter({
      has: page.getByRole('heading', { name: '浏览器多人项目', exact: true }),
    })
    .getByRole('button', { name: '打开项目' })
    .click();
  await expect(
    page.getByRole('heading', { name: '里程碑', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '项目成员', exact: true }).click();
  await expect(page.getByText('测试admin · 项目负责人')).toBeVisible();
  await page
    .getByRole('combobox', { name: '人员', exact: true })
    .selectOption('viewer');
  await page
    .getByRole('combobox', { name: '项目角色', exact: true })
    .selectOption('只读成员');
  await page.getByRole('button', { name: '保存成员' }).click();
  await expect(page.getByText('测试viewer · 只读成员')).toBeVisible();
  await page
    .getByRole('button', { name: '项目甘特与交付路线', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '项目甘特与交付路线' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '项目成员', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: 'test-results/pilot-mobile.png',
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test('真实回款表单：超收失败保留草稿、确认、冲销和审计', async ({
  page,
  context,
}) => {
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
  await page.goto('/');
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('财务浏览器项目');
  await page.getByLabel('项目性质', { exact: true }).selectOption('客户项目');
  await page.getByLabel('客户', { exact: true }).fill('演示客户');
  await page.getByLabel('业务类型', { exact: true }).fill('交付');
  await page.getByLabel('负责人', { exact: true }).selectOption('admin');
  for (const label of ['开始日期', '合同签署日', '首付款到账日'])
    await page.getByLabel(label, { exact: true }).fill('2026-09-01');
  await page.getByLabel('结束／到期日期').fill('2026-10-01');
  await page.getByLabel('合同金额').fill('100.00');
  await page.getByLabel('币种').selectOption('CNY');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const card = page.locator('article').filter({
    has: page.getByRole('heading', { name: '财务浏览器项目', exact: true }),
  });
  await card.getByRole('button', { name: '打开项目' }).click();
  await page.getByRole('button', { name: '回款计划', exact: true }).click();
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByLabel('名称', { exact: true }).fill('浏览器尾款');
  await page.getByLabel('计划金额').fill('100.00');
  await page.getByLabel('结束／到期日期').fill('2026-10-01');
  await page.getByLabel('执行人', { exact: true }).selectOption('admin');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByRole('heading', { name: '浏览器尾款' })).toBeVisible();
  await page.getByRole('button', { name: '回款记录', exact: true }).click();
  await page
    .getByRole('combobox', { name: '回款计划', exact: true })
    .selectOption({ label: '浏览器尾款' });
  await page.getByLabel('回款金额').fill('100.01');
  await page.getByLabel('交易流水号').fill('browser-payment-01');
  await page.getByRole('button', { name: '确认回款' }).click();
  await expect(
    page.getByText(/请先确认款项已实际到账并核对凭证/),
  ).toBeVisible();
  await expect(page.getByLabel('回款金额')).toHaveValue('100.01');
  await page.getByRole('checkbox', { name: /我已核对公司收款账户/ }).check();
  await page.getByRole('button', { name: '确认回款' }).click();
  await expect(page.getByText(/金额须大于零，且不能超过/)).toBeVisible();
  await expect(page.getByLabel('回款金额')).toHaveValue('100.01');
  await page.getByLabel('回款金额').fill('100.00');
  await page.getByRole('checkbox', { name: /我已核对公司收款账户/ }).check();
  await page.getByRole('button', { name: '确认回款' }).click();
  await expect(page.getByText('CNY 100.00', { exact: true })).toBeVisible();
  await expect(page.getByText('累计已确认收款 100.00')).toBeVisible();
  await page.getByRole('button', { name: '冲销', exact: true }).click();
  await page.getByLabel('冲销原因').fill('演示退款');
  await page.getByRole('button', { name: '确认冲销' }).click();
  await expect(page.getByText('冲销原因：演示退款')).toBeVisible();
  await page.getByRole('button', { name: '修改记录', exact: true }).click();
  await expect(
    page.locator('article').filter({ hasText: '原因：演示退款' }).first(),
  ).toContainText('冲销到账');
});

test('管理员通过实际表单创建角色、批准待审批账号并撤销旧会话', async ({
  page,
  context,
}) => {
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
  await page.goto('/');
  await page.getByRole('button', { name: '角色权限', exact: true }).click();
  await page.getByRole('button', { name: '新建角色', exact: true }).click();
  await page.getByLabel('角色名称', { exact: true }).fill('浏览器测试角色');
  await page.getByRole('button', { name: '保存角色', exact: true }).click();
  await expect(page.getByText('浏览器测试角色', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '人员审批', exact: true }).click();
  const row = page
    .locator('strong')
    .filter({ hasText: /^测试pending$/ })
    .locator('../..');
  await row.getByRole('button', { name: '编辑权限' }).click();
  await page.getByRole('checkbox', { name: '批准账号', exact: true }).check();
  await page.getByRole('button', { name: '保存权限', exact: true }).click();
  await expect(row.getByText(/已批准/)).toBeVisible();
  const denied = await page.request.get('/api/v1/auth/session', {
    headers: { Cookie: 'gsai_session=' + sessions.pending.token },
  });
  expect(denied.status()).toBe(401);
});
