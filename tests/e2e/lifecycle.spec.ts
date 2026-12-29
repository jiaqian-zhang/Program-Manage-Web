import { test, expect, type Page, type Locator } from '@playwright/test';

const key = 'delivery-command-demo-v10';
const read = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
async function choose(page: Page, control: Locator, label: string) {
  await control.click();
  await page.getByRole('option', { name: label, exact: true }).click();
}
async function remove(page: Page, label: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认删除', exact: true })
    .click();
}

test('standard milestone CRUD, required fields, filters and referenced deletion protection persist', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '标准里程碑库', exact: true }).click();
  const before = await read(page);
  const referencedId = before.projectTemplates[0].nodes[0].nodeId;
  const referenced = before.standardNodes.find(
    (n: { id: string }) => n.id === referencedId,
  );
  await remove(page, `删除${referenced.name}`);
  expect(
    (await read(page)).standardNodes.some(
      (n: { id: string }) => n.id === referencedId,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: '新增里程碑', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const save = dialog.getByRole('button', { name: /保存/ });
  await save.click();
  await expect(
    dialog.getByText('请填写里程碑名称、分类、交付物和验收标准。', {
      exact: true,
    }),
  ).toBeVisible();
  await dialog
    .getByPlaceholder('例如：客户方案评审完成')
    .fill('配置回归标准阶段');
  await dialog.locator('textarea').nth(0).fill('明确可交付报告');
  await dialog.locator('textarea').nth(1).fill('报告通过独立复核');
  await dialog.getByRole('spinbutton').fill('8');
  await dialog
    .getByRole('checkbox', { name: '允许模板将此里程碑设为可选' })
    .check();
  await save.click();
  await expect(dialog).toHaveCount(0);
  const created = (await read(page)).standardNodes.find(
    (n: { name: string }) => n.name === '配置回归标准阶段',
  );
  expect(created).toMatchObject({
    defaultDays: 8,
    skippable: true,
    deliverable: '明确可交付报告',
  });
  await page.getByPlaceholder('搜索里程碑或交付物').fill('配置回归标准阶段');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await choose(
    page,
    page.getByRole('combobox').filter({ hasText: '全部分类' }),
    created.category,
  );
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page
    .getByRole('button', { name: `修改${created.name}`, exact: true })
    .click();
  await dialog
    .getByPlaceholder('例如：客户方案评审完成')
    .fill('配置回归标准阶段已改');
  await dialog.locator('textarea').last().fill('验证修改留痕');
  await save.click();
  await page.getByRole('button', { name: '停用', exact: true }).click();
  await choose(
    page,
    page.getByRole('combobox').filter({ hasText: '全部状态' }),
    '停用',
  );
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: '启用', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await choose(
    page,
    page.getByRole('combobox').filter({ hasText: '停用' }),
    '全部状态',
  );
  await remove(page, '删除配置回归标准阶段已改');
  await page.reload();
  expect(
    (await read(page)).standardNodes.some(
      (n: { id: string }) => n.id === created.id,
    ),
  ).toBe(false);
  expect((await read(page)).milestonePlans).toEqual(before.milestonePlans);
});

