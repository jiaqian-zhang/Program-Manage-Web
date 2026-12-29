import { MovableModule } from '../movable-module';
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  CreditCard,
  Receipt,
  UserCheck,
  Shield,
  Users,
  Plus,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  Trash2,
  Calendar,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { api, queryClient, ApiError } from '../../lib/pilot-api';
import { permissions, type Entity, type Identity } from '../../shared/pilot';

const refresh = () =>
  queryClient.invalidateQueries({
    predicate: (q) => q.queryKey[0] !== 'session',
  });
const selectClass = 'h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs';
type Payment = {
  id: string;
  amount: string;
  currency: string;
  reference_no: string;
  received_at: string;
  reversed_at: string | null;
  reverse_reason: string | null;
  method?: string;
  actor_name?: string | null;
  version: number;
};
export function FinancePanel({
  project,
  user,
}: {
  project: Entity;
  user: Identity;
}) {
  const [form, setForm] = useState({
    receivableId: '',
    amount: '',
    receivedAt: new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
    }).format(new Date()),
    referenceNo: '',
    method: '银行转账',
    confirmed: false,
  });
  const [key, setKey] = useState(() => crypto.randomUUID()),
    [reversing, setReversing] = useState<Payment | null>(null),
    [reason, setReason] = useState(''),
    [reverseKey, setReverseKey] = useState(() => crypto.randomUUID());
  const plans = useQuery({
    queryKey: ['finance-plans', project.id],
    queryFn: () =>
      api<{ items: Entity[] }>(
        `/records/receivables?projectId=${project.id}&limit=200`,
      ),
  });
  const [cursor, setCursor] = useState('');
  const payments = useQuery({
    queryKey: ['payments', project.id, cursor],
    queryFn: () =>
      api<{ items: Payment[]; nextCursor: string | null }>(
        `/payments?projectId=${project.id}&cursor=${cursor}`,
      ),
  });
  const summary = useQuery({
    queryKey: ['finance-summary', project.id],
    queryFn: () =>
      api<{
        customer: boolean;
        currency: string;
        contractAmount?: string;
        collected?: string;
        dueByMonthEnd?: string;
        nextMonthExpected?: string;
        overdueAmount?: string;
        overdueCount?: number;
        collectionProgress?: number;
        nextPlan?: {
          name: string;
          expectedDate: string;
          remaining: string;
        } | null;
      }>(`/projects/${project.id}/finance`),
  });
  const save = useMutation({
    mutationFn: () =>
      api('/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify({ ...form, projectId: project.id }),
      }),
    onSuccess: async () => {
      setForm({ ...form, amount: '', referenceNo: '', confirmed: false });
      setKey(crypto.randomUUID());
      await refresh();
    },
  });
  const reverse = useMutation({
    mutationFn: () =>
      api(`/payments/${reversing!.id}/reverse`, {
        method: 'POST',
        headers: { 'Idempotency-Key': reverseKey },
        body: JSON.stringify({ version: reversing!.version, reason }),
      }),
    onSuccess: async () => {
      setReversing(null);
      setReason('');
      await refresh();
    },
  });
  return (
    <MovableModule layoutId="finance" moduleTitle="财务汇总" className="space-y-4">
      <h2 className="text-xl font-semibold">
        回款记录 · {String(project.data.currency)}
      </h2>
      {summary.error && <p role="alert">{summary.error.message}</p>}
      {summary.data?.customer === false && (
        <p className="text-sm text-slate-500">内部项目不纳入回款视图。</p>
      )}
      {summary.data?.customer && (
        <div className="space-y-3.5" aria-label="回款四卡">
          <div className="grid gap-3.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['签约合同金额（含税）', summary.data.contractAmount],
              ['累计已确认收款', summary.data.collected],
              ['本月底前预计待收', summary.data.dueByMonthEnd],
              [
                '逾期未收',
                `${summary.data.overdueAmount}（${summary.data.overdueCount} 期）`,
              ],
              ['下月预估收款', summary.data.nextMonthExpected],
              ['回款进度（%）', String(summary.data.collectionProgress)],
            ].map(([name, value]) => (
              <div key={name} className="metric-card bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs text-xs font-semibold text-slate-500 tracking-wide">
                {name} <strong className="block text-xl font-extrabold text-slate-900 mt-1 tracking-tight">{value}</strong>
              </div>
            ))}
          </div>
          {summary.data.nextPlan && (
            <div className="rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/50 p-3.5 text-xs text-slate-700 flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>
                  下一期：<strong className="text-slate-900">{summary.data.nextPlan.name}</strong> · 预计{' '}
                  <span className="font-semibold">{summary.data.nextPlan.expectedDate}</span> · 待收{' '}
                  <strong className="text-indigo-700">{summary.data.nextPlan.remaining}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
      {user.permissions.includes('record_payment') && (
        <form
          className="panel-card grid gap-4 p-5 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="md:col-span-2 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Receipt className="size-4 text-indigo-600" aria-hidden="true" />
            <span className="text-sm font-bold text-slate-900">登记实际到账</span>
          </div>
          <label>
            回款计划
            <select
              aria-label="回款计划"
              className={`${selectClass} block w-full`}
              value={form.receivableId}
              onChange={(e) => {
                setKey(crypto.randomUUID());
                setForm({ ...form, receivableId: e.target.value });
              }}
              required
            >
              <option value="">请选择</option>
              {plans.data?.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {String(p.data.name)}
                </option>
              ))}
            </select>
          </label>
          {(['amount', 'receivedAt', 'referenceNo'] as const).map((f) => (
            <label key={f}>
              {f === 'amount'
                ? '回款金额'
                : f === 'receivedAt'
                  ? '到账日期'
                  : '交易流水号'}
              <Input
                required
                type={f === 'receivedAt' ? 'date' : 'text'}
                value={form[f]}
                onChange={(e) => {
                  setKey(crypto.randomUUID());
                  setForm({ ...form, [f]: e.target.value });
                }}
              />
            </label>
          ))}
          <label>
            到账方式
            <select
              aria-label="到账方式"
              className={`${selectClass} block w-full`}
              value={form.method}
              onChange={(e) => {
                setKey(crypto.randomUUID());
                setForm({ ...form, method: e.target.value });
              }}
            >
              {['银行转账', '支票', '现金', '其他'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="md:col-span-2">
            <input
              type="checkbox"
              checked={form.confirmed}
              onChange={(e) => {
                setKey(crypto.randomUUID());
                setForm({ ...form, confirmed: e.target.checked });
              }}
            />{' '}
            我已核对公司收款账户的实际到账与凭证；提交后立即计入已收款
          </label>
          <Button disabled={save.isPending} type="submit">
            {save.isPending ? '提交中…' : '确认回款'}
          </Button>
          {save.error && (
            <p role="alert" className="md:col-span-2">
              {save.error.message}
              {save.error instanceof ApiError &&
              Object.keys(save.error.fields).length
                ? `：${Object.values(save.error.fields).flat().join('；')}`
                : ''}
              。输入已保留。
            </p>
          )}
        </form>
      )}
      {(plans.error || payments.error) && (
        <p role="alert">{plans.error?.message ?? payments.error?.message}</p>
      )}
      {payments.data?.items.map((p) => (
        <MovableModule as="article" layoutId={p.id} moduleTitle={'回款记录'} key={p.id} className="panel-card p-4 space-y-2.5 transition-all">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className={`size-2.5 rounded-full ${p.reversed_at ? 'bg-rose-500' : 'bg-emerald-500'}`} />
              <strong className="text-base font-bold text-slate-900">
                {p.currency} {p.amount}
              </strong>
              <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                {p.method ?? '银行转账'}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-md font-semibold ${p.reversed_at ? 'bg-rose-50 text-rose-700 border border-rose-200/60' : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'}`}>
                {p.reversed_at ? '已冲销' : '已确认'}
              </span>
            </div>
            {!p.reversed_at && user.permissions.includes('reverse_payment') && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-lg text-xs font-medium text-amber-700 border-amber-200 hover:bg-amber-50"
                onClick={() => {
                  setReversing(p);
                  setReverseKey(crypto.randomUUID());
                }}
              >
                <RotateCcw className="size-3 mr-1" aria-hidden="true" />
                冲销
              </Button>
            )}
          </div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span>流水号：<code className="font-mono text-slate-700">{p.reference_no}</code></span>
            <span>·</span>
            <span>到账日：{String(p.received_at).slice(0, 10)}</span>
            {p.actor_name ? <span>· 登记人 {p.actor_name}</span> : null}
          </div>
          {p.reverse_reason && (
            <p className="text-xs bg-rose-50/70 border border-rose-100 p-2 rounded-lg text-rose-800">
              冲销原因：{p.reverse_reason}
            </p>
          )}
        </MovableModule>
      ))}
      {payments.data?.nextCursor && (
        <Button onClick={() => setCursor(payments.data!.nextCursor!)}>
          下一页
        </Button>
      )}
      {reversing && (
        <form
          className="space-y-3 rounded border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            reverse.mutate();
          }}
        >
          <label htmlFor="reverse-reason">
            冲销原因
            <Input
              id="reverse-reason"
              required
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReverseKey(crypto.randomUUID());
              }}
            />
          </label>
          <Button type="submit" disabled={reverse.isPending}>
            确认冲销
          </Button>{' '}
          <Button
            type="button"
            variant="outline"
            onClick={() => setReversing(null)}
          >
            取消
          </Button>
          {reverse.error && <p role="alert">{reverse.error.message}</p>}
        </form>
      )}
    </MovableModule>
  );
}
type Person = {
  id: string;
  name: string;
  login?: string | null;
  tenant_key?: string;
  open_id?: string;
  department?: string;
  title?: string;
  email?: string;
  wecom_id?: string;
  role: string;
  version: number;
  approval_status: string;
  local_disabled: boolean;
  provider_status: string;
  provider_checked_at?: string | null;
  provider_error?: string | null;
  grants: string[];
  revokes: string[];
};
type Role = {
  key: string;
  name: string;
  permissions: string[];
  version: number;
  members?: number;
};
const providerLabels: Record<string, string> = {
  active: '在职',
  frozen: '已冻结',
  deleted: '已离职',
  unknown: '未知',
};
function Memberships({ personId }: { personId: string }) {
  const q = useQuery({
    queryKey: ['person-memberships', personId],
    queryFn: () =>
      api<{
        items: {
          project_id: string;
          project_name: string;
          project_status: string;
          role: string;
        }[];
      }>(`/people/${personId}/memberships`),
  });
  return (
    <div className="w-full rounded border bg-slate-50 p-2 text-sm">
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data?.items.length === 0 && <p>尚未授权任何项目</p>}
      {q.data?.items.map((m) => (
        <p key={m.project_id}>
          {m.project_name}（{m.project_status}）· {m.role}
        </p>
      ))}
    </div>
  );
}
type LocalAccountDraft = {
  login: string;
  name: string;
  role: string;
  department: string;
  title: string;
  email: string;
};
function LocalAccountForm({
  roles,
  onDone,
}: {
  roles: Role[];
  onDone: () => void;
}) {
  const [draft, setDraft] = useState<LocalAccountDraft>({
    login: '',
    name: '',
    role: 'readonly',
    department: '',
    title: '',
    email: '',
  });
  const [issued, setIssued] = useState<{
    login: string;
    temporaryPassword: string;
  } | null>(null);
  const create = useMutation({
    mutationFn: () =>
      api<{ login: string; temporaryPassword: string }>('/people', {
        method: 'POST',
        body: JSON.stringify(draft),
      }),
    onSuccess: (r) => {
      setIssued({ login: r.login, temporaryPassword: r.temporaryPassword });
      void refresh();
    },
  });
  if (issued)
    return (
      <div className="space-y-2 rounded border border-emerald-200 bg-emerald-50 p-4">
        <p>
          账号 <strong>{issued.login}</strong>{' '}
          已创建。临时密码只显示这一次，请当面或通过安全渠道告知本人，首次登录必须修改：
        </p>
        <code className="block rounded bg-white p-2 text-lg">
          {issued.temporaryPassword}
        </code>
        <Button
          size="sm"
          onClick={() => {
            setIssued(null);
            onDone();
          }}
        >
          我已记录
        </Button>
      </div>
    );
  return (
    <form
      className="grid gap-2 rounded border bg-white p-4 md:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      {(
        [
          ['login', '登录名'],
          ['name', '姓名'],
          ['department', '部门'],
          ['title', '职位'],
          ['email', '邮箱'],
        ] as const
      ).map(([field, label]) => (
        <label key={field} htmlFor={`new-${field}`}>
          {label}
          <Input
            id={`new-${field}`}
            required={field === 'login' || field === 'name'}
            type={field === 'email' ? 'email' : 'text'}
            value={draft[field]}
            onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
          />
        </label>
      ))}
      <label htmlFor="new-role">
        角色
        <select
          id="new-role"
          className={`${selectClass} block w-full`}
          value={draft.role}
          onChange={(e) => setDraft({ ...draft, role: e.target.value })}
        >
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-2">
        <Button type="submit" disabled={create.isPending}>
          创建本地账号
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          取消
        </Button>
      </div>
      {create.error && (
        <p role="alert" className="md:col-span-3">
          {create.error.message}
          {create.error instanceof ApiError &&
          Object.keys(create.error.fields).length
            ? `：${Object.values(create.error.fields).flat().join('；')}`
            : ''}
        </p>
      )}
    </form>
  );
}
export function PeoplePanel() {
  const [cursor, setCursor] = useState(''),
    [editing, setEditing] = useState<Person | null>(null),
    [expanded, setExpanded] = useState<string | null>(null),
    [creating, setCreating] = useState(false),
    [resetResult, setResetResult] = useState<{
      id: string;
      temporaryPassword: string;
    } | null>(null),
    [filters, setFilters] = useState({
      q: '',
      department: '',
      role: '',
      status: '',
    });
  const people = useQuery({
    queryKey: ['people', cursor, filters],
    queryFn: () =>
      api<{ items: Person[]; nextCursor: string | null }>(
        `/people?${new URLSearchParams({ cursor, ...filters })}`,
      ),
  });
  const roles = useQuery({
    queryKey: ['roles'],
    queryFn: () => api<{ items: Role[] }>('/roles'),
  });
  const action = useMutation({
    mutationFn: (person: Person) =>
      api(`/people/${person.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          version: person.version,
          approvalStatus: person.approval_status,
          localDisabled: person.local_disabled,
          role: person.role,
          grants: person.grants,
          revokes: person.revokes,
          department: person.department ?? '',
          title: person.title ?? '',
          email: person.email ?? '',
          wecomId: person.wecom_id ?? '',
        }),
      }),
    onSuccess: async () => {
      setEditing(null);
      await refresh();
    },
  });
  const resetPassword = useMutation({
    mutationFn: (person: Person) =>
      api<{ temporaryPassword: string }>(`/people/${person.id}/password`, {
        method: 'POST',
        body: JSON.stringify({ version: person.version }),
      }),
    onSuccess: (r, person) => {
      setResetResult({ id: person.id, temporaryPassword: r.temporaryPassword });
      void refresh();
    },
  });
  const set = (key: keyof typeof filters, value: string) => {
    setFilters({ ...filters, [key]: value });
    setCursor('');
  };
  return (
    <MovableModule layoutId="people" moduleTitle="人员审批" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">人员审批与权限</h2>
          {people.data?.items && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70">
              {people.data.items.length} 位人员
            </span>
          )}
        </div>
        <Button
          className="rounded-xl h-9 px-4 text-xs font-semibold shadow-sm bg-slate-900 hover:bg-slate-800 text-white transition-all"
          onClick={() => setCreating(!creating)}
        >
          <Plus className="size-3.5 mr-1" aria-hidden="true" />
          新建本地账号
        </Button>
      </div>
      {creating && (
        <LocalAccountForm
          roles={roles.data?.items ?? []}
          onDone={() => setCreating(false)}
        />
      )}
      <div className="grid gap-2 rounded border bg-white p-3 md:grid-cols-4">
        <label htmlFor="people-q">
          姓名 / 邮箱
          <Input
            id="people-q"
            value={filters.q}
            onChange={(e) => set('q', e.target.value)}
          />
        </label>
        <label htmlFor="people-department">
          部门
          <Input
            id="people-department"
            value={filters.department}
            onChange={(e) => set('department', e.target.value)}
          />
        </label>
        <label htmlFor="people-role">
          角色
          <select
            id="people-role"
            className={`${selectClass} block w-full`}
            value={filters.role}
            onChange={(e) => set('role', e.target.value)}
          >
            <option value="">全部角色</option>
            {roles.data?.items.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="people-status">
          状态
          <select
            id="people-status"
            className={`${selectClass} block w-full`}
            value={filters.status}
            onChange={(e) => set('status', e.target.value)}
          >
            <option value="">全部状态</option>
            <option value="pending">待审批</option>
            <option value="active">在用</option>
            <option value="disabled">已停用/异常</option>
          </select>
        </label>
      </div>
      {people.error && <p role="alert">{people.error.message}</p>}
      {people.data?.items.length === 0 && <p>没有符合条件的人员</p>}
      {people.data?.items.map((p) => (
        <div
          key={p.id}
          className="panel-card p-5 space-y-3 transition-all flex flex-wrap justify-between gap-3"
        >
          <div className="space-y-1.5">
            <strong>{p.name}</strong>
            <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
              {roles.data?.items.find((r) => r.key === p.role)?.name ?? p.role}
            </span>
            <p className="text-xs text-slate-500">
              {[p.department, p.title, p.email].filter(Boolean).join(' · ') ||
                '尚未填写部门、职位、邮箱'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${p.approval_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                <span className={`size-1.5 rounded-full ${p.approval_status === 'approved' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {p.approval_status === 'approved' ? '已批准' : '待审批'}
              </span>
              <span>·</span>
              <span className={`font-medium ${p.local_disabled ? 'text-red-600' : 'text-slate-600'}`}>
                {p.local_disabled ? '本地停用' : '本地启用'}
              </span>
              <span>·</span>
              <span className="text-slate-500">
                飞书：{providerLabels[p.provider_status] ?? p.provider_status}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              {p.tenant_key === 'local'
                ? `本地账号：${p.login ?? ''}`
                : `飞书 ID：${p.open_id ?? '—'}`}{' '}
              · 企微 ID：{p.wecom_id || '未绑定'} · 最近同步：
              {p.provider_checked_at
                ? new Date(p.provider_checked_at).toLocaleString('zh-CN', {
                    timeZone: 'Asia/Shanghai',
                  })
                : '尚未复核'}
            </p>
            {p.provider_error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 p-1.5 rounded border border-red-200">
                同步异常：{p.provider_error}
              </p>
            )}
            {resetResult?.id === p.id && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                新的临时密码（只显示一次，首次登录必须修改）：
                <code className="ml-1 rounded bg-white px-2 py-0.5 font-bold text-emerald-900 border border-emerald-200">
                  {resetResult.temporaryPassword}
                </code>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 items-start">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg h-8 text-xs font-medium border-slate-200 hover:bg-slate-50"
                onClick={() => setExpanded(expanded === p.id ? null : p.id)}
              >
                {expanded === p.id ? '收起项目授权' : '项目授权'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg h-8 text-xs font-medium border-slate-200 hover:bg-slate-50"
                onClick={() => setEditing({ ...p })}
              >
                编辑权限
              </Button>
              {p.tenant_key === 'local' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg h-8 text-xs font-medium text-amber-700 border-amber-200 hover:bg-amber-50"
                  disabled={resetPassword.isPending}
                  onClick={() => resetPassword.mutate(p)}
                >
                  <KeyRound className="size-3 mr-1" aria-hidden="true" />
                  重置密码
                </Button>
              )}
            </div>
          {resetPassword.error && (
            <p role="alert" className="text-xs text-red-600">{resetPassword.error.message}</p>
          )}
          {expanded === p.id && <Memberships personId={p.id} />}
        </div>
      ))}
      {people.data?.nextCursor && (
        <Button onClick={() => setCursor(people.data!.nextCursor!)}>
          下一页
        </Button>
      )}
      {editing && (
        <form
          className="space-y-3 rounded border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate(editing);
          }}
        >
          <h3 className="font-semibold">{editing.name}</h3>
          <div className="grid gap-2 md:grid-cols-2">
            {(
              [
                ['department', '部门'],
                ['title', '职位'],
                ['email', '邮箱'],
                ['wecom_id', '企业微信 ID'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} htmlFor={`person-${field}`}>
                {label}
                <Input
                  id={`person-${field}`}
                  type={field === 'email' ? 'email' : 'text'}
                  value={editing[field] ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, [field]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <label className="block" htmlFor="person-role">
            角色{' '}
            <select
              id="person-role"
              className={selectClass}
              value={editing.role}
              onChange={(e) => setEditing({ ...editing, role: e.target.value })}
            >
              {roles.data?.items.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={editing.approval_status === 'approved'}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  approval_status: e.target.checked ? 'approved' : 'pending',
                })
              }
            />{' '}
            批准账号
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={editing.local_disabled}
              onChange={(e) =>
                setEditing({ ...editing, local_disabled: e.target.checked })
              }
            />{' '}
            停用账号
          </label>
          <p className="text-sm text-slate-500">
            个人禁止优先于角色授权。修改角色、审批、停用或例外后该人员需要重新登录；仅修改资料不影响登录。
          </p>
          {permissions.map((p) => (
            <label key={p} className="flex flex-wrap justify-between gap-2">
              {permissionLabels[p]}
              <select
                className={selectClass}
                value={
                  editing.revokes.includes(p)
                    ? 'deny'
                    : editing.grants.includes(p)
                      ? 'allow'
                      : 'inherit'
                }
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    grants: [
                      ...editing.grants.filter((v) => v !== p),
                      ...(e.target.value === 'allow' ? [p] : []),
                    ],
                    revokes: [
                      ...editing.revokes.filter((v) => v !== p),
                      ...(e.target.value === 'deny' ? [p] : []),
                    ],
                  })
                }
              >
                <option value="inherit">继承角色</option>
                <option value="allow">额外允许</option>
                <option value="deny">禁止</option>
              </select>
            </label>
          ))}
          <Button type="submit" disabled={action.isPending}>
            保存权限
          </Button>{' '}
          <Button
            variant="outline"
            type="button"
            onClick={() => setEditing(null)}
          >
            取消
          </Button>
          {action.error && <p role="alert">{action.error.message}</p>}
        </form>
      )}
    </MovableModule>
  );
}
export const permissionLabels: Record<string, string> = {
  view_all_projects: '查看全部项目',
  create_project: '创建项目',
  edit_project: '编辑项目',
  assign_members: '分配成员',
  view_resources: '查看资源',
  manage_automation: '管理自动化',
  view_project_finance: '查看财务',
  manage_receivable_plan: '管理回款计划',
  record_payment: '登记回款',
  reverse_payment: '冲销回款',
  view_project_config: '查看配置',
  manage_project_config: '管理配置',
  manage_accounts: '管理账号',
};
export function RolePanel() {
  const q = useQuery({
    queryKey: ['roles'],
    queryFn: () => api<{ items: Role[] }>('/roles'),
  });
  const [editing, setEditing] = useState<Role | null>(null);
  const [removing, setRemoving] = useState<Role | null>(null);
  const remove = useMutation({
    mutationFn: (role: Role) =>
      api(`/roles/${role.key}`, {
        method: 'DELETE',
        body: JSON.stringify({ version: role.version }),
      }),
    onSuccess: async () => {
      setRemoving(null);
      await refresh();
    },
  });
  const save = useMutation({
    mutationFn: () =>
      api(`/roles/${editing!.key}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editing!.name,
          version: editing!.version,
          permissions: editing!.permissions,
        }),
      }),
    onSuccess: async () => {
      setEditing(null);
      await refresh();
    },
  });
  return (
    <MovableModule layoutId="roles" moduleTitle="角色权限" className="space-y-3">
      <h2 className="text-xl font-semibold">角色权限</h2>
      <Button
        onClick={() =>
          setEditing({
            key: `custom_${crypto.randomUUID().replaceAll('-', '')}`,
            name: '',
            permissions: [],
            version: 0,
          })
        }
      >
        新建角色
      </Button>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data?.items.map((r) => (
        <MovableModule as="article" layoutId={r.key} moduleTitle={'角色配置'} key={r.key} className="panel-card p-5 space-y-3 transition-all">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Shield className="size-4 text-indigo-600" aria-hidden="true" />
              <strong className="text-base font-bold text-slate-900">{r.name}</strong>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${r.key.startsWith('custom_') ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
                {r.key.startsWith('custom_') ? '自定义角色' : '内置角色'}
              </span>
              <span className="text-xs text-slate-500">使用人数 {r.members ?? 0}</span>
            </div>
            <div className="flex gap-1.5">
              {r.key !== 'super_admin' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg h-8 text-xs font-medium border-slate-200 hover:bg-slate-50"
                  onClick={() => setEditing({ ...r })}
                >
                  编辑角色
                </Button>
              )}
              {r.key.startsWith('custom_') && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg h-8 text-xs font-medium text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => setRemoving(r)}
                >
                  删除角色
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {r.permissions.length > 0 ? (
              r.permissions.map((p) => (
                <span key={p} className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-50 text-slate-700 border border-slate-200/70">
                  {permissionLabels[p]}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">仅项目成员范围</span>
            )}
          </div>
          {removing?.key === r.key && (
            <div
              role="alertdialog"
              aria-label="确认删除角色"
              className="mt-2 space-y-2 rounded border border-red-200 p-3"
            >
              <p>确认删除角色“{r.name}”？仅未被人员使用的自定义角色可删除。</p>
              {remove.error && <p role="alert">{remove.error.message}</p>}
              <Button
                size="sm"
                disabled={remove.isPending}
                onClick={() => remove.mutate(r)}
              >
                确认删除角色
              </Button>{' '}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRemoving(null)}
              >
                取消
              </Button>
            </div>
          )}
        </MovableModule>
      ))}
      {editing && (
        <form
          className="space-y-3 rounded border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <label htmlFor="role-name">
            角色名称
            <Input
              id="role-name"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </label>
          {permissions.map((p) => (
            <label key={p} className="block">
              <input
                type="checkbox"
                checked={editing.permissions.includes(p)}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    permissions: e.target.checked
                      ? [...editing.permissions, p]
                      : editing.permissions.filter((v) => v !== p),
                  })
                }
              />{' '}
              {permissionLabels[p]}
            </label>
          ))}
          <Button type="submit" disabled={save.isPending}>
            保存角色
          </Button>{' '}
          <Button
            type="button"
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
}
export function MembersPanel({
  projectId,
  canAssign,
}: {
  projectId: string;
  canAssign: boolean;
}) {
  const q = useQuery({
    queryKey: ['members', projectId],
    queryFn: () =>
      api<{
        items: {
          person_id: string;
          name: string;
          role: string;
          version: number;
        }[];
      }>(`/projects/${projectId}/members`),
  });
  const change = useMutation({
    mutationFn: (m: { person_id: string; role: string; version: number }) =>
      api(`/projects/${projectId}/members`, {
        method: 'PUT',
        body: JSON.stringify({
          personId: m.person_id,
          role: m.role,
          version: m.version,
        }),
      }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (m: { person_id: string; version: number }) =>
      api(`/projects/${projectId}/members/${m.person_id}`, {
        method: 'DELETE',
        body: JSON.stringify({ version: m.version }),
      }),
    onSuccess: refresh,
  });
  const people = useQuery({
    queryKey: ['people-options'],
    queryFn: () =>
      api<{ items: { id: string; name: string }[] }>('/people/options'),
  });
  const [personId, setPersonId] = useState(''),
    [role, setRole] = useState('执行人');
  const save = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/members`, {
        method: 'PUT',
        body: JSON.stringify({ personId, role }),
      }),
    onSuccess: refresh,
  });
  return (
    <MovableModule layoutId="members" moduleTitle="项目成员" className="space-y-3">
      <h2 className="text-xl font-semibold">项目成员</h2>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data?.items.map((m) => (
        <div
          key={m.person_id}
          className="panel-card p-4 flex flex-wrap items-center justify-between gap-3 transition-all"
        >
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
              {m.name.slice(0, 1)}
            </div>
            <span className="text-sm font-semibold text-slate-900">
              {m.name} · {m.role}
            </span>
          </div>
          {canAssign && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500">
                调整为{' '}
                <select
                  aria-label={`调整 ${m.name} 的项目角色`}
                  className={`${selectClass} h-8 text-xs py-1`}
                  value={m.role}
                  onChange={(e) =>
                    change.mutate({ ...m, role: e.target.value })
                  }
                >
                  {['项目负责人', '执行人', '只读成员'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <Button
                size="sm"
                variant="outline"
                className="h-8 rounded-lg text-xs font-medium text-red-600 border-red-200 hover:bg-red-50"
                aria-label={`移除成员 ${m.name}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(m)}
              >
                <Trash2 className="size-3 mr-1" aria-hidden="true" />
                移除
              </Button>
            </div>
          )}
        </div>
      ))}
      {(change.error || remove.error) && (
        <p role="alert">{change.error?.message ?? remove.error?.message}</p>
      )}
      {canAssign && (
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <label>
            人员{' '}
            <select
              required
              className={selectClass}
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
            >
              <option value="">请选择</option>
              {people.data?.items.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            项目角色{' '}
            <select
              className={selectClass}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {['项目负责人', '执行人', '只读成员'].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={save.isPending}>
            保存成员
          </Button>
          {save.error && <p role="alert">{save.error.message}</p>}
        </form>
      )}
    </MovableModule>
  );
}
