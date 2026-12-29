import { test, expect, type Page } from '@playwright/test';
import { parseStoredState, STATE_KEY } from '../../lib/storage.ts';

async function state(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    STATE_KEY,
  );
}
async function boot(page: Page) {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: '项目总览', exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => !!localStorage.getItem(key), STATE_KEY))
    .toBe(true);
}
async function nav(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).first().click();
  await expect(
    page.getByRole('heading', { level: 1, name, exact: true }),
  ).toBeVisible();
}

test('all 16 navigation pages render without application errors and refresh restores valid data', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await boot(page);
  const baseline = await state(page);
  assertStored(baseline);
  await info.attach('baseline-state', {
    body: JSON.stringify(baseline, null, 2),
    contentType: 'application/json',
  });
  for (const name of [
    '项目总览',
    '项目工作台',
    '资料中心',
    '我的任务',
    '资源负载',
    '自动汇报',
    '业务类型',
    '项目模板',
    '标准里程碑库',
    '字段选项管理',
    '配置变更记录',
    '人员列表',
    '角色配置',
    '项目授权',
    '账号绑定',
    '权限变更记录',
  ]) {
    await nav(page, name);
    await expect(page.locator('vite-error-overlay')).toHaveCount(0);
    expect((await page.locator('main').innerText()).length).toBeGreaterThan(
      100,
    );
  }
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await state(page)).tasks.length).toBe(baseline.tasks.length);
  expect(errors).toEqual([]);
});

function assertStored(value: unknown) {
  expect(() => parseStoredState(JSON.stringify(value))).not.toThrow();
}

test('multi-state portfolio filtering and cross-project task filtering work', async ({
  page,
}) => {
  await boot(page);
  await page.getByRole('checkbox', { name: '进行中', exact: true }).check();
  await page.getByRole('checkbox', { name: '阻塞', exact: true }).check();
  await expect(
    page.getByRole('checkbox', { name: '进行中', exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole('checkbox', { name: '阻塞', exact: true }),
  ).toBeChecked();
  await page
    .getByRole('textbox', { name: '搜索项目', exact: true })
    .fill('不存在的项目');
  await expect(page.getByRole('button', { name: '重置筛选' })).toBeEnabled();
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await nav(page, '我的任务');
  await page
    .getByLabel('任务范围', { exact: true })
    .selectOption('全部授权任务');
  await expect.poll(() => page.locator('tbody tr').count()).toBeGreaterThan(0);
  await page.getByLabel('任务关键词').fill('不存在的任务');
  await expect(page.locator('tbody tr')).toHaveCount(0);
});

test('deleted current-schema records remain deleted after reload', async ({
  page,
}) => {
  await boot(page);
  const before = await state(page);
  const removedTask = before.tasks[0].id;
  const removedDoc = before.projectDocuments[0].id;
  await page.evaluate(
    ({ key, taskId, docId }) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      data.tasks = data.tasks.filter(
        (item: { id: string }) => item.id !== taskId,
      );
      data.projectDocuments = data.projectDocuments.filter(
        (item: { id: string }) => item.id !== docId,
      );
      localStorage.setItem(key, JSON.stringify(data));
    },
    { key: STATE_KEY, taskId: removedTask, docId: removedDoc },
  );
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const restored = await state(page);
  expect(
    restored.tasks.some((item: { id: string }) => item.id === removedTask),
  ).toBe(false);
  expect(
    restored.projectDocuments.some(
      (item: { id: string }) => item.id === removedDoc,
    ),
  ).toBe(false);
});

test('corrupt local state is retained and user gets a recovery warning', async ({
  page,
}) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, '{broken-json'),
    STATE_KEY,
  );
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('本地');
  expect(
    await page.evaluate((key) => localStorage.getItem(key), STATE_KEY),
  ).toBe('{broken-json');
  await expect(
    page.getByRole('button', { name: '导出数据备份' }),
  ).toBeVisible();
});

test('storage quota failure is visible and a current-state backup still downloads', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('本地保存失败');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出数据备份' }).click();
  expect((await download).suggestedFilename()).toMatch(/项目数据备份.*\.json$/);
});

