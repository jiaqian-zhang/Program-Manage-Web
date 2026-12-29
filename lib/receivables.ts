import { addMoney, subtractMoney } from './money.ts';
import { isValidDate } from './validation.ts';
export type FinanceProject = {
  id: string;
  contractAmount: number;
};

export type FinanceReceivablePlan = {
  id: string;
  projectId: string;
  name: string;
  plannedAmount: number;
  contractDueDate: string;
  expectedDate: string;
};

export type FinancePaymentRecord = {
  projectId: string;
  receivableId: string;
  amount: number;
  receivedAt: string;
  status: '已确认' | '已冲销';
};

export type OpenReceivable<TPlan extends FinanceReceivablePlan> = {
  plan: TPlan;
  received: number;
  remaining: number;
};

export type ReceivableSummary<TPlan extends FinanceReceivablePlan> = {
  contractAmount: number;
  scheduledAmount: number;
  collected: number;
  outstanding: number;
  currentMonthCollected: number;
  dueByMonthEnd: number;
  nextMonthExpected: number;
  overdueAmount: number;
  overdueCount: number;
  collectionProgress: number;
  nextPlan?: OpenReceivable<TPlan>;
};

function timelineMs(value: string) {
  return Date.parse(`${value}T00:00:00Z`);
}

export function monthBounds(referenceDate: string) {
  if (!isValidDate(referenceDate)) throw new Error('无效的回款基准日期');
  const [year, month] = referenceDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${referenceDate.slice(0, 7)}-01`,
    end: `${referenceDate.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function nextMonthBounds(referenceDate: string) {
  if (!isValidDate(referenceDate)) throw new Error('无效的回款基准日期');
  const [year, month] = referenceDate.split('-').map(Number);
  const nextMonth = new Date(Date.UTC(year, month, 1));
  return monthBounds(nextMonth.toISOString().slice(0, 10));
}

export function confirmedAmountForPlan(
  planId: string,
  payments: FinancePaymentRecord[],
) {
  return payments
    .filter(
      (payment) =>
        payment.receivableId === planId && payment.status === '已确认',
    )
    .reduce((sum, payment) => addMoney(sum, payment.amount), 0);
}

/**
 * 统一计算项目回款摘要。
 *
 * 关键口径：只有“已确认”的实际到账参与计算；本月预计收款统计
 * expectedDate 不晚于本月末的未收余额；下月预估收款只统计下一个
 * 自然月。函数不读取系统时间，调用方必须显式传入北京时间日期，
 * 便于测试、审计和未来服务端复算。
 */
export function calculateReceivableSummary<
  TPlan extends FinanceReceivablePlan,
  TPayment extends FinancePaymentRecord,
>(
  project: FinanceProject,
  plans: TPlan[],
  payments: TPayment[],
  referenceDate: string,
): ReceivableSummary<TPlan> {
  const projectPlans = plans.filter((plan) => plan.projectId === project.id);
  const projectPayments = payments.filter(
    (payment) =>
      payment.projectId === project.id && payment.status === '已确认',
  );
  const { start: monthStart, end: monthEnd } = monthBounds(referenceDate);
  const { start: nextMonthStart, end: nextMonthEnd } =
    nextMonthBounds(referenceDate);
  const collected = projectPayments.reduce(
    (sum, payment) => addMoney(sum, payment.amount),
    0,
  );
  const currentMonthCollected = projectPayments
    .filter(
      (payment) =>
        timelineMs(payment.receivedAt) >= timelineMs(monthStart) &&
        timelineMs(payment.receivedAt) <= timelineMs(monthEnd),
    )
    .reduce((sum, payment) => addMoney(sum, payment.amount), 0);

  const openPlans = projectPlans
    .map((plan) => {
      const received = confirmedAmountForPlan(plan.id, projectPayments);
      return {
        plan,
        received,
        remaining: Math.max(0, subtractMoney(plan.plannedAmount, received)),
      };
    })
    .filter((item) => item.remaining > 0);

  const dueByMonthEnd = openPlans
    .filter(
      (item) => timelineMs(item.plan.expectedDate) <= timelineMs(monthEnd),
    )
    .reduce((sum, item) => addMoney(sum, item.remaining), 0);
  const nextMonthExpected = openPlans
    .filter(
      (item) =>
        timelineMs(item.plan.expectedDate) >= timelineMs(nextMonthStart) &&
        timelineMs(item.plan.expectedDate) <= timelineMs(nextMonthEnd),
    )
    .reduce((sum, item) => addMoney(sum, item.remaining), 0);
  const overdueItems = openPlans.filter(
    (item) => timelineMs(item.plan.contractDueDate) < timelineMs(referenceDate),
  );
  const overdueAmount = overdueItems.reduce(
    (sum, item) => addMoney(sum, item.remaining),
    0,
  );
  const nextPlan = [...openPlans].sort(
    (a, b) => timelineMs(a.plan.expectedDate) - timelineMs(b.plan.expectedDate),
  )[0];

  return {
    contractAmount: project.contractAmount,
    scheduledAmount: projectPlans.reduce(
      (sum, plan) => addMoney(sum, plan.plannedAmount),
      0,
    ),
    collected,
    outstanding: Math.max(0, subtractMoney(project.contractAmount, collected)),
    currentMonthCollected,
    dueByMonthEnd,
    nextMonthExpected,
    overdueAmount,
    overdueCount: overdueItems.length,
    collectionProgress:
      project.contractAmount > 0
        ? Math.min(100, Math.round((collected / project.contractAmount) * 100))
        : 0,
    nextPlan,
  };
}
