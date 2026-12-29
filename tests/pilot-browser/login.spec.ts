import { test, expect } from '@playwright/test';

test('本地账号通过登录表单进入工作台、修改密码后旧密码失效', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'GSAI 项目管理' }),
  ).toBeVisible();
  await page.getByLabel('登录名').fill('local.admin');
  await page.getByLabel('密码', { exact: true }).fill('wrong-Password1');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('登录名或密码不正确');
  await page.getByLabel('密码', { exact: true }).fill('LocalPass2026');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '项目总览', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('本地管理员（本地账号）')).toBeVisible();
  await page.getByRole('button', { name: '修改密码', exact: true }).click();
  await page.getByLabel('当前密码').fill('LocalPass2026');
  await page.getByLabel(/^新密码/).fill('LocalPass2027');
  await page.getByLabel('重复新密码').fill('LocalPass2027');
  await page.getByRole('button', { name: '保存新密码' }).click();
  await expect(page.getByLabel('当前密码')).toHaveCount(0);
  await page.getByRole('button', { name: '人员审批', exact: true }).click();
  await page.getByRole('button', { name: '新建本地账号', exact: true }).click();
  await page.getByLabel('登录名', { exact: true }).fill('li.si');
  await page.getByLabel('姓名', { exact: true }).fill('李四');
  await page.getByRole('button', { name: '创建本地账号', exact: true }).click();
  const temporary = (await page.locator('code').first().innerText()).trim();
  expect(temporary.length).toBeGreaterThanOrEqual(12);
  await page.getByRole('button', { name: '我已记录' }).click();
  await expect(page.getByText('本地账号：li.si')).toBeVisible();
  await page.getByRole('button', { name: '退出登录' }).click();
  await expect(page.getByLabel('登录名')).toBeVisible();
  await page.getByLabel('登录名').fill('local.admin');
  await page.getByLabel('密码', { exact: true }).fill('LocalPass2026');
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('登录名或密码不正确');
  await page.getByLabel('登录名').fill('li.si');
  await page.getByLabel('密码', { exact: true }).fill(temporary);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: '请先修改初始密码' }),
  ).toBeVisible();
  await page.getByLabel('当前密码').fill(temporary);
  await page.getByLabel(/^新密码/).fill('LiSi2026pass');
  await page.getByLabel('重复新密码').fill('LiSi2026pass');
  await page.getByRole('button', { name: '保存新密码' }).click();
  await expect(
    page.getByRole('heading', { name: '项目总览', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('李四（本地账号）')).toBeVisible();
});
