import { test, expect, type Page } from '@playwright/test';
const key = 'delivery-command-demo-v10';
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);

test('template edits increment versions without changing project snapshots; copies can be deleted', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目模板', exact: true }).click();
  const before = await read(page);
  const original = before.projectTemplates[0];
  await page
    .getByRole('button', { name: `修改${original.name}`, exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByPlaceholder('例如：轻量独立站建设')
    .fill(`${original.name}回归版本`);
  await dialog.locator('textarea').last().fill('验证模板升级不覆盖现有项目');
  await dialog.getByRole('button', { name: '保存配置并生成新版本' }).click();
  await expect(dialog).toHaveCount(0);
  const updated = (await read(page)).projectTemplates.find(
    (item: { id: string }) => item.id === original.id,
  );
  expect(updated.version).toBe(original.version + 1);
  expect((await read(page)).milestonePlans).toEqual(before.milestonePlans);
  await page
    .getByRole('button', { name: `复制${updated.name}`, exact: true })
    .click();
  const copy = (await read(page)).projectTemplates.find(
    (item: { id: string }) =>
      !before.projectTemplates.some(
        (old: { id: string }) => old.id === item.id,
      ),
  );
  expect(copy).toBeTruthy();
  await page
    .getByRole('button', { name: `删除${copy.name}`, exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认删除', exact: true })
    .click();
  expect(
    (await read(page)).projectTemplates.some(
      (item: { id: string }) => item.id === copy.id,
    ),
  ).toBe(false);
  await page
    .getByRole('button', { name: `删除${updated.name}`, exact: true })
    .click();
  const confirm = page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认删除', exact: true });
  if (await confirm.isEnabled()) await confirm.click();
  expect(
    (await read(page)).projectTemplates.some(
      (item: { id: string }) => item.id === original.id,
    ),
  ).toBe(true);
});

test('custom role creation and deletion preserve locked built-in roles', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '角色配置', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '安全锁定', exact: true }).first(),
  ).toBeDisabled();
  await page.getByRole('button', { name: '新增角色', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#new-role-name').fill('回归测试角色');
  await dialog.locator('#new-role-description').fill('验证自定义角色与权限');
  await expect(dialog.getByRole('checkbox')).toHaveCount(13);
  await dialog.getByRole('checkbox').first().check();
  await dialog.getByRole('button', { name: '新增角色并立即生效' }).click();
  await expect(dialog).toHaveCount(0);
  const role = (await read(page)).roles.find(
    (item: { label: string }) => item.label === '回归测试角色',
  );
  expect(role.permissions).toContain('view_all_projects');
  await page
    .getByRole('row')
    .filter({ hasText: '回归测试角色' })
    .getByRole('button', { name: '删除', exact: true })
    .click();
  await dialog.locator('#delete-role-reason').fill('回归测试清理');
  await dialog.getByRole('button', { name: /确认删除/ }).click();
  await page.reload();
  expect(
    (await read(page)).roles.some(
      (item: { key: string }) => item.key === role.key,
    ),
  ).toBe(false);
  expect(
    (await read(page)).roles.some(
      (item: { key: string }) => item.key === 'super_admin',
    ),
  ).toBe(true);
});

test('business type CRUD, disabled status and configuration audit export match persisted state', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '业务类型', exact: true }).click();
  await page.getByRole('button', { name: '新增业务类型', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('例如：海外社媒运营').fill('回归业务类型');
  await dialog.getByPlaceholder('例如：SOCIAL_MEDIA').fill('E2E_SERVICE');
  await dialog.locator('textarea').first().fill('用于验证配置生命周期');
  await dialog.locator('textarea').last().fill('回归测试创建');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  await expect(dialog).toHaveCount(0);
  const row = page.getByRole('row').filter({ hasText: 'E2E_SERVICE' });
  await row.getByRole('button', { name: '停用', exact: true }).click();
  expect(
    (await read(page)).businessTypes.find(
      (item: { code: string }) => item.code === 'E2E_SERVICE',
    ).status,
  ).toBe('停用');
  await row
    .getByRole('button', { name: '修改回归业务类型', exact: true })
    .click();
  await dialog.getByPlaceholder('例如：海外社媒运营').fill('回归业务已编辑');
  await dialog.locator('textarea').last().fill('验证配置修改');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  await row
    .getByRole('button', { name: '删除回归业务已编辑', exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认删除', exact: true })
    .click();
  await page.reload();
  expect(
    (await read(page)).businessTypes.some(
      (item: { code: string }) => item.code === 'E2E_SERVICE',
    ),
  ).toBe(false);
  expect(
    (await read(page)).configAudits.some((item: { target: string }) =>
      item.target.includes('回归业务'),
    ),
  ).toBe(true);
  await page.getByRole('button', { name: '配置变更记录', exact: true }).click();
  await page.getByPlaceholder('搜索配置、操作人或原因').fill('回归业务');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /导出/ }).click();
  expect((await download).suggestedFilename()).toMatch(/配置审计/);
});

test('last administrator cannot be disabled', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '人员列表', exact: true }).click();
  const data = await read(page);
  await page
    .getByLabel('编辑人员', { exact: true })
    .selectOption(data.currentUserId);
  await page.getByRole('button', { name: '编辑人员资料' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('人员状态').selectOption('已停用');
  await dialog.getByLabel('变更原因').fill('边界验证');
  await dialog.getByRole('button', { name: '保存人员', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('最后一个');
  expect(
    (await read(page)).staff.find(
      (item: { id: string }) => item.id === data.currentUserId,
    ).status,
  ).toBe('在职');
});

test('executor document scope is identical in document center and project workspace', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: '项目总览' }),
  ).toBeVisible();
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key)!);
    const executor = data.staff.find(
      (item: { role: string; name: string }) =>
        item.role === 'executor' && item.name === '韩墨',
    );
    data.currentUserId = executor.id;
    const template = data.projectDocuments.find(
      (item: { projectId: string }) => item.projectId === 'PRJ-026',
    );
    data.projectDocuments.push({
      ...template,
      id: 'DOC-RESTRICTED-TEST',
      title: '负责人保密资料回归',
      accessScope: '项目负责人',
    });
    data.projectDocuments.push({
      ...template,
      id: 'DOC-MEMBER-TEST',
      title: '项目成员公开资料回归',
      accessScope: '项目成员',
    });
    localStorage.setItem(key, JSON.stringify(data));
  }, key);
  await page.reload();
  await page.getByRole('button', { name: '资料中心', exact: true }).click();
  await expect(
    page.getByText('负责人保密资料回归', { exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  await page.getByRole('tab', { name: '项目资料', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '负责人保密资料回归', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: '项目成员公开资料回归', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('tab', { name: '项目款项', exact: true }),
  ).toHaveCount(0);
});

test('mobile navigation renders without body overflow and supports task navigation', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: '项目总览' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page.getByRole('button', { name: '我的任务', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { level: 1, name: '我的任务' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath('mobile-tasks.png'),
    fullPage: true,
  });
});
