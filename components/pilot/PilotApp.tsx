import { MovableModule } from '../movable-module';
import { scalar } from '../../lib/pilot-value';
import { WorkspaceViewport } from '../workspace-viewport';
import { Component, useEffect, useState, type ReactNode } from 'react';
import {
  QueryClientProvider,
  useQuery,
  useMutation,
} from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Sliders,
  FolderKanban,
  CheckSquare,
  BarChart3,
  Milestone,
  ListChecks,
  ShieldCheck,
  FileText,
  CreditCard,
  Receipt,
  Users,
  UserCheck,
  Shield,
  History,
  FileCode2,
  KeyRound,
  Activity,
  FileSpreadsheet,
  Plus,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Trash2,
  Building2,
  Copy,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { api, queryClient, setCsrf, ApiError } from '../../lib/pilot-api';
import type { LucideIcon } from 'lucide-react';
import type {
  Entity,
  Identity,
  Kind,
  ProjectFilters,
} from '../../shared/pilot';
import { TimelinePanel } from './TimelinePanel';
import {
  AuditPanel,
  MyTasks,
  PortfolioTimeline,
  ResourcePanel,
  RemediationForm,
  DocumentTools,
  ConfigSummary,
} from './WorkPanels';
import { EntityEditor, labels, type FieldSchema } from './EntityEditor';
import { optionGroups } from '../../shared/pilot';
import {
  FinancePanel,
  PeoplePanel,
  MembersPanel,
  RolePanel,
} from './PilotPanels';

const sections: Record<Kind, string> = {
  projects: '项目总览',
  milestones: '里程碑',
  tasks: '任务',
  quality: '交付验证',
  documents: '资料库',
  receivables: '回款计划',
  configuration: '配置与模板',
};

const navIcons: Record<View, LucideIcon> = {
  projects: FolderKanban,
  'portfolio-timeline': Layers,
  mytasks: CheckSquare,
  resources: BarChart3,
  milestones: Milestone,
  tasks: ListChecks,
  quality: ShieldCheck,
  documents: FileText,
  receivables: CreditCard,
  configuration: Sliders,
  payments: Receipt,
  members: Users,
  timeline: Layers,
  people: UserCheck,
  roles: Shield,
  audits: History,
  'config-audits': FileCode2,
  'permission-audits': KeyRound,
  operations: Activity,
  weekly: FileSpreadsheet,
};
type View =
  | Kind
  | 'payments'
  | 'people'
  | 'members'
  | 'roles'
  | 'audits'
  | 'config-audits'
  | 'permission-audits'
  | 'operations'
  | 'weekly'
  | 'timeline'
  | 'mytasks'
  | 'portfolio-timeline'
  | 'resources';
