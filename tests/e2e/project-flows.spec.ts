import { test, expect, type Page, type Locator } from '@playwright/test';
const key = 'delivery-command-demo-v10';
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
async function chooseField(
  page: Page,
  dialog: Locator,
  label: string,
  option: string,
) {
  await dialog
    .locator('label')
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator('..')
    .getByRole('combobox')
    .click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('milestone edits, weight warning, acceptance date and independent gantt expansion work', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  const state = await read(page);
  const task = state.tasks.find(
    (t: { projectId: string }) => t.projectId === 'PRJ-026',
  );
  await page
    .getByRole('button', { name: `收起${task.milestone}任务`, exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: `修改${task.title}`, exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: `展开${task.milestone}任务`, exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: `修改${task.title}`, exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '收起任务', exact: true }).click();
  await expect(
    page.getByRole('button', { name: `修改${task.title}`, exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: `展开${task.milestone}任务`, exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: `修改${task.title}`, exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '新增里程碑', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#milestone-name').fill('验收回归阶段');
  await dialog.locator('#milestone-weight').fill('7');
  await dialog.locator('#milestone-criteria').fill('确认回归用例全部通过');
  await dialog.locator('#milestone-post-impact').fill('进入下一阶段');
  await dialog.getByRole('button', { name: '保存并记录修改' }).click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole('button', { name: '修改验收回归阶段', exact: true })
    .click();
  await dialog.locator('#milestone-name').fill('验收回归阶段已改');
  await dialog.locator('#milestone-reason').fill('验证节点修改');
  await dialog.getByRole('button', { name: '保存并记录修改' }).click();
  await page.getByRole('tab', { name: '里程碑', exact: true }).click();
  await expect(page.getByText(/里程碑权重当前合计 107/)).toBeVisible();
  await page
    .getByRole('button')
    .filter({ hasText: '验收回归阶段已改' })
    .click();
  await expect(
    page.getByText('确认回归用例全部通过', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('进入下一阶段', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: /确认(客户验收|阶段评审)通过/ })
    .click();
  await page.reload();
  const milestone = (await read(page)).milestonePlans['PRJ-026'].find(
    (m: { name: string }) => m.name === '验收回归阶段已改',
  );
  expect(milestone).toMatchObject({ state: '已完成', progress: 100 });
  expect(milestone.actualCompletedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(
    (await read(page)).changeLogs.some(
      (c: { target: string; field: string }) =>
        c.target.includes('验收回归阶段已改') && c.field === '实际完成日',
    ),
  ).toBe(true);
});

test('task editing preserves multiple collaborators and completion links real deliverable bytes', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  await page.getByRole('tab', { name: '任务清单', exact: true }).click();
  await page.getByRole('button', { name: '新增任务', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#task-title').fill('任务生命周期回归');
  await dialog.locator('#task-deliverable').fill('回归交付文件');
  await dialog.locator('#task-collaborators').fill('韩墨,陈楠');
  await dialog.locator('#task-effort').fill('2.5');
  await chooseField(page, dialog, '任务状态', '阻塞');
  await dialog.getByRole('button', { name: '保存并同步甘特图' }).click();
  await expect(
    dialog.getByText('任务阻塞时，请选择阻塞分类并填写具体阻塞原因。', {
      exact: true,
    }),
  ).toBeVisible();
  await dialog.locator('#task-blocker-reason').fill('等待客户确认');
  await dialog.locator('#task-dependency').fill('客户提供账号');
  await dialog.getByRole('button', { name: '保存并同步甘特图' }).click();
  await expect(dialog).toHaveCount(0);
  const task = (await read(page)).tasks.find(
    (t: { title: string }) => t.title === '任务生命周期回归',
  );
  expect(task).toMatchObject({
    collaborators: ['韩墨', '陈楠'],
    effort: 2.5,
    status: '阻塞',
    blockerReason: '等待客户确认',
    dependency: '客户提供账号',
  });
  await page
    .getByRole('button', { name: '修改任务生命周期回归', exact: true })
    .click();
  await dialog.locator('#task-note').fill('第二次保存不能合并协作者');
  await dialog.locator('#task-reason').fill('回归编辑');
  await dialog.getByRole('button', { name: '保存并同步甘特图' }).click();
  expect(
    (await read(page)).tasks.find((t: { id: string }) => t.id === task.id)
      .collaborators,
  ).toEqual(['韩墨', '陈楠']);
  await page
    .getByRole('combobox', { name: '更新任务生命周期回归状态' })
    .click();
  await page.getByRole('option', { name: '已完成', exact: true }).click();
  expect(
    (await read(page)).tasks.find((t: { id: string }) => t.id === task.id)
      .actualCompletedAt,
  ).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await page
    .getByRole('button', {
      name: '为任务生命周期回归上传或关联资料',
      exact: true,
    })
    .click();
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'task-evidence.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('task-deliverable-content'),
  });
  await dialog.getByRole('button', { name: '上传并保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  const after = await read(page);
  const document = after.projectDocuments.find(
    (d: { fileName: string }) => d.fileName === 'task-evidence.txt',
  );
  expect(document).toMatchObject({
    taskId: task.id,
    associationType: '任务',
    projectId: task.projectId,
  });
  expect(document.storageKey).toBeTruthy();
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  await page.getByRole('tab', { name: '任务清单', exact: true }).click();
  await page
    .getByRole('button', { name: '删除任务生命周期回归', exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /删除/ })
    .click();
  await page.reload();
  expect(
    (await read(page)).tasks.some((t: { id: string }) => t.id === task.id),
  ).toBe(false);
  expect(
    (await read(page)).changeLogs.some(
      (c: { target: string; field: string }) =>
        c.target.includes(task.title) && c.field.includes('删除'),
    ),
  ).toBe(true);
});
