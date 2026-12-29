import { test, expect } from '@playwright/test';

test('project tabs and editors expose usable controls', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  for (const name of [
    '甘特排期',
    '里程碑',
    '任务清单',
    '测试与验收',
    '项目资料',
    '项目款项',
    '修改记录',
  ]) {
    await page.getByRole('tab', { name, exact: true }).click();
    await expect(
      page.getByRole('tabpanel', { name, exact: true }),
    ).toBeVisible();
    await info.attach(`tab-${name}`, {
      body: await page
        .getByRole('tabpanel', { name, exact: true })
        .ariaSnapshot(),
      contentType: 'text/plain',
    });
  }
  for (const [tab, action] of [
    ['甘特排期', '新增任务'],
    ['甘特排期', '新增里程碑'],
    ['项目款项', '新增分期'],
    ['项目资料', '上传资料'],
  ] as const) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    const button = page.getByRole('button', { name: action, exact: true });
    if ((await button.count()) === 0) continue;
    await button.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await info.attach(`form-${action}`, {
      body: await page.getByRole('dialog').ariaSnapshot(),
      contentType: 'text/plain',
    });
    await page.keyboard.press('Escape');
  }
});
