import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { downloadText } from '@/lib/export';
import { isValidDate } from '@/lib/validation';

export type AutomationRun = {
  id: string;
  time: string;
  kind: string;
  status: '模拟成功' | '模拟失败';
  attempt: number;
  recipients: string;
  detail: string;
  retryOf?: string;
  ownerId?: string;
  requiresFinance?: boolean;
};
type AutomationTask = {
  id: string;
  title: string;
  owner: string;
  project: string;
  status: string;
  end: string;
  updatedAt?: string;
  blockerReason?: string;
  actualCompletedAt?: string;
};

export function AutomationConsole({
  tasks,
  projectCount,
  today,
  financeText,
  runs,
  onRun,
}: {
  tasks: AutomationTask[];
  projectCount: number;
  today: string;
  financeText: string;
  runs: AutomationRun[];
  onRun: (run: AutomationRun) => void;
}) {
  const [notice, setNotice] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [query, setQuery] = useState('');
  const weekStart = new Date(`${today}T00:00:00Z`);
  weekStart.setUTCDate(
    weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7),
  );
  const start = weekStart.toISOString().slice(0, 10);
  const active = tasks.filter(
    (task) => !['已完成', '已取消'].includes(task.status),
  );
  const stale = active.filter(
    (task) => !task.updatedAt || task.updatedAt.slice(0, 10) < start,
  );
  const risks = active.filter(
    (task) =>
      task.status === '阻塞' || (isValidDate(task.end) && task.end < today),
  );
  const completedThisWeek = tasks.filter(
    (task) =>
      task.status === '已完成' &&
      task.actualCompletedAt &&
      task.actualCompletedAt >= start &&
      task.actualCompletedAt <= today,
  );
  const draft = `项目组合周报｜${start} 至 ${today}\n授权项目：${projectCount}\n任务总数：${tasks.length}；本周完成：${completedThisWeek.length}；当前未结束：${active.length}\n需更新：${stale.length}；阻塞或逾期：${risks.length}\n累计回款：${financeText}\n风险明细：\n${risks.map((task) => `${task.project} / ${task.title} / ${task.owner} / ${task.blockerReason || '逾期未完成'}`).join('\n') || '无'}\n\n本地草稿，未发送任何消息。`;
  function run(
    kind: string,
    recipients: string,
    detail: string,
    previous?: AutomationRun,
  ) {
    const record: AutomationRun = {
      id: `AUTO-${crypto.randomUUID()}`,
      time: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }),
      kind,
      recipients,
      detail,
      status: simulateFailure ? '模拟失败' : '模拟成功',
      attempt: (previous?.attempt ?? 0) + 1,
      retryOf: previous?.id,
    };
    onRun(record);
    setNotice(
      `${kind}：${record.status}。仅保存执行记录，未调用外部消息服务。`,
    );
  }
  return (
    <section
      className="panel-card space-y-4 p-5"
      aria-label="自动化规则与执行记录"
    >
      <h2 className="text-lg font-semibold">规则试运行与执行记录</h2>
      <p className="text-sm text-slate-500">
        按当前授权范围生成草稿。本周未更新的活跃任务进入催更名单；阻塞或逾期任务进入升级预览。成功、失败和重试均为本地模拟，不代表真实消息投递。
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() =>
            run(
              '催更',
              [...new Set(stale.map((task) => task.owner))].join('、') || '无',
              `${stale.length} 项任务本周尚未更新`,
            )
          }
        >
          生成催更动作（{stale.length}）
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            run(
              '风险升级',
              '项目负责人 / PMO / 管理层（预览）',
              risks
                .map((task) => `${task.id} ${task.blockerReason || '逾期'}`)
                .join('；') || '无待升级事项',
            )
          }
        >
          预览风险升级（{risks.length}）
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={simulateFailure}
            onChange={(event) => setSimulateFailure(event.target.checked)}
          />
          模拟发送失败
        </label>
      </div>
      <label
        htmlFor="weekly-report-draft"
        className="block text-sm font-medium"
      >
        当前周报草稿
      </label>
      <textarea
        id="weekly-report-draft"
        readOnly
        value={draft}
        className="min-h-52 w-full rounded-lg border p-3 text-sm"
      />
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          onClick={() =>
            downloadText(`周报-${today}.txt`, draft, 'text/plain;charset=utf-8')
          }
        >
          下载当前周报
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(draft);
              setNotice('当前周报已复制。');
            } catch {
              setNotice('复制失败，可下载周报文件。');
            }
          }}
        >
          复制当前周报
        </Button>
        <Button onClick={() => run('周报', '项目群 / 管理层（预览）', draft)}>
          模拟投递当前周报
        </Button>
      </div>
      {notice && (
        <output className="block rounded-lg bg-blue-50 p-3 text-sm">
          {notice}
        </output>
      )}
      <Input
        aria-label="筛选执行记录"
        placeholder="搜索类型、接收人、状态或内容"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {['时间', '类型 / 接收人', '状态', '次数', '详情', '操作'].map(
                (label) => (
                  <th key={label} className="p-2">
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {runs
              .filter((item) =>
                `${item.kind}${item.recipients}${item.status}${item.detail}`.includes(
                  query,
                ),
              )
              .map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="p-2">{item.time}</td>
                  <td>
                    {item.kind} / {item.recipients}
                  </td>
                  <td>{item.status}</td>
                  <td>{item.attempt}</td>
                  <td>
                    <details>
                      <summary>查看详情</summary>
                      <pre className="max-w-lg whitespace-pre-wrap">
                        {item.detail}
                      </pre>
                      {item.retryOf && <p>重试来源：{item.retryOf}</p>}
                    </details>
                  </td>
                  <td>
                    {item.status === '模拟失败' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          run(item.kind, item.recipients, item.detail, item)
                        }
                      >
                        重试
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {runs.length === 0 && (
          <p className="p-4 text-sm text-slate-500">暂无执行记录</p>
        )}
      </div>
    </section>
  );
}