test('field option group filters, CRUD, reference protection and historical labels remain usable', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '字段选项管理', exact: true }).click();
  const before = await read(page);
  const referenced = before.fieldOptions.find(
    (o: { id: string; group: string }) =>
      o.group === 'milestone_category' &&
      before.standardNodes.some(
        (n: { categoryId: string }) => n.categoryId === o.id,
      ),
  );
  await remove(page, `删除${referenced.label}`);
  expect(
    (await read(page)).fieldOptions.some(
      (o: { id: string }) => o.id === referenced.id,
    ),
  ).toBe(true);
  const linkedRow = page.getByRole('row').filter({
    has: page.getByRole('button', {
      name: `修改${referenced.label}`,
      exact: true,
    }),
  });
  await linkedRow.getByRole('button', { name: '停用', exact: true }).click();
  expect(
    (await read(page)).fieldOptions.find(
      (o: { id: string }) => o.id === referenced.id,
    ).status,
  ).toBe('停用');
  expect((await read(page)).milestonePlans).toEqual(before.milestonePlans);
  await choose(
    page,
    page.getByRole('combobox').filter({ hasText: '里程碑分类' }),
    '验收方式',
  );
  await page.getByRole('button', { name: '新增选项', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('请输入统一名称').fill('回归验收方式');
  await dialog.locator('textarea').first().fill('自动化验证所用选项');
  await dialog.getByRole('spinbutton').fill('12');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  await expect(dialog).toHaveCount(0);
  const created = (await read(page)).fieldOptions.find(
    (o: { label: string }) => o.label === '回归验收方式',
  );
  expect(created).toMatchObject({ group: 'acceptance_method', sort: 12 });
  await page.getByPlaceholder('搜索选项').fill('回归验收方式');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page
    .getByRole('button', { name: '修改回归验收方式', exact: true })
    .click();
  await dialog.getByPlaceholder('请输入统一名称').fill('回归验收方式已改');
  await dialog.locator('textarea').last().fill('字段更名回归');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  await remove(page, '删除回归验收方式已改');
  await page.reload();
  expect(
    (await read(page)).fieldOptions.some(
      (o: { id: string }) => o.id === created.id,
    ),
  ).toBe(false);
});

