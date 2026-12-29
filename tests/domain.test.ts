import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canReadDocument,
  effectivePermissionsFor,
  type StaffMember,
  type RoleTemplate,
  type PermissionKey,
} from '../lib/access.ts';
import { addMoney, subtractMoney, validMoney } from '../lib/money.ts';
import {
  isValidDate,
  validDateRange,
  isSafeWebUrl,
  isGithubUrl,
  nextSequenceId,
} from '../lib/validation.ts';
import { parseStoredState } from '../lib/storage.ts';
import { serializeCsv } from '../lib/export.ts';
import {
  calculateReceivableSummary,
  monthBounds,
  nextMonthBounds,
} from '../lib/receivables.ts';

const person: StaffMember = {
  id: 'u1',
  name: '测试',
  department: '研发',
  title: '工程师',
  email: 'a@example.com',
  feishuId: '',
  optionalWecomLogin: false,
  role: 'executor',
  status: '在职',
  lastSync: '',
};
const role = (permissions: PermissionKey[]): RoleTemplate[] => [
  {
    key: 'executor',
    label: '执行人',
    description: '',
    scope: '本人项目',
    permissions,
  },
];

void test('inactive and unknown users receive no permissions even with grants', () => {
  const overrides = [
    {
      personId: 'u1',
      grants: ['manage_accounts' as const],
      revokes: [],
      updatedBy: '',
      updatedAt: '',
    },
  ];
  assert.deepEqual(
    effectivePermissionsFor(undefined, role(['manage_accounts']), overrides),
    [],
  );
  assert.deepEqual(
    effectivePermissionsFor(
      { ...person, status: '已停用' },
      role(['manage_accounts']),
      overrides,
    ),
    [],
  );
});
void test('permission prerequisites expand, and explicit revokes take precedence', () => {
  assert.deepEqual(
    new Set(effectivePermissionsFor(person, role(['record_payment']), [])),
    new Set(['record_payment', 'view_project_finance']),
  );
  assert.deepEqual(
    effectivePermissionsFor(person, role(['record_payment']), [
      {
        personId: 'u1',
        grants: [],
        revokes: ['view_project_finance'],
        updatedBy: '',
        updatedAt: '',
      },
    ]),
    [],
  );
});
void test('document scopes are enforced consistently, including financial custom roles', () => {
  const access = [{ personId: 'u1', projectId: 'p1', role: '执行人' as const }];
  const doc = { projectId: 'p1', accessScope: '项目负责人' };
  assert.equal(canReadDocument(doc, person, [], access), false);
  assert.equal(
    canReadDocument({ ...doc, accessScope: '项目成员' }, person, [], access),
    true,
  );
  assert.equal(
    canReadDocument(
      { ...doc, accessScope: '财务可见' },
      person,
      ['view_project_finance'],
      access,
    ),
    true,
  );
  assert.equal(
    canReadDocument(
      { ...doc, projectId: 'p2', accessScope: '财务可见' },
      person,
      ['view_project_finance'],
      access,
    ),
    false,
  );
  assert.equal(
    canReadDocument(doc, person, [], [{ ...access[0], role: '项目负责人' }]),
    true,
  );
  assert.equal(
    canReadDocument(
      doc,
      { ...person, status: '已停用' },
      ['view_all_projects'],
      access,
    ),
    false,
  );
});
void test('decimal money arithmetic preserves cents', () => {
  assert.equal(addMoney(0.1, 0.2), 0.3);
  assert.equal(subtractMoney(0.3, 0.1), 0.2);
  assert.equal(addMoney(...Array<number>(1000).fill(0.01)), 10);
});
void test('money rejects NaN, infinities, negative amounts, precision and range violations', () => {
  for (const value of [NaN, Infinity, -1, 0, 0.001, 1e13])
    assert.equal(validMoney(value), false);
  assert.equal(validMoney(0, true), true);
  assert.equal(validMoney(1000000000000), true);
});
void test('calendar validation rejects rollover dates and reversed ranges', () => {
  assert.equal(isValidDate('2024-02-29'), true);
  for (const date of [
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '',
    '2026-1-01',
  ])
    assert.equal(isValidDate(date), false);
  assert.equal(validDateRange('2026-09-18', '2026-09-17'), false);
  assert.equal(validDateRange('2026-09-18', '2026-09-18'), true);
  assert.throws(() => monthBounds('bad'));
  assert.deepEqual(nextMonthBounds('2026-12-31'), {
    start: '2027-01-01',
    end: '2027-01-31',
  });
});
void test('URL validation rejects active content, spoof hosts and embedded credentials', () => {
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,test',
    'https://user:pass@github.com/a/b',
  ])
    assert.equal(isSafeWebUrl(url), false);
  for (const url of [
    'https://github.com.evil.example/a/b',
    'http://github.com/a/b',
    'https://github.com/a',
  ])
    assert.equal(isGithubUrl(url), false);
  assert.equal(isGithubUrl('https://github.com/microsoft/playwright'), true);
});
void test('sequence IDs do not collide after deletion leaves gaps', () => {
  assert.equal(
    nextSequenceId('PRJ', ['PRJ-001', 'PRJ-003', 'OTHER-999']),
    'PRJ-004',
  );
});
void test('restore rejects malformed data before state mutation', () => {
  for (const raw of [
    'null',
    '[]',
    '{',
    '{"projects":{}}',
    '{"tasks":[null]}',
    '{"milestonePlans":{"p":{}}}',
    '{"roles":[{"key":"executor","label":"x","scope":"x"}]}',
  ])
    assert.throws(() => parseStoredState(raw));
  assert.deepEqual(
    parseStoredState('{"projects":[],"tasks":[],"projectDocuments":[]}'),
    { projects: [], tasks: [], projectDocuments: [] },
  );
});
void test('CSV exports preserve Unicode, quotes and newlines and neutralize formulas', () => {
  const csv = serializeCsv([
    { 名称: '中文,"内容"\n下一行', 原因: '=HYPERLINK("https://example.com")' },
  ]);
  assert.ok(csv.startsWith('\ufeff'));
  assert.ok(csv.includes('中文,""内容""\n下一行'));
  assert.ok(csv.includes('"\'=HYPERLINK'));
});
void test('finance ignores reversed and other-project receipts and preserves decimal balance', () => {
  const plan = {
    id: 'a',
    projectId: 'p1',
    name: '分期',
    plannedAmount: 0.3,
    contractDueDate: '2026-09-17',
    expectedDate: '2026-09-30',
  };
  const payment = {
    projectId: 'p1',
    receivableId: 'a',
    amount: 0.1,
    receivedAt: '2026-09-18',
    status: '已确认' as const,
  };
  const summary = calculateReceivableSummary(
    { id: 'p1', contractAmount: 0.3 },
    [plan],
    [
      payment,
      { ...payment, amount: 999, projectId: 'p2' },
      { ...payment, amount: 9, status: '已冲销' },
    ],
    '2026-09-18',
  );
  assert.equal(summary.collected, 0.1);
  assert.equal(summary.outstanding, 0.2);
  assert.equal(summary.overdueAmount, 0.2);
  assert.equal(summary.dueByMonthEnd, 0.2);
});