function RecordDetails({ compact, children }: { compact: boolean; children: ReactNode }) {
  return compact ? (
    <details className="record-disclosure">
      <summary>查看全部资料</summary>
      {children}
    </details>
  ) : <>{children}</>;
}
function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (Array.isArray(value)) return value.map(display).join('、');
  if (typeof value === 'object')
    return Object.entries(value)
      .map(([k, v]) => `${labels[k] ?? k}：${display(v)}`)
      .join('；');
  return scalar(value);
}
// A render error inside one panel must not blank the whole workspace.
class PanelBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(previous: { resetKey: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.error)
      this.setState({ error: null });
  }
  render() {
    if (this.state.error)
      return (
        <section className="panel-card space-y-3 p-5">
          <h2 className="text-base font-bold text-slate-900">此视图渲染失败</h2>
          <p role="alert" className="text-sm text-red-700">
            {this.state.error.message}
          </p>
          <p className="text-xs text-slate-500">
            数据已保存，未丢失；请切换其他页面或刷新后重试。
          </p>
          <Button
            variant="outline"
            className="rounded-xl h-9 px-4 text-xs font-medium"
            onClick={() => this.setState({ error: null })}
          >
            重试
          </Button>
        </section>
      );
    return this.props.children;
  }
}
export default function PilotApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <Session />
    </QueryClientProvider>
  );
}
function Session() {
  const session = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      const r = await api<{ user: Identity; csrf: string }>('/auth/session');
      setCsrf(r.csrf);
      return r;
    },
  });
  const sessionUserId = session.data?.user.id;
  useEffect(() => {
    if (!sessionUserId) return;
    let last = 0;
    const active = () => {
      if (Date.now() - last < 60000 || document.visibilityState !== 'visible')
        return;
      last = Date.now();
      void api('/auth/activity', { method: 'POST' }).catch(() =>
        queryClient.invalidateQueries({ queryKey: ['session'] }),
      );
    };
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    return () => {
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
    };
  }, [sessionUserId]);
  if (session.isPending)
    return (
      <main className="p-8">
        <output>正在检查登录状态…</output>
      </main>
    );
  if (session.error) {
    const login =
      session.error instanceof ApiError && session.error.status === 401;
    return login ? (
      <LoginPage onLoggedIn={() => session.refetch()} />
    ) : (
      <main className="mx-auto mt-20 max-w-lg space-y-5 rounded-xl border bg-white p-8">
        <h1 className="text-2xl font-semibold">GSAI 项目管理</h1>
        <p>{session.error.message}</p>
        <Button onClick={() => session.refetch()}>重试连接</Button>
      </main>
    );
  }
  const user = session.data!.user;
  if (user.mustChangePassword)
    return (
      <main className="mx-auto mt-20 max-w-lg space-y-4 rounded-xl border bg-white p-8">
        <h1 className="text-2xl font-semibold">请先修改初始密码</h1>
        <p className="text-sm text-slate-500">
          管理员为你设置的是临时密码，修改后才能进入工作台。
        </p>
        <PasswordForm onDone={() => session.refetch()} />
        <Logout />
      </main>
    );
  if (
    user.approvalStatus !== 'approved' ||
    user.localDisabled ||
    user.providerStatus !== 'active'
  )
    return (
      <main className="mx-auto mt-20 max-w-lg space-y-4 p-8">
        <h1 className="text-2xl font-semibold">账号尚不可用</h1>
        <p>
          {user.approvalStatus !== 'approved'
            ? '已完成身份认证，请等待管理员审批。'
            : '账号已停用，请联系管理员。'}
        </p>
        <Button onClick={() => session.refetch()}>刷新状态</Button>
        <Logout />
      </main>
    );
  return <Workspace key={user.id} user={user} />;
}
function LoginPage({ onLoggedIn }: { onLoggedIn: () => void }) {
  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () => api<{ feishu: boolean; local: boolean }>('/auth/providers'),
    refetchInterval: false,
  });
  const [form, setForm] = useState({ login: '', password: '' });
  const login = useMutation({
    mutationFn: () =>
      api<{ ok: boolean }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(form),
      }),
    onSuccess: onLoggedIn,
  });
  return (
    <div className="ink-login auth-backdrop">
      <aside className="ink-login-intro" aria-label="项目协作">
        <h2>项目有序，<br />协作从容。</h2>
        <p>计划、进度与交付资料，在一处管理。</p>
        {/* oxlint-disable-next-line next/no-img-element -- Vite CSR: local vector asset with explicit dimensions, no Next.js runtime. */}
        <img className="workspace-illustration" src="/project-lines.svg" width="560" height="260" alt="" aria-hidden="true" />
      </aside>

      <main className="ink-login-form auth-glass-card space-y-6">
        <div className="ink-login-heading space-y-2.5">
          <div className="ink-brand size-12 flex items-center justify-center text-white">
            <Building2 className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">GSAI 项目管理</h1>
            <p className="text-sm text-muted-foreground mt-2">
              使用你的工作账号登录
            </p>
          </div>
        </div>

        {providers.data?.local !== false && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate();
            }}
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 tracking-wide" htmlFor="login-name">
                登录名
              </label>
              <Input
                id="login-name"
                autoComplete="username"
                required
                placeholder="请输入账号登录名"
                className="h-10.5 rounded-xl border-slate-200 bg-white/90 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-xs"
                value={form.login}
                onChange={(e) => setForm({ ...form, login: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 tracking-wide" htmlFor="login-password">
                密码
              </label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="请输入登录密码"
                className="h-10.5 rounded-xl border-slate-200 bg-white/90 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-xs"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <Button
              type="submit"
              disabled={login.isPending}
              className="w-full h-10.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium shadow-md shadow-slate-900/15 transition-all text-sm"
            >
              {login.isPending ? '登录中…' : '登录'}
            </Button>
            {login.error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200/80 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-red-500" aria-hidden="true" />
                <span>{login.error.message}</span>
              </div>
            )}
          </form>
        )}

        {providers.data?.feishu && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-500 text-center">
              通过飞书登录后，由管理员审批开通。
            </p>
            <a
              className="flex items-center justify-center gap-2 w-full h-10.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-medium shadow-md shadow-blue-500/20 transition-all"
              href="/api/v1/auth/start"
            >
              使用飞书登录
            </a>
          </div>
        )}

        {providers.data && !providers.data.local && !providers.data.feishu && (
          <p role="alert" className="text-xs text-center text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
            尚未启用任何登录方式，请联系管理员。
          </p>
        )}
        {providers.error && <p role="alert" className="text-xs text-red-600">{providers.error.message}</p>}

        <div className="pt-2 text-sm text-slate-500">
          需要开通账号？请联系管理员。
        </div>
      </main>
    </div>
  );
}
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  });
  const change = useMutation({
    mutationFn: () =>
      api('/auth/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      }),
    onSuccess: () => {
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      onDone();
    },
  });
  const mismatch = form.confirm !== '' && form.confirm !== form.newPassword;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!mismatch) change.mutate();
      }}
    >
      {(
        [
          ['currentPassword', '当前密码', 'current-password'],
          ['newPassword', '新密码（至少 10 位，含字母和数字）', 'new-password'],
          ['confirm', '重复新密码', 'new-password'],
        ] as const
      ).map(([key, label, autoComplete]) => (
        <label className="block" key={key} htmlFor={`pw-${key}`}>
          {label}
          <Input
            id={`pw-${key}`}
            type="password"
            autoComplete={autoComplete}
            required
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        </label>
      ))}
      {mismatch && <p role="alert">两次输入的新密码不一致</p>}
      <Button type="submit" disabled={change.isPending || mismatch}>
        保存新密码
      </Button>
      {change.error && (
        <p role="alert">
          {change.error.message}
          {change.error instanceof ApiError &&
          Object.keys(change.error.fields).length
            ? `：${Object.values(change.error.fields).flat().join('；')}`
            : ''}
        </p>
      )}
    </form>
  );
}
function Logout() {
  const action = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.clear();
      window.location.assign('/');
    },
  });
  return (
    <>
      <Button
        variant="outline"
        disabled={action.isPending}
        onClick={() => action.mutate()}
      >
        退出登录
      </Button>
      {action.error && <p role="alert">{action.error.message}</p>}
    </>
  );
}
function Workspace({ user }: { user: Identity }) {
  const [view, setView] = useState<View>('projects'),
    [selectedProject, setProject] = useState<Entity | null>(null),
    [passwordOpen, setPasswordOpen] = useState(false);
  const currentProject = useQuery({
    queryKey: ['selected-project', selectedProject?.id],
    enabled: !!selectedProject,
    queryFn: () => api<Entity>(`/records/projects/${selectedProject!.id}`),
  });
  const project = currentProject.error
    ? null
    : (currentProject.data ?? selectedProject);
  const [filters, setFilters] = useState<ProjectFilters>({
    q: '',
    nature: '',
    businessType: '',
    ownerId: '',
    health: '',
    statuses: '',
  });
  const has = (p: string) => user.permissions.includes(p);
  const contracts = useQuery({
    queryKey: ['contracts'],
    queryFn: () => api<{ schemas: Record<Kind, FieldSchema> }>('/contracts'),
  });
  const nav: { key: View; label: string; show: boolean }[] = [
    ...Object.entries(sections).map(([key, label]) => ({
      key: key as View,
      label,
      show:
        key === 'projects' || key === 'configuration'
          ? key !== 'configuration' || has('view_project_config')
          : !!project && (key !== 'receivables' || has('view_project_finance')),
    })),
    { key: 'portfolio-timeline', label: '多项目甘特', show: !project },
    { key: 'mytasks', label: '我的任务', show: true },
    { key: 'resources', label: '资源投入', show: has('view_resources') },
    {
      key: 'payments',
      label: '回款记录',
      show: !!project && has('view_project_finance'),
    },
    { key: 'members', label: '项目成员', show: !!project },
    { key: 'people', label: '人员审批', show: has('manage_accounts') },
    { key: 'roles', label: '角色权限', show: has('manage_accounts') },
    { key: 'audits', label: '修改记录', show: true },
    {
      key: 'config-audits',
      label: '配置审计',
      show: has('view_project_config'),
    },
    {
      key: 'permission-audits',
      label: '权限审计',
      show: has('manage_accounts'),
    },
    { key: 'operations', label: '运行状态', show: has('manage_accounts') },
    { key: 'weekly', label: '周报草稿', show: !!project },
  ];
  return (
    <div className="ink-workspace min-h-screen text-slate-900 antialiased">
      <header className="glass-nav-header sticky top-0 z-40 px-5 md:px-8 py-3 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-3.5">
          <div className="ink-brand size-9 flex items-center justify-center text-white">
            <Building2 className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900">GSAI 项目管理</h1>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                内部试用
              </span>
            </div>
            <p className="text-xs text-slate-500">
              多人内部试用 · {user.name}
              {user.provider === 'local' ? '（本地账号）' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 bg-white/90 border border-slate-200/80 rounded-full pl-1.5 pr-3 py-1 shadow-2xs">
            <div className="size-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold shadow-2xs">
              {user.name.slice(0, 1)}
            </div>
            <span className="text-xs font-medium text-slate-700">{user.name}</span>
          </div>
          {user.provider === 'local' && (
            <Button
              variant="outline"
              size="sm"
              className="h-8.5 rounded-xl text-xs font-medium border-slate-200/80 bg-white hover:bg-slate-50 transition-all shadow-2xs"
              onClick={() => setPasswordOpen(!passwordOpen)}
            >
              <KeyRound className="size-3.5 mr-1 text-slate-500" aria-hidden="true" />
              修改密码
            </Button>
          )}
          <Logout />
        </div>
      </header>
      {passwordOpen && (
        <div className="mx-auto max-w-lg p-4">
          <section className="space-y-3 rounded-xl border bg-white p-5">
            <h2 className="text-lg font-semibold">修改密码</h2>
            <PasswordForm onDone={() => setPasswordOpen(false)} />
          </section>
        </div>
      )}
      <div className="ink-layout mx-auto grid max-w-[1440px] gap-8 p-4 md:p-8 md:grid-cols-[190px_minmax(0,1fr)]">
        <nav
          aria-label="工作台导航"
          className="ink-navigation flex flex-wrap content-start gap-1.5 md:flex-col"
        >
          <div className="w-full text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 pt-1 pb-1 hidden md:block">
            {project ? '项目工作区' : '工作台导航'}
          </div>
          {nav
            .filter((n) => n.show)
            .map((n) => {
              const Icon = navIcons[n.key] ?? Layers;
              const isActive = view === n.key;
              return (
                <Button
                  className={`justify-start h-9 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 border-transparent bg-transparent'
                  }`}
                  key={n.key}
                  aria-current={isActive ? 'page' : undefined}
                  variant={isActive ? 'default' : 'outline'}
                  onClick={() => setView(n.key)}
                >
                  <Icon className={`size-4 mr-2 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} aria-hidden="true" />
                  {n.label}
                </Button>
              );
            })}
        </nav>
        <main className="min-w-0 space-y-5">
          <WorkspaceViewport key={`${view}:${project?.id ?? ''}`} scope={`${user.id}:${view}:${project?.id ?? ''}`} label={nav.find((item) => item.key === view)?.label ?? '项目甘特'}>
          <PanelBoundary resetKey={`${view}:${project?.id ?? ''}`}>
          {project && (
            <div className="ink-project-banner rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-indigo-100/80 text-indigo-700 flex items-center justify-center shadow-2xs">
                  <FolderKanban className="size-4.5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">当前项目：</span>
                    <strong className="text-base font-bold text-slate-900">{scalar(project.data.name)}</strong>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="bg-white/90 px-2 py-0.5 rounded-md border border-slate-200 text-slate-600 font-medium">
                      {scalar(project.data.nature)}
                    </span>
                    <span>·</span>
                    <span>{scalar(project.data.businessType)}</span>
                    <span>·</span>
                    <span className="font-medium text-slate-700">{scalar(project.data.currency)}</span>
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl h-8.5 text-xs font-medium bg-white hover:bg-slate-50 border-slate-200 shadow-2xs"
                onClick={() => {
                  setProject(null);
                  setView('projects');
                }}
              >
                <ArrowLeft className="size-3.5 mr-1 text-slate-500" aria-hidden="true" />
                返回项目总览
              </Button>
            </div>
          )}
          {contracts.error && <p role="alert">{contracts.error.message}</p>}
          {currentProject.error && (
            <p role="alert">
              {currentProject.error.message}；项目访问状态已变化，请返回总览。
            </p>
          )}
          {view === 'projects' && (
            <>
              <PortfolioFilters value={filters} onChange={setFilters} />
              <Portfolio filters={filters} />
            </>
          )}
          {project && (
            <Button variant="outline" onClick={() => setView('timeline')}>
              项目甘特与交付路线
            </Button>
          )}
          {view === 'timeline' && project && contracts.data && (
            <TimelinePanel
              project={project}
              schemas={contracts.data.schemas}
              canManage={Boolean(project.canEdit)}
              canFinance={has('view_project_finance')}
            />
          )}
          {view in sections && contracts.data && (
            <Records
              key={`${view}:${project?.id ?? ''}:${view === 'projects' ? JSON.stringify(filters) : ''}`}
              filters={filters}
              kind={view as Kind}
              schema={contracts.data.schemas[view as Kind]}
              projectId={project?.id ?? ''}
              user={user}
              onChoose={(p) => {
                setProject(p);
                setView('milestones');
              }}
            />
          )}
          {view === 'payments' && project && (
            <FinancePanel project={project} user={user} />
          )}
          {view === 'people' && <PeoplePanel />}
          {view === 'roles' && <RolePanel />}
          {view === 'members' && project && (
            <MembersPanel
              projectId={project.id}
              canAssign={has('assign_members')}
            />
          )}
          {view === 'portfolio-timeline' && !project && (
            <>
              <PortfolioFilters value={filters} onChange={setFilters} />
              <PortfolioTimeline
                filters={filters}
                onOpen={(id) => {
                  setProject({
                    id,
                    kind: 'projects',
                    projectId: null,
                    version: 0,
                    data: {},
                    createdAt: '',
                    updatedAt: '',
                  });
                  setView('milestones');
                }}
              />
            </>
          )}
          {view === 'mytasks' && <MyTasks user={user} />}
          {view === 'resources' && <ResourcePanel />}
          {view === 'audits' && (
            <AuditPanel
              key={project?.id ?? 'all'}
              projectId={project?.id}
              title="修改记录"
            />
          )}
          {view === 'config-audits' && (
            <AuditPanel key="config" title="配置审计" defaultCategory="配置" />
          )}
          {view === 'permission-audits' && (
            <AuditPanel
              key="permission"
              title="权限审计"
              defaultCategory="权限"
            />
          )}
          {view === 'operations' && <Operations />}
            {view === 'weekly' && project && <Weekly project={project} />}
          </PanelBoundary>
          </WorkspaceViewport>
        </main>
      </div>
    </div>
  );
}
function PortfolioFilters({
  value,
  onChange,
}: {
  value: ProjectFilters;
  onChange: (value: ProjectFilters) => void;
}) {
  const people = useQuery({
    queryKey: ['people-options'],
    queryFn: () =>
      api<{ items: { id: string; name: string }[] }>('/people/options'),
  });
  return (
    <MovableModule layoutId="filters" moduleTitle="项目筛选"
      aria-label="组合筛选"
      className="grid gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs md:grid-cols-3"
    >
      <label htmlFor="filter-search">
        筛选关键词
        <Input
          id="filter-search"
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
        />
      </label>
      <label htmlFor="filter-business">
        筛选业务类型
        <Input
          id="filter-business"
          value={value.businessType}
          onChange={(e) => onChange({ ...value, businessType: e.target.value })}
          placeholder="精确匹配"
        />
      </label>
      <label>
        筛选负责人
        <select
          className="block h-10 w-full rounded border"
          value={value.ownerId}
          onChange={(e) => onChange({ ...value, ownerId: e.target.value })}
        >
          <option value="">全部负责人</option>
          {people.data?.items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        筛选项目性质
        <select
          className="block h-10 w-full rounded border"
          value={value.nature}
          onChange={(e) => onChange({ ...value, nature: e.target.value })}
        >
          {['', '客户项目', '内部项目'].map((n) => (
            <option key={n} value={n}>
              {n || '全部项目'}
            </option>
          ))}
        </select>
      </label>
      <label>
        筛选健康度
        <select
          className="block h-10 w-full rounded border"
          value={value.health}
          onChange={(e) => onChange({ ...value, health: e.target.value })}
        >
          {['', '正常', '预警', '严重'].map((n) => (
            <option key={n} value={n}>
              {n || '全部健康度'}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>筛选状态（可多选）</legend>
        {['未开始', '进行中', '阻塞', '已完成', '已取消'].map((state) => (
          <label key={state} className="mr-2 inline-block">
            <input
              type="checkbox"
              checked={value.statuses.split(',').includes(state)}
              onChange={(e) =>
                onChange({
                  ...value,
                  statuses: [
                    ...value.statuses
                      .split(',')
                      .filter((v) => v && v !== state),
                    ...(e.target.checked ? [state] : []),
                  ].join(','),
                })
              }
            />{' '}
            {state}
          </label>
        ))}
      </fieldset>
    </MovableModule>
  );
}
function Portfolio({ filters }: { filters: ProjectFilters }) {
  const q = useQuery({
    queryKey: ['portfolio', filters],
    queryFn: () =>
      api<{
        projects: number;
        active: number;
        actual: number;
        planned: number;
        healthy: number;
        warning: number;
        critical: number;
        upcoming: number;
        blocked: number;
        multi_owner: number;
        finance: {
          currency: string;
          projects: number;
          contract: string;
          received: string;
          dueByMonthEnd: string;
          nextMonthExpected: string;
          overdue: string;
        }[];
      }>('/portfolio?' + new URLSearchParams(filters)),
  });
  const [mode, setMode] = useState<'delivery' | 'business'>('delivery');
  const deviation =
    q.data && q.data.projects > 0 ? q.data.actual - q.data.planned : null;
  return (
    <MovableModule layoutId="metrics" moduleTitle="项目指标" className="space-y-4" aria-label="项目指标">
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data && q.data.finance.length > 0 && (
        <div className="flex items-center justify-between">
          <fieldset className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-200">
            <legend className="sr-only">视图模式</legend>
            {(['delivery', 'business'] as const).map((m) => (
              <Button
                key={m}
                size="sm"
                variant={mode === m ? 'default' : 'outline'}
                className={`h-7.5 px-3.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-xs border-transparent'
                    : 'bg-transparent text-slate-600 hover:text-slate-900 border-transparent'
                }`}
                onClick={() => setMode(m)}
              >
                {m === 'delivery' ? '交付' : '经营'}
              </Button>
            ))}
          </fieldset>
        </div>
      )}
      {mode === 'delivery' && (
        <div className="portfolio-metrics">
          {[
            ['授权项目', q.data?.projects],
            ['进行中', q.data?.active],
            ['未来14天里程碑', q.data?.upcoming],
            ['有阻塞项目', q.data?.blocked],
            ['负责至少3个活跃项目', q.data?.multi_owner],
            ['实际进度（%）', q.data?.actual],
            ['计划进度（%）', q.data?.planned],
            [
              '进度偏差（%）',
              deviation === null
                ? undefined
                : `${deviation > 0 ? '+' : ''}${deviation}`,
            ],
          ].map(([name, value], index) => (
            <div key={name} className={`portfolio-metric ${index < 4 ? 'portfolio-metric-primary' : ''}`}>
              <div className="metric-label">{name}</div>
              <div className="metric-value">
                <strong>{value ?? '—'}</strong>
              </div>
            </div>
          ))}
          <div
            className="metric-health flex flex-wrap items-center justify-between gap-3"
            aria-label="健康度分布"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">健康度分布</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/70">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                正常 {q.data?.healthy ?? '—'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 border border-amber-200/70">
                <span className="size-1.5 rounded-full bg-amber-500" />
                预警 {q.data?.warning ?? '—'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-200/70">
                <span className="size-1.5 rounded-full bg-red-500" />
                严重 {q.data?.critical ?? '—'}
              </span>
            </div>
          </div>
        </div>
      )}
      {mode === 'business' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 font-medium">
            仅客户项目纳入；不同币种分别汇总，不直接相加。
          </p>
          {q.data?.finance.map((f) => (
            <div
              key={f.currency}
              className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50/20 to-purple-50/20 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="size-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    {f.currency === 'USD' ? '$' : '¥'}
                  </span>
                  <strong className="text-base font-bold text-slate-900">
                    {f.currency} · {f.projects} 个客户项目
                  </strong>
                </div>
              </div>
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-5 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-slate-500 mb-0.5">签约合同金额</div>
                  <div className="text-sm font-bold text-slate-900">签约合同金额 {f.contract}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-emerald-700 mb-0.5">累计已确认收款</div>
                  <div className="text-sm font-bold text-emerald-900">累计已确认收款 {f.received}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-blue-700 mb-0.5">本月底前预计待收</div>
                  <div className="text-sm font-bold text-blue-900">本月底前预计待收 {f.dueByMonthEnd}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-100">
                  <div className="text-purple-700 mb-0.5">下月预估收款</div>
                  <div className="text-sm font-bold text-purple-900">下月预估收款 {f.nextMonthExpected}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-100">
                  <div className="text-rose-700 mb-0.5">逾期未收</div>
                  <div className="text-sm font-bold text-rose-900">逾期未收 {f.overdue}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </MovableModule>
  );
}
function Records({
  kind,
  schema,
  projectId,
  user,
  onChoose,
  filters,
}: {
  kind: Kind;
  schema: FieldSchema;
  projectId: string;
  user: Identity;
  onChoose: (p: Entity) => void;
  filters: ProjectFilters;
}) {
  const [q, setQ] = useState(''),
    [cursor, setCursor] = useState(''),
    [editor, setEditor] = useState<Entity | null | undefined>(),
    [deleting, setDeleting] = useState<Entity | null>(null),
    [remediating, setRemediating] = useState<string | null>(null),
    [deleteReason, setDeleteReason] = useState(''),
    [copySource, setCopySource] = useState<Record<string, unknown> | null>(
      null,
    ),
    [extra, setExtra] = useState<Record<string, string>>({});
  const data = useQuery({
    queryKey: ['records', kind, projectId, q, cursor, filters, extra],
    queryFn: () =>
      api<{ items: Entity[]; nextCursor: string | null }>(
        `/records/${kind}?${new URLSearchParams({ q, cursor, ...extra, ...(kind === 'projects' ? filters : {}), ...(projectId && kind !== 'projects' && kind !== 'configuration' ? { projectId } : {}) })}`,
      ),
  });
  // Also used to show names instead of raw ids in the detail list below.
  const milestoneOptions = useQuery({
    queryKey: ['editor-options', projectId],
    enabled: !!projectId,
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
  const people = useQuery({
    queryKey: ['people-options'],
    queryFn: () =>
      api<{ items: { id: string; name: string }[] }>('/people/options'),
  });
  const templates = useQuery({
    queryKey: ['label-templates'],
    enabled: kind === 'projects',
    queryFn: () => api<{ items: Entity[] }>('/records/configuration?limit=200'),
  });
  const personName = (id: string) =>
    people.data?.items.find((person) => person.id === id)?.name ?? id;
  const nameFrom = (items: Entity[] | undefined, id: string) => {
    const found = items?.find((item) => item.id === id);
    return found ? scalar(found.data.name ?? found.data.title) : null;
  };
  const personFields = new Set([
    'managerId',
    'ownerId',
    'approverId',
    'checkedBy',
    'reviewedBy',
  ]);
  const recordFields = new Set([
    'taskId',
    'parentTaskId',
    'remediationTaskId',
    'dependencyId',
  ]);
  const resolved = (key: string, value: unknown) => {
    if (key === 'collaboratorIds')
      return Array.isArray(value) && value.length
        ? value.map((item) => personName(scalar(item))).join('、')
        : null;
    const id = scalar(value);
    if (!id) return null;
    if (personFields.has(key)) return personName(id);
    if (key === 'milestoneId')
      return nameFrom(milestoneOptions.data?.milestones, id);
    if (recordFields.has(key)) return nameFrom(milestoneOptions.data?.tasks, id);
    if (key === 'templateId')
      return nameFrom(
        templates.data?.items?.filter((t) => t.data.category === '项目模板'),
        id,
      );
    return null;
  };
  const setFilter = (key: string, value: string) => {
    setExtra((old) => {
      const next = { ...old };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    setCursor('');
  };
  const members = useQuery({
    queryKey: ['members', projectId],
    enabled: !!projectId,
    queryFn: () =>
      api<{ items: { person_id: string; role: string }[] }>(
        `/projects/${projectId}/members`,
      ),
  });
  const projectManager =
    user.permissions.includes('edit_project') &&
    (user.permissions.includes('view_all_projects') ||
      members.data?.items.some(
        (m) => m.person_id === user.id && m.role === '项目负责人',
      ));
  const remove = useMutation({
    mutationFn: (e: Entity) =>
      api(`/records/${kind}/${e.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ version: e.version, reason: deleteReason }),
      }),
    onSuccess: async () => {
      setDeleting(null);
      setDeleteReason('');
      await queryClient.invalidateQueries({ queryKey: ['records'] });
    },
  });
  const canCreate =
    kind === 'projects'
      ? user.permissions.includes('create_project')
      : kind === 'configuration'
        ? user.permissions.includes('manage_project_config')
        : kind === 'receivables'
          ? user.permissions.includes('manage_receivable_plan')
          : projectManager;
  return (
    <MovableModule layoutId="records" moduleTitle="记录列表" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">{sections[kind]}</h2>
          {data.data?.items && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70">
              {data.data.items.length} 条
            </span>
          )}
        </div>
        {canCreate && (
          <Button
            className="rounded-xl h-9 px-4 text-xs font-semibold shadow-sm bg-slate-900 hover:bg-slate-800 text-white transition-all"
            onClick={() => setEditor(null)}
          >
            <Plus className="size-3.5 mr-1" aria-hidden="true" />
            新建
          </Button>
        )}
      </div>
      {kind === 'configuration' && <ConfigSummary />}
      {kind !== 'projects' && (
        <div className="grid gap-2 rounded border bg-white p-3 md:grid-cols-4">
          <Input
            aria-label="搜索记录"
            placeholder={
              kind === 'configuration' ? '按名称或编码搜索' : '按名称搜索'
            }
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setCursor('');
            }}
          />
          {kind === 'configuration' && (
            <>
              <select
                aria-label="配置分类"
                className="h-10 rounded border bg-white px-2"
                value={extra.category ?? ''}
                onChange={(e) => setFilter('category', e.target.value)}
              >
                <option value="">全部分类</option>
                {['业务类型', '项目模板', '标准节点', '字段选项'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="启用状态"
                className="h-10 rounded border bg-white px-2"
                value={extra.enabled ?? ''}
                onChange={(e) => setFilter('enabled', e.target.value)}
              >
                <option value="">全部状态</option>
                <option value="true">启用</option>
                <option value="false">停用</option>
              </select>
              {extra.category === '字段选项' && (
                <select
                  aria-label="选项组"
                  className="h-10 rounded border bg-white px-2"
                  value={extra.group ?? ''}
                  onChange={(e) => setFilter('group', e.target.value)}
                >
                  <option value="">全部选项组</option>
                  {Object.entries(optionGroups).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
          {kind === 'documents' && (
            <>
              <Input
                aria-label="资料分类"
                placeholder="按分类精确筛选"
                value={extra.category ?? ''}
                onChange={(e) => setFilter('category', e.target.value)}
              />
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={extra.important === 'true'}
                  onChange={(e) =>
                    setFilter('important', e.target.checked ? 'true' : '')
                  }
                />
                仅重要资料
              </label>
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={extra.formal === 'true'}
                  onChange={(e) =>
                    setFilter('formal', e.target.checked ? 'true' : '')
                  }
                />
                仅正式交付物
              </label>
            </>
          )}
          {kind === 'tasks' && (
            <>
              <select
                aria-label="按里程碑筛选"
                className="h-10 rounded border bg-white px-2"
                value={extra.milestoneId ?? ''}
                onChange={(e) => setFilter('milestoneId', e.target.value)}
              >
                <option value="">全部里程碑</option>
                {milestoneOptions.data?.milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {scalar(m.data.name)}
                  </option>
                ))}
              </select>
              <select
                aria-label="按状态筛选"
                className="h-10 rounded border bg-white px-2"
                value={extra.statuses ?? ''}
                onChange={(e) => setFilter('statuses', e.target.value)}
              >
                <option value="">全部状态</option>
                {['未开始', '进行中', '阻塞', '已完成', '已取消'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={extra.mine === '1'}
                  onChange={(e) =>
                    setFilter('mine', e.target.checked ? '1' : '')
                  }
                />
                仅本人任务
              </label>
            </>
          )}
        </div>
      )}
      {editor !== undefined && (
        <EntityEditor
          key={editor?.id ?? 'new'}
          kind={kind}
          entity={editor}
          initial={editor ? undefined : (copySource ?? undefined)}
          schema={schema}
          projectId={projectId}
          onClose={() => {
            setEditor(undefined);
            setCopySource(null);
          }}
          canFinance={user.permissions.includes('view_project_finance')}
        />
      )}
      {data.isPending && <output>正在加载…</output>}
      {data.error && (
        <p role="alert">
          {data.error.message}
          <Button variant="outline" onClick={() => data.refetch()}>
            重试
          </Button>
        </p>
      )}
      {data.data?.items.length === 0 && (
        <p className="rounded border border-dashed p-8 text-center text-slate-500">
          当前范围暂无记录
        </p>
      )}
      {data.data?.items.map((item) => (
        <MovableModule as="article" layoutId={item.id} moduleTitle={scalar(item.data.name ?? item.data.title)}
          className="panel-card record-card space-y-3.5 p-5"
          key={item.id}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                {scalar(item.data.name ?? item.data.title)}
              </h3>
              {Boolean(item.data.nature) && (
                <span className="inline-flex items-center text-[11px] font-medium text-slate-500 mr-2">
                  <span className="size-1 rounded-full bg-slate-400 mr-1.5" />
                  {scalar(item.data.nature)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {kind === 'projects' && (
                <Button
                  size="sm"
                  className="rounded-lg h-8 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
                  onClick={() => onChoose(item)}
                >
                  打开项目
                  <ArrowRight className="size-3.5 ml-1 text-slate-400" aria-hidden="true" />
                </Button>
              )}
              {kind === 'configuration' &&
                item.data.category === '项目模板' &&
                canCreate && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg h-8 text-xs font-medium border-slate-200 hover:bg-slate-50"
                    onClick={() => {
                      setCopySource({
                        ...item.data,
                        name: `${scalar(item.data.name)}（副本）`,
                      });
                      setEditor(null);
                    }}
                  >
                    <Copy className="size-3.5 mr-1 text-slate-500" aria-hidden="true" />
                    复制
                  </Button>
                )}
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg h-8 text-xs font-medium border-slate-200 hover:bg-slate-50"
                disabled={!item.canEdit}
                onClick={() => setEditor(item)}
              >
                <Pencil className="size-3.5 mr-1 text-slate-500" aria-hidden="true" />
                编辑
              </Button>
              {item.canDelete && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg h-8 text-xs font-medium text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                  onClick={() => setDeleting(item)}
                >
                  <Trash2 className="size-3.5 mr-1 text-red-500" aria-hidden="true" />
                  删除
                </Button>
              )}
            </div>
          </div>
          {kind === 'projects' && (
            <dl className="project-summary">
              {(['status', 'managerId', 'due', 'health'] as const).map((key) => (
                <div key={key}>
                  <dt>{labels[key] ?? key}</dt>
                  <dd>{resolved(key, item.data[key]) ?? display(item.data[key])}</dd>
                </div>
              ))}
            </dl>
          )}
          <RecordDetails compact={kind === 'projects'}>
          <dl className="record-fields grid gap-4 text-sm md:grid-cols-3">
            {Object.entries(item.data)
              .filter(
                ([key, value]) =>
                  value !== '' && !['templateSnapshot', 'nodes'].includes(key),
              )
              .map(([key, value]) => (
                <div className="min-w-0 break-words" key={key}>
                  <dt className="text-slate-400 font-medium mb-0.5">
                    {labels[key] ??
                      (
                        {
                          actualCompletedAt: '实际完成时间',
                          checkedBy: '检测人',
                          checkedAt: '检测时间',
                          reviewedBy: '复核人',
                          reviewedAt: '复核时间',
                        } as Record<string, string>
                      )[key] ??
                      key}
                  </dt>
                  <dd className="font-semibold text-slate-800">
                    {resolved(key, value) ?? display(value)}
                  </dd>
                </div>
              ))}
          </dl>
          </RecordDetails>
          {kind === 'documents' && (
            <DocumentTools document={item} canTransfer={!!projectManager} />
          )}
          {kind === 'quality' &&
            projectManager &&
            ['警告', '不通过'].includes(scalar(item.data.result)) &&
            !item.data.remediationTaskId &&
            (remediating === item.id ? (
              <RemediationForm
                check={item}
                projectId={projectId}
                onDone={() => setRemediating(null)}
              />
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRemediating(item.id)}
              >
                生成整改任务
              </Button>
            ))}
          {kind === 'tasks' &&
            item.data.deliverableRequirement !== '无需提交' &&
            (item.documentCount ?? 0) === 0 && (
              <p
                className={
                  item.data.deliverableRequirement === '必须提交'
                    ? 'text-sm text-red-700'
                    : 'text-sm text-amber-700'
                }
              >
                {item.data.deliverableRequirement === '必须提交'
                  ? '必须提交交付资料：尚未关联资料，完成前需在资料库关联到此任务。'
                  : '建议提交交付资料：尚未关联资料。'}
              </p>
            )}
        </MovableModule>
      ))}
      {deleting && (
        <div
          role="alertdialog"
          aria-label="确认删除"
          className="space-y-3 rounded border border-red-200 bg-white p-4"
        >
          <p>
            确认删除“{scalar(deleting.data.name ?? deleting.data.title)}
            ”？历史记录会保留。删除里程碑将同时删除其任务，资料按规则上移。
          </p>
          {remove.error && <p role="alert">{remove.error.message}</p>}
          <label htmlFor="delete-reason" className="block">
            删除原因（写入修改记录）
            <Input
              id="delete-reason"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </label>
          <Button
            disabled={remove.isPending}
            onClick={() => remove.mutate(deleting)}
          >
            确认删除
          </Button>{' '}
          <Button variant="outline" onClick={() => setDeleting(null)}>
            取消
          </Button>
        </div>
      )}
      <div className="flex gap-2">
        {cursor && (
          <Button variant="outline" onClick={() => setCursor('')}>
            返回首页
          </Button>
        )}
        {data.data?.nextCursor && (
          <Button
            variant="outline"
            onClick={() => setCursor(data.data!.nextCursor!)}
          >
            下一页
          </Button>
        )}
      </div>
    </MovableModule>
  );
}
function Operations() {
  const q = useQuery({
    queryKey: ['operations'],
    queryFn: () =>
      api<{
        workers: { name: string; heartbeat: string; error: string | null }[];
        eventBacklog: { count: number; oldest_seconds: number | null };
        files: { state: string; count: number }[];
      }>('/operations'),
  });
  return (
    <MovableModule layoutId="operations" moduleTitle="运行状态" className="space-y-3">
      <h2 className="text-xl font-semibold">运行状态</h2>
      {q.error && <p role="alert">{q.error.message}</p>}
      <p>待处理身份事件：{q.data?.eventBacklog.count ?? '—'}</p>
      {q.data?.workers.map((w) => (
        <p key={w.name}>
          {w.name === 'identity'
            ? '身份服务'
            : w.name === 'identity-reconcile'
              ? '身份状态复核'
              : '文件扫描'}
          ：{w.error ?? `最近心跳 ${w.heartbeat}`}
        </p>
      ))}
      {q.data?.workers.length === 0 && <p>后台服务尚未启动</p>}
      {q.data?.files.map((f) => (
        <p key={f.state}>
          {f.state}：{f.count}
        </p>
      ))}
    </MovableModule>
  );
}
function Weekly({ project }: { project: Entity }) {
  const [date, setDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(
      new Date(),
    ),
  );
  const q = useQuery({
    queryKey: ['weekly', project.id, date],
    enabled: Boolean(date),
    queryFn: () =>
      api<{
        summary: {
          total: number;
          blocked: number;
          overdue: number;
          completed_this_week: number;
        };
        risks: { id: string; title: string; reason: string; due: string }[];
        risksTruncated: boolean;
        finance: { currency: string; received: string }[];
      }>(`/projects/${project.id}/weekly?date=${date}`),
  });
  const draft = q.data
    ? [
        scalar(project.data.name) + ' 周报草稿',
        '所选周基准日：' + date,
        '任务总数：' + q.data.summary.total,
        '本周完成：' + q.data.summary.completed_this_week,
        '当前阻塞：' + q.data.summary.blocked,
        '截至基准日逾期：' + q.data.summary.overdue,
        ...q.data.finance.map(
          (f) => '本周确认收款：' + f.currency + ' ' + f.received,
        ),
        ...q.data.risks.map(
          (t) =>
            t.title + '：截止 ' + t.due + (t.reason ? '；' + t.reason : ''),
        ),
        ...(q.data.risksTruncated
          ? ['风险明细仅展示最早 50 条；统计包含全部任务。']
          : []),
      ].join('\n')
    : '';
  return (
    <MovableModule layoutId="weekly" moduleTitle="周报草稿" className="space-y-3">
      <h2 className="text-xl font-semibold">周报草稿</h2>
      <p>按上海时区自然周统计，当前状态用于阻塞与逾期清单；仅生成草稿。</p>
      <label htmlFor="weekly-date">
        选择周内日期
        <Input
          id="weekly-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isFetching && <output>正在汇总…</output>}
      <pre className="whitespace-pre-wrap rounded border bg-white p-4">
        {draft}
      </pre>
      <Button
        disabled={!draft}
        onClick={() => {
          const url = URL.createObjectURL(
            new Blob([draft], { type: 'text/plain;charset=utf-8' }),
          );
          const a = document.createElement('a');
          a.href = url;
          a.download = '周报草稿-' + date + '.txt';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        下载草稿
      </Button>
    </MovableModule>
  );
}
