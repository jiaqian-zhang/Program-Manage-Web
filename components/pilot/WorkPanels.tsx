import { MovableModule } from '../movable-module';
import { useState } from 'react';
import { GanttViewport } from '../gantt-viewport';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Download,
  Eye,
  ExternalLink,
  History,
  AlertCircle,
  Clock,
  Sparkles,
  Calendar,
  Layers,
  ArrowRight,
  Upload as UploadIcon,
} from 'lucide-react';
import { api, queryClient } from '../../lib/pilot-api';
import { scalar } from '../../lib/pilot-value';
import type { AuditRow, Entity, Identity } from '../../shared/pilot';
import { labels, Upload } from './EntityEditor';

const refresh = () =>
  queryClient.invalidateQueries({
    predicate: (q) => q.queryKey[0] !== 'session',
  });
const selectClass = 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs';
export const shanghaiToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(
    new Date(),
  );
const formatTime = (value: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(value));
const actionLabels: Record<string, string> = {
  create: '创建',
  update: '修改',
  delete: '删除',
  template_milestone: '模板生成里程碑',
  template_quality: '模板生成检查项',
  remediation_task: '生成整改任务',
  document_transfer: '资料移交',
  payment_confirm: '确认到账',
  payment_reverse: '冲销到账',
  file_upload: '上传文件',
  file_scan: '文件扫描',
  account_update: '账号权限变更',
  role_update: '角色变更',
  role_delete: '删除角色',
  membership_update: '项目授权',
  membership_remove: '移除项目成员',
  provider_status: '飞书人员状态事件',
  provider_reconcile: '飞书状态复核',
  login: '登录',
  bootstrap_admin: '初始化管理员',
  demo_import: '演示数据导入',
  audit_export: '导出修改记录',
};
export function describe(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (Array.isArray(value)) return value.map(describe).join('、');
  if (typeof value === 'object')
    return Object.entries(value)
      .map(([k, v]) => `${labels[k] ?? k}：${describe(v)}`)
      .join('；');
  return scalar(value);
}
function Diff({ before, after }: { before: unknown; after: unknown }) {
  const b = (before ?? {}) as Record<string, unknown>,
    a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) =>
      !['templateSnapshot'].includes(k) &&
      JSON.stringify(b[k]) !== JSON.stringify(a[k]),
  );
  if (!keys.length) return <p className="text-sm text-slate-500">无字段变化</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/50 p-2 text-xs">
      <table className="w-full">
        <thead>
          <tr className="text-left text-slate-400 font-semibold border-b border-slate-200/80 pb-1.5">
            <th className="py-1 px-2">字段</th>
            <th className="py-1 px-2">修改前</th>
            <th className="py-1 px-2">修改后</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {keys.map((k) => (
            <tr key={k} className="align-top">
              <td className="py-1.5 px-2 font-bold text-slate-700 whitespace-nowrap">{labels[k] ?? k}</td>
              <td className="py-1.5 px-2 break-all text-red-700 bg-red-50/60 rounded font-mono">{describe(b[k])}</td>
              <td className="py-1.5 px-2 break-all text-emerald-700 bg-emerald-50/60 rounded font-mono">{describe(a[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function AuditPanel({
  projectId,
  title,
  defaultCategory = '',
}: {
  projectId?: string;
  title: string;
  defaultCategory?: string;
}) {
  const [filters, setFilters] = useState({
    category: defaultCategory,
    action: '',
    objectId: '',
    from: '',
    to: '',
  });
  const [cursor, setCursor] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const params = new URLSearchParams({
    ...filters,
    cursor,
    ...(projectId ? { projectId } : {}),
  });
  const q = useQuery({
    queryKey: ['audits', projectId ?? '', filters, cursor],
    queryFn: () =>
      api<{
        items: (AuditRow & { restricted?: boolean })[];
        nextCursor: string | null;
      }>(`/audits?${params}`),
  });
  const exportParams = new URLSearchParams(params);
  exportParams.delete('cursor');
  const set = (key: string, value: string) => {
    setFilters({ ...filters, [key]: value });
    setCursor('');
  };
  return (
    <MovableModule layoutId="audit" moduleTitle="审计记录" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">{title}</h2>
        <a
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition-all"
          href={`/api/v1/audits/export?${exportParams}`}
        >
          <Download className="size-3.5 text-slate-500" aria-hidden="true" />
          导出 CSV（当前筛选）
        </a>
      </div>
      <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs md:grid-cols-5">
        <label htmlFor="audit-category">
          分类
          <select
            id="audit-category"
            className={`${selectClass} block w-full`}
            value={filters.category}
            onChange={(e) => set('category', e.target.value)}
          >
            {['', '项目', '配置', '权限', '财务', '文件'].map((c) => (
              <option key={c} value={c}>
                {c || '全部分类'}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="audit-action">
          操作
          <select
            id="audit-action"
            className={`${selectClass} block w-full`}
            value={filters.action}
            onChange={(e) => set('action', e.target.value)}
          >
            <option value="">全部操作</option>
            {Object.entries(actionLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="audit-object">
          对象编号
          <Input
            id="audit-object"
            value={filters.objectId}
            onChange={(e) => set('objectId', e.target.value)}
          />
        </label>
        <label htmlFor="audit-from">
          开始日期
          <Input
            id="audit-from"
            type="date"
            value={filters.from}
            onChange={(e) => set('from', e.target.value)}
          />
        </label>
        <label htmlFor="audit-to">
          结束日期
          <Input
            id="audit-to"
            type="date"
            value={filters.to}
            onChange={(e) => set('to', e.target.value)}
          />
        </label>
      </div>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isPending && <output>正在加载…</output>}
      {q.data?.items.length === 0 && <p>暂无记录</p>}
      {q.data?.items.map((row) => (
        <MovableModule as="article" layoutId={row.id} moduleTitle={'审计条目'} key={row.id} className="panel-card p-4 space-y-2.5 transition-all">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex flex-wrap items-center gap-1.5">
              <strong className="px-2 py-0.5 rounded-md font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                {actionLabels[row.action] ?? row.action}
              </strong>
              {' · '}
              {row.category}
              {' · '}
              <span className="text-slate-400 font-mono">
                {formatTime(row.created_at)}
              </span>
            </span>
            <span className="text-slate-600 font-medium text-xs">
              操作人：<strong className="text-slate-800">{row.actor_name ?? row.actor_id ?? '系统'}</strong>
              {row.actor_role ? `（${row.actor_role}）` : ''}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            对象：<code className="font-mono text-slate-800 bg-slate-50 px-1 py-0.5 rounded">{row.object_id}</code>
            {row.project_id ? ` · 项目：${row.project_id}` : ''}
            {row.reason ? ` · 原因：${row.reason}` : ''}
            {row.source ? ` · 来源：${row.source}` : ''}
          </p>
          {row.restricted ? (
            <p className="text-xs text-slate-400 italic">
              该记录涉及受限资料，无权查看修改内容。
            </p>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="h-7.5 rounded-lg text-xs font-medium border-slate-200 hover:bg-slate-50"
              onClick={() => setOpen(open === row.id ? null : row.id)}
            >
              {open === row.id ? '收起对比' : '查看修改前后'}
            </Button>
          )}
          {open === row.id && !row.restricted && (
            <Diff before={row.before_data} after={row.after_data} />
          )}
        </MovableModule>
      ))}
      <div className="flex gap-2">
        {cursor && (
          <Button variant="outline" onClick={() => setCursor('')}>
            返回首页
          </Button>
        )}
        {q.data?.nextCursor && (
          <Button
            variant="outline"
            onClick={() => setCursor(q.data!.nextCursor!)}
          >
            下一页
          </Button>
        )}
      </div>
    </MovableModule>
  );
}
type TaskEntity = Entity & { projectName?: string; documentCount?: number };
function AttachDocument({
  task,
  onDone,
}: {
  task: TaskEntity;
  onDone: () => void;
}) {
  const [title, setTitle] = useState('');
  const attach = useMutation({
    mutationFn: (fileId: string) =>
      api('/records/documents', {
        method: 'POST',
        body: JSON.stringify({
          projectId: task.projectId,
          data: {
            title: title || `${scalar(task.data.title)} 交付资料`,
            category: '交付资料',
            associationType: '任务',
            associationId: task.id,
            fileId,
            accessScope: '项目成员',
            status: '已确认',
            important: false,
            formalDeliverable: false,
          },
        }),
      }),
    onSuccess: () => {
      onDone();
      void refresh();
    },
  });
  return (
    <div className="space-y-2 rounded border bg-slate-50 p-3">
      <label className="block text-sm" htmlFor={`attach-title-${task.id}`}>
        资料标题（可选）
        <Input
          id={`attach-title-${task.id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <Upload
        projectId={task.projectId ?? ''}
        label="关联到此任务"
        onValue={(fileId) => attach.mutate(fileId)}
      />
      {attach.error && <p role="alert">{attach.error.message}</p>}
      <Button type="button" size="sm" variant="outline" onClick={onDone}>
        取消
      </Button>
    </div>
  );
}
export function MyTasks({ user }: { user: Identity }) {
  const [statuses, setStatuses] = useState('');
  const [cursor, setCursor] = useState('');
  const [attaching, setAttaching] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    id: string;
    status: string;
    blockerCategory: string;
    blockerReason: string;
  } | null>(null);
  const q = useQuery({
    queryKey: ['records', 'tasks', 'mine', statuses, cursor],
    queryFn: () =>
      api<{ items: TaskEntity[]; nextCursor: string | null }>(
        `/records/tasks?${new URLSearchParams({ mine: '1', statuses, cursor })}`,
      ),
  });
  const save = useMutation({
    mutationFn: (task: TaskEntity) =>
      api(`/records/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          version: task.version,
          data: {
            ...task.data,
            status: editing!.status,
            blockerCategory:
              editing!.status === '阻塞' ? editing!.blockerCategory : '',
            blockerReason:
              editing!.status === '阻塞' ? editing!.blockerReason : '',
          },
        }),
      }),
    onSuccess: async () => {
      setEditing(null);
      await refresh();
    },
  });
  return (
    <MovableModule layoutId="mytasks" moduleTitle="我的任务" className="space-y-3">
      <h2 className="text-xl font-semibold">我的任务</h2>
      <p className="text-sm text-slate-500">
        仅显示你负责或协作的任务，跨全部授权项目；完成时会检查必交资料。
      </p>
      <fieldset className="rounded border bg-white p-3">
        <legend>按状态筛选</legend>
        {['未开始', '进行中', '阻塞', '已完成'].map((s) => (
          <label key={s} className="mr-3 inline-block">
            <input
              type="checkbox"
              checked={statuses.split(',').includes(s)}
              onChange={(e) => {
                setStatuses(
                  [
                    ...statuses.split(',').filter((v) => v && v !== s),
                    ...(e.target.checked ? [s] : []),
                  ].join(','),
                );
                setCursor('');
              }}
            />{' '}
            {s}
          </label>
        ))}
      </fieldset>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isPending && <output>正在加载…</output>}
      {q.data?.items.length === 0 && (
        <p className="rounded border border-dashed p-6 text-center text-slate-500">
          当前没有分配给你的任务
        </p>
      )}
      {q.data?.items.map((task) => {
        const requirement = scalar(task.data.deliverableRequirement);
        const missing =
          requirement !== '无需提交' && (task.documentCount ?? 0) === 0;
        return (
          <MovableModule as="article" layoutId={task.id} moduleTitle={scalar(task.data.title)}
            key={task.id}
            className="panel-card p-5 space-y-3 transition-all"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 tracking-tight">{scalar(task.data.title)}</h3>
                <p className="text-xs text-slate-500">
                  {task.projectName ?? task.projectId} · 截止{' '}
                  {scalar(task.data.due)} · {scalar(task.data.status)}
                  {task.data.ownerId === user.id ? '' : ' · 协作'}
                </p>
              </div>
              {task.canEdit && editing?.id !== task.id && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-xs font-medium border-slate-200 hover:bg-slate-50"
                    onClick={() =>
                      setEditing({
                        id: task.id,
                        status: scalar(task.data.status),
                        blockerCategory: scalar(task.data.blockerCategory),
                        blockerReason: scalar(task.data.blockerReason),
                      })
                    }
                  >
                    更新状态
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg text-xs font-medium border-slate-200 hover:bg-slate-50 text-indigo-700"
                    onClick={() =>
                      setAttaching(attaching === task.id ? null : task.id)
                    }
                  >
                    <UploadIcon className="size-3 mr-1" aria-hidden="true" />
                    上传资料
                  </Button>
                </div>
              )}
            </div>
            {missing && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  requirement === '必须提交'
                    ? 'bg-red-50/70 border-red-200 text-red-800'
                    : 'bg-amber-50/70 border-amber-200 text-amber-800'
                }`}
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  {requirement === '必须提交'
                    ? '必须提交交付资料：尚未关联资料，完成前请在资料库上传并关联到此任务。'
                    : '建议提交交付资料：尚未关联资料。'}
                </span>
              </div>
            )}
            {attaching === task.id && (
              <AttachDocument task={task} onDone={() => setAttaching(null)} />
            )}
            {editing?.id === task.id && (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  save.mutate(task);
                }}
              >
                <label>
                  状态{' '}
                  <select
                    className={selectClass}
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({ ...editing, status: e.target.value })
                    }
                  >
                    {['未开始', '进行中', '阻塞', '已完成'].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {editing.status === '阻塞' && (
                  <>
                    <label htmlFor="mytask-blocker-category">
                      阻塞分类{' '}
                      <Input
                        id="mytask-blocker-category"
                        required
                        value={editing.blockerCategory}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            blockerCategory: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label htmlFor="mytask-blocker-reason">
                      阻塞原因{' '}
                      <Input
                        id="mytask-blocker-reason"
                        required
                        value={editing.blockerReason}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            blockerReason: e.target.value,
                          })
                        }
                      />
                    </label>
                  </>
                )}
                <Button type="submit" size="sm" disabled={save.isPending}>
                  保存状态
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(null)}
                >
                  取消
                </Button>
                {save.error && <p role="alert">{save.error.message}</p>}
              </form>
            )}
          </MovableModule>
        );
      })}
      <div className="flex gap-2">
        {cursor && (
          <Button variant="outline" onClick={() => setCursor('')}>
            返回首页
          </Button>
        )}
        {q.data?.nextCursor && (
          <Button
            variant="outline"
            onClick={() => setCursor(q.data!.nextCursor!)}
          >
            下一页
          </Button>
        )}
      </div>
    </MovableModule>
  );
}
type TimelineItem = {
  id: string;
  name: string;
  nature: string;
  status: string;
  health: string;
  start: string;
  due: string;
  actual: number;
  managerName: string;
  milestones: {
    id: string;
    name: string;
    due: string;
    state: string;
    baseline_due: string | null;
    client_acceptance: boolean;
  }[];
};
const dayMs = 86400000;
const days = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs,
  );
export function PortfolioTimeline({
  filters,
  onOpen,
}: {
  filters: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  const today = shanghaiToday();
  const [range, setRange] = useState(() => ({
    from: new Date(Date.parse(`${today}T00:00:00Z`) - 30 * dayMs)
      .toISOString()
      .slice(0, 10),
    to: new Date(Date.parse(`${today}T00:00:00Z`) + 90 * dayMs)
      .toISOString()
      .slice(0, 10),
  }));
  const [cursor, setCursor] = useState('');
  const q = useQuery({
    queryKey: ['portfolio-timeline', filters, range, cursor],
    queryFn: () =>
      api<{
        from: string;
        to: string;
        today: string;
        items: TimelineItem[];
        nextCursor: string | null;
      }>(
        `/portfolio/timeline?${new URLSearchParams({ ...filters, ...range, cursor })}`,
      ),
  });
  const total = Math.max(1, days(range.from, range.to));
  const pct = (day: string) =>
    Math.min(100, Math.max(0, (days(range.from, day) / total) * 100));
  const colors: Record<string, string> = {
    正常: 'bg-emerald-500',
    预警: 'bg-amber-500',
    严重: 'bg-red-500',
  };
  return (
    <MovableModule layoutId="portfolio" moduleTitle="多项目甘特" className="space-y-3" aria-label="多项目甘特">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="text-xl font-semibold">多项目甘特</h2>
        <label htmlFor="timeline-from">
          开始{' '}
          <Input
            id="timeline-from"
            type="date"
            value={range.from}
            onChange={(e) => {
              setRange({ ...range, from: e.target.value });
              setCursor('');
            }}
          />
        </label>
        <label htmlFor="timeline-to">
          结束{' '}
          <Input
            id="timeline-to"
            type="date"
            value={range.to}
            onChange={(e) => {
              setRange({ ...range, to: e.target.value });
              setCursor('');
            }}
          />
        </label>
      </div>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isPending && <output>正在加载时间线…</output>}
      {q.data?.items.length === 0 && (
        <p className="rounded border border-dashed p-6 text-center text-slate-500">
          所选时间窗口内没有授权项目
        </p>
      )}
      {q.data && q.data.items.length > 0 && (
        <GanttViewport targets={q.data.items.flatMap((item) => [
          { id: item.id, label: item.name, detail: `${item.start} 至 ${item.due} · ${item.status}` },
          ...item.milestones.map((m) => ({ id: `${item.id}:${m.id}`, label: `${item.name} · ${m.name}`, detail: `${m.due} · ${m.state}` })),
        ])}>
          <div className="gantt-portfolio-chart">
            <div className="grid grid-cols-[240px_minmax(0,1fr)] border-b bg-white">
            <div className="px-4 py-3 text-sm font-medium">项目 / 负责人</div>
            <div className="relative h-12 text-xs text-slate-500">
              <span className="absolute left-0 pl-1">{range.from}</span>
              <span className="absolute right-0 pr-1">{range.to}</span>
              {today >= range.from && today <= range.to && (
                <span
                  className="absolute top-0 -translate-x-1/2 text-red-600"
                  style={{ left: `${pct(today)}%` }}
                >
                  今天
                </span>
              )}
            </div>
            </div>
            {q.data.items.map((item) => (
              <div
                key={item.id}
                className="relative grid grid-cols-[240px_minmax(0,1fr)] items-center border-b"
              >
                <button
                  type="button"
                  className="truncate px-2 py-2 text-left text-sm underline-offset-2 hover:underline"
                  onClick={() => onOpen(item.id)}
                  title={`${item.name} · ${item.managerName}`}
                >
                  {item.name}
                  <span className="block text-xs text-slate-500">
                    {item.status} · {item.health} · {item.managerName}
                  </span>
                </button>
                <div className="gantt-track relative h-16">
                  {today >= range.from && today <= range.to && (
                    <span
                      className="absolute top-0 bottom-0 w-px bg-red-500"
                      style={{ left: `${pct(today)}%` }}
                    />
                  )}
                  <button type="button"
                    className={`gantt-task-bar absolute top-5 h-6 rounded ${colors[item.health] ?? 'bg-slate-400'}`}
                    data-gantt-id={item.id}
                    tabIndex={0}
                    aria-label={`聚焦${item.name}`}
                    style={{
                      left: `${pct(item.start)}%`,
                      width: `${Math.max(0.5, pct(item.due) - pct(item.start))}%`,
                    }}
                    title={`${item.start} → ${item.due}`}
                  >{pct(item.due) - pct(item.start) > 8 && <span className="gantt-bar-label">{item.name}</span>}</button>
                  {item.milestones
                    .filter((m) => m.due >= range.from && m.due <= range.to)
                    .map((m) => {
                      const delay =
                        m.baseline_due && m.due > m.baseline_due
                          ? days(m.baseline_due, m.due)
                          : 0;
                      return (
                        <span key={m.id}>
                          {delay > 0 && (
                            <span
                              className="absolute top-8 h-1 rounded bg-slate-300"
                              style={{
                                left: `${pct(m.baseline_due!)}%`,
                                width: `${Math.max(0.5, pct(m.due) - pct(m.baseline_due!))}%`,
                              }}
                              title={`${m.name} 原计划 ${m.baseline_due}`}
                            />
                          )}
                          <button type="button"
                            className={`gantt-milestone-point absolute top-4 size-3 -translate-x-1/2 rotate-45 ${m.client_acceptance ? 'bg-purple-600' : m.state === '已完成' ? 'bg-slate-700' : 'bg-white'} border border-slate-700`}
                            data-gantt-id={`${item.id}:${m.id}`}
                            tabIndex={0}
                            aria-label={`聚焦${m.name}`}
                            style={{ left: `${pct(m.due)}%` }}
                            title={`${m.name} · ${m.due} · ${m.state}${delay ? ` · 延期 ${delay} 天` : ''}`}
                          />
                          {delay > 0 && (
                            <span
                              className="absolute top-0 -translate-x-1/2 rounded bg-rose-50 px-1 text-[10px] font-semibold text-rose-600"
                              style={{ left: `${pct(m.due)}%` }}
                            >
                              +{delay}天
                            </span>
                          )}
                        </span>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </GanttViewport>
      )}
      <div className="flex gap-2">
        {cursor && (
          <Button variant="outline" onClick={() => setCursor('')}>
            返回首页
          </Button>
        )}
        {q.data?.nextCursor && (
          <Button
            variant="outline"
            onClick={() => setCursor(q.data!.nextCursor!)}
          >
            下一页
          </Button>
        )}
      </div>
    </MovableModule>
  );
}
export function ResourcePanel() {
  const today = shanghaiToday();
  const [range, setRange] = useState(() => ({
    from: today,
    to: new Date(Date.parse(`${today}T00:00:00Z`) + 13 * dayMs)
      .toISOString()
      .slice(0, 10),
  }));
  const q = useQuery({
    queryKey: ['resources', range],
    queryFn: () =>
      api<{
        items: {
          personId: string;
          name: string;
          totalEffort: number;
          projectCount: number;
          taskCount: number;
          tasks: {
            id: string;
            projectName: string;
            title: string;
            start: string;
            due: string;
            effort: number;
            status: string;
          }[];
        }[];
      }>(`/resources?${new URLSearchParams(range)}`),
  });
  return (
    <MovableModule layoutId="resources" moduleTitle="资源投入" className="space-y-3">
      <h2 className="text-xl font-semibold">资源投入明细</h2>
      <p className="text-sm text-slate-500">
        按真实任务的净投入人日汇总；容量、请假与并行折算规则尚未确认，不给出冲突结论。
      </p>
      <div className="flex flex-wrap gap-3">
        <label htmlFor="resource-from">
          开始{' '}
          <Input
            id="resource-from"
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </label>
        <label htmlFor="resource-to">
          结束{' '}
          <Input
            id="resource-to"
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </label>
      </div>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isPending && <output>正在汇总…</output>}
      {q.data?.items.length === 0 && <p>时间窗口内没有未完成任务</p>}
      {q.data?.items.map((person) => (
        <details key={person.personId} className="rounded border bg-white p-3">
          <summary className="cursor-pointer">
            <strong>{person.name}</strong> · 净投入 {person.totalEffort} 人日 ·{' '}
            {person.projectCount} 个项目 · {person.taskCount} 项任务
          </summary>
          <ul className="mt-2 space-y-1 text-sm">
            {person.tasks.map((t) => (
              <li key={t.id}>
                {t.projectName}：{t.title}（{t.start} → {t.due}，{t.effort}{' '}
                人日，{t.status}）
              </li>
            ))}
          </ul>
        </details>
      ))}
    </MovableModule>
  );
}
export function RemediationForm({
  check,
  projectId,
  onDone,
}: {
  check: Entity;
  projectId: string;
  onDone: () => void;
}) {
  const milestones = useQuery({
    queryKey: ['editor-options', projectId],
    queryFn: async () => {
      const all = await Promise.all(
        ['tasks', 'milestones'].map((k) =>
          api<{ items: Entity[] }>(
            `/records/${k}?projectId=${encodeURIComponent(projectId)}&limit=200`,
          ),
        ),
      );
      return { tasks: all[0].items, milestones: all[1].items };
    },
  });
  const [milestoneId, setMilestoneId] = useState('');
  const [due, setDue] = useState('');
  const create = useMutation({
    mutationFn: () =>
      api(`/records/quality/${check.id}/remediation`, {
        method: 'POST',
        body: JSON.stringify({ version: check.version, milestoneId, due }),
      }),
    onSuccess: () => {
      onDone();
      void refresh();
    },
  });
  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded border border-amber-200 bg-amber-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <label>
        整改任务所属里程碑{' '}
        <select
          required
          className={selectClass}
          value={milestoneId}
          onChange={(e) => setMilestoneId(e.target.value)}
        >
          <option value="">请选择</option>
          {milestones.data?.milestones.map((m) => (
            <option key={m.id} value={m.id}>
              {scalar(m.data.name)}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor="remediation-due">
        整改截止{' '}
        <Input
          id="remediation-due"
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </label>
      <Button type="submit" size="sm" disabled={create.isPending}>
        生成整改任务
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={onDone}>
        取消
      </Button>
      {create.error && <p role="alert">{create.error.message}</p>}
    </form>
  );
}
export function DocumentTools({
  document,
  canTransfer,
}: {
  document: Entity;
  canTransfer: boolean;
}) {
  const [mode, setMode] = useState<'none' | 'versions' | 'transfer'>('none');
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const versions = useQuery({
    queryKey: ['document-versions', document.id],
    enabled: mode === 'versions',
    queryFn: () =>
      api<{
        source: {
          documentId: string;
          projectId: string;
          snapshotVersion: number;
        } | null;
        versions: {
          version: number;
          action: string;
          at: string;
          actorName: string | null;
          reason: string;
          title: string | null;
          fileId: string | null;
          githubUrl: string | null;
          status: string | null;
        }[];
      }>(`/records/documents/${document.id}/versions`),
  });
  const projects = useQuery({
    queryKey: ['transfer-targets'],
    enabled: mode === 'transfer',
    queryFn: () => api<{ items: Entity[] }>('/records/projects?limit=200'),
  });
  const transfer = useMutation({
    mutationFn: () =>
      api(`/records/documents/${document.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({
          version: document.version,
          targetProjectId: target,
          reason,
        }),
      }),
    onSuccess: async () => {
      setMode('none');
      await refresh();
    },
  });
  const fileId = scalar(document.data.fileId);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 text-sm">
        {fileId && (
          <>
            <a
              className="text-blue-700 underline"
              href={`/api/v1/files/${encodeURIComponent(fileId)}/preview`}
              target="_blank"
              rel="noreferrer"
            >
              预览
            </a>
            <a
              className="text-blue-700 underline"
              href={`/api/v1/files/${encodeURIComponent(fileId)}/download`}
            >
              下载文件
            </a>
          </>
        )}
        {document.data.githubUrl ? (
          <a
            className="text-blue-700 underline"
            href={scalar(document.data.githubUrl)}
            target="_blank"
            rel="noreferrer"
          >
            打开 GitHub 代码
          </a>
        ) : null}
        <button
          type="button"
          className="text-blue-700 underline"
          onClick={() => setMode(mode === 'versions' ? 'none' : 'versions')}
        >
          版本历史
        </button>
        {canTransfer && document.data.status !== '已作废' && (
          <button
            type="button"
            className="text-blue-700 underline"
            onClick={() => setMode(mode === 'transfer' ? 'none' : 'transfer')}
          >
            移交到项目
          </button>
        )}
      </div>
      {document.data.sourceDocumentId ? (
        <p className="text-xs text-slate-500">
          移交自项目 {scalar(document.data.sourceProjectId)}，固定源版本 v
          {scalar(document.data.snapshotVersion)}
        </p>
      ) : null}
      {mode === 'versions' && (
        <div className="rounded border bg-slate-50 p-2 text-sm">
          {versions.error && <p role="alert">{versions.error.message}</p>}
          {versions.data?.versions.map((v) => (
            <p key={v.version}>
              v{v.version} · {actionLabels[v.action] ?? v.action} ·{' '}
              {formatTime(v.at)} · {v.actorName ?? '系统'} · {v.title ?? ''} ·{' '}
              {v.status ?? ''}
              {v.fileId ? (
                <>
                  {' '}
                  ·{' '}
                  <a
                    className="text-blue-700 underline"
                    href={`/api/v1/files/${encodeURIComponent(v.fileId)}/download`}
                  >
                    该版本文件
                  </a>
                </>
              ) : null}
              {v.reason ? ` · 原因：${v.reason}` : ''}
            </p>
          ))}
        </div>
      )}
      {mode === 'transfer' && (
        <form
          className="flex flex-wrap items-end gap-2 rounded border bg-slate-50 p-2"
          onSubmit={(e) => {
            e.preventDefault();
            transfer.mutate();
          }}
        >
          <label>
            目标项目{' '}
            <select
              required
              className={selectClass}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">请选择</option>
              {projects.data?.items
                .filter((p) => p.id !== document.projectId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {scalar(p.data.name)}
                  </option>
                ))}
            </select>
          </label>
          <label htmlFor="transfer-reason">
            移交说明{' '}
            <Input
              id="transfer-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <Button type="submit" size="sm" disabled={transfer.isPending}>
            确认移交（固定当前版本）
          </Button>
          {transfer.error && <p role="alert">{transfer.error.message}</p>}
        </form>
      )}
    </div>
  );
}
export function ConfigSummary() {
  const q = useQuery({
    queryKey: ['configuration-summary'],
    queryFn: () =>
      api<{
        items: {
          category: string;
          total: number;
          enabled: number;
          created_this_month: number;
          linked: number;
        }[];
      }>('/configuration/summary'),
  });
  return (
    <MovableModule layoutId="configsummary" moduleTitle="配置概览" className="grid gap-3 grid-cols-2 sm:grid-cols-4" aria-label="配置概览">
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data?.items.map((row) => (
        <div
          key={row.category}
          className="metric-card bg-white p-4 space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <strong className="text-sm font-bold text-slate-900">{row.category}</strong>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              启用 {row.enabled}
            </span>
          </div>
          <div className="text-xs text-slate-500">
            总数 {row.total} · 本月新增 {row.created_this_month}
            {row.category === '业务类型' ? ` · 关联模板 ${row.linked}` : ''}
          </div>
        </div>
      ))}
    </MovableModule>
  );
}