test('project authorization searches, adds, changes, removes and protects the last owner', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目授权', exact: true }).click();
  const before = await read(page);
  const project = before.projects[0];
  await page.getByLabel('搜索授权项目').fill(project.id);
  const projectButton = page
    .getByRole('button')
    .filter({ hasText: project.id });
  await expect(projectButton).toHaveCount(1);
  await projectButton.click();
  await page.getByRole('button', { name: '添加成员', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  await expect(dialog).toHaveCount(0);
  const member = (await read(page)).projectAccess.find(
    (a: { projectId: string; personId: string }) =>
      a.projectId === project.id &&
      !before.projectAccess.some(
        (b: { projectId: string; personId: string }) =>
          b.projectId === project.id && b.personId === a.personId,
      ),
  );
  expect(member.role).toBe('执行人');
  const person = before.staff.find(
    (p: { id: string }) => p.id === member.personId,
  );
  await page.getByLabel('搜索授权人员').fill(person.name);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page
    .getByRole('button', { name: `修改${person.name}的项目权限`, exact: true })
    .click();
  await choose(page, dialog.getByRole('combobox').nth(1), '只读成员');
  await dialog.getByRole('button', { name: '保存并立即生效' }).click();
  expect(
    (await read(page)).projectAccess.find(
      (a: { projectId: string; personId: string }) =>
        a.projectId === project.id && a.personId === person.id,
    ).role,
  ).toBe('只读成员');
  await page
    .getByRole('button', { name: `移除${person.name}`, exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认移除并生效' })
    .click();
  await expect(
    page.getByText('没有符合条件的授权成员', { exact: true }),
  ).toBeVisible();
  const owner = before.projectAccess.find(
    (a: { projectId: string; role: string }) =>
      a.projectId === project.id && a.role === '项目负责人',
  );
  const ownerName = before.staff.find(
    (p: { id: string }) => p.id === owner.personId,
  ).name;
  await page.getByLabel('搜索授权人员').fill(ownerName);
  await page
    .getByRole('button', { name: `移除${ownerName}`, exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '确认移除并生效' })
    .click();
  await expect(
    page.getByText('每个项目至少需要保留一名项目负责人，请先指定新的负责人。', {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  expect((await read(page)).projectAccess).toEqual(before.projectAccess);
  expect((await read(page)).permissionAudits.length).toBe(
    before.permissionAudits.length + 3,
  );
});

test('receivable plan CRUD and contract floor validation update actual stored amounts', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  await page.getByRole('tab', { name: '项目款项', exact: true }).click();
  await page.getByRole('button', { name: '新增分期', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#receivable-name').fill('回归分期');
  await dialog.locator('#receivable-amount').fill('20.35');
  await dialog.locator('#receivable-note').fill('回归备注');
  await dialog.locator('#receivable-reason').fill('创建分期回归');
  await dialog.getByRole('button', { name: '保存收款计划' }).click();
  await expect(dialog).toHaveCount(0);
  const created = (await read(page)).receivablePlans.find(
    (p: { name: string }) => p.name === '回归分期',
  );
  expect(created).toMatchObject({ plannedAmount: 20.35, note: '回归备注' });
  await page.getByRole('button', { name: '修改回归分期', exact: true }).click();
  await dialog.locator('#receivable-amount').fill('30.45');
  await dialog.locator('#receivable-reason').fill('调整分期回归');
  await dialog.getByRole('button', { name: '保存收款计划' }).click();
  expect(
    (await read(page)).receivablePlans.find(
      (p: { id: string }) => p.id === created.id,
    ).plannedAmount,
  ).toBe(30.45);
  await remove(page, '删除回归分期');
  await page.getByRole('button', { name: '调整合同额', exact: true }).click();
  await dialog.locator('#contract-total').fill('0.01');
  await dialog.getByRole('button', { name: '保存并留痕' }).click();
  await expect(dialog.getByText(/合同金额不能低于/)).toBeVisible();
  const state = await read(page);
  const project = state.projects.find(
    (p: { id: string }) => p.id === created.projectId,
  );
  const total = project.contractAmount + 100;
  await dialog.locator('#contract-total').fill(String(total));
  await dialog.getByRole('button', { name: '保存并留痕' }).click();
  await expect(
    dialog.getByText('请填写调整原因，以便完整留痕。', { exact: true }),
  ).toBeVisible();
  await dialog.locator('#contract-reason').fill('验证合同额调整');
  await dialog.getByRole('button', { name: '保存并留痕' }).click();
  await page.reload();
  expect(
    (await read(page)).projects.find((p: { id: string }) => p.id === project.id)
      .contractAmount,
  ).toBe(total);
  expect(
    (await read(page)).receivablePlans.some(
      (p: { id: string }) => p.id === created.id,
    ),
  ).toBe(false);
  expect(
    (await read(page)).changeLogs.some(
      (c: { target: string; field: string }) =>
        c.target.includes('回归分期') && c.field.includes('删除'),
    ),
  ).toBe(true);
});

test('a 0.30 receivable accepts 0.20 then 0.10 and protects plans with payment history', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '项目工作台', exact: true }).click();
  await page.getByRole('tab', { name: '项目款项', exact: true }).click();
  await page.getByRole('button', { name: '新增分期', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#receivable-name').fill('小数分期回归');
  await dialog.locator('#receivable-amount').fill('0.30');
  await dialog.locator('#receivable-reason').fill('逐笔收款精度');
  await dialog.getByRole('button', { name: '保存收款计划' }).click();
  const row = page.getByRole('row').filter({ hasText: '小数分期回归' }).first();
  for (const [amount, reference] of [
    ['0.20', 'CENT-A'],
    ['0.10', 'CENT-B'],
  ]) {
    await row
      .getByRole('button', { name: '确认实际到账', exact: true })
      .click();
    await dialog.locator('#payment-amount').fill(amount);
    await dialog.locator('#payment-reference').fill(reference);
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: '确认到账并计入已收款' }).click();
    await expect(dialog).toHaveCount(0);
  }
  await expect(
    row.getByRole('button', { name: '确认实际到账', exact: true }),
  ).toHaveCount(0);
  await expect(
    row.getByRole('button', { name: '删除小数分期回归', exact: true }),
  ).toBeDisabled();
  await page.reload();
  const state = await read(page);
  const plan = state.receivablePlans.find(
    (p: { name: string }) => p.name === '小数分期回归',
  );
  expect(
    state.paymentRecords
      .filter((p: { receivableId: string }) => p.receivableId === plan.id)
      .map((p: { amount: number }) => p.amount)
      .sort(),
  ).toEqual([0.1, 0.2]);
});
