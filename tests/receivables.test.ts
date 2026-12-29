import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calculateReceivableSummary,
  monthBounds,
  nextMonthBounds,
  type FinancePaymentRecord,
  type FinanceReceivablePlan,
} from '../lib/receivables.ts';

const project = { id: 'PRJ-TEST', contractAmount: 100_000 };

function plan(
  id: string,
  amount: number,
  contractDueDate: string,
  expectedDate: string,
): FinanceReceivablePlan {
  return {
    id,
    projectId: project.id,
    name: id,
    plannedAmount: amount,
    contractDueDate,
    expectedDate,
  };
}

function payment(
  receivableId: string,
  amount: number,
  receivedAt: string,
  status: FinancePaymentRecord['status'] = '已确认',
): FinancePaymentRecord {
  return {
    projectId: project.id,
    receivableId,
    amount,
    receivedAt,
    status,
  };
}

void test('只有已确认到账计入已收款，冲销记录不计入', () => {
  const summary = calculateReceivableSummary(
    project,
    [plan('P1', 100_000, '2026-09-30', '2026-09-30')],
    [
      payment('P1', 30_000, '2026-09-10'),
      payment('P1', 20_000, '2026-09-11', '已冲销'),
    ],
    '2026-09-17',
  );

  assert.equal(summary.collected, 30_000);
  assert.equal(summary.outstanding, 70_000);
  assert.equal(summary.dueByMonthEnd, 70_000);
  assert.equal(summary.collectionProgress, 30);
});

void test('本月预计与下月预估均按分期未收余额计算', () => {
  const summary = calculateReceivableSummary(
    project,
    [
      plan('P1', 40_000, '2026-09-20', '2026-09-25'),
      plan('P2', 60_000, '2026-10-20', '2026-10-18'),
    ],
    [payment('P1', 15_000, '2026-09-10')],
    '2026-09-17',
  );

  assert.equal(summary.dueByMonthEnd, 25_000);
  assert.equal(summary.nextMonthExpected, 60_000);
  assert.equal(summary.currentMonthCollected, 15_000);
  assert.equal(summary.nextPlan?.plan.id, 'P1');
});

void test('逾期只统计合同应收日早于基准日且仍有余额的分期', () => {
  const summary = calculateReceivableSummary(
    project,
    [
      plan('P1', 40_000, '2026-09-01', '2026-09-20'),
      plan('P2', 60_000, '2026-09-30', '2026-09-30'),
    ],
    [payment('P1', 10_000, '2026-09-05')],
    '2026-09-17',
  );

  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.overdueAmount, 30_000);
});

void test('自然月边界支持十二月跨年', () => {
  assert.deepEqual(monthBounds('2026-12-17'), {
    start: '2026-12-01',
    end: '2026-12-31',
  });
  assert.deepEqual(nextMonthBounds('2026-12-17'), {
    start: '2027-01-01',
    end: '2027-01-31',
  });
});