test('an intentionally empty current snapshot does not repopulate bundled projects', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key)!);
    data.projects = [];
    data.tasks = [];
    data.projectDocuments = [];
    data.qualityChecks = [];
    data.milestonePlans = {};
    localStorage.setItem(key, JSON.stringify(data));
  }, STATE_KEY);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '项目总览', level: 1, exact: true }),
  ).toBeVisible();
  expect((await state(page)).projects).toEqual([]);
  await nav(page, '项目工作台');
  await expect(
    page.getByRole('heading', { name: '当前账号尚未获得项目授权' }),
  ).toBeVisible();
});

test('disabled account cannot see projects, finance, configuration or account management', async ({
  page,
}) => {
  await boot(page);
  await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key)!);
    data.staff.find(
      (item: { id: string }) => item.id === data.currentUserId,
    ).status = '已停用';
    localStorage.setItem(key, JSON.stringify(data));
  }, STATE_KEY);
  await page.reload();
  await expect(
    page.getByRole('button', { name: '人员列表', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '回款视图', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '新建项目', exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('tbody tr')).toHaveCount(0);
});

test('person creation, editing and disabling persist with audit records', async ({
  page,
}) => {
  await boot(page);
  await nav(page, '人员列表');
  await page.getByRole('button', { name: '新增人员', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('姓名', { exact: true }).fill('自动化测试人员');
  await dialog.getByLabel('部门', { exact: true }).fill('测试部门');
  await dialog.getByLabel('岗位', { exact: true }).fill('测试工程师');
  await dialog.getByLabel('邮箱', { exact: true }).fill('test-e2e@example.com');
  await dialog.getByLabel('变更原因').fill('验证人员创建与停用');
  await dialog.getByRole('button', { name: '保存人员', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const created = (await state(page)).staff.find(
    (person: { name: string }) => person.name === '自动化测试人员',
  );
  expect(created).toBeTruthy();
  await page.getByLabel('编辑人员', { exact: true }).selectOption(created.id);
  await page.getByRole('button', { name: '编辑人员资料' }).click();
  await dialog.getByLabel('人员状态').selectOption('已停用');
  await dialog.getByLabel('变更原因').fill('测试结束停用');
  await dialog.getByRole('button', { name: '保存人员', exact: true }).click();
  await page.reload();
  expect(
    (await state(page)).staff.find(
      (person: { id: string }) => person.id === created.id,
    ).status,
  ).toBe('已停用');
  expect(
    (await state(page)).permissionAudits.some(
      (audit: { reason: string }) => audit.reason === '测试结束停用',
    ),
  ).toBe(true);
});

test('audit export downloads a real UTF-8 CSV', async ({ page }) => {
  await boot(page);
  await nav(page, '权限变更记录');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /导出/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/权限审计.*\.csv$/);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString('utf8')).toContain('operator');
});

test('create project from template, add and delete milestone with task, preserve audit and snapshot', async ({
  page,
}) => {
  await boot(page);
  const before = await state(page);
  await page.getByRole('button', { name: '新建项目', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('客户名称', { exact: true }).fill('回归客户');
  await dialog.getByLabel('项目名称', { exact: true }).fill('自动化验收项目');
  await dialog
    .getByLabel('签约合同金额（含税）', { exact: true })
    .fill('100.30');
  await dialog.getByLabel('来源商机编号').fill('OPP-E2E');
  await dialog.getByLabel('合同记录编号').fill('CTR-E2E');
  await dialog.getByLabel('合同编号', { exact: true }).fill('CON-E2E');
  await dialog.getByLabel('客户项目联系人').fill('验收人');
  await dialog.getByLabel('合同交付范围').fill('端到端验收');
  await dialog.getByLabel('项目目标与范围').fill('验证项目模板快照与任务留痕');
  await dialog.getByRole('button', { name: '创建并生成计划' }).click();
  await expect(dialog).toHaveCount(0);
  const afterCreate = await state(page);
  expect(afterCreate.projects.length).toBe(before.projects.length + 1);
  const project = afterCreate.projects.find(
    (item: { name: string }) => item.name === '自动化验收项目',
  );
  expect(
    before.projects.some((item: { id: string }) => item.id === project.id),
  ).toBe(false);
  expect(project.id).toMatch(/^C-\d{4}-\d{3}$/);
  expect(
    afterCreate.qualityChecks.filter(
      (item: { projectId: string }) => item.projectId === project.id,
    ).length,
  ).toBeGreaterThan(0);
  const snapshot = afterCreate.milestonePlans[project.id];
  expect(snapshot.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: '新增里程碑', exact: true }).click();
  await dialog.getByLabel('里程碑名称', { exact: true }).fill('回归测试阶段');
  await dialog.getByRole('button', { name: '保存并记录修改' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '在回归测试阶段下新增任务' }).click();
  await dialog.getByLabel('任务名称', { exact: true }).fill('回归测试任务');
  await dialog
    .getByLabel('交付物 / 文件名称', { exact: false })
    .fill('测试报告');
  await dialog.getByRole('button', { name: '保存并同步甘特图' }).click();
  await expect(dialog).toHaveCount(0);
  expect(
    (await state(page)).tasks.some(
      (item: { title: string }) => item.title === '回归测试任务',
    ),
  ).toBe(true);
  await page
    .getByRole('button', { name: '删除回归测试阶段', exact: true })
    .click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /删除/ })
    .click();
  await page.reload();
  const afterDelete = await state(page);
  expect(
    afterDelete.tasks.some(
      (item: { title: string }) => item.title === '回归测试任务',
    ),
  ).toBe(false);
  expect(afterDelete.milestonePlans[project.id]).toEqual(snapshot);
  expect(
    afterDelete.changeLogs.some((item: { target: string }) =>
      item.target.includes('回归测试阶段'),
    ),
  ).toBe(true);
});

test('payment validation, confirmed cents and reversal preserve original transaction', async ({
  page,
}) => {
  await boot(page);
  await nav(page, '项目工作台');
  await page.getByRole('tab', { name: '项目款项', exact: true }).click();
  const before = await state(page);
  await page
    .getByRole('button', { name: '确认实际到账', exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#payment-amount').fill('0.10');
  await dialog.locator('#payment-reference').fill('E2E-CENTS');
  await dialog.getByRole('button', { name: '确认到账并计入已收款' }).click();
  await expect(dialog).toBeVisible();
  expect((await state(page)).paymentRecords.length).toBe(
    before.paymentRecords.length,
  );
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: '确认到账并计入已收款' }).click();
  await expect(dialog).toHaveCount(0);
  const receipt = (await state(page)).paymentRecords.find(
    (item: { referenceNo: string }) => item.referenceNo === 'E2E-CENTS',
  );
  expect(receipt.amount).toBe(0.1);
  await page
    .getByRole('row')
    .filter({ hasText: 'E2E-CENTS' })
    .getByRole('button', { name: '冲销', exact: true })
    .click();
  await dialog.getByLabel('冲销原因', { exact: true }).fill('重复记账回归验证');
  await dialog.getByRole('button', { name: /确认冲销/ }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  const reversed = (await state(page)).paymentRecords.find(
    (item: { id: string }) => item.id === receipt.id,
  );
  expect(reversed.status).toBe('已冲销');
  expect(reversed.amount).toBe(0.1);
  expect(reversed.reverseReason).toBe('重复记账回归验证');
});

test('quality evidence stores real bytes, opens after refresh, review and remediation link back', async ({
  page,
}) => {
  await boot(page);
  await nav(page, '项目工作台');
  await page.getByRole('tab', { name: '测试与验收', exact: true }).click();
  await page
    .getByRole('button', { name: '录入检测结果', exact: true })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#manual-validation-detail').fill('回归测试发现异常');
  await dialog.locator('#manual-validation-result').click();
  await page.getByRole('option', { name: '不通过', exact: true }).click();
  await dialog.locator('#manual-validation-evidence').setInputFiles({
    name: 'evidence.png',
    mimeType: 'image/png',
    buffer: Buffer.from('e2e-evidence-bytes'),
  });
  await dialog.getByRole('button', { name: '保存人工检测结果' }).click();
  await expect(dialog).toHaveCount(0);
  const check = (await state(page)).qualityChecks.find(
    (item: { actualValue: string }) => item.actualValue === '回归测试发现异常',
  );
  expect(check.evidenceStorageKey).toBeTruthy();
  await page.reload();
  await nav(page, '项目工作台');
  await page.getByRole('tab', { name: '测试与验收', exact: true }).click();
  const bytes = await page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('gsai-project-file-cache-v1', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise<{ blob: Blob }>((resolve) => {
      const request = db
        .transaction('project-files')
        .objectStore('project-files')
        .get(key);
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return record.blob.text();
  }, check.evidenceStorageKey);
  expect(bytes).toBe('e2e-evidence-bytes');
  const article = page
    .locator('article')
    .filter({ hasText: '回归测试发现异常' });
  await expect(article.getByRole('button', { name: '查看证据' })).toBeVisible();
  const popupPromise = page.waitForEvent('popup');
  await article.getByRole('button', { name: '查看证据' }).click();
  const popup = await popupPromise;
  expect(popup.url()).toContain('blob:');
  await popup.close();
  await article.getByRole('button', { name: /整改/ }).click();
  const updated = (await state(page)).qualityChecks.find(
    (item: { id: string }) => item.id === check.id,
  );
  expect(updated.remediationTaskId).toBeTruthy();
  expect(
    (await state(page)).tasks.some(
      (item: { id: string }) => item.id === updated.remediationTaskId,
    ),
  ).toBe(true);
});

test('document upload, cancelled replacement, download and archive retain original bytes', async ({
  page,
}) => {
  await boot(page);
  await nav(page, '项目工作台');
  await page.getByRole('tab', { name: '项目资料', exact: true }).click();
  await page.getByRole('button', { name: '上传项目文件', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'e2e-document.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('original-file-bytes'),
  });
  await dialog.getByRole('button', { name: '上传并保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const original = (await state(page)).projectDocuments.find(
    (item: { fileName: string }) => item.fileName === 'e2e-document.txt',
  );
  expect(original.storageKey).toBeTruthy();
  const article = page.locator('article').filter({
    has: page.getByRole('heading', { name: 'e2e-document.txt', exact: true }),
  });
  await article.getByRole('button', { name: '修改', exact: true }).click();
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'replacement.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('cancelled-replacement'),
  });
  await expect(
    dialog.getByRole('button', { name: '保存修改并留痕' }),
  ).toBeEnabled();
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await page.reload();
  await nav(page, '项目工作台');
  await page.getByRole('tab', { name: '项目资料', exact: true }).click();
  expect(
    (await state(page)).projectDocuments.find(
      (item: { id: string }) => item.id === original.id,
    ).storageKey,
  ).toBe(original.storageKey);
  const downloadPromise = page.waitForEvent('download');
  await article
    .getByRole('button', { name: /打开|查看|下载/ })
    .first()
    .click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toBe('original-file-bytes');
  await article.getByRole('button', { name: '作废', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /作废/ })
    .click();
  expect(
    (await state(page)).projectDocuments.find(
      (item: { id: string }) => item.id === original.id,
    ).status,
  ).toBe('已作废');
  await page.getByRole('button', { name: /^已作废/ }).click();
  await expect(article).toBeVisible();
});

test('automation builds scoped report and retains simulated failure and retry records', async ({
  page,
}) => {
  await boot(page);
  await nav(page, '自动汇报');
  await expect(page.getByLabel('当前周报草稿')).toContainText('授权项目：6');
  await page.getByLabel('模拟发送失败', { exact: true }).check();
  await page
    .getByRole('button', { name: '模拟投递当前周报', exact: true })
    .click();
  await expect(
    page.getByRole('cell', { name: '模拟失败', exact: true }),
  ).toHaveCount(1);
  await page.getByLabel('模拟发送失败', { exact: true }).uncheck();
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: '模拟成功', exact: true }),
  ).toHaveCount(1);
  await page.reload();
  await nav(page, '自动汇报');
  const runs = (await state(page)).automationRuns;
  expect(runs).toHaveLength(2);
  expect(runs[0].attempt).toBe(2);
  expect(runs[0].retryOf).toBe(runs[1].id);
});
