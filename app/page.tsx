'use client';

import { GanttViewport } from '../components/gantt-viewport';

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Banknote,
  Bell,
  Bot,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  ChartGantt,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleDollarSign,
  CircleDot,
  CloudUpload,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileArchive,
  FileCheck2,
  FileText,
  FolderOpen,
  GitBranch,
  History,
  HardDrive,
  KeyRound,
  Layers3,
  LayoutDashboard,
  LibraryBig,
  Link2,
  ListChecks,
  LogIn,
  MessageSquare,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Star,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  Users,
  UserRoundCog,
  WalletCards,
  X,
  Zap,
} from 'lucide-react';

import {
  AutomationConsole,
  type AutomationRun,
} from '@/components/automation-console';
import { StaffEditor } from '@/components/staff-editor';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { calculateReceivableSummary } from '@/lib/receivables';
import {
  canReadDocument,
  effectivePermissionsFor,
  expandPermissionDependencies,
  type BuiltInSystemRoleKey,
  type SystemRoleKey,
  type PermissionKey,
  type ProjectAccessRole,
  type StaffMember,
  type RoleTemplate,
  type ProjectAccess,
  type UserPermissionOverride,
} from '@/lib/access';
import { addMoney, subtractMoney, validMoney } from '@/lib/money';
import {
  isValidDate,
  validDateRange,
  isSafeWebUrl,
  isGithubUrl,
  nextSequenceId,
} from '@/lib/validation';
import { exportRecords, downloadText } from '@/lib/export';
import { parseStoredState, STATE_KEY } from '@/lib/storage';
import {
  cacheDemoProjectFile,
  deleteDemoProjectFile,
  openCachedFileByKey,
} from '@/lib/file-cache';

type ViewKey =
  | 'portfolio'
  | 'project'
  | 'documents'
  | 'tasks'
  | 'resources'
  | 'automation'
  | 'business-types'
  | 'templates'
  | 'standard-nodes'
  | 'field-options'
  | 'config-audit'
  | 'people'
  | 'roles'
  | 'project-access'
  | 'bindings'
  | 'permission-audit';
type Health = '正常' | '预警' | '严重';
type ProjectStatus = '未开始' | '进行中' | '阻塞' | '已完成' | '已取消';
type TaskStatus = ProjectStatus;
type ProjectWorkspaceTab =
  | 'gantt'
  | 'milestones'
  | 'tasks'
  | 'dependencies'
  | 'documents'
  | 'finance'
  | 'history';

const builtInSystemRoleKeys: BuiltInSystemRoleKey[] = [
  'super_admin',
  'pmo',
  'project_owner',
  'executor',
  'management',
  'readonly',
];

function isBuiltInSystemRole(key: SystemRoleKey) {
  return builtInSystemRoleKeys.includes(key as BuiltInSystemRoleKey);
}
type ConfigStatus = '启用' | '停用';
type NodeResponsibility = '内部' | '客户' | '双方';
type ProjectNature = '客户项目' | '内部项目';
type ProjectCurrency = 'CNY' | 'USD';
type DeliverableRequirement = '必须提交' | '建议提交' | '无需提交';

type TemplateNodeLink = {
  nodeId: string;
  required: boolean;
  defaultDays: number;
  deliverableRequirement: DeliverableRequirement;
  deliverableName?: string;
  documentCategory?: DocumentCategory;
};

type ProjectTemplateConfig = {
  id: string;
  name: string;
  businessTypeId?: string;
  projectType: string;
  description: string;
  defaultDays: number;
  status: ConfigStatus;
  version: number;
  nodes: TemplateNodeLink[];
  applicableNatures?: ProjectNature[];
  updatedBy: string;
  updatedAt: string;
};

type StandardNode = {
  id: string;
  name: string;
  categoryId?: string;
  category: string;
  deliverable: string;
  acceptanceCriteria: string;
  clientAcceptance: boolean;
  acceptanceMethodId?: string;
  applicableNatures?: ProjectNature[];
  defaultDays: number;
  responsibility: NodeResponsibility;
  skippable: boolean;
  status: ConfigStatus;
  version: number;
  updatedBy: string;
  updatedAt: string;
};

type BusinessType = {
  id: string;
  code: string;
  name: string;
  description: string;
  status: ConfigStatus;
  sort: number;
  updatedBy: string;
  updatedAt: string;
};

type FieldOptionGroupKey =
  | 'milestone_category'
  | 'deliverable_type'
  | 'acceptance_method'
  | 'dependency_type'
  | 'blocker_category'
  | 'priority';

type FieldOption = {
  id: string;
  group: FieldOptionGroupKey;
  label: string;
  description: string;
  businessTypeIds: string[];
  status: ConfigStatus;
  sort: number;
  updatedBy: string;
  updatedAt: string;
};

type ConfigAudit = {
  id: string;
  time: string;
  operator: string;
  target: string;
  action: string;
  before: string;
  after: string;
  impact: string;
  reason: string;
  objectType?: '配置';
  objectId?: string;
  operatorRole?: string;
  source?: '项目配置' | '批量导入' | '接口';
};

type PermissionAudit = {
  id: string;
  time: string;
  operator: string;
  target: string;
  action: string;
  before: string;
  after: string;
  scope: string;
  source: '人员与权限' | '飞书同步' | '账号绑定';
  reason: string;
  objectType?: '权限';
  objectId?: string;
  operatorRole?: string;
};

export type Project = {
  id: string;
  name: string;
  client: string;
  type: string;
  manager: string;
  status: ProjectStatus;
  health: Health;
  actual: number;
  planned: number;
  start: string;
  due: string;
  next: string;
  blocked: number;
  overdue: number;
  contractAmount: number;
  currency: ProjectCurrency;
  businessTypeId?: string;
  templateId?: string;
  templateVersion?: number;
  nature?: ProjectNature;
  department?: string;
  memberIds?: string[];
  priorityId?: string;
  goalScope?: string;
  actualCompletedAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  customerDetails?: {
    opportunityId: string;
    contractId: string;
    contractNo: string;
    contractSignedAt: string;
    firstPaymentAt: string;
    contact: string;
    acceptanceOwner?: string;
    promisedAcceptanceDate?: string;
    contractScope: string;
    clientDependencies?: string;
  };
  internalDetails?: {
    initiatingDepartment: string;
    sponsor: string;
    strategicGoal: string;
    expectedOutcome: string;
    internalApprover: string;
    rationale: string;
    estimatedProjectValue?: number;
    budgetCap?: number;
    expectedBenefit?: string;
  };
};

type ReceivablePlan = {
  id: string;
  projectId: string;
  name: string;
  trigger: string;
  plannedAmount: number;
  contractDueDate: string;
  expectedDate: string;
  owner: string;
  note?: string;
};

type PaymentRecord = {
  id: string;
  projectId: string;
  receivableId: string;
  amount: number;
  receivedAt: string;
  method: '对公转账' | '微信支付' | '支付宝' | '其他';
  referenceNo: string;
  note?: string;
  recordedBy: string;
  status: '已确认' | '已冲销';
  reversedAt?: string;
  reverseReason?: string;
};

type DocumentCategory =
  | '客户基础资料'
  | '商机评估'
  | '合同与报价'
  | '需求基线'
  | '方案与设计'
  | '代码与发布'
  | '测试与验收'
  | '交接资料'
  | '过程材料'
  | '其他';
type DocumentSource =
  | '飞书文档'
  | 'GitHub'
  | '公司服务器'
  | '企业微信'
  | '本地文件'
  | '其他链接';
type DocumentStatus = '草稿' | '待确认' | '已确认' | '已作废';
type DocumentLinkState = '有效' | '待验证' | '待接入' | '无权限' | '链接失效';
type DocumentAssociationType = '项目' | '里程碑' | '任务';
type DocumentAccessScope = '项目成员' | '项目负责人' | '管理层' | '财务可见';
type DocumentArchiveMode = '仅保存链接' | '关键版本归档';
type DocumentOriginStage = '客户资料' | '项目前期资料' | '项目资料';
type DocumentTransferState = '无需流转' | '待选择' | '待移交' | '已关联项目';
type SystemStorageBackend = '云对象存储' | '独立服务器' | '本地部署';
type DocumentStorageBackend = SystemStorageBackend | 'GitHub';
type DocumentStorageState = '已上传' | '待迁移' | '外部托管';

type ValidationMethod = '人工检查';
type ValidationResult = '待验证' | '通过' | '警告' | '不通过' | '无法检测';
type ValidationReviewStatus = '待复核' | '已确认通过' | '有条件通过' | '需整改';
type ValidationEvidenceType = '截图' | '文件' | '链接' | '文字记录';
type QualityCheckSubmission = {
  result: Exclude<ValidationResult, '待验证'>;
  actualValue: string;
  evidenceType: ValidationEvidenceType;
  evidence: string;
  evidenceStorageKey?: string;
};

type QualityCheck = {
  id: string;
  projectId: string;
  templateCode: string;
  name: string;
  category:
    | '可用性'
    | '数据与追踪'
    | '稳定性'
    | '权限与安全'
    | '内容与业务'
    | '资料完整性';
  method: ValidationMethod;
  standard: string;
  milestoneName?: string;
  taskId?: string;
  owner: string;
  critical: boolean;
  result: ValidationResult;
  actualValue: string;
  evidenceType?: ValidationEvidenceType;
  evidence: string;
  evidenceStorageKey?: string;
  checkedBy?: string;
  checkedAt?: string;
  reviewStatus: ValidationReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  remediationTaskId?: string;
};

type ProjectDocument = {
  id: string;
  projectId: string;
  title: string;
  category: DocumentCategory;
  source: DocumentSource;
  location: string;
  associationType: DocumentAssociationType;
  milestoneName?: string;
  taskId?: string;
  important: boolean;
  formalDeliverable: boolean;
  status: DocumentStatus;
  version: string;
  archiveMode: DocumentArchiveMode;
  accessScope: DocumentAccessScope;
  linkState: DocumentLinkState;
  summary: string;
  createdBy: string;
  updatedBy: string;
  updatedAt: string;
  capturedByRobot?: boolean;
  originStage?: DocumentOriginStage;
  customerName?: string;
  opportunityId?: string;
  opportunityName?: string;
  targetProjectId?: string;
  transferState?: DocumentTransferState;
  snapshotVersion?: string;
  storageBackend?: DocumentStorageBackend;
  storageState?: DocumentStorageState;
  storageKey?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  uploadedBy?: string;
  uploadedAt?: string;
};

type ProjectDocumentDraft = Omit<
  ProjectDocument,
  | 'id'
  | 'projectId'
  | 'createdBy'
  | 'updatedBy'
  | 'updatedAt'
  | 'originStage'
  | 'customerName'
  | 'opportunityId'
  | 'opportunityName'
  | 'targetProjectId'
  | 'transferState'
  | 'snapshotVersion'
>;

type ProjectDocumentPreset = Partial<ProjectDocumentDraft> &
  Pick<ProjectDocumentDraft, 'associationType'>;

export type Task = {
  id: string;
  title: string;
  project: string;
  milestone: string;
  owner: string;
  start: string;
  end: string;
  due: string;
  effort: number;
  responsibility: '内部' | '客户';
  status: TaskStatus;
  note?: string;
  projectId?: string;
  deliverable?: string;
  deliverableRequirement?: DeliverableRequirement;
  documentCategory?: DocumentCategory;
  collaborators?: string[];
  actualCompletedAt?: string;
  blockerReason?: string;
  blockerCategoryId?: string;
  dependency?: string;
  dependencyTypeId?: string;
  parentTaskId?: string;
  updatedBy?: string;
  updatedAt?: string;
};

export type Milestone = {
  id?: string;
  name: string;
  owner: string;
  start: string;
  due: string;
  baselineDue?: string;
  progress: number;
  state: ProjectStatus;
  weight: number;
  deliverable?: string;
  deliverableRequirement?: DeliverableRequirement;
  documentCategory?: DocumentCategory;
  acceptanceCriteria?: string;
  approver?: string;
  clientAcceptance?: boolean;
  dependency?: string;
  actualCompletedAt?: string;
  sourceNodeId?: string;
  sourceNodeVersion?: number;
  category?: string;
  responsibility?: NodeResponsibility;
  acceptanceMethod?: string;
  promisedAcceptanceDate?: string;
  postImpact?: string;
};

export type ProjectWorkspace = {
  currentMilestone: string;
  nextReview: string;
  progressNote: string;
  blocker: {
    title: string;
    description: string;
    duration: string;
    responsibility: string;
    critical: boolean;
  };
  milestones: Milestone[];
  dependencies: { name: string; dependency: string; status: ProjectStatus }[];
  acceptances: { name: string; submitted: string; promise: string }[];
};

type ChangeLog = {
  id: string;
  projectId: string;
  target: string;
  field: string;
  before: string;
  after: string;
  operator: string;
  time: string;
  source: string;
  reason: string;
  objectType?: '项目' | '里程碑' | '任务' | '资料' | '验证' | '配置' | '权限';
  objectId?: string;
  operation?: string;
  impact?: string;
  operatorRole?: string;
};

const PROJECT_NATURES: ProjectNature[] = ['客户项目', '内部项目'];
const PROJECT_CURRENCIES: ProjectCurrency[] = ['CNY', 'USD'];
const PROJECT_CURRENCY_LABELS: Record<ProjectCurrency, string> = {
  CNY: '人民币 CNY',
  USD: '美元 USD',
};
const FINANCE_POLICY = {
  contractAmountBasis: '含税合同额',
  collectionRecognition: '确认实际到账后计入',
  currencyRule: '一个项目一种币种',
} as const;

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  '客户基础资料',
  '商机评估',
  '合同与报价',
  '需求基线',
  '方案与设计',
  '代码与发布',
  '测试与验收',
  '交接资料',
  '过程材料',
  '其他',
];
const DOCUMENT_SOURCES: DocumentSource[] = [
  '飞书文档',
  'GitHub',
  '公司服务器',
  '企业微信',
  '本地文件',
  '其他链接',
];
const DOCUMENT_ACCESS_SCOPES: DocumentAccessScope[] = [
  '项目成员',
  '项目负责人',
  '管理层',
  '财务可见',
];
const SYSTEM_STORAGE_BACKENDS: Array<{
  value: SystemStorageBackend;
  title: string;
  detail: string;
}> = [
  {
    value: '云对象存储',
    title: '云对象存储',
    detail: '适合异地协作、弹性扩容与备份，作为第一版推荐方案。',
  },
  {
    value: '独立服务器',
    title: '独立服务器',
    detail: '文件保存在公司管理的服务器，可对接内网权限与备份。',
  },
  {
    value: '本地部署',
    title: '本地部署',
    detail: '文件进入本地存储设备，适合内网访问与自主运维。',
  },
];

function normalizeProjectDocumentStorage(
  document: ProjectDocument,
): ProjectDocument {
  if (document.storageBackend && document.storageState) return document;
  if (document.category === '代码与发布' || document.source === 'GitHub') {
    return {
      ...document,
      storageBackend: 'GitHub',
      storageState: '外部托管',
    };
  }
  if (document.source === '公司服务器') {
    return {
      ...document,
      storageBackend: '独立服务器',
      storageState: '已上传',
      fileName:
        document.fileName ??
        document.location.split(/[\\/]/).filter(Boolean).at(-1),
    };
  }
  return {
    ...document,
    storageBackend: document.storageBackend ?? '云对象存储',
    storageState: document.storageState ?? '待迁移',
  };
}

function formatDocumentFileSize(size?: number) {
  if (!Number.isFinite(size) || !size) return '大小待接入';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function isGithubProjectDocument(
  document: Pick<ProjectDocument, 'category' | 'source' | 'storageBackend'>,
) {
  return (
    document.category === '代码与发布' ||
    document.source === 'GitHub' ||
    document.storageBackend === 'GitHub'
  );
}

function hasUploadedProjectFile(
  document: Pick<ProjectDocument, 'storageState' | 'storageKey'>,
) {
  return document.storageState === '已上传' && Boolean(document.storageKey);
}

function hasValidGithubLocation(document: Pick<ProjectDocument, 'location'>) {
  return isGithubUrl(document.location.trim());
}

async function openCachedProjectFile(documentRecord: ProjectDocument) {
  if (!documentRecord.storageKey) return false;
  return openCachedFileByKey(documentRecord.storageKey);
}

type DocumentRequirement = {
  key: 'contract' | 'requirements' | 'solution' | 'acceptance' | 'handover';
  label: string;
};

function documentRequirementsFor(project: Project): DocumentRequirement[] {
  return [
    ...(projectNature(project) === '客户项目'
      ? [{ key: 'contract' as const, label: '合同与交付范围' }]
      : []),
    { key: 'requirements', label: '需求基线' },
    { key: 'solution', label: '正式方案或设计' },
    { key: 'acceptance', label: '测试与验收记录' },
    { key: 'handover', label: '上线与交接资料' },
  ];
}

function documentRequirementKey(
  document: Pick<ProjectDocument, 'category'>,
): DocumentRequirement['key'] | undefined {
  if (document.category === '合同与报价') return 'contract';
  if (document.category === '需求基线') return 'requirements';
  if (document.category === '方案与设计' || document.category === '代码与发布')
    return 'solution';
  if (document.category === '测试与验收') return 'acceptance';
  if (document.category === '交接资料') return 'handover';
  return undefined;
}

function documentAssociationLabel(
  document: Pick<
    ProjectDocument,
    'associationType' | 'milestoneName' | 'taskId'
  >,
) {
  if (document.associationType === '任务')
    return `${document.taskId ?? '任务'}${document.milestoneName ? ` · ${document.milestoneName}` : ''}`;
  if (document.associationType === '里程碑')
    return document.milestoneName ?? '未指定里程碑';
  return '项目级资料';
}

function projectNature(project: Project): ProjectNature {
  return project.nature ?? '客户项目';
}

function projectParty(project: Project) {
  return projectNature(project) === '客户项目'
    ? project.client
    : (project.department ??
        project.internalDetails?.initiatingDepartment ??
        '公司内部');
}

function projectDisplayName(project: Project) {
  return `${projectParty(project)} · ${project.name}`;
}

function taskBelongsToProject(task: Task, project: Project) {
  return task.projectId
    ? task.projectId === project.id
    : task.project === project.client;
}

const initialProjects: Project[] = [
  {
    id: 'PRJ-026',
    name: '海外获客 0—1',
    client: '华东精密装备',
    type: '综合出海',
    manager: '林哲',
    status: '阻塞',
    health: '严重',
    actual: 58,
    planned: 72,
    start: '2026-08-08',
    due: '2026-10-18',
    next: '首轮广告上线 · 09/12',
    blocked: 2,
    overdue: 1,
    contractAmount: 420000,
    currency: 'CNY',
    businessTypeId: 'BT-001',
    templateId: 'TPL-001',
    templateVersion: 2,
    nature: '客户项目',
    department: '项目交付部',
    memberIds: ['USR-002', 'USR-003', 'USR-005'],
    priorityId: 'PRI-001',
    goalScope: '从市场定位、独立站、广告到线索工作流完成海外获客 0—1 交付。',
    createdBy: '林哲',
    createdAt: '08/08 09:30',
    updatedBy: '林哲',
    updatedAt: '09/12 16:20',
    customerDetails: {
      opportunityId: 'OPP-2026-026',
      contractId: 'CTR-2026-026',
      contractNo: 'GSAI-2026-026',
      contractSignedAt: '2026-08-05',
      firstPaymentAt: '2026-08-08',
      contact: '王工',
      acceptanceOwner: '张总',
      promisedAcceptanceDate: '2026-10-18',
      contractScope: '出海策略、独立站、首轮广告及 AI 线索流程交付。',
      clientDependencies: '认证文件、产品参数、广告账号和阶段验收反馈。',
    },
  },
  {
    id: 'PRJ-031',
    name: '欧美独立站建设',
    client: '晨辉照明',
    type: '独立站',
    manager: '周恺',
    status: '进行中',
    health: '正常',
    actual: 76,
    planned: 74,
    start: '2026-08-12',
    due: '2026-09-28',
    next: '移动端终验 · 09/14',
    blocked: 0,
    overdue: 0,
    contractAmount: 168000,
    currency: 'CNY',
    businessTypeId: 'BT-002',
    templateId: 'TPL-002',
    templateVersion: 1,
    nature: '客户项目',
    department: '独立站交付组',
    memberIds: ['USR-003', 'USR-005'],
    priorityId: 'PRI-002',
    goalScope: '完成英文独立站、询盘表单、移动端适配与上线交接。',
    createdBy: '周恺',
    createdAt: '08/12 10:00',
    updatedBy: '周恺',
    updatedAt: '09/12 15:40',
    customerDetails: {
      opportunityId: 'OPP-2026-031',
      contractId: 'CTR-2026-031',
      contractNo: 'GSAI-2026-031',
      contractSignedAt: '2026-08-10',
      firstPaymentAt: '2026-08-12',
      contact: '李经理',
      acceptanceOwner: '李经理',
      promisedAcceptanceDate: '2026-09-28',
      contractScope: '品牌官网规划、视觉、前端开发、询盘表单和上线交接。',
    },
  },
  {
    id: 'PRJ-034',
    name: 'Google Ads 首轮投放',
    client: '拓维五金',
    type: '广告代投',
    manager: '林哲',
    status: '进行中',
    health: '预警',
    actual: 42,
    planned: 48,
    start: '2026-08-24',
    due: '2026-10-30',
    next: '素材评审 · 09/11',
    blocked: 1,
    overdue: 0,
    contractAmount: 240000,
    currency: 'CNY',
    businessTypeId: 'BT-003',
    templateId: 'TPL-003',
    templateVersion: 1,
    nature: '客户项目',
    department: '广告投放组',
    memberIds: ['USR-002', 'USR-005'],
    priorityId: 'PRI-002',
    goalScope: '完成 Google Ads 账户、关键词、素材与首轮学习优化。',
    createdBy: '林哲',
    createdAt: '08/24 09:20',
    updatedBy: '林哲',
    updatedAt: '09/12 17:10',
    customerDetails: {
      opportunityId: 'OPP-2026-034',
      contractId: 'CTR-2026-034',
      contractNo: 'GSAI-2026-034',
      contractSignedAt: '2026-08-21',
      firstPaymentAt: '2026-08-24',
      contact: '陈总',
      acceptanceOwner: '陈总',
      promisedAcceptanceDate: '2026-10-30',
      contractScope: '广告账户搭建、关键词研究、素材与首轮优化。',
      clientDependencies: '素材确认、广告账户授权与预算到位。',
    },
  },
  {
    id: 'PRJ-037',
    name: 'AI 线索工作流',
    client: '金沃自动化',
    type: 'AI工作流',
    manager: '陈楠',
    status: '进行中',
    health: '正常',
    actual: 88,
    planned: 85,
    start: '2026-08-15',
    due: '2026-09-19',
    next: '用户验收测试 · 09/13',
    blocked: 0,
    overdue: 0,
    contractAmount: 126000,
    currency: 'CNY',
    businessTypeId: 'BT-004',
    templateId: 'TPL-004',
    templateVersion: 1,
    nature: '客户项目',
    department: 'AI 交付组',
    memberIds: ['USR-004', 'USR-005'],
    priorityId: 'PRI-001',
    goalScope: '建立线索自动分配、通知、跟进和数据汇总工作流。',
    createdBy: '陈楠',
    createdAt: '08/15 10:10',
    updatedBy: '陈楠',
    updatedAt: '09/12 18:00',
    customerDetails: {
      opportunityId: 'OPP-2026-037',
      contractId: 'CTR-2026-037',
      contractNo: 'GSAI-2026-037',
      contractSignedAt: '2026-08-13',
      firstPaymentAt: '2026-08-15',
      contact: '赵经理',
      acceptanceOwner: '王总',
      promisedAcceptanceDate: '2026-09-19',
      contractScope: '线索流程梳理、工作流配置、联调、UAT 及培训。',
    },
  },
  {
    id: 'PRJ-039',
    name: '东南亚市场启动',
    client: '蓝海泵业',
    type: '综合出海',
    manager: '许晴',
    status: '进行中',
    health: '预警',
    actual: 31,
    planned: 38,
    start: '2026-08-25',
    due: '2026-11-06',
    next: '市场策略确认 · 09/16',
    blocked: 1,
    overdue: 0,
    contractAmount: 360000,
    currency: 'CNY',
    businessTypeId: 'BT-001',
    templateId: 'TPL-001',
    templateVersion: 2,
    nature: '客户项目',
    department: '项目交付部',
    memberIds: ['USR-002', 'USR-006'],
    priorityId: 'PRI-003',
    goalScope: '完成东南亚市场优先级、站点与广告启动所需的阶段交付。',
    createdBy: '许晴',
    createdAt: '08/25 11:00',
    updatedBy: '许晴',
    updatedAt: '09/12 15:10',
    customerDetails: {
      opportunityId: 'OPP-2026-039',
      contractId: 'CTR-2026-039',
      contractNo: 'GSAI-2026-039',
      contractSignedAt: '2026-08-23',
      firstPaymentAt: '2026-08-25',
      contact: '马经理',
      promisedAcceptanceDate: '2026-11-06',
      contractScope: '市场策略、独立站准备、广告启动及交接。',
    },
  },
  {
    id: 'I-2026-001',
    name: '项目管理工作台升级',
    client: '公司内部',
    type: 'AI工作流',
    manager: '陈楠',
    status: '进行中',
    health: '正常',
    actual: 46,
    planned: 44,
    start: '2026-09-01',
    due: '2026-10-25',
    next: '内部试用评审 · 09/25',
    blocked: 0,
    overdue: 0,
    contractAmount: 0,
    currency: 'CNY',
    businessTypeId: 'BT-004',
    templateId: 'TPL-004',
    templateVersion: 2,
    nature: '内部项目',
    department: 'AI 产品部',
    memberIds: ['USR-004', 'USR-005', 'USR-008'],
    priorityId: 'PRI-001',
    goalScope:
      '把多项目进度、里程碑、任务、权限和回款信息统一到一个清晰的工作台。',
    createdBy: '刘若',
    createdAt: '09/01 09:00',
    updatedBy: '陈楠',
    updatedAt: '09/14 18:20',
    internalDetails: {
      initiatingDepartment: 'AI 产品部',
      sponsor: '刘若',
      strategicGoal: 'O3：提高项目交付可视化和协作效率',
      expectedOutcome: '形成可内部试用的项目管理 Demo 与字段规范。',
      internalApprover: '刘若',
      rationale: '项目增多后需要统一进度、风险、回款和审计口径。',
      estimatedProjectValue: 240000,
      budgetCap: 80000,
      expectedBenefit: '周会整理时间减少 50%，关键节点遗漏率下降。',
    },
  },
];

const initialReceivablePlans: ReceivablePlan[] = [
  {
    id: 'AR-026-01',
    projectId: 'PRJ-026',
    name: '首付款',
    trigger: '合同签署与项目启动',
    plannedAmount: 126000,
    contractDueDate: '2026-08-08',
    expectedDate: '2026-08-08',
    owner: '林哲',
  },
  {
    id: 'AR-026-02',
    projectId: 'PRJ-026',
    name: '方案确认款',
    trigger: '出海策略方案确认',
    plannedAmount: 84000,
    contractDueDate: '2026-08-28',
    expectedDate: '2026-08-28',
    owner: '林哲',
  },
  {
    id: 'AR-026-03',
    projectId: 'PRJ-026',
    name: '中期交付款',
    trigger: '独立站可演示版本',
    plannedAmount: 126000,
    contractDueDate: '2026-09-22',
    expectedDate: '2026-09-26',
    owner: '林哲',
    note: '客户计划分两次支付本期款项',
  },
  {
    id: 'AR-026-04',
    projectId: 'PRJ-026',
    name: '项目尾款',
    trigger: '项目终验与交接',
    plannedAmount: 84000,
    contractDueDate: '2026-10-18',
    expectedDate: '2026-10-22',
    owner: '林哲',
  },
  {
    id: 'AR-031-01',
    projectId: 'PRJ-031',
    name: '首付款',
    trigger: '合同签署与项目启动',
    plannedAmount: 50400,
    contractDueDate: '2026-08-12',
    expectedDate: '2026-08-12',
    owner: '周恺',
  },
  {
    id: 'AR-031-02',
    projectId: 'PRJ-031',
    name: '开发进度款',
    trigger: '桌面端开发完成',
    plannedAmount: 67200,
    contractDueDate: '2026-09-08',
    expectedDate: '2026-09-09',
    owner: '周恺',
  },
  {
    id: 'AR-031-03',
    projectId: 'PRJ-031',
    name: '验收尾款',
    trigger: '移动端与表单终验',
    plannedAmount: 50400,
    contractDueDate: '2026-09-28',
    expectedDate: '2026-09-28',
    owner: '周恺',
  },
  {
    id: 'AR-034-01',
    projectId: 'PRJ-034',
    name: '首付款',
    trigger: '账户与目标确认',
    plannedAmount: 72000,
    contractDueDate: '2026-08-24',
    expectedDate: '2026-08-24',
    owner: '林哲',
  },
  {
    id: 'AR-034-02',
    projectId: 'PRJ-034',
    name: '首轮投放款',
    trigger: '素材与落地页准备完成',
    plannedAmount: 96000,
    contractDueDate: '2026-09-11',
    expectedDate: '2026-09-16',
    owner: '林哲',
    note: '客户已口头确认 9 月中旬安排付款',
  },
  {
    id: 'AR-034-03',
    projectId: 'PRJ-034',
    name: '优化服务尾款',
    trigger: '首轮优化复盘',
    plannedAmount: 72000,
    contractDueDate: '2026-10-30',
    expectedDate: '2026-10-30',
    owner: '林哲',
  },
  {
    id: 'AR-037-01',
    projectId: 'PRJ-037',
    name: '首付款',
    trigger: '流程梳理确认',
    plannedAmount: 63000,
    contractDueDate: '2026-08-15',
    expectedDate: '2026-08-15',
    owner: '陈楠',
  },
  {
    id: 'AR-037-02',
    projectId: 'PRJ-037',
    name: '联调进度款',
    trigger: '系统联调通过',
    plannedAmount: 37800,
    contractDueDate: '2026-09-10',
    expectedDate: '2026-09-13',
    owner: '陈楠',
    note: '已部分到账，余款待客户财务安排',
  },
  {
    id: 'AR-037-03',
    projectId: 'PRJ-037',
    name: '验收尾款',
    trigger: '用户验收测试通过',
    plannedAmount: 25200,
    contractDueDate: '2026-09-19',
    expectedDate: '2026-09-19',
    owner: '陈楠',
  },
  {
    id: 'AR-039-01',
    projectId: 'PRJ-039',
    name: '首付款',
    trigger: '合同签署与项目启动',
    plannedAmount: 108000,
    contractDueDate: '2026-08-25',
    expectedDate: '2026-08-25',
    owner: '许晴',
  },
  {
    id: 'AR-039-02',
    projectId: 'PRJ-039',
    name: '策略确认款',
    trigger: '市场策略确认',
    plannedAmount: 108000,
    contractDueDate: '2026-09-30',
    expectedDate: '2026-09-30',
    owner: '许晴',
  },
  {
    id: 'AR-039-03',
    projectId: 'PRJ-039',
    name: '执行进度款',
    trigger: '网站与广告进入执行',
    plannedAmount: 90000,
    contractDueDate: '2026-10-20',
    expectedDate: '2026-10-22',
    owner: '许晴',
  },
  {
    id: 'AR-039-04',
    projectId: 'PRJ-039',
    name: '项目尾款',
    trigger: '项目终验与交接',
    plannedAmount: 54000,
    contractDueDate: '2026-11-06',
    expectedDate: '2026-11-06',
    owner: '许晴',
  },
];

const initialPaymentRecords: PaymentRecord[] = [
  {
    id: 'PAY-026-001',
    projectId: 'PRJ-026',
    receivableId: 'AR-026-01',
    amount: 126000,
    receivedAt: '2026-08-08',
    method: '对公转账',
    referenceNo: 'HDJM-0808',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-026-002',
    projectId: 'PRJ-026',
    receivableId: 'AR-026-02',
    amount: 84000,
    receivedAt: '2026-08-29',
    method: '对公转账',
    referenceNo: 'HDJM-0829',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-026-003',
    projectId: 'PRJ-026',
    receivableId: 'AR-026-03',
    amount: 30000,
    receivedAt: '2026-09-12',
    method: '对公转账',
    referenceNo: 'HDJM-0912',
    note: '中期款首笔',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-031-001',
    projectId: 'PRJ-031',
    receivableId: 'AR-031-01',
    amount: 50400,
    receivedAt: '2026-08-12',
    method: '对公转账',
    referenceNo: 'CHZM-0812',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-031-002',
    projectId: 'PRJ-031',
    receivableId: 'AR-031-02',
    amount: 67200,
    receivedAt: '2026-09-09',
    method: '对公转账',
    referenceNo: 'CHZM-0909',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-034-001',
    projectId: 'PRJ-034',
    receivableId: 'AR-034-01',
    amount: 72000,
    receivedAt: '2026-08-24',
    method: '对公转账',
    referenceNo: 'TWWJ-0824',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-037-001',
    projectId: 'PRJ-037',
    receivableId: 'AR-037-01',
    amount: 63000,
    receivedAt: '2026-08-15',
    method: '对公转账',
    referenceNo: 'JWZD-0815',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-037-002',
    projectId: 'PRJ-037',
    receivableId: 'AR-037-02',
    amount: 20000,
    receivedAt: '2026-09-12',
    method: '对公转账',
    referenceNo: 'JWZD-0912',
    note: '联调进度款部分到账',
    recordedBy: '刘若',
    status: '已确认',
  },
  {
    id: 'PAY-039-001',
    projectId: 'PRJ-039',
    receivableId: 'AR-039-01',
    amount: 108000,
    receivedAt: '2026-08-25',
    method: '对公转账',
    referenceNo: 'LHBY-0825',
    recordedBy: '刘若',
    status: '已确认',
  },
];

const initialTasks: Task[] = [
  {
    id: 'T-128',
    projectId: 'PRJ-026',
    title: '确认首批核心关键词与否定词',
    project: '华东精密装备',
    milestone: '广告准备与上线',
    owner: '韩墨',
    start: '2026-09-08',
    end: '2026-09-11',
    due: '今天 18:00',
    effort: 1,
    responsibility: '内部',
    status: '进行中',
    deliverable: '核心关键词与否定词清单',
    deliverableRequirement: '必须提交',
    documentCategory: '需求基线',
    collaborators: ['林哲'],
    dependency: '市场与策略已确认',
    dependencyTypeId: 'DEP-001',
    updatedBy: '韩墨',
    updatedAt: '09/12 16:10',
  },
  {
    id: 'T-131',
    projectId: 'PRJ-026',
    title: '补齐英文产品参数与认证资料',
    project: '华东精密装备',
    milestone: '独立站建设',
    owner: '韩墨',
    start: '2026-09-06',
    end: '2026-09-12',
    due: '已逾期 1 天',
    effort: 2,
    responsibility: '客户',
    status: '阻塞',
    note: '客户工程部尚未返回 CE 认证扫描件',
    deliverable: '完整的英文产品参数与认证文件包',
    deliverableRequirement: '必须提交',
    documentCategory: '需求基线',
    collaborators: ['周恺'],
    blockerReason: '客户工程部尚未返回 CE 认证扫描件',
    blockerCategoryId: 'BLK-001',
    dependency: '客户资料到位',
    dependencyTypeId: 'DEP-002',
    updatedBy: '韩墨',
    updatedAt: '09/12 17:20',
  },
  {
    id: 'T-144',
    projectId: 'PRJ-031',
    title: '移动端询盘表单回归测试',
    project: '晨辉照明',
    milestone: '网站建设',
    owner: '韩墨',
    start: '2026-09-10',
    end: '2026-09-12',
    due: '09/12',
    effort: 1,
    responsibility: '内部',
    status: '未开始',
    deliverable: '移动端询盘表单回归测试记录',
    deliverableRequirement: '必须提交',
    documentCategory: '测试与验收',
    collaborators: ['周恺'],
    dependency: '移动端与表单开发版本',
    dependencyTypeId: 'DEP-001',
    updatedBy: '周恺',
    updatedAt: '09/12 14:40',
  },
  {
    id: 'T-151',
    projectId: 'PRJ-034',
    title: '广告素材第二轮文案定稿',
    project: '拓维五金',
    milestone: '广告准备',
    owner: '韩墨',
    start: '2026-09-09',
    end: '2026-09-13',
    due: '09/13',
    effort: 1.5,
    responsibility: '内部',
    status: '进行中',
    deliverable: '第二轮广告素材文案定稿',
    deliverableRequirement: '必须提交',
    documentCategory: '方案与设计',
    collaborators: ['林哲'],
    dependency: '客户反馈完成',
    dependencyTypeId: 'DEP-002',
    updatedBy: '韩墨',
    updatedAt: '09/12 16:50',
  },
  {
    id: 'T-158',
    projectId: 'PRJ-037',
    title: '线索自动分配异常场景复测',
    project: '金沃自动化',
    milestone: '用户验收测试',
    owner: '韩墨',
    start: '2026-09-12',
    end: '2026-09-15',
    due: '09/15',
    effort: 2,
    responsibility: '内部',
    status: '未开始',
    deliverable: '异常场景复测报告',
    deliverableRequirement: '必须提交',
    documentCategory: '测试与验收',
    collaborators: ['陈楠'],
    dependency: '系统联调完成',
    dependencyTypeId: 'DEP-001',
    updatedBy: '陈楠',
    updatedAt: '09/12 18:05',
  },
  {
    id: 'T-166',
    projectId: 'PRJ-039',
    title: '完成东南亚目标国家优先级确认',
    project: '蓝海泵业',
    milestone: '市场策略确认',
    owner: '许晴',
    start: '2026-09-10',
    end: '2026-09-16',
    due: '09/16',
    effort: 1.5,
    responsibility: '内部',
    status: '进行中',
    deliverable: '东南亚目标国家优先级清单',
    deliverableRequirement: '必须提交',
    documentCategory: '需求基线',
    collaborators: ['林哲'],
    dependency: '基础市场数据完成',
    dependencyTypeId: 'DEP-001',
    updatedBy: '许晴',
    updatedAt: '09/12 15:20',
  },
  {
    id: 'T-168',
    projectId: 'I-2026-001',
    title: '完成项目主档与筛选口径试用',
    project: '公司内部',
    milestone: '工作流配置',
    owner: '陈楠',
    start: '2026-09-14',
    end: '2026-09-22',
    due: '09/22',
    effort: 3,
    responsibility: '内部',
    status: '进行中',
    deliverable: '可试用的项目主档与全局筛选页面',
    deliverableRequirement: '建议提交',
    documentCategory: '代码与发布',
    collaborators: ['刘若', '韩墨'],
    dependency: '字段规范确认',
    dependencyTypeId: 'DEP-001',
    updatedBy: '陈楠',
    updatedAt: '09/14 18:20',
  },
  {
    id: 'T-169',
    projectId: 'I-2026-001',
    parentTaskId: 'T-168',
    title: '验证 AI 工作流精确筛选',
    project: '公司内部',
    milestone: '工作流配置',
    owner: '韩墨',
    start: '2026-09-18',
    end: '2026-09-22',
    due: '09/22',
    effort: 1,
    responsibility: '内部',
    status: '未开始',
    deliverable: '筛选验证检查单',
    deliverableRequirement: '必须提交',
    documentCategory: '测试与验收',
    collaborators: ['陈楠'],
    dependency: 'T-168 主流程可用',
    dependencyTypeId: 'DEP-001',
    updatedBy: '韩墨',
    updatedAt: '09/14 18:20',
  },
];

const initialProjectDocuments: ProjectDocument[] = [
  {
    id: 'DOC-CUS-026-001',
    projectId: '',
    title: '华东精密装备企业资质与出口认证目录',
    category: '客户基础资料',
    source: '飞书文档',
    location: '飞书云空间 / 客户资料库 / 华东精密装备 / 企业资质',
    associationType: '项目',
    important: true,
    formalDeliverable: false,
    status: '已确认',
    version: 'v2.0 · 2026年度更新',
    archiveMode: '关键版本归档',
    accessScope: '管理层',
    linkState: '待接入',
    summary:
      '客户营业资质、主要产品认证及出口市场准入文件，供后续商机和项目按需引用。',
    createdBy: '刘若',
    updatedBy: '刘若',
    updatedAt: '07/28 16:20',
    originStage: '客户资料',
    customerName: '华东精密装备',
    transferState: '无需流转',
    capturedByRobot: true,
  },
  {
    id: 'DOC-CUS-026-002',
    projectId: '',
    title: '华东精密装备产品目录与英文参数表',
    category: '客户基础资料',
    source: '公司服务器',
    location: '\\\\GSAI-FILES\\客户资料\\华东精密装备\\产品与认证',
    associationType: '项目',
    important: false,
    formalDeliverable: false,
    status: '待确认',
    version: '持续更新',
    archiveMode: '仅保存链接',
    accessScope: '项目负责人',
    linkState: '待接入',
    summary:
      '客户提供的产品目录、技术参数和认证扫描件，正式项目只引用实际需要的资料。',
    createdBy: '刘若',
    updatedBy: '林哲',
    updatedAt: '08/02 11:15',
    originStage: '客户资料',
    customerName: '华东精密装备',
    transferState: '待选择',
  },
  {
    id: 'DOC-OPP-026-001',
    projectId: '',
    title: '海外市场背调与合作意愿评估',
    category: '商机评估',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / OPP-2026-026 / 背调与意愿',
    associationType: '项目',
    important: false,
    formalDeliverable: false,
    status: '已确认',
    version: 'v1.2 · 销售确认',
    archiveMode: '仅保存链接',
    accessScope: '管理层',
    linkState: '待接入',
    summary:
      '记录客户背景、合作意愿、预算范围及初步决策链，仅保留在项目前置阶段。',
    createdBy: '刘若',
    updatedBy: '刘若',
    updatedAt: '08/03 15:30',
    originStage: '项目前期资料',
    customerName: '华东精密装备',
    opportunityId: 'OPP-2026-026',
    opportunityName: '华东精密装备海外获客合作',
    transferState: '无需流转',
  },
  {
    id: 'DOC-OPP-026-002',
    projectId: '',
    title: '海外获客技术模型初稿（已付费）',
    category: '方案与设计',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / OPP-2026-026 / 付费技术初稿',
    associationType: '项目',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v1.3 · 客户评审版',
    archiveMode: '关键版本归档',
    accessScope: '项目负责人',
    linkState: '待接入',
    summary:
      '签约前付费完成的技术模型初稿，项目成立后应作为方案输入并固定确认版本。',
    createdBy: '林哲',
    updatedBy: '林哲',
    updatedAt: '08/05 18:10',
    originStage: '项目前期资料',
    customerName: '华东精密装备',
    opportunityId: 'OPP-2026-026',
    opportunityName: '华东精密装备海外获客合作',
    targetProjectId: 'PRJ-026',
    transferState: '待移交',
    capturedByRobot: true,
  },
  {
    id: 'DOC-OPP-026-003',
    projectId: '',
    title: '海外获客需求 Check / Recheck 记录',
    category: '需求基线',
    source: '企业微信',
    location: '企业微信 / 华东精密装备合作群 / 需求确认与 Recheck',
    associationType: '项目',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v2.0 · Recheck完成',
    archiveMode: '关键版本归档',
    accessScope: '项目负责人',
    linkState: '待接入',
    summary: '记录初始需求、二次核对结果及客户确认结论，待正式项目关联。',
    createdBy: '刘若',
    updatedBy: '林哲',
    updatedAt: '08/06 12:40',
    originStage: '项目前期资料',
    customerName: '华东精密装备',
    opportunityId: 'OPP-2026-026',
    opportunityName: '华东精密装备海外获客合作',
    targetProjectId: 'PRJ-026',
    transferState: '待移交',
    capturedByRobot: true,
  },
  {
    id: 'DOC-026-001',
    projectId: 'PRJ-026',
    title: '海外获客 0—1 项目合同（已签署）',
    category: '合同与报价',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / 合同与准入',
    associationType: '项目',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v1.0 · 签署版',
    archiveMode: '关键版本归档',
    accessScope: '项目负责人',
    linkState: '待接入',
    summary: '包含合同交付范围、含税合同额、分期节点与双方责任。',
    createdBy: '林哲',
    updatedBy: '刘若',
    updatedAt: '08/08 09:35',
    originStage: '项目前期资料',
    customerName: '华东精密装备',
    opportunityId: 'OPP-2026-026',
    opportunityName: '华东精密装备海外获客合作',
    targetProjectId: 'PRJ-026',
    transferState: '已关联项目',
    snapshotVersion: 'v1.0 · 签署版',
  },
  {
    id: 'DOC-026-002',
    projectId: 'PRJ-026',
    title: '海外获客需求与范围确认稿',
    category: '需求基线',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / 需求基线',
    associationType: '里程碑',
    milestoneName: '项目启动',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v2.1 · 客户确认版',
    archiveMode: '关键版本归档',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '机器人从会议纪要与需求文档合并生成，客户已确认范围。',
    createdBy: '林哲',
    updatedBy: '林哲',
    updatedAt: '08/12 17:40',
    capturedByRobot: true,
    originStage: '项目前期资料',
    customerName: '华东精密装备',
    opportunityId: 'OPP-2026-026',
    opportunityName: '华东精密装备海外获客合作',
    targetProjectId: 'PRJ-026',
    transferState: '已关联项目',
    snapshotVersion: 'v2.1 · 客户确认版',
  },
  {
    id: 'DOC-026-003',
    projectId: 'PRJ-026',
    title: '欧美市场定位与首轮获客方案',
    category: '方案与设计',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / 市场与策略 / 定稿',
    associationType: '里程碑',
    milestoneName: '市场与策略',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v3.0 · 评审通过',
    archiveMode: '关键版本归档',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '明确目标市场、客户画像、获客路径与第一阶段验证指标。',
    createdBy: '许晴',
    updatedBy: '许晴',
    updatedAt: '08/24 18:10',
  },
  {
    id: 'DOC-026-004',
    projectId: 'PRJ-026',
    title: '英文站首页视觉稿',
    category: '方案与设计',
    source: '飞书文档',
    location: '飞书云空间 / 华东精密装备 / 网站建设 / 视觉稿',
    associationType: '里程碑',
    milestoneName: '网站建设',
    important: true,
    formalDeliverable: true,
    status: '待确认',
    version: 'v4.2 · 待客户确认',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '首页视觉和核心询盘入口已完成，等待客户确认产品参数区。',
    createdBy: '周恺',
    updatedBy: '周恺',
    updatedAt: '09/12 15:40',
  },
  {
    id: 'DOC-026-005',
    projectId: 'PRJ-026',
    title: '首批核心关键词与否定词清单',
    category: '过程材料',
    source: '企业微信',
    location: '企业微信项目群 / 文件 / 关键词清单-0912.xlsx',
    associationType: '任务',
    milestoneName: '广告准备与上线',
    taskId: 'T-128',
    important: false,
    formalDeliverable: false,
    status: '草稿',
    version: 'v0.8 · 工作稿',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '任务执行附件，完成评审后可升级为正式项目交付物。',
    createdBy: '韩墨',
    updatedBy: '韩墨',
    updatedAt: '09/12 16:10',
    capturedByRobot: true,
  },
  {
    id: 'DOC-026-006',
    projectId: 'PRJ-026',
    title: '客户定稿资料文件夹',
    category: '交接资料',
    source: '公司服务器',
    location: '\\\\GSAI-FILES\\交付项目\\PRJ-026\\客户定稿',
    associationType: '项目',
    important: false,
    formalDeliverable: false,
    status: '待确认',
    version: '持续更新',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '正式系统通过内部文件门户或桌面助手打开对应服务器目录。',
    createdBy: '林哲',
    updatedBy: '林哲',
    updatedAt: '09/12 18:00',
  },
  {
    id: 'DOC-026-007',
    projectId: 'PRJ-026',
    title: '英文独立站前端代码仓库',
    category: '代码与发布',
    source: 'GitHub',
    location: 'GitHub 企业组织 / client-site-prj-026',
    associationType: '里程碑',
    milestoneName: '网站建设',
    important: true,
    formalDeliverable: true,
    status: '待确认',
    version: 'main · 待固定 Release',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary:
      '代码仍以 GitHub 为唯一来源；里程碑验收时需固定 Commit 或 Release。',
    createdBy: '周恺',
    updatedBy: '周恺',
    updatedAt: '09/12 18:20',
  },
  {
    id: 'DOC-031-001',
    projectId: 'PRJ-031',
    title: '网站信息架构与视觉定稿',
    category: '方案与设计',
    source: '飞书文档',
    location: '飞书云空间 / 晨辉照明 / 信息架构与视觉',
    associationType: '里程碑',
    milestoneName: '信息架构与视觉',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'v3.0 · 客户确认版',
    archiveMode: '关键版本归档',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '网站结构、页面清单和主视觉已完成客户确认。',
    createdBy: '周恺',
    updatedBy: '周恺',
    updatedAt: '08/28 17:30',
  },
  {
    id: 'DOC-034-001',
    projectId: 'PRJ-034',
    title: 'Google Ads 首轮媒体计划',
    category: '方案与设计',
    source: '飞书文档',
    location: '飞书云空间 / 拓维五金 / 广告投放 / 首轮计划',
    associationType: '里程碑',
    milestoneName: '广告准备',
    important: true,
    formalDeliverable: true,
    status: '待确认',
    version: 'v1.3 · 待评审',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '预算拆分、关键词分组、素材方向和首轮优化节奏。',
    createdBy: '林哲',
    updatedBy: '林哲',
    updatedAt: '09/12 16:50',
  },
  {
    id: 'DOC-037-001',
    projectId: 'PRJ-037',
    title: 'AI 线索分配工作流测试报告',
    category: '测试与验收',
    source: '公司服务器',
    location: '\\\\GSAI-FILES\\AI交付\\PRJ-037\\测试与验收',
    associationType: '任务',
    milestoneName: '用户验收测试',
    taskId: 'T-158',
    important: true,
    formalDeliverable: true,
    status: '待确认',
    version: 'v0.9 · 复测中',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '覆盖线索分配、通知、异常重试与数据回写场景。',
    createdBy: '陈楠',
    updatedBy: '陈楠',
    updatedAt: '09/12 18:05',
  },
  {
    id: 'DOC-039-001',
    projectId: 'PRJ-039',
    title: '东南亚市场优先级研究底稿',
    category: '过程材料',
    source: '飞书文档',
    location: '飞书云空间 / 蓝海泵业 / 市场研究',
    associationType: '任务',
    milestoneName: '市场策略确认',
    taskId: 'T-166',
    important: false,
    formalDeliverable: false,
    status: '草稿',
    version: 'v0.7 · 工作稿',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '待接入',
    summary: '国家市场数据和渠道假设，任务完成后由机器人提示升级。',
    createdBy: '许晴',
    updatedBy: '许晴',
    updatedAt: '09/12 15:20',
    capturedByRobot: true,
  },
  {
    id: 'DOC-I001-001',
    projectId: 'I-2026-001',
    title: '项目管理工作台代码仓库',
    category: '代码与发布',
    source: 'GitHub',
    location: 'https://github.com/hopeoverseas/gsai-project-manager',
    associationType: '项目',
    important: true,
    formalDeliverable: true,
    status: '已确认',
    version: 'main · 44a58b7',
    archiveMode: '仅保存链接',
    accessScope: '项目成员',
    linkState: '有效',
    summary: 'GitHub 保存代码和版本历史，项目系统只保存关系、入口与正式版本。',
    createdBy: '陈楠',
    updatedBy: '陈楠',
    updatedAt: '09/14 18:20',
  },
];

const projectWorkspaces: Record<string, ProjectWorkspace> = {
  'PRJ-026': {
    currentMilestone: '网站建设',
    nextReview: '09月18日',
    progressNote: '需要调整广告准备排期',
    blocker: {
      title: '客户认证资料尚未补齐',
      description: '已影响网站参数页与广告认证素材。',
      duration: '阻塞 3 天',
      responsibility: '客户 · 王工',
      critical: true,
    },
    milestones: [
      {
        name: '项目启动',
        owner: '林哲',
        start: '2026-08-08',
        due: '08/12',
        progress: 100,
        state: '已完成',
        weight: 8,
      },
      {
        name: '市场与策略',
        owner: '许晴',
        start: '2026-08-13',
        due: '08/24',
        progress: 100,
        state: '已完成',
        weight: 14,
      },
      {
        name: '独立站规划',
        owner: '周恺',
        start: '2026-08-20',
        due: '09/02',
        progress: 100,
        state: '已完成',
        weight: 12,
      },
      {
        name: '网站建设',
        owner: '周恺',
        start: '2026-08-28',
        due: '09/18',
        baselineDue: '09/15',
        progress: 68,
        state: '进行中',
        weight: 24,
      },
      {
        name: '广告准备与上线',
        owner: '林哲',
        start: '2026-09-05',
        due: '09/22',
        baselineDue: '09/19',
        progress: 43,
        state: '阻塞',
        weight: 18,
      },
      {
        name: 'AI工作流配置',
        owner: '陈楠',
        start: '2026-09-10',
        due: '09/30',
        progress: 26,
        state: '进行中',
        weight: 14,
      },
      {
        name: '验收与交接',
        owner: '林哲',
        start: '2026-10-01',
        due: '10/18',
        progress: 0,
        state: '未开始',
        weight: 10,
      },
    ],
    dependencies: [
      {
        name: '网站参数页完成',
        dependency: '依赖：客户认证资料',
        status: '阻塞',
      },
      {
        name: '广告像素联调',
        dependency: '依赖：询盘表单上线',
        status: '进行中',
      },
      {
        name: '首轮广告上线',
        dependency: '依赖：素材与落地页评审',
        status: '进行中',
      },
    ],
    acceptances: [
      {
        name: '网站首页视觉稿',
        submitted: '已提交 09/09',
        promise: '承诺 09/11',
      },
      {
        name: '首轮广告素材',
        submitted: '计划提交 09/11',
        promise: '承诺 09/13',
      },
    ],
  },
  'PRJ-031': {
    currentMilestone: '移动端终验',
    nextReview: '09月14日',
    progressNote: '实际进度领先计划 2%',
    blocker: {
      title: '等待客户安排终验人员',
      description: '测试环境与验收清单均已就绪。',
      duration: '等待 1 天',
      responsibility: '客户 · 市场部',
      critical: false,
    },
    milestones: [
      {
        name: '需求与素材确认',
        owner: '周恺',
        start: '2026-08-12',
        due: '08/18',
        progress: 100,
        state: '已完成',
        weight: 15,
      },
      {
        name: '信息架构与视觉',
        owner: '周恺',
        start: '2026-08-17',
        due: '08/28',
        progress: 100,
        state: '已完成',
        weight: 20,
      },
      {
        name: '桌面端开发',
        owner: '周恺',
        start: '2026-08-25',
        due: '09/06',
        progress: 100,
        state: '已完成',
        weight: 30,
      },
      {
        name: '移动端与表单',
        owner: '韩墨',
        start: '2026-09-05',
        due: '09/14',
        progress: 72,
        state: '进行中',
        weight: 20,
      },
      {
        name: '上线与交接',
        owner: '周恺',
        start: '2026-09-15',
        due: '09/28',
        progress: 18,
        state: '进行中',
        weight: 15,
      },
    ],
    dependencies: [
      {
        name: '移动端终验',
        dependency: '依赖：询盘表单回归测试',
        status: '进行中',
      },
      {
        name: '域名正式切换',
        dependency: '依赖：客户确认上线窗口',
        status: '未开始',
      },
    ],
    acceptances: [
      { name: '桌面端页面', submitted: '已通过 09/08', promise: '已完成' },
      {
        name: '移动端与询盘表单',
        submitted: '计划提交 09/12',
        promise: '承诺 09/14',
      },
    ],
  },
  'PRJ-034': {
    currentMilestone: '广告素材评审',
    nextReview: '09月11日',
    progressNote: '素材确认慢于计划 6%',
    blocker: {
      title: '第二轮素材等待客户确认',
      description: '若明日未确认，将影响广告账户首轮学习期。',
      duration: '明日到期',
      responsibility: '客户 · 李总',
      critical: true,
    },
    milestones: [
      {
        name: '账户与目标确认',
        owner: '林哲',
        start: '2026-08-24',
        due: '08/30',
        progress: 100,
        state: '已完成',
        weight: 15,
      },
      {
        name: '关键词与竞品研究',
        owner: '韩墨',
        start: '2026-08-29',
        due: '09/05',
        progress: 100,
        state: '已完成',
        weight: 20,
      },
      {
        name: '素材与落地页准备',
        owner: '韩墨',
        start: '2026-09-04',
        due: '09/13',
        baselineDue: '09/11',
        progress: 48,
        state: '进行中',
        weight: 25,
      },
      {
        name: '首轮投放与学习',
        owner: '韩墨',
        start: '2026-09-12',
        due: '09/30',
        progress: 15,
        state: '进行中',
        weight: 25,
      },
      {
        name: '优化复盘',
        owner: '林哲',
        start: '2026-10-01',
        due: '10/30',
        progress: 0,
        state: '未开始',
        weight: 15,
      },
    ],
    dependencies: [
      {
        name: '素材第二轮定稿',
        dependency: '依赖：客户卖点确认',
        status: '进行中',
      },
      {
        name: '首轮广告上线',
        dependency: '依赖：素材与转化追踪完成',
        status: '未开始',
      },
    ],
    acceptances: [
      { name: '第一轮素材方向', submitted: '已通过 09/06', promise: '已完成' },
      {
        name: '第二轮广告文案',
        submitted: '已提交 09/10',
        promise: '承诺 09/11',
      },
    ],
  },
  'PRJ-037': {
    currentMilestone: '用户验收测试',
    nextReview: '09月13日',
    progressNote: '实际进度领先计划 3%',
    blocker: {
      title: '验收测试按计划进行',
      description: '剩余 2 个异常场景需要业务人员复测。',
      duration: '无超期',
      responsibility: '内部 · 陈楠',
      critical: false,
    },
    milestones: [
      {
        name: '流程梳理',
        owner: '陈楠',
        start: '2026-08-15',
        due: '08/22',
        progress: 100,
        state: '已完成',
        weight: 20,
      },
      {
        name: '工作流配置',
        owner: '陈楠',
        start: '2026-08-20',
        due: '09/02',
        progress: 100,
        state: '已完成',
        weight: 30,
      },
      {
        name: '系统联调',
        owner: '陈楠',
        start: '2026-09-01',
        due: '09/08',
        progress: 100,
        state: '已完成',
        weight: 25,
      },
      {
        name: '用户验收测试',
        owner: '陈楠',
        start: '2026-09-09',
        due: '09/15',
        progress: 72,
        state: '进行中',
        weight: 15,
      },
      {
        name: '培训与交接',
        owner: '林哲',
        start: '2026-09-16',
        due: '09/19',
        progress: 20,
        state: '进行中',
        weight: 10,
      },
    ],
    dependencies: [
      {
        name: '异常场景复测',
        dependency: '依赖：业务人员准备测试线索',
        status: '进行中',
      },
      { name: '正式启用', dependency: '依赖：用户验收通过', status: '未开始' },
    ],
    acceptances: [
      { name: '线索分配主流程', submitted: '已通过 09/09', promise: '已完成' },
      {
        name: '异常场景与权限',
        submitted: '计划提交 09/13',
        promise: '承诺 09/15',
      },
    ],
  },
  'PRJ-039': {
    currentMilestone: '市场策略确认',
    nextReview: '09月16日',
    progressNote: '国家优先级尚未锁定',
    blocker: {
      title: '目标国家优先级待确认',
      description: '越南与泰国的渠道投入顺序尚未形成决策。',
      duration: '偏差 2 天',
      responsibility: '内部 · 许晴',
      critical: true,
    },
    milestones: [
      {
        name: '项目启动',
        owner: '许晴',
        start: '2026-08-25',
        due: '08/28',
        progress: 100,
        state: '已完成',
        weight: 10,
      },
      {
        name: '市场调研',
        owner: '许晴',
        start: '2026-08-29',
        due: '09/08',
        baselineDue: '09/06',
        progress: 85,
        state: '进行中',
        weight: 20,
      },
      {
        name: '市场策略确认',
        owner: '许晴',
        start: '2026-09-07',
        due: '09/16',
        baselineDue: '09/14',
        progress: 38,
        state: '进行中',
        weight: 20,
      },
      {
        name: '本地化内容准备',
        owner: '周恺',
        start: '2026-09-17',
        due: '09/30',
        progress: 8,
        state: '进行中',
        weight: 20,
      },
      {
        name: '渠道启动',
        owner: '林哲',
        start: '2026-10-01',
        due: '10/20',
        progress: 0,
        state: '未开始',
        weight: 20,
      },
      {
        name: '首月复盘',
        owner: '林哲',
        start: '2026-10-21',
        due: '11/06',
        progress: 0,
        state: '未开始',
        weight: 10,
      },
    ],
    dependencies: [
      {
        name: '市场策略确认',
        dependency: '依赖：国家优先级决策',
        status: '进行中',
      },
      {
        name: '本地化素材制作',
        dependency: '依赖：渠道与语言范围确认',
        status: '未开始',
      },
    ],
    acceptances: [
      {
        name: '市场调研结论',
        submitted: '已提交 09/09',
        promise: '承诺 09/12',
      },
      {
        name: '启动策略与预算',
        submitted: '计划提交 09/16',
        promise: '承诺 09/18',
      },
    ],
  },
};

function getProjectWorkspace(project: Project): ProjectWorkspace {
  return (
    projectWorkspaces[project.id] ?? {
      currentMilestone: '项目启动',
      nextReview: '待排期',
      progressNote: '新项目，等待完成首轮排期',
      blocker: {
        title: '暂无关键阻塞',
        description: '项目已建立，等待项目负责人拆解计划。',
        duration: '无超期',
        responsibility: `内部 · ${project.manager}`,
        critical: false,
      },
      milestones: buildTemplateMilestones(project),
      dependencies: [
        {
          name: '首轮交付计划',
          dependency: '依赖：项目启动会完成',
          status: '未开始',
        },
      ],
      acceptances: [
        { name: '项目计划', submitted: '待提交', promise: '待确认' },
      ],
    }
  );
}

type QualityCheckTemplateItem = {
  code: string;
  name: string;
  category: QualityCheck['category'];
  method: ValidationMethod;
  standard: string;
  critical?: boolean;
};

const SHARED_MANUAL_REVIEW: QualityCheckTemplateItem = {
  code: 'MANUAL-BUSINESS-REVIEW',
  name: '业务结果与交付内容人工复核',
  category: '内容与业务',
  method: '人工检查',
  standard: '项目负责人确认结果符合客户需求、品牌表达和实际业务场景。',
  critical: true,
};

const QUALITY_CHECK_TEMPLATES: Record<string, QualityCheckTemplateItem[]> = {
  'BT-001': [
    {
      code: 'SITE-ACCESS',
      name: '站点与核心页面可访问',
      category: '可用性',
      method: '人工检查',
      standard:
        '首页及核心交付页面返回正常，HTTPS 证书有效且无高风险失效链接。',
      critical: true,
    },
    {
      code: 'LEAD-FORM',
      name: '询盘表单与转化事件',
      category: '数据与追踪',
      method: '人工检查',
      standard: '测试询盘可提交，通知、数据回写和转化事件均成功。',
      critical: true,
    },
    {
      code: 'ADS-CONFIG',
      name: '广告账户关键配置',
      category: '数据与追踪',
      method: '人工检查',
      standard: '预算、地域、语言、关键词、否定词和落地页配置完整且相互匹配。',
    },
    {
      code: 'AI-FLOW',
      name: 'AI工作流主流程回归',
      category: '稳定性',
      method: '人工检查',
      standard: '固定样例输入、输出、异常重试和数据回写均符合约定。',
      critical: true,
    },
    {
      code: 'DELIVERY-DOCS',
      name: '必备交付资料齐套',
      category: '资料完整性',
      method: '人工检查',
      standard: '合同范围、需求基线、正式方案、验收记录和交接资料入口完整。',
    },
    SHARED_MANUAL_REVIEW,
  ],
  'BT-002': [
    {
      code: 'SITE-ACCESS',
      name: '页面、HTTPS与失效链接',
      category: '可用性',
      method: '人工检查',
      standard: '核心页面正常访问，HTTPS 有效，不存在影响交付的失效链接。',
      critical: true,
    },
    {
      code: 'FORM-SUBMIT',
      name: '询盘表单端到端提交',
      category: '数据与追踪',
      method: '人工检查',
      standard: '测试询盘提交、通知和后台记录完整成功。',
      critical: true,
    },
    {
      code: 'MOBILE-LAYOUT',
      name: '移动端基础适配',
      category: '可用性',
      method: '人工检查',
      standard: '主流移动端尺寸无横向溢出、遮挡和不可操作控件。',
    },
    {
      code: 'SEO-ANALYTICS',
      name: 'SEO与统计代码',
      category: '数据与追踪',
      method: '人工检查',
      standard: '标题、描述、站点地图、统计代码和主要转化事件配置完整。',
    },
    SHARED_MANUAL_REVIEW,
  ],
  'BT-003': [
    {
      code: 'LANDING-ACCESS',
      name: '广告落地页可访问',
      category: '可用性',
      method: '人工检查',
      standard: '全部投放落地页正常访问，链接与最终到达页一致。',
      critical: true,
    },
    {
      code: 'ADS-TRACKING',
      name: '像素与转化追踪',
      category: '数据与追踪',
      method: '人工检查',
      standard: '像素、主要事件及转化回传可被测试触发并记录。',
      critical: true,
    },
    {
      code: 'ADS-SCOPE',
      name: '预算、地域与语言配置',
      category: '数据与追踪',
      method: '人工检查',
      standard: '预算、地域、语言与排期符合已确认投放方案。',
    },
    {
      code: 'KEYWORD-COVERAGE',
      name: '关键词与否定词完整性',
      category: '内容与业务',
      method: '人工检查',
      standard: '关键词与否定词清单无明显缺失、冲突或异常重复。',
    },
    SHARED_MANUAL_REVIEW,
  ],
  'BT-004': [
    {
      code: 'FLOW-HAPPY-PATH',
      name: '主流程固定样例回归',
      category: '稳定性',
      method: '人工检查',
      standard: '固定样例输入、核心步骤、输出和数据回写全部成功。',
      critical: true,
    },
    {
      code: 'FLOW-RETRY',
      name: '异常重试与失败通知',
      category: '稳定性',
      method: '人工检查',
      standard: '异常场景能够按规则重试、记录日志并通知负责人。',
      critical: true,
    },
    {
      code: 'FLOW-PERMISSION',
      name: '权限与数据边界',
      category: '权限与安全',
      method: '人工检查',
      standard: '测试账号只能读取和写入授权范围内的数据。',
      critical: true,
    },
    {
      code: 'FLOW-IDEMPOTENCY',
      name: '重复执行与数据一致性',
      category: '数据与追踪',
      method: '人工检查',
      standard: '重复触发不会产生重复记录，关键字段回写完整一致。',
    },
    SHARED_MANUAL_REVIEW,
  ],
};

function buildInitialQualityChecks(projects: Project[]): QualityCheck[] {
  return projects.flatMap((project) => {
    const templates =
      QUALITY_CHECK_TEMPLATES[project.businessTypeId ?? 'BT-001'] ??
      QUALITY_CHECK_TEMPLATES['BT-001'];
    return templates.map((template) => {
      return {
        id: `QC-${project.id}-${template.code}`,
        projectId: project.id,
        templateCode: template.code,
        name: template.name,
        category: template.category,
        method: template.method,
        standard: template.standard,
        milestoneName:
          projectWorkspaces[project.id]?.currentMilestone ?? '项目启动',
        owner: project.manager,
        critical: Boolean(template.critical),
        result: '待验证',
        actualValue: '等待人工检测并填写结果。',
        evidence: '尚未上传人工检测资料',
        reviewStatus: '待复核',
      } satisfies QualityCheck;
    });
  });
}

type LegacyQualityCheck = Omit<QualityCheck, 'method'> & {
  method: ValidationMethod | '机器人检测';
  robotVersion?: string;
  runId?: string;
};

function normalizeManualQualityCheck(
  savedCheck: LegacyQualityCheck,
): QualityCheck {
  const check = { ...savedCheck };
  const wasRobotResult = Boolean(
    check.method === '机器人检测' ||
    check.robotVersion ||
    check.runId ||
    check.checkedBy?.includes('机器人'),
  );
  delete check.robotVersion;
  delete check.runId;
  if (wasRobotResult) {
    return {
      ...check,
      method: '人工检查',
      result: '待验证',
      actualValue: '等待人工检测并填写结果。',
      evidenceType: undefined,
      evidence: '尚未上传人工检测资料',
      checkedBy: undefined,
      checkedAt: undefined,
      reviewStatus: '待复核',
      reviewedBy: undefined,
      reviewedAt: undefined,
    };
  }
  if (check.result === '待验证') {
    return {
      ...check,
      method: '人工检查',
      actualValue: '等待人工检测并填写结果。',
      evidenceType: undefined,
      evidence: '尚未上传人工检测资料',
    };
  }
  return {
    ...check,
    method: '人工检查',
    evidenceType:
      check.evidenceType ??
      (check.evidence.startsWith('http') ? '链接' : '文字记录'),
  };
}

const initialQualityChecks = buildInitialQualityChecks(initialProjects);

const initialChangeLogs: ChangeLog[] = [
  {
    id: 'CHG-1042',
    projectId: 'PRJ-026',
    target: 'T-131 · 补齐英文产品参数与认证资料',
    field: '计划完成日',
    before: '09/09',
    after: '09/12',
    operator: '韩墨',
    time: '09/11 09:42',
    source: '飞书卡片',
    reason: '客户工程部需要补充 CE 认证扫描件',
  },
  {
    id: 'CHG-1038',
    projectId: 'PRJ-026',
    target: 'T-131 · 补齐英文产品参数与认证资料',
    field: '任务状态',
    before: '进行中',
    after: '阻塞',
    operator: '林哲',
    time: '09/10 17:35',
    source: '项目工作台',
    reason: '客户资料未按承诺时间返回',
  },
  {
    id: 'CHG-1029',
    projectId: 'PRJ-026',
    target: '网站建设 · 里程碑',
    field: '计划完成日',
    before: '09/15',
    after: '09/18',
    operator: '周恺',
    time: '09/09 18:12',
    source: '项目工作台',
    reason: '客户首页审稿比计划晚 3 天',
  },
  {
    id: 'CHG-1014',
    projectId: 'PRJ-026',
    target: 'PRJ-026 · 项目',
    field: '项目负责人',
    before: '许晴',
    after: '林哲',
    operator: 'PMO',
    time: '09/05 14:26',
    source: '项目档案',
    reason: '进入广告投放阶段，调整主责人',
  },
  {
    id: 'CHG-1009',
    projectId: 'PRJ-031',
    target: 'T-144 · 移动端询盘表单回归测试',
    field: '计划完成日',
    before: '09/11',
    after: '09/12',
    operator: '韩墨',
    time: '09/10 16:08',
    source: '企业微信卡片',
    reason: '增加移动端 Safari 兼容性测试',
  },
  {
    id: 'CHG-0998',
    projectId: 'PRJ-031',
    target: '桌面端开发 · 里程碑',
    field: '里程碑状态',
    before: '进行中',
    after: '已完成',
    operator: '周恺',
    time: '09/08 18:20',
    source: '阶段评审',
    reason: '客户确认桌面端验收通过',
  },
  {
    id: 'CHG-0984',
    projectId: 'PRJ-034',
    target: '素材与落地页准备 · 里程碑',
    field: '计划完成日',
    before: '09/11',
    after: '09/13',
    operator: '林哲',
    time: '09/10 11:15',
    source: '周会调整',
    reason: '客户要求补充第二组行业场景素材',
  },
  {
    id: 'CHG-0976',
    projectId: 'PRJ-034',
    target: 'T-151 · 广告素材第二轮文案定稿',
    field: '任务负责人',
    before: '许晴',
    after: '韩墨',
    operator: '林哲',
    time: '09/09 10:30',
    source: '项目工作台',
    reason: '与广告账户搭建工作合并负责人',
  },
  {
    id: 'CHG-0961',
    projectId: 'PRJ-037',
    target: '系统联调 · 里程碑',
    field: '里程碑状态',
    before: '进行中',
    after: '已完成',
    operator: '陈楠',
    time: '09/08 17:58',
    source: '阶段评审',
    reason: '主流程与异常路由联调通过',
  },
  {
    id: 'CHG-0944',
    projectId: 'PRJ-037',
    target: 'T-158 · 线索自动分配异常场景复测',
    field: '净投入',
    before: '1.5 人日',
    after: '2 人日',
    operator: '陈楠',
    time: '09/07 16:40',
    source: '项目工作台',
    reason: '增加权限边界与重复线索场景',
  },
  {
    id: 'CHG-0932',
    projectId: 'PRJ-039',
    target: '市场策略确认 · 里程碑',
    field: '计划完成日',
    before: '09/14',
    after: '09/16',
    operator: '许晴',
    time: '09/10 09:18',
    source: '项目工作台',
    reason: '等待越南与泰国渠道投入优先级决策',
  },
  {
    id: 'CHG-0918',
    projectId: 'PRJ-039',
    target: '市场调研 · 里程碑',
    field: '计划完成日',
    before: '09/06',
    after: '09/08',
    operator: '许晴',
    time: '09/06 18:05',
    source: '周会调整',
    reason: '补充当地经销商价格带调研',
  },
];

const permissionLabels: Record<PermissionKey, string> = {
  view_all_projects: '查看全部项目',
  create_project: '创建项目',
  edit_project: '编辑项目内容',
  assign_members: '分配项目成员',
  view_resources: '查看资源负载',
  manage_automation: '管理自动化',
  view_project_finance: '查看项目款项',
  manage_receivable_plan: '调整分期收款计划',
  record_payment: '登记与确认实际收款',
  reverse_payment: '冲销实际收款',
  view_project_config: '查看项目配置',
  manage_project_config: '管理项目配置',
  manage_accounts: '管理人员与权限',
};

function permissionDescription(key: PermissionKey) {
  if (key === 'manage_accounts') return '包含人员、角色、项目授权和账号绑定';
  if (key === 'view_project_finance') return '只读查看合同金额、分期和回款预测';
  if (key === 'manage_receivable_plan')
    return '可调整合同额与分期计划，并自动获得查看权限';
  if (key === 'record_payment') return '可登记到账，并自动获得查看权限';
  if (key === 'reverse_payment')
    return '可冲销已确认到账，原记录和原因继续保留';
  if (key === 'edit_project') return '仍受项目级数据范围限制';
  return '按当前角色的数据范围执行';
}

const initialStaff: StaffMember[] = [
  {
    id: 'USR-001',
    name: '林哲',
    department: '项目交付中心',
    title: 'PMO / 项目负责人',
    email: 'linzhe@company.cn',
    feishuId: 'ou_8f21···a13c',
    wecomId: 'linzhe',
    optionalWecomLogin: true,
    role: 'pmo',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-002',
    name: '周恺',
    department: '技术开发部',
    title: '独立站开发',
    email: 'zhoukai@company.cn',
    feishuId: 'ou_93ad···8f02',
    wecomId: 'zhoukai',
    optionalWecomLogin: false,
    role: 'project_owner',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-003',
    name: '陈楠',
    department: 'AI工程部',
    title: 'AI工作流工程师',
    email: 'chennan@company.cn',
    feishuId: 'ou_61c7···b924',
    wecomId: 'chennan',
    optionalWecomLogin: true,
    role: 'project_owner',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-004',
    name: '许晴',
    department: '增长策略部',
    title: '海外市场策略',
    email: 'xuqing@company.cn',
    feishuId: 'ou_a570···cd31',
    optionalWecomLogin: false,
    role: 'project_owner',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-005',
    name: '韩墨',
    department: '广告投放部',
    title: '广告优化师',
    email: 'hanmo@company.cn',
    feishuId: 'ou_c128···62eb',
    wecomId: 'hanmo',
    optionalWecomLogin: true,
    role: 'executor',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-006',
    name: '赵岩',
    department: '管理层',
    title: '交付负责人',
    email: 'zhaoyan@company.cn',
    feishuId: 'ou_e39a···100d',
    optionalWecomLogin: false,
    role: 'management',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-007',
    name: '唐宁',
    department: '运营支持部',
    title: '项目运营',
    email: 'tangning@company.cn',
    feishuId: 'ou_74b2···811a',
    wecomId: 'tangning',
    optionalWecomLogin: false,
    role: 'readonly',
    status: '在职',
    lastSync: '09/11 09:32',
  },
  {
    id: 'USR-008',
    name: '刘若',
    department: '系统管理',
    title: '系统管理员',
    email: 'liuruo@company.cn',
    feishuId: 'ou_5a19···3ef0',
    wecomId: 'liuruo',
    optionalWecomLogin: true,
    role: 'super_admin',
    status: '在职',
    lastSync: '09/11 09:32',
  },
];

const initialRoles: RoleTemplate[] = [
  {
    key: 'super_admin',
    label: '超级管理员',
    description: '管理身份源、角色模板、账号与全部项目数据。',
    scope: '全公司',
    permissions: Object.keys(permissionLabels) as PermissionKey[],
    locked: true,
  },
  {
    key: 'pmo',
    label: 'PMO / 项目集',
    description: '跨项目比对、资源协调，并维护公司级项目配置与回款。',
    scope: '全部项目',
    permissions: [
      'view_all_projects',
      'create_project',
      'edit_project',
      'assign_members',
      'view_resources',
      'manage_automation',
      'view_project_finance',
      'manage_receivable_plan',
      'record_payment',
      'reverse_payment',
      'view_project_config',
      'manage_project_config',
    ],
  },
  {
    key: 'project_owner',
    label: '项目负责人',
    description: '管理自己负责的项目、收款计划，并只读查看标准配置。',
    scope: '负责的项目',
    permissions: [
      'create_project',
      'edit_project',
      'assign_members',
      'view_resources',
      'view_project_finance',
      'manage_receivable_plan',
      'view_project_config',
    ],
  },
  {
    key: 'executor',
    label: '执行人',
    description: '更新本人任务状态、阻塞原因和实际完成日。',
    scope: '参与的项目',
    permissions: ['edit_project'],
  },
  {
    key: 'management',
    label: '管理层',
    description: '只读查看全部项目、回款、管理汇报与项目配置。',
    scope: '全部项目只读',
    permissions: [
      'view_all_projects',
      'view_resources',
      'view_project_finance',
      'view_project_config',
    ],
  },
  {
    key: 'readonly',
    label: '只读成员',
    description: '只查看被授权项目与本人相关节点。',
    scope: '被授权项目只读',
    permissions: [],
  },
];

const initialProjectAccess: ProjectAccess[] = [
  { projectId: 'PRJ-026', personId: 'USR-001', role: '项目负责人' },
  { projectId: 'PRJ-026', personId: 'USR-002', role: '执行人' },
  { projectId: 'PRJ-026', personId: 'USR-003', role: '执行人' },
  { projectId: 'PRJ-026', personId: 'USR-004', role: '只读成员' },
  { projectId: 'PRJ-026', personId: 'USR-005', role: '执行人' },
  { projectId: 'PRJ-031', personId: 'USR-002', role: '项目负责人' },
  { projectId: 'PRJ-031', personId: 'USR-003', role: '执行人' },
  { projectId: 'PRJ-031', personId: 'USR-004', role: '执行人' },
  { projectId: 'PRJ-031', personId: 'USR-005', role: '执行人' },
  { projectId: 'PRJ-031', personId: 'USR-007', role: '只读成员' },
  { projectId: 'PRJ-034', personId: 'USR-001', role: '项目负责人' },
  { projectId: 'PRJ-034', personId: 'USR-002', role: '执行人' },
  { projectId: 'PRJ-034', personId: 'USR-004', role: '执行人' },
  { projectId: 'PRJ-034', personId: 'USR-005', role: '执行人' },
  { projectId: 'PRJ-037', personId: 'USR-003', role: '项目负责人' },
  { projectId: 'PRJ-037', personId: 'USR-001', role: '只读成员' },
  { projectId: 'PRJ-037', personId: 'USR-004', role: '执行人' },
  { projectId: 'PRJ-037', personId: 'USR-005', role: '执行人' },
  { projectId: 'PRJ-039', personId: 'USR-004', role: '项目负责人' },
  { projectId: 'PRJ-039', personId: 'USR-001', role: '执行人' },
  { projectId: 'PRJ-039', personId: 'USR-002', role: '执行人' },
  { projectId: 'PRJ-039', personId: 'USR-006', role: '只读成员' },
  { projectId: 'I-2026-001', personId: 'USR-003', role: '项目负责人' },
  { projectId: 'I-2026-001', personId: 'USR-004', role: '执行人' },
  { projectId: 'I-2026-001', personId: 'USR-005', role: '执行人' },
  { projectId: 'I-2026-001', personId: 'USR-008', role: '只读成员' },
];

const initialPermissionOverrides: UserPermissionOverride[] = [
  {
    personId: 'USR-001',
    grants: [],
    revokes: ['record_payment', 'reverse_payment'],
    updatedBy: '刘若',
    updatedAt: '09/15 10:30',
  },
];

const initialPermissionAudits: PermissionAudit[] = [
  {
    id: 'AUTH-0220',
    time: '09/15 10:30',
    operator: '刘若',
    target: '林哲',
    action: '调整个人例外权限',
    before: '无个人例外，完全继承角色模板',
    after: '明确禁止：登记与确认实际收款、冲销实际收款',
    scope: '模块与操作权限',
    source: '人员与权限',
    reason: '项目负责人可维护收款计划，到账登记与冲销由指定财务人员负责',
    objectType: '权限',
    objectId: 'USR-001',
    operatorRole: '超级管理员',
  },
  {
    id: 'AUTH-0218',
    time: '09/11 09:32',
    operator: '飞书同步服务',
    target: '唐宁',
    action: '更新员工资料',
    before: '运营支持部 / 项目运营',
    after: '运营支持部 / 项目运营',
    scope: '人员资料',
    source: '飞书同步',
    reason: '每日通讯录增量同步',
  },
  {
    id: 'AUTH-0215',
    time: '09/10 18:24',
    operator: '刘若',
    target: '韩墨',
    action: '开启可选登录',
    before: '仅飞书登录',
    after: '飞书 + 企业微信登录',
    scope: '登录方式',
    source: '账号绑定',
    reason: '广告投放团队同时使用企业微信接收提醒',
  },
  {
    id: 'AUTH-0209',
    time: '09/10 14:10',
    operator: '林哲',
    target: '华东精密装备 · 许晴',
    action: '调整项目角色',
    before: '执行人',
    after: '只读成员',
    scope: 'PRJ-026',
    source: '人员与权限',
    reason: '阶段工作已交接给广告投放团队',
  },
  {
    id: 'AUTH-0198',
    time: '09/09 11:46',
    operator: '刘若',
    target: '周恺',
    action: '调整系统角色',
    before: '执行人',
    after: '项目负责人',
    scope: '系统角色',
    source: '人员与权限',
    reason: '负责独立站类项目的整体交付',
  },
  {
    id: 'AUTH-0187',
    time: '09/08 16:20',
    operator: '刘若',
    target: '赵岩',
    action: '分配系统角色',
    before: '未配置',
    after: '管理层',
    scope: '系统角色',
    source: '人员与权限',
    reason: '开通管理层只读仪表盘',
  },
];

const initialBusinessTypes: BusinessType[] = [
  {
    id: 'BT-001',
    code: 'EXPORT_0_TO_1',
    name: '综合出海',
    description: '覆盖市场策略、独立站、广告投放与 AI 工作流的一体化出海服务。',
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BT-002',
    code: 'WEBSITE',
    name: '独立站',
    description: '从需求、信息架构、设计开发到上线交接的独立站建设。',
    status: '启用',
    sort: 2,
    updatedBy: '周恺',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BT-003',
    code: 'ADS',
    name: '广告代投',
    description: '广告账户、素材、投放学习、持续优化与阶段复盘。',
    status: '启用',
    sort: 3,
    updatedBy: '林哲',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BT-004',
    code: 'AI_WORKFLOW',
    name: 'AI工作流',
    description: '业务流程梳理、AI 工作流配置、联调测试、培训与交付。',
    status: '启用',
    sort: 4,
    updatedBy: '陈楠',
    updatedAt: '09/11 16:10',
  },
];

const fieldOptionGroupLabels: Record<FieldOptionGroupKey, string> = {
  milestone_category: '里程碑分类',
  deliverable_type: '交付物类型',
  acceptance_method: '验收方式',
  dependency_type: '依赖类型',
  blocker_category: '阻塞分类',
  priority: '项目优先级',
};

const ALL_BUSINESS_TYPE_IDS = initialBusinessTypes.map((item) => item.id);

const initialFieldOptions: FieldOption[] = [
  {
    id: 'CAT-001',
    group: 'milestone_category',
    label: '项目启动',
    description: '项目章程、角色、范围和基线计划确认。',
    businessTypeIds: ALL_BUSINESS_TYPE_IDS,
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-002',
    group: 'milestone_category',
    label: '需求与方案',
    description: '需求、目标、策略、流程和方案评审。',
    businessTypeIds: ALL_BUSINESS_TYPE_IDS,
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-003',
    group: 'milestone_category',
    label: '设计与制作',
    description: '视觉、信息架构、素材和落地页制作。',
    businessTypeIds: ['BT-001', 'BT-002', 'BT-003'],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-004',
    group: 'milestone_category',
    label: '开发与配置',
    description: '网站开发、功能实现和 AI 工作流配置。',
    businessTypeIds: ['BT-001', 'BT-002', 'BT-004'],
    status: '启用',
    sort: 4,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-005',
    group: 'milestone_category',
    label: '测试与联调',
    description: '跨端测试、系统联调和问题关闭。',
    businessTypeIds: ['BT-001', 'BT-002', 'BT-004'],
    status: '启用',
    sort: 5,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-006',
    group: 'milestone_category',
    label: '投放与优化',
    description: '广告上线、学习期观察和投放优化。',
    businessTypeIds: ['BT-001', 'BT-003'],
    status: '启用',
    sort: 6,
    updatedBy: '林哲',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-007',
    group: 'milestone_category',
    label: '客户验收',
    description: '客户确认阶段成果、测试结果或上线条件。',
    businessTypeIds: ALL_BUSINESS_TYPE_IDS,
    status: '启用',
    sort: 7,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-008',
    group: 'milestone_category',
    label: '上线与交接',
    description: '上线发布、资料归档、培训和责任交接。',
    businessTypeIds: ALL_BUSINESS_TYPE_IDS,
    status: '启用',
    sort: 8,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'CAT-009',
    group: 'milestone_category',
    label: '运营与复盘',
    description: '阶段数据复盘、持续优化与后续行动。',
    businessTypeIds: ['BT-001', 'BT-003'],
    status: '启用',
    sort: 9,
    updatedBy: '林哲',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEL-001',
    group: 'deliverable_type',
    label: '策略与方案',
    description: '策略报告、需求方案和阶段决策文件。',
    businessTypeIds: [],
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEL-002',
    group: 'deliverable_type',
    label: '设计与素材',
    description: '页面设计稿、广告素材及内容资产。',
    businessTypeIds: [],
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEL-003',
    group: 'deliverable_type',
    label: '可测试版本',
    description: '可供内部或客户验证的系统版本。',
    businessTypeIds: [],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEL-004',
    group: 'deliverable_type',
    label: '验收与交接包',
    description: '验收单、账号资料、培训与归档文件。',
    businessTypeIds: [],
    status: '启用',
    sort: 4,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'ACC-001',
    group: 'acceptance_method',
    label: '内部评审',
    description: '由项目负责人组织内部验收。',
    businessTypeIds: [],
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'ACC-002',
    group: 'acceptance_method',
    label: '客户书面确认',
    description: '通过飞书、企微、邮件或验收单确认。',
    businessTypeIds: [],
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'ACC-003',
    group: 'acceptance_method',
    label: '测试通过',
    description: '约定场景和检查清单全部通过。',
    businessTypeIds: [],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEP-001',
    group: 'dependency_type',
    label: '前置里程碑完成',
    description: '必须先完成指定里程碑。',
    businessTypeIds: [],
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEP-002',
    group: 'dependency_type',
    label: '客户资料到位',
    description: '依赖客户按约提供资料、账号或反馈。',
    businessTypeIds: [],
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'DEP-003',
    group: 'dependency_type',
    label: '第三方接口就绪',
    description: '依赖外部平台、账号或接口状态。',
    businessTypeIds: [],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BLK-001',
    group: 'blocker_category',
    label: '客户资料',
    description: '客户资料、账号或素材未按计划提供。',
    businessTypeIds: [],
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BLK-002',
    group: 'blocker_category',
    label: '客户反馈',
    description: '等待客户评审、决策或确认。',
    businessTypeIds: [],
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BLK-003',
    group: 'blocker_category',
    label: '技术问题',
    description: '开发、联调或系统能力问题。',
    businessTypeIds: [],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BLK-004',
    group: 'blocker_category',
    label: '资源冲突',
    description: '人员排期或并行任务冲突。',
    businessTypeIds: [],
    status: '启用',
    sort: 4,
    updatedBy: '刘若',
    updatedAt: '09/11 16:10',
  },
  {
    id: 'BLK-005',
    group: 'blocker_category',
    label: '待确认',
    description: '通过快捷操作登记阻塞后，等待执行人补充准确分类。',
    businessTypeIds: [],
    status: '启用',
    sort: 5,
    updatedBy: '项目机器人',
    updatedAt: '09/15 09:00',
  },
  {
    id: 'PRI-001',
    group: 'priority',
    label: '高',
    description: '资源冲突时优先保障的战略或紧急项目。',
    businessTypeIds: [],
    status: '启用',
    sort: 1,
    updatedBy: '刘若',
    updatedAt: '09/14 18:00',
  },
  {
    id: 'PRI-002',
    group: 'priority',
    label: '中',
    description: '常规交付项目的默认优先级。',
    businessTypeIds: [],
    status: '启用',
    sort: 2,
    updatedBy: '刘若',
    updatedAt: '09/14 18:00',
  },
  {
    id: 'PRI-003',
    group: 'priority',
    label: '低',
    description: '可在资源紧张时合理顺延的项目。',
    businessTypeIds: [],
    status: '启用',
    sort: 3,
    updatedBy: '刘若',
    updatedAt: '09/14 18:00',
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function beijingDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${value.year}-${value.month}-${value.day}`;
}

const TODAY = beijingDate();

const milestoneTemplateNames: Record<string, string[]> = {
  综合出海: [
    '项目启动',
    '市场与策略',
    '独立站规划',
    '网站建设',
    '广告准备与上线',
    'AI工作流配置',
    '验收与交接',
  ],
  独立站: [
    '需求与素材确认',
    '信息架构与视觉',
    '桌面端开发',
    '移动端与表单',
    '上线与交接',
  ],
  广告代投: [
    '账户与目标确认',
    '关键词与竞品研究',
    '素材与落地页准备',
    '首轮投放与学习',
    '优化复盘',
  ],
  AI工作流: [
    '流程梳理',
    '工作流配置',
    '系统联调',
    '用户验收测试',
    '培训与交接',
  ],
};

const commonMilestoneNames = [
  '项目启动',
  '需求与策略确认',
  '方案评审',
  '执行与交付',
  '测试与上线',
  '验收与交接',
  '自定义里程碑',
];

function getMilestoneTemplateNames(project: Project) {
  return Array.from(
    new Set([
      ...(milestoneTemplateNames[project.type] ?? []),
      ...commonMilestoneNames,
    ]),
  );
}

function inferMilestoneMeta(name: string) {
  if (/启动/.test(name))
    return {
      deliverable: '项目章程、项目组织与基线计划',
      acceptanceCriteria: '范围、角色、沟通机制与总体排期已由双方确认',
      clientAcceptance: true,
    };
  if (/调研|策略|关键词|竞品/.test(name))
    return {
      deliverable: '调研结论与可执行策略方案',
      acceptanceCriteria: '目标市场、客群、渠道及核心指标形成明确决策',
      clientAcceptance: true,
    };
  if (/需求|流程|账户与目标/.test(name))
    return {
      deliverable: '经确认的需求、流程与目标清单',
      acceptanceCriteria: '范围完整、优先级明确，双方责任边界已确认',
      clientAcceptance: true,
    };
  if (/规划|架构|视觉|方案|素材|落地页/.test(name))
    return {
      deliverable: '可评审的阶段方案与样稿',
      acceptanceCriteria: '关键信息、视觉方向与转化路径评审通过',
      clientAcceptance: true,
    };
  if (/建设|开发|配置/.test(name))
    return {
      deliverable: '可测试的阶段版本与配置清单',
      acceptanceCriteria: '约定功能、内容和接口完成内部测试，无关键缺口',
      clientAcceptance: false,
    };
  if (/联调|测试|移动端|表单|终验/.test(name))
    return {
      deliverable: '测试报告与问题关闭清单',
      acceptanceCriteria: '关键业务场景通过，且无阻断上线的问题',
      clientAcceptance: /验收|终验|用户/.test(name),
    };
  if (/上线|投放|渠道/.test(name))
    return {
      deliverable: '上线版本、执行记录与监测看板',
      acceptanceCriteria: '正式环境可用，数据链路、监测与回退方案确认',
      clientAcceptance: true,
    };
  if (/验收|交接|培训|复盘/.test(name))
    return {
      deliverable: '验收单、交接包与复盘结论',
      acceptanceCriteria: '客户签收，账号资料及后续责任完成交接',
      clientAcceptance: true,
    };
  return {
    deliverable: `${name}阶段成果`,
    acceptanceCriteria: '阶段交付物完整，并通过负责人组织的评审',
    clientAcceptance: false,
  };
}

function inferDeliverableDocumentCategory(name: string): DocumentCategory {
  if (/合同|报价/.test(name)) return '合同与报价';
  if (/需求|调研|策略|流程|目标|关键词|竞品/.test(name)) return '需求基线';
  if (/规划|架构|视觉|方案|素材|落地页/.test(name)) return '方案与设计';
  if (/建设|开发|配置|联调|上线|投放|渠道/.test(name)) return '代码与发布';
  if (/测试|验收|终验/.test(name)) return '测试与验收';
  if (/交接|培训|复盘/.test(name)) return '交接资料';
  return '过程材料';
}

function createStandardNode(
  id: string,
  name: string,
  categoryId: string,
  defaultDays: number,
  responsibility: NodeResponsibility = '内部',
  skippable = false,
): StandardNode {
  const meta = inferMilestoneMeta(name);
  const category =
    initialFieldOptions.find((item) => item.id === categoryId)?.label ??
    '需求与方案';
  return {
    id,
    name,
    categoryId,
    category,
    deliverable: meta.deliverable,
    acceptanceCriteria: meta.acceptanceCriteria,
    clientAcceptance: meta.clientAcceptance,
    acceptanceMethodId: meta.clientAcceptance ? 'ACC-002' : 'ACC-001',
    applicableNatures: PROJECT_NATURES,
    defaultDays,
    responsibility,
    skippable,
    status: '启用',
    version: 1,
    updatedBy: '刘若',
    updatedAt: '09/11 15:20',
  };
}

const initialStandardNodes: StandardNode[] = [
  {
    ...createStandardNode('NODE-001', '项目启动', 'CAT-001', 4, '双方'),
    version: 2,
    updatedAt: '09/11 14:50',
  },
  createStandardNode('NODE-002', '市场与策略', 'CAT-002', 10, '双方'),
  createStandardNode('NODE-003', '独立站规划', 'CAT-002', 10, '双方'),
  createStandardNode('NODE-004', '网站建设', 'CAT-004', 18),
  createStandardNode('NODE-005', '广告准备与上线', 'CAT-006', 14, '双方'),
  createStandardNode('NODE-006', 'AI工作流配置', 'CAT-004', 14),
  createStandardNode('NODE-007', '验收与交接', 'CAT-008', 10, '双方'),
  createStandardNode('NODE-008', '需求与素材确认', 'CAT-002', 6, '双方'),
  createStandardNode('NODE-009', '信息架构与视觉', 'CAT-003', 10, '双方'),
  createStandardNode('NODE-010', '桌面端开发', 'CAT-004', 12),
  createStandardNode('NODE-011', '移动端与表单', 'CAT-005', 9),
  createStandardNode('NODE-012', '上线与交接', 'CAT-008', 9, '双方'),
  createStandardNode('NODE-013', '账户与目标确认', 'CAT-002', 5, '双方'),
  createStandardNode('NODE-014', '关键词与竞品研究', 'CAT-002', 7),
  createStandardNode('NODE-015', '素材与落地页准备', 'CAT-003', 9, '双方'),
  createStandardNode('NODE-016', '首轮投放与学习', 'CAT-006', 16),
  createStandardNode('NODE-017', '优化复盘', 'CAT-009', 20, '双方', true),
  createStandardNode('NODE-018', '流程梳理', 'CAT-002', 6, '双方'),
  createStandardNode('NODE-019', '工作流配置', 'CAT-004', 12),
  createStandardNode('NODE-020', '系统联调', 'CAT-005', 7),
  createStandardNode('NODE-021', '用户验收测试', 'CAT-007', 6, '双方'),
  createStandardNode('NODE-022', '培训与交接', 'CAT-008', 4, '双方'),
];

function templateLinks(nodeIds: string[]): TemplateNodeLink[] {
  return nodeIds.map((nodeId) => {
    const node = initialStandardNodes.find((item) => item.id === nodeId);
    return {
      nodeId,
      required: !node?.skippable,
      defaultDays: node?.defaultDays ?? 5,
      deliverableRequirement: node?.skippable ? '建议提交' : '必须提交',
      deliverableName: node?.deliverable,
      documentCategory: inferDeliverableDocumentCategory(node?.name ?? ''),
    };
  });
}

function summarizeDeliverableRequirements(links: TemplateNodeLink[]) {
  const required = links.filter(
    (link) => link.deliverableRequirement === '必须提交',
  ).length;
  const recommended = links.filter(
    (link) => link.deliverableRequirement === '建议提交',
  ).length;
  const none = links.length - required - recommended;
  return `交付物：必交 ${required} / 建议 ${recommended} / 无需 ${none}`;
}

const initialProjectTemplates: ProjectTemplateConfig[] = [
  {
    id: 'TPL-001',
    name: '综合出海 0—1',
    businessTypeId: 'BT-001',
    projectType: '综合出海',
    description: '覆盖策略、独立站、广告及 AI 工作流的一体化交付。',
    defaultDays: 72,
    status: '启用',
    version: 3,
    nodes: templateLinks([
      'NODE-001',
      'NODE-002',
      'NODE-003',
      'NODE-004',
      'NODE-005',
      'NODE-006',
      'NODE-007',
    ]),
    applicableNatures: PROJECT_NATURES,
    updatedBy: '刘若',
    updatedAt: '09/11 15:20',
  },
  {
    id: 'TPL-002',
    name: '独立站建设',
    businessTypeId: 'BT-002',
    projectType: '独立站',
    description: '从需求与视觉到开发、上线及交接的建站交付。',
    defaultDays: 48,
    status: '启用',
    version: 2,
    nodes: templateLinks([
      'NODE-001',
      'NODE-008',
      'NODE-009',
      'NODE-010',
      'NODE-011',
      'NODE-012',
    ]),
    applicableNatures: PROJECT_NATURES,
    updatedBy: '周恺',
    updatedAt: '09/10 18:05',
  },
  {
    id: 'TPL-003',
    name: '广告代投',
    businessTypeId: 'BT-003',
    projectType: '广告代投',
    description: '广告目标、素材、首轮学习和持续优化的标准路径。',
    defaultDays: 68,
    status: '启用',
    version: 2,
    nodes: templateLinks([
      'NODE-001',
      'NODE-013',
      'NODE-014',
      'NODE-015',
      'NODE-016',
      'NODE-017',
    ]),
    applicableNatures: ['客户项目'],
    updatedBy: '林哲',
    updatedAt: '09/10 10:30',
  },
  {
    id: 'TPL-004',
    name: 'AI工作流',
    businessTypeId: 'BT-004',
    projectType: 'AI工作流',
    description: '业务流程梳理、配置联调、验收和培训交接。',
    defaultDays: 36,
    status: '启用',
    version: 2,
    nodes: templateLinks([
      'NODE-001',
      'NODE-018',
      'NODE-019',
      'NODE-020',
      'NODE-021',
      'NODE-022',
    ]),
    applicableNatures: PROJECT_NATURES,
    updatedBy: '陈楠',
    updatedAt: '09/11 14:50',
  },
];

const initialConfigAudits: ConfigAudit[] = [
  {
    id: 'CFG-0318',
    time: '09/11 15:20',
    operator: '刘若',
    target: '综合出海 0—1 · v3',
    action: '调整模板节点',
    before: '网站建设 15 天',
    after: '网站建设 18 天',
    impact: '仅影响之后用该模板新建的项目',
    reason: '根据近期三个项目的实际开发周期校准',
  },
  {
    id: 'CFG-0316',
    time: '09/11 14:50',
    operator: '刘若',
    target: '项目启动 · v2',
    action: '调整节点关联',
    before: '关联 1 个项目模板',
    after: '关联 4 个项目模板',
    impact: '所有业务模板统一从项目启动开始；现有项目不变',
    reason: '统一项目章程、双方角色与基线排期的确认口径',
  },
  {
    id: 'CFG-0312',
    time: '09/10 18:05',
    operator: '周恺',
    target: '移动端与表单 · v2',
    action: '修改标准节点',
    before: '默认 7 天',
    after: '默认 9 天',
    impact: '关联模板显示新默认值；现有项目不变',
    reason: '增加移动端兼容与询盘表单联测时间',
  },
  {
    id: 'CFG-0306',
    time: '09/09 16:40',
    operator: '陈楠',
    target: 'AI工作流 · v1',
    action: '创建项目模板',
    before: '—',
    after: '5 个标准节点 · 默认 36 天',
    impact: '可用于之后创建 AI 工作流项目',
    reason: '固化已经验证的工作流交付路径',
  },
];

function hydrateMilestone(milestone: Milestone, project: Project): Milestone {
  const inferred = inferMilestoneMeta(milestone.name);
  const deliverableRequirement =
    milestone.deliverableRequirement ??
    (milestone.deliverable ? '建议提交' : '无需提交');
  const clientAcceptance =
    projectNature(project) === '客户项目' &&
    (milestone.clientAcceptance ?? inferred.clientAcceptance);
  return {
    ...milestone,
    deliverable:
      deliverableRequirement === '无需提交'
        ? undefined
        : (milestone.deliverable ?? inferred.deliverable),
    deliverableRequirement,
    documentCategory:
      deliverableRequirement === '无需提交'
        ? undefined
        : (milestone.documentCategory ??
          inferDeliverableDocumentCategory(milestone.name)),
    acceptanceCriteria:
      milestone.acceptanceCriteria ?? inferred.acceptanceCriteria,
    clientAcceptance,
    approver:
      milestone.approver ??
      (clientAcceptance
        ? (project.customerDetails?.acceptanceOwner ?? '客户联系人')
        : (project.internalDetails?.internalApprover ?? project.manager)),
    dependency: milestone.dependency ?? '无',
    category: milestone.category ?? '自定义阶段',
    responsibility: milestone.responsibility ?? '内部',
    acceptanceMethod:
      milestone.acceptanceMethod ??
      (clientAcceptance ? '客户书面确认' : '内部评审'),
    promisedAcceptanceDate:
      milestone.promisedAcceptanceDate ??
      (clientAcceptance
        ? project.customerDetails?.promisedAcceptanceDate
        : undefined),
    postImpact: milestone.postImpact ?? '后续任务按计划继续执行',
  };
}

function buildTemplateMilestones(project: Project): Milestone[] {
  const names =
    milestoneTemplateNames[project.type] ?? commonMilestoneNames.slice(0, -1);
  const totalDays = Math.max(
    1,
    Math.round(
      (Date.parse(`${project.due}T00:00:00Z`) -
        Date.parse(`${project.start}T00:00:00Z`)) /
        DAY_MS,
    ),
  );
  const baseWeight = Math.floor(100 / names.length);
  return names.map((name, index) => {
    const start = new Date(
      Date.parse(`${project.start}T00:00:00Z`) +
        Math.floor((totalDays * index) / names.length) * DAY_MS,
    )
      .toISOString()
      .slice(0, 10);
    const dueOffset = Math.max(
      Math.floor((totalDays * (index + 1)) / names.length) - 1,
      0,
    );
    const due = new Date(
      Date.parse(`${project.start}T00:00:00Z`) + dueOffset * DAY_MS,
    )
      .toISOString()
      .slice(0, 10);
    const meta = inferMilestoneMeta(name);
    return {
      id: `MS-${project.id}-${String(index + 1).padStart(2, '0')}`,
      name,
      owner: project.manager,
      start,
      due: index === names.length - 1 ? project.due : due,
      progress: 0,
      state: '未开始',
      weight:
        index === names.length - 1
          ? 100 - baseWeight * (names.length - 1)
          : baseWeight,
      ...meta,
      deliverableRequirement: '建议提交' as DeliverableRequirement,
      documentCategory: inferDeliverableDocumentCategory(name),
      clientAcceptance:
        projectNature(project) === '客户项目' && meta.clientAcceptance,
      approver:
        projectNature(project) === '客户项目' && meta.clientAcceptance
          ? (project.customerDetails?.acceptanceOwner ?? '客户联系人')
          : (project.internalDetails?.internalApprover ?? project.manager),
      dependency: index === 0 ? '无' : names[index - 1],
      category: '自定义阶段',
      responsibility: '内部' as NodeResponsibility,
      acceptanceMethod:
        projectNature(project) === '客户项目' && meta.clientAcceptance
          ? '客户书面确认'
          : '内部评审',
      promisedAcceptanceDate:
        projectNature(project) === '客户项目' && meta.clientAcceptance
          ? project.customerDetails?.promisedAcceptanceDate
          : undefined,
      postImpact:
        index === names.length - 1
          ? '项目进入交接或收尾'
          : `启动「${names[index + 1]}」`,
    };
  });
}

function buildMilestonesFromConfig(
  project: Project,
  template: ProjectTemplateConfig | undefined,
  nodes: StandardNode[],
): Milestone[] {
  if (!template) return buildTemplateMilestones(project);
  const linked = template.nodes
    .map((link) => ({
      link,
      node: nodes.find(
        (node) =>
          node.id === link.nodeId &&
          node.status === '启用' &&
          (node.applicableNatures ?? PROJECT_NATURES).includes(
            projectNature(project),
          ),
      ),
    }))
    .filter((item): item is { link: TemplateNodeLink; node: StandardNode } =>
      Boolean(item.node),
    );
  if (!linked.length) return buildTemplateMilestones(project);

  const totalDays = Math.max(
    1,
    Math.round(
      (Date.parse(`${project.due}T00:00:00Z`) -
        Date.parse(`${project.start}T00:00:00Z`)) /
        DAY_MS,
    ),
  );
  const totalConfiguredDays = linked.reduce(
    (sum, item) =>
      sum + Math.max(1, item.link.defaultDays || item.node.defaultDays),
    0,
  );
  let scheduledDays = 0;
  let configuredDaysElapsed = 0;
  let assignedWeight = 0;

  return linked.map(({ link, node }, index) => {
    const configuredDays = Math.max(1, link.defaultDays || node.defaultDays);
    const deliverableRequirement =
      link.deliverableRequirement ??
      (link.deliverableName || node.deliverable ? '必须提交' : '无需提交');
    configuredDaysElapsed += configuredDays;
    const nextElapsed =
      index === linked.length - 1
        ? totalDays
        : Math.max(
            scheduledDays + 1,
            Math.round(
              totalDays * (configuredDaysElapsed / totalConfiguredDays),
            ),
          );
    const weight =
      index === linked.length - 1
        ? 100 - assignedWeight
        : Math.max(1, Math.round((configuredDays / totalConfiguredDays) * 100));
    const start = addDays(project.start, scheduledDays);
    const due =
      index === linked.length - 1
        ? project.due
        : addDays(project.start, Math.max(scheduledDays, nextElapsed - 1));
    scheduledDays = nextElapsed;
    assignedWeight += weight;
    return {
      id: `MS-${project.id}-${String(index + 1).padStart(2, '0')}`,
      name: node.name,
      owner: project.manager,
      start,
      due,
      progress: 0,
      state: '未开始',
      weight,
      deliverable:
        deliverableRequirement === '无需提交'
          ? undefined
          : link.deliverableName?.trim() || node.deliverable,
      deliverableRequirement,
      documentCategory:
        deliverableRequirement === '无需提交'
          ? undefined
          : (link.documentCategory ??
            inferDeliverableDocumentCategory(node.name)),
      acceptanceCriteria: node.acceptanceCriteria,
      clientAcceptance:
        projectNature(project) === '客户项目' && node.clientAcceptance,
      approver:
        projectNature(project) === '客户项目' && node.clientAcceptance
          ? (project.customerDetails?.acceptanceOwner ?? '客户联系人')
          : (project.internalDetails?.internalApprover ?? project.manager),
      dependency: index === 0 ? '无' : linked[index - 1].node.name,
      sourceNodeId: node.id,
      sourceNodeVersion: node.version,
      category: node.category,
      responsibility: node.responsibility,
      acceptanceMethod:
        node.acceptanceMethodId === 'ACC-003'
          ? '测试通过'
          : node.acceptanceMethodId === 'ACC-002' &&
              projectNature(project) === '客户项目'
            ? '客户书面确认'
            : '内部评审',
      promisedAcceptanceDate:
        projectNature(project) === '客户项目' && node.clientAcceptance
          ? project.customerDetails?.promisedAcceptanceDate
          : undefined,
      postImpact:
        index === linked.length - 1
          ? '项目进入交接或收尾'
          : `启动「${linked[index + 1].node.name}」`,
    };
  });
}

function normalizeTimelineDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{2}\/\d{2}$/.test(value)) return `2026-${value.replace('/', '-')}`;
  return TODAY;
}

function timelineMs(value: string) {
  return Date.parse(`${normalizeTimelineDate(value)}T00:00:00Z`);
}

function shortDate(value: string) {
  const normalized = normalizeTimelineDate(value);
  return `${normalized.slice(5, 7)}/${normalized.slice(8, 10)}`;
}

function monthBounds(referenceDate = TODAY) {
  const [year, month] = referenceDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${referenceDate.slice(0, 7)}-01`,
    end: `${referenceDate.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`,
  };
}

function nextMonthBounds(referenceDate = TODAY) {
  const [year, month] = referenceDate.split('-').map(Number);
  const nextMonth = new Date(Date.UTC(year, month, 1));
  return monthBounds(nextMonth.toISOString().slice(0, 10));
}

function formatMoney(amount: number, currency: Project['currency'] = 'CNY') {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatMoneyCompact(
  amount: number,
  currency: Project['currency'] = 'CNY',
) {
  const symbol = currency === 'USD' ? '$' : '¥';
  if (Math.abs(amount) >= 10000) {
    const value = amount / 10000;
    return `${symbol}${value.toLocaleString('zh-CN', { minimumFractionDigits: Number.isInteger(value) ? 0 : 1, maximumFractionDigits: 2 })}万`;
  }
  return `${symbol}${amount.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`;
}

function confirmedAmountForPlan(planId: string, payments: PaymentRecord[]) {
  return payments
    .filter(
      (payment) =>
        payment.receivableId === planId && payment.status === '已确认',
    )
    .reduce((sum, payment) => addMoney(sum, payment.amount), 0);
}

function receivableStatus(plan: ReceivablePlan, payments: PaymentRecord[]) {
  const received = confirmedAmountForPlan(plan.id, payments);
  const remaining = Math.max(0, subtractMoney(plan.plannedAmount, received));
  if (remaining === 0) return '已收款' as const;
  if (timelineMs(plan.contractDueDate) < timelineMs(TODAY))
    return received > 0 ? ('部分收款' as const) : ('已逾期' as const);
  return received > 0 ? ('部分收款' as const) : ('待收款' as const);
}

function financeSummary(
  project: Project,
  plans: ReceivablePlan[],
  payments: PaymentRecord[],
) {
  return calculateReceivableSummary(project, plans, payments, TODAY);
}

function addDays(value: string, days: number) {
  return new Date(timelineMs(value) + days * DAY_MS).toISOString().slice(0, 10);
}

function ganttPosition(value: string, rangeStart: string, rangeEnd: string) {
  const total = Math.max(timelineMs(rangeEnd) - timelineMs(rangeStart), DAY_MS);
  return Math.min(
    100,
    Math.max(0, ((timelineMs(value) - timelineMs(rangeStart)) / total) * 100),
  );
}

function ganttWidth(
  start: string,
  end: string,
  rangeStart: string,
  rangeEnd: string,
) {
  const total = Math.max(timelineMs(rangeEnd) - timelineMs(rangeStart), DAY_MS);
  return Math.max(
    1.4,
    ((timelineMs(end) - timelineMs(start) + DAY_MS) / total) * 100,
  );
}

function timelineTicks(start: string, end: string, intervalDays: number) {
  const ticks: string[] = [];
  for (
    let value = start;
    timelineMs(value) <= timelineMs(end);
    value = addDays(value, intervalDays)
  )
    ticks.push(value);
  return ticks;
}

function formatBeijingTime() {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date())
    .replace(/\//g, '/');
}

const navItems: {
  key: ViewKey;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}[] = [
  { key: 'portfolio', label: '项目总览', icon: LayoutDashboard },
  { key: 'project', label: '项目工作台', icon: BriefcaseBusiness },
  { key: 'documents', label: '资料中心', icon: FileArchive, badge: '2' },
  { key: 'tasks', label: '我的任务', icon: ListChecks, badge: '5' },
  { key: 'resources', label: '资源负载', icon: BarChart3, badge: '2' },
  { key: 'automation', label: '自动汇报', icon: Bot, badge: '3' },
];

const configNavItems: {
  key: ViewKey;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}[] = [
  {
    key: 'business-types',
    label: '业务类型',
    icon: BriefcaseBusiness,
    badge: '4',
  },
  { key: 'templates', label: '项目模板', icon: Layers3, badge: '4' },
  { key: 'standard-nodes', label: '标准里程碑库', icon: LibraryBig },
  { key: 'field-options', label: '字段选项管理', icon: Settings2 },
  { key: 'config-audit', label: '配置变更记录', icon: History },
];

const accessNavItems: {
  key: ViewKey;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}[] = [
  { key: 'people', label: '人员列表', icon: Users },
  { key: 'roles', label: '角色配置', icon: ShieldCheck },
  { key: 'project-access', label: '项目授权', icon: KeyRound },
  { key: 'bindings', label: '账号绑定', icon: Link2, badge: '3' },
  { key: 'permission-audit', label: '权限变更记录', icon: History },
];

const titleMap: Record<ViewKey, { title: string; subtitle: string }> = {
  portfolio: {
    title: '项目总览',
    subtitle: '全部项目的交付态势、回款预测与关键风险',
  },
  project: {
    title: '项目工作台',
    subtitle: '里程碑、任务、项目资料、依赖、客户验收与项目款项',
  },
  documents: {
    title: '资料中心',
    subtitle: '客户、项目前置与项目交付资料统一管理，一份资料多处关联',
  },
  tasks: { title: '我的任务', subtitle: '只处理需要你行动的事项' },
  resources: { title: '资源负载', subtitle: '按净投入人日识别跨项目冲突' },
  automation: { title: '自动汇报', subtitle: '催办、升级与周报交互演示' },
  'business-types': {
    title: '业务类型',
    subtitle: '统一维护公司业务口径及其项目配置关系',
  },
  templates: {
    title: '项目模板',
    subtitle: '按业务类型编排标准里程碑，作为新项目的计划起点',
  },
  'standard-nodes': {
    title: '标准里程碑库',
    subtitle: '统一维护可复用里程碑定义、交付物与验收标准',
  },
  'field-options': {
    title: '字段选项管理',
    subtitle: '集中维护里程碑分类及其他可选字段，减少人工输入错误',
  },
  'config-audit': {
    title: '配置变更记录',
    subtitle: '完整记录业务类型、模板、里程碑和字段选项的每一次变化',
  },
  people: {
    title: '人员列表',
    subtitle: '飞书同步员工资料，维护角色与个人例外权限',
  },
  roles: { title: '角色配置', subtitle: '标准角色模板直接生效并完整留痕' },
  'project-access': {
    title: '项目授权',
    subtitle: '项目成员权限保存后直接生效',
  },
  bindings: { title: '账号绑定', subtitle: '飞书与企业微信身份变更即时生效' },
  'permission-audit': {
    title: '权限变更记录',
    subtitle: '查看全部已生效的角色、授权与登录方式变化',
  },
};

function HealthPill({ health }: { health: Health }) {
  const tone = {
    正常: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    预警: 'bg-amber-50 text-amber-700 ring-amber-200',
    严重: 'bg-rose-50 text-rose-700 ring-rose-200',
  }[health];
  const dot = {
    正常: 'bg-emerald-500',
    预警: 'bg-amber-500',
    严重: 'bg-rose-500',
  }[health];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tone}`}
    >
      <span className={`size-1.5 rounded-full ${dot}`} />
      {health}
    </span>
  );
}

function StatusPill({ status }: { status: ProjectStatus }) {
  const tone: Record<ProjectStatus, string> = {
    未开始: 'bg-slate-100 text-slate-600',
    进行中: 'bg-blue-50 text-blue-700',
    阻塞: 'bg-rose-50 text-rose-700',
    已完成: 'bg-emerald-50 text-emerald-700',
    已取消: 'bg-slate-100 text-slate-400 line-through',
  };
  return (
    <span
      className={`rounded-md px-2 py-1 text-xs font-semibold ${tone[status]}`}
    >
      {status}
    </span>
  );
}

function ValidationResultPill({ result }: { result: ValidationResult }) {
  const tone: Record<ValidationResult, string> = {
    待验证: 'bg-slate-100 text-slate-600',
    通过: 'bg-emerald-50 text-emerald-700',
    警告: 'bg-amber-50 text-amber-700',
    不通过: 'bg-rose-50 text-rose-700',
    无法检测: 'bg-violet-50 text-violet-700',
  };
  return (
    <span
      className={`rounded-md px-2 py-1 text-xs font-semibold ${tone[result]}`}
    >
      {result}
    </span>
  );
}

function ProgressPair({
  actual,
  planned,
}: {
  actual: number;
  planned: number;
}) {
  const behind = actual < planned;
  return (
    <div className="min-w-36">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-semibold tabular-nums text-slate-900">
          {actual}%
        </span>
        <span
          className={`text-xs font-medium ${behind ? 'text-rose-600' : 'text-emerald-600'}`}
        >
          {behind ? '' : '+'}
          {actual - planned}%
        </span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-blue-600"
          style={{ width: `${actual}%` }}
        />
        <span
          className="absolute -top-1 h-3.5 w-px bg-slate-500"
          style={{ left: `${planned}%` }}
        />
      </div>
      <div className="mt-1.5 text-[12px] text-slate-400">计划 {planned}%</div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  tone: 'blue' | 'green' | 'amber' | 'red';
  icon: typeof LayoutDashboard;
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-rose-50 text-rose-700',
  };
  return (
    <div className="panel-card metric-card">
      <div
        className={`flex size-9 items-center justify-center rounded-xl ${tones[tone]}`}
      >
        <Icon className="size-4" />
      </div>
      <div className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
        {value}
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-700">{label}</div>
      <div className="mt-2 text-xs text-slate-400">{detail}</div>
    </div>
  );
}

/** Export only shipped sample data; browser modifications are never imported. */
export function getShippedDemoData() {
  return { projects: initialProjects, tasks: initialTasks, milestones: Object.fromEntries(initialProjects.map(p=>[p.id,getProjectWorkspace(p).milestones])), configurations: initialBusinessTypes.map(t=>({name:t.name,category:'业务类型' as const})) };
}

export default function Home() {
  const [view, setView] = useState<ViewKey>('portfolio');
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [milestonePlans, setMilestonePlans] = useState<
    Record<string, Milestone[]>
  >(() =>
    Object.fromEntries(
      initialProjects.map((project) => [
        project.id,
        getProjectWorkspace(project).milestones.map((milestone) => ({
          ...milestone,
        })),
      ]),
    ),
  );
  const [changeLogs, setChangeLogs] = useState<ChangeLog[]>(initialChangeLogs);
  const [receivablePlans, setReceivablePlans] = useState<ReceivablePlan[]>(
    initialReceivablePlans,
  );
  const [paymentRecords, setPaymentRecords] = useState<PaymentRecord[]>(
    initialPaymentRecords,
  );
  const [projectDocuments, setProjectDocuments] = useState<ProjectDocument[]>(
    () => initialProjectDocuments.map(normalizeProjectDocumentStorage),
  );
  const [documentStorageBackend, setDocumentStorageBackend] =
    useState<SystemStorageBackend>('云对象存储');
  const [qualityChecks, setQualityChecks] =
    useState<QualityCheck[]>(initialQualityChecks);
  const [staff, setStaff] = useState<StaffMember[]>(initialStaff);
  const [roles, setRoles] = useState<RoleTemplate[]>(initialRoles);
  const [projectAccess, setProjectAccess] =
    useState<ProjectAccess[]>(initialProjectAccess);
  const [permissionOverrides, setPermissionOverrides] = useState<
    UserPermissionOverride[]
  >(initialPermissionOverrides);
  const [permissionAudits, setPermissionAudits] = useState<PermissionAudit[]>(
    initialPermissionAudits,
  );
  const [projectTemplates, setProjectTemplates] = useState<
    ProjectTemplateConfig[]
  >(initialProjectTemplates);
  const [standardNodes, setStandardNodes] =
    useState<StandardNode[]>(initialStandardNodes);
  const [businessTypes, setBusinessTypes] =
    useState<BusinessType[]>(initialBusinessTypes);
  const [fieldOptions, setFieldOptions] =
    useState<FieldOption[]>(initialFieldOptions);
  const [configAudits, setConfigAudits] =
    useState<ConfigAudit[]>(initialConfigAudits);
  const [syncingPeople, setSyncingPeople] = useState(false);
  const [restored, setRestored] = useState(false);
  const [storageError, setStorageError] = useState('');
  const storageReadFailed = useRef(false);
  const [currentUserId, setCurrentUserId] = useState('USR-008');
  const [selectedProject, setSelectedProject] = useState('PRJ-026');
  const [projectStartTab, setProjectStartTab] =
    useState<ProjectWorkspaceTab>('gantt');
  const [natureFilter, setNatureFilter] = useState<'全部项目' | ProjectNature>(
    '全部项目',
  );
  const [businessTypeFilter, setBusinessTypeFilter] = useState('全部业务');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [managerFilter, setManagerFilter] = useState('全部负责人');
  const [healthFilter, setHealthFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiParsed, setAiParsed] = useState(false);
  const [notice, setNotice] = useState('');
  const [automationRuns, setAutomationRuns] = useState<AutomationRun[]>([]);
  const [delayMode, setDelayMode] = useState(false);
  const [draft, setDraft] = useState({
    nature: '客户项目' as ProjectNature,
    businessTypeId: 'BT-001',
    client: '',
    name: '',
    template: 'TPL-001',
    manager: '林哲',
    department: '项目交付部',
    memberIds: [] as string[],
    start: TODAY,
    deadline: '2026-11-30',
    status: '未开始' as ProjectStatus,
    actualCompletedAt: '',
    priorityId: 'PRI-002',
    goalScope: '',
    contractAmount: '',
    currency: 'CNY' as Project['currency'],
    opportunityId: '',
    contractId: '',
    contractNo: '',
    contractSignedAt: TODAY,
    firstPaymentAt: TODAY,
    contact: '',
    acceptanceOwner: '',
    promisedAcceptanceDate: '',
    contractScope: '',
    clientDependencies: '',
    initiatingDepartment: 'AI 产品部',
    sponsor: '刘若',
    strategicGoal: '',
    expectedOutcome: '',
    internalApprover: '刘若',
    rationale: '',
    estimatedProjectValue: '',
    budgetCap: '',
    expectedBenefit: '',
  });
  const tasksRef = useRef(tasks);
  const projectsRef = useRef(projects);

  const currentUser = staff.find((person) => person.id === currentUserId);
  const currentUserRole = roles.find((role) => role.key === currentUser?.role);
  const effectivePermissions = useMemo(
    () => effectivePermissionsFor(currentUser, roles, permissionOverrides),
    [currentUser, roles, permissionOverrides],
  );
  const hasPermission = (permission: PermissionKey) =>
    effectivePermissions.includes(permission);
  const canViewAllProjects = hasPermission('view_all_projects');
  const accessibleProjects = useMemo(
    () =>
      !currentUser || currentUser.status !== '在职'
        ? []
        : canViewAllProjects
          ? projects
          : projects.filter((project) =>
              projectAccess.some(
                (access) =>
                  access.projectId === project.id &&
                  access.personId === currentUser?.id,
              ),
            ),
    [canViewAllProjects, currentUser, projectAccess, projects],
  );
  const currentProject =
    accessibleProjects.find((project) => project.id === selectedProject) ??
    accessibleProjects[0] ??
    projects[0];
  const currentProjectAccess = projectAccess.find(
    (access) =>
      access.projectId === currentProject?.id &&
      access.personId === currentUser?.id,
  );
  const canViewProjectConfig = Boolean(
    hasPermission('view_project_config') ||
    hasPermission('manage_project_config'),
  );
  const canManageProjectConfig = Boolean(
    hasPermission('manage_project_config'),
  );
  const canManageAccounts = Boolean(hasPermission('manage_accounts'));
  const canCreateProject = Boolean(hasPermission('create_project'));
  const canEditProjectContent = Boolean(hasPermission('edit_project'));
  const canViewResources = Boolean(hasPermission('view_resources'));
  const canManageAutomation = Boolean(hasPermission('manage_automation'));
  const canViewProjectFinance = Boolean(
    hasPermission('view_project_finance') ||
    hasPermission('manage_receivable_plan') ||
    hasPermission('record_payment') ||
    hasPermission('reverse_payment'),
  );
  const canManageReceivablePlan = Boolean(
    hasPermission('manage_receivable_plan'),
  );
  const canRecordPayment = Boolean(hasPermission('record_payment'));
  const canReversePayment = Boolean(hasPermission('reverse_payment'));
  const visibleNavItems = navItems.filter(
    (item) =>
      (item.key !== 'resources' || canViewResources) &&
      (item.key !== 'automation' || canManageAutomation),
  );
  const isAccessView = accessNavItems.some((item) => item.key === view);
  const isConfigView = configNavItems.some((item) => item.key === view);
  const isAdminView = isAccessView || isConfigView;
  const isTemplateAvailable = (template: ProjectTemplateConfig) =>
    template.status === '启用' &&
    businessTypes.some(
      (businessType) =>
        businessType.id ===
          (template.businessTypeId ??
            initialBusinessTypes.find(
              (item) => item.name === template.projectType,
            )?.id) && businessType.status === '启用',
    );
  const isTemplateCompatibleWithDraft = (template: ProjectTemplateConfig) =>
    isTemplateAvailable(template) &&
    (template.applicableNatures ?? PROJECT_NATURES).includes(draft.nature) &&
    (template.businessTypeId ??
      businessTypes.find((item) => item.name === template.projectType)?.id) ===
      draft.businessTypeId;
  const selectedCreateTemplate =
    projectTemplates.find(
      (template) =>
        template.id === draft.template &&
        isTemplateCompatibleWithDraft(template),
    ) ?? projectTemplates.find(isTemplateCompatibleWithDraft);
  const currentProjectTemplate =
    projectTemplates.find(
      (template) => template.id === currentProject?.templateId,
    ) ??
    projectTemplates.find(
      (template) => template.projectType === currentProject?.type,
    );
  const currentProjectStandardNodes =
    currentProjectTemplate?.nodes
      .map((link) =>
        standardNodes.find(
          (node) =>
            node.id === link.nodeId &&
            node.status === '启用' &&
            (node.applicableNatures ?? PROJECT_NATURES).includes(
              projectNature(currentProject),
            ),
        ),
      )
      .filter((node): node is StandardNode => Boolean(node)) ?? [];
  const filteredProjects = useMemo(
    () =>
      accessibleProjects.filter((project) => {
        const matchesHealth =
          healthFilter === '全部' || project.health === healthFilter;
        const matchesNature =
          natureFilter === '全部项目' ||
          projectNature(project) === natureFilter;
        const matchesBusinessType =
          businessTypeFilter === '全部业务' ||
          project.businessTypeId === businessTypeFilter;
        const matchesStatus =
          statusFilter === '全部状态' ||
          statusFilter.split(',').includes(project.status);
        const matchesManager =
          managerFilter === '全部负责人' || project.manager === managerFilter;
        const query = search.trim().toLowerCase();
        const matchesSearch =
          !query ||
          `${project.id}${project.name}${projectParty(project)}${project.manager}${project.type}`
            .toLowerCase()
            .includes(query);
        return (
          matchesHealth &&
          matchesNature &&
          matchesBusinessType &&
          matchesStatus &&
          matchesManager &&
          matchesSearch
        );
      }),
    [
      accessibleProjects,
      natureFilter,
      businessTypeFilter,
      statusFilter,
      managerFilter,
      healthFilter,
      search,
    ],
  );
  const accessibleProjectIds = useMemo(
    () => new Set(accessibleProjects.map((project) => project.id)),
    [accessibleProjects],
  );
  const visibleProjectDocuments = projectDocuments.filter((document) =>
    canReadDocument(document, currentUser, effectivePermissions, projectAccess),
  );
  const visiblePersonalTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const project = projects.find((item) =>
          task.projectId
            ? item.id === task.projectId
            : item.client === task.project,
        );
        return Boolean(project && accessibleProjectIds.has(project.id));
      }),
    [accessibleProjectIds, projects, tasks],
  );

  const canAccessProject = useCallback(
    (projectId: string) => accessibleProjectIds.has(projectId),
    [accessibleProjectIds],
  );

  const canManageProject = useCallback(
    (projectId: string) => {
      if (!canEditProjectContent || !canAccessProject(projectId)) return false;
      if (canViewAllProjects) return true;
      return projectAccess.some(
        (access) =>
          access.projectId === projectId &&
          access.personId === currentUser?.id &&
          access.role === '项目负责人',
      );
    },
    [
      canAccessProject,
      canEditProjectContent,
      canViewAllProjects,
      currentUser?.id,
      projectAccess,
    ],
  );

  const canUpdateTask = useCallback(
    (task: Task) => {
      if (!canEditProjectContent) return false;
      const project = projects.find((item) =>
        task.projectId
          ? item.id === task.projectId
          : item.client === task.project,
      );
      if (!project || !canAccessProject(project.id)) return false;
      if (canManageProject(project.id)) return true;
      return (
        projectAccess.some(
          (access) =>
            access.projectId === project.id &&
            access.personId === currentUser?.id &&
            access.role === '执行人',
        ) && task.owner === currentUser?.name
      );
    },
    [
      canAccessProject,
      canEditProjectContent,
      canManageProject,
      currentUser?.id,
      currentUser?.name,
      projectAccess,
      projects,
    ],
  );

  const recordChange = useCallback(
    (change: Omit<ChangeLog, 'id' | 'time'>) => {
      const inferredObjectType: NonNullable<ChangeLog['objectType']> =
        change.objectType ??
        (change.target.includes('里程碑')
          ? '里程碑'
          : change.target.startsWith('DOC-')
            ? '资料'
            : change.target.startsWith('T-')
              ? '任务'
              : '项目');
      setChangeLogs((items) => [
        {
          ...change,
          operator: ['项目机器人', '飞书同步服务'].includes(change.operator)
            ? change.operator
            : (currentUser?.name ?? '未知账号'),
          objectType: inferredObjectType,
          objectId: change.objectId ?? change.target.split(' · ')[0],
          operation: change.operation ?? change.field,
          impact:
            change.impact ??
            (inferredObjectType === '任务'
              ? '任务清单与单项目甘特图'
              : inferredObjectType === '里程碑'
                ? '里程碑、任务清单与甘特图'
                : inferredObjectType === '资料'
                  ? '项目资料、关联里程碑或任务与修改记录'
                  : inferredObjectType === '验证'
                    ? '交付验证、整改事项与项目修改记录'
                    : '项目主档与项目总览'),
          operatorRole:
            change.operator === '项目机器人'
              ? '系统'
              : (currentUserRole?.label ?? '未授权'),
          id: `CHG-${Date.now().toString().slice(-7)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          time: formatBeijingTime(),
        },
        ...items,
      ]);
    },
    [currentUser?.name, currentUserRole?.label],
  );

  const recordPermissionChange = useCallback(
    (change: Omit<PermissionAudit, 'id' | 'time'>) => {
      setPermissionAudits((items) => [
        {
          ...change,
          operator: ['项目机器人', '飞书同步服务'].includes(change.operator)
            ? change.operator
            : (currentUser?.name ?? '未知账号'),
          objectType: change.objectType ?? '权限',
          objectId: change.objectId ?? change.target.split(' · ')[0],
          operatorRole:
            change.operator === '飞书同步服务'
              ? '模拟同步'
              : (currentUserRole?.label ?? '未授权'),
          id: `AUTH-${Date.now().toString().slice(-7)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
          time: formatBeijingTime(),
        },
        ...items,
      ]);
    },
    [currentUser?.name, currentUserRole?.label],
  );

  const recordConfigChange = useCallback(
    (change: Omit<ConfigAudit, 'id' | 'time'>) => {
      setConfigAudits((items) => [
        {
          ...change,
          operator: ['项目机器人', '飞书同步服务'].includes(change.operator)
            ? change.operator
            : (currentUser?.name ?? '未知账号'),
          objectType: change.objectType ?? '配置',
          objectId: change.objectId ?? change.target.split(' · ')[0],
          operatorRole: currentUserRole?.label ?? '未授权',
          source: change.source ?? '项目配置',
          id: `CFG-${Date.now().toString().slice(-7)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
          time: formatBeijingTime(),
        },
        ...items,
      ]);
    },
    [currentUser?.name, currentUserRole?.label],
  );

  useEffect(() => {
    let state: {
      automationRuns?: AutomationRun[];
      projects?: Project[];
      tasks?: Task[];
      milestonePlans?: Record<string, Milestone[]>;
      changeLogs?: ChangeLog[];
      receivablePlans?: ReceivablePlan[];
      paymentRecords?: PaymentRecord[];
      projectDocuments?: ProjectDocument[];
      qualityChecks?: QualityCheck[];
      staff?: StaffMember[];
      roles?: RoleTemplate[];
      projectAccess?: ProjectAccess[];
      permissionOverrides?: UserPermissionOverride[];
      permissionAudits?: PermissionAudit[];
      currentUserId?: string;
      projectTemplates?: ProjectTemplateConfig[];
      standardNodes?: StandardNode[];
      businessTypes?: BusinessType[];
      fieldOptions?: FieldOption[];
      configAudits?: ConfigAudit[];
      documentStorageBackend?: SystemStorageBackend;
    } = {};
    let savedFromCurrentSchema = false;
    try {
      const currentSaved = localStorage.getItem('delivery-command-demo-v10');
      const previousSaved = localStorage.getItem('delivery-command-demo-v9');
      savedFromCurrentSchema = Boolean(currentSaved);
      const saved =
        currentSaved ??
        previousSaved ??
        localStorage.getItem('delivery-command-demo-v8') ??
        localStorage.getItem('delivery-command-demo-v7') ??
        localStorage.getItem('delivery-command-demo-v6') ??
        localStorage.getItem('delivery-command-demo-v5') ??
        localStorage.getItem('delivery-command-demo-v4') ??
        localStorage.getItem('delivery-command-demo-v3');
      if (saved) state = parseStoredState(saved) as typeof state;
    } catch {
      storageReadFailed.current = true;
      queueMicrotask(() =>
        setStorageError(
          '本地数据读取失败，原始数据已保留。当前使用临时演示数据，不会覆盖原始记录。',
        ),
      );
    }
    queueMicrotask(() => {
      try {
        const restoredBusinessTypes = Array.isArray(state.businessTypes)
          ? state.businessTypes
          : initialBusinessTypes;
        const savedFieldOptions = Array.isArray(state.fieldOptions)
          ? state.fieldOptions
          : [];
        const restoredFieldOptions = [
          ...savedFieldOptions,
          ...(savedFromCurrentSchema ? [] : initialFieldOptions).filter(
            (option) =>
              !savedFieldOptions.some((item) => item.id === option.id),
          ),
        ];
        setBusinessTypes(restoredBusinessTypes);
        setFieldOptions(restoredFieldOptions);
        if (Array.isArray(state.projects)) {
          const migratedProjects = state.projects.map((project) => {
            if (savedFromCurrentSchema) return project;
            const bundledProject = initialProjects.find(
              (item) => item.id === project.id,
            );
            const savedInternalDetails = project.internalDetails;
            const bundledInternalDetails = bundledProject?.internalDetails;
            return {
              ...project,
              businessTypeId:
                project.businessTypeId ??
                restoredBusinessTypes.find((item) => item.name === project.type)
                  ?.id,
              contractAmount: Number.isFinite(project.contractAmount)
                ? project.contractAmount
                : (bundledProject?.contractAmount ?? 0),
              currency: project.currency ?? bundledProject?.currency ?? 'CNY',
              nature: project.nature ?? bundledProject?.nature ?? '客户项目',
              department:
                project.department ??
                bundledProject?.department ??
                '项目交付部',
              memberIds: project.memberIds ?? bundledProject?.memberIds ?? [],
              priorityId:
                project.priorityId ?? bundledProject?.priorityId ?? 'PRI-002',
              goalScope:
                project.goalScope ??
                bundledProject?.goalScope ??
                `${project.name}的项目目标、交付范围与成功标准。`,
              createdBy:
                project.createdBy ??
                bundledProject?.createdBy ??
                project.manager,
              createdAt:
                project.createdAt ?? bundledProject?.createdAt ?? '历史数据',
              updatedBy:
                project.updatedBy ??
                bundledProject?.updatedBy ??
                project.manager,
              updatedAt:
                project.updatedAt ?? bundledProject?.updatedAt ?? '历史数据',
              customerDetails:
                project.customerDetails ?? bundledProject?.customerDetails,
              internalDetails: savedInternalDetails
                ? {
                    ...savedInternalDetails,
                    estimatedProjectValue: Number.isFinite(
                      savedInternalDetails?.estimatedProjectValue,
                    )
                      ? savedInternalDetails?.estimatedProjectValue
                      : bundledInternalDetails?.estimatedProjectValue,
                  }
                : bundledInternalDetails,
            };
          });
          setProjects([
            ...migratedProjects,
            ...(savedFromCurrentSchema ? [] : initialProjects).filter(
              (project) =>
                !migratedProjects.some((item) => item.id === project.id),
            ),
          ]);
        }
        if (Array.isArray(state.tasks)) {
          const migratedTasks = state.tasks.map((task) => {
            if (savedFromCurrentSchema) return task;
            const bundledTask = initialTasks.find(
              (item) => item.id === task.id,
            );
            return {
              ...task,
              projectId: task.projectId ?? bundledTask?.projectId,
              deliverable:
                task.deliverable ??
                bundledTask?.deliverable ??
                `${task.title}交付结果`,
              deliverableRequirement:
                task.deliverableRequirement ??
                bundledTask?.deliverableRequirement ??
                (task.deliverable ? '建议提交' : '无需提交'),
              documentCategory:
                task.documentCategory ??
                bundledTask?.documentCategory ??
                inferDeliverableDocumentCategory(task.title),
              collaborators:
                task.collaborators ?? bundledTask?.collaborators ?? [],
              blockerReason:
                task.blockerReason ??
                bundledTask?.blockerReason ??
                (task.status === '阻塞' ? task.note : undefined),
              blockerCategoryId:
                task.blockerCategoryId ??
                bundledTask?.blockerCategoryId ??
                (task.status === '阻塞' ? 'BLK-001' : undefined),
              dependency: task.dependency ?? bundledTask?.dependency,
              dependencyTypeId:
                task.dependencyTypeId ??
                bundledTask?.dependencyTypeId ??
                (task.dependency ? 'DEP-001' : undefined),
              updatedBy: task.updatedBy ?? bundledTask?.updatedBy ?? task.owner,
              updatedAt: task.updatedAt ?? bundledTask?.updatedAt ?? '历史数据',
            };
          });
          setTasks([
            ...migratedTasks,
            ...(savedFromCurrentSchema ? [] : initialTasks).filter(
              (task) => !migratedTasks.some((item) => item.id === task.id),
            ),
          ]);
        }
        if (state.milestonePlans && typeof state.milestonePlans === 'object') {
          const savedMilestonePlans = state.milestonePlans;
          if (savedFromCurrentSchema) {
            setMilestonePlans(savedMilestonePlans);
          } else
            setMilestonePlans((bundledPlans) => ({
              ...bundledPlans,
              ...(Object.fromEntries(
                Object.entries(savedMilestonePlans).map(
                  ([projectId, savedMilestones]) => {
                    const migratedMilestones: Milestone[] = (
                      Array.isArray(savedMilestones) ? savedMilestones : []
                    ).map((milestone: Milestone) => ({
                      ...milestone,
                      deliverableRequirement:
                        milestone.deliverableRequirement ??
                        (milestone.deliverable ? '建议提交' : '无需提交'),
                      documentCategory:
                        milestone.documentCategory ??
                        inferDeliverableDocumentCategory(milestone.name),
                    }));
                    return [projectId, migratedMilestones];
                  },
                ),
              ) as Record<string, Milestone[]>),
            }));
        }
        if (Array.isArray(state.automationRuns))
          setAutomationRuns(state.automationRuns);
        if (Array.isArray(state.changeLogs)) setChangeLogs(state.changeLogs);
        if (Array.isArray(state.receivablePlans))
          setReceivablePlans(state.receivablePlans);
        if (Array.isArray(state.paymentRecords))
          setPaymentRecords(state.paymentRecords);
        if (Array.isArray(state.projectDocuments))
          setProjectDocuments([
            ...state.projectDocuments.map((savedDocument) => {
              if (savedFromCurrentSchema)
                return normalizeProjectDocumentStorage(savedDocument);
              const bundledDocument = initialProjectDocuments.find(
                (document) => document.id === savedDocument.id,
              );
              return normalizeProjectDocumentStorage({
                ...bundledDocument,
                ...savedDocument,
                originStage:
                  savedDocument.originStage ?? bundledDocument?.originStage,
                customerName:
                  savedDocument.customerName ?? bundledDocument?.customerName,
                opportunityId:
                  savedDocument.opportunityId ?? bundledDocument?.opportunityId,
                opportunityName:
                  savedDocument.opportunityName ??
                  bundledDocument?.opportunityName,
                targetProjectId:
                  savedDocument.targetProjectId ??
                  bundledDocument?.targetProjectId,
                transferState:
                  savedDocument.transferState ?? bundledDocument?.transferState,
                snapshotVersion:
                  savedDocument.snapshotVersion ??
                  bundledDocument?.snapshotVersion,
              } as ProjectDocument);
            }),
            ...(savedFromCurrentSchema ? [] : initialProjectDocuments)
              .filter(
                (document) =>
                  !state.projectDocuments?.some(
                    (saved) => saved.id === document.id,
                  ),
              )
              .map(normalizeProjectDocumentStorage),
          ]);
        if (
          state.documentStorageBackend &&
          SYSTEM_STORAGE_BACKENDS.some(
            (option) => option.value === state.documentStorageBackend,
          )
        )
          setDocumentStorageBackend(state.documentStorageBackend);
        if (Array.isArray(state.qualityChecks)) {
          const normalizedChecks = state.qualityChecks.map((check) =>
            normalizeManualQualityCheck(check as LegacyQualityCheck),
          );
          setQualityChecks([
            ...normalizedChecks,
            ...(savedFromCurrentSchema ? [] : initialQualityChecks).filter(
              (check) =>
                !normalizedChecks.some((saved) => saved.id === check.id),
            ),
          ]);
        }
        if (Array.isArray(state.staff)) setStaff(state.staff);
        if (Array.isArray(state.roles))
          setRoles(
            state.roles.map((role) => {
              if (savedFromCurrentSchema) return role;
              const recommended =
                initialRoles
                  .find((item) => item.key === role.key)
                  ?.permissions.filter(
                    (key) =>
                      key === 'view_project_config' ||
                      key === 'manage_project_config' ||
                      key === 'view_project_finance' ||
                      key === 'manage_receivable_plan' ||
                      key === 'record_payment' ||
                      key === 'reverse_payment',
                  ) ?? [];
              return {
                ...role,
                permissions: Array.from(
                  new Set([...role.permissions, ...recommended]),
                ),
              };
            }),
          );
        if (Array.isArray(state.projectAccess)) {
          setProjectAccess(
            savedFromCurrentSchema
              ? state.projectAccess
              : [
                  ...state.projectAccess,
                  ...initialProjectAccess.filter(
                    (initial) =>
                      !state.projectAccess?.some(
                        (saved) =>
                          saved.projectId === initial.projectId &&
                          saved.personId === initial.personId,
                      ),
                  ),
                ],
          );
        }
        if (Array.isArray(state.permissionOverrides))
          setPermissionOverrides(state.permissionOverrides);
        if (state.currentUserId) setCurrentUserId(state.currentUserId);
        if (Array.isArray(state.permissionAudits))
          setPermissionAudits(
            savedFromCurrentSchema
              ? state.permissionAudits
              : [
                  ...initialPermissionAudits.filter(
                    (initial) =>
                      !state.permissionAudits?.some(
                        (saved) => saved.id === initial.id,
                      ),
                  ),
                  ...state.permissionAudits,
                ],
          );
        if (Array.isArray(state.projectTemplates))
          setProjectTemplates(
            state.projectTemplates.map((template) => ({
              ...template,
              applicableNatures:
                template.applicableNatures ??
                initialProjectTemplates.find((item) => item.id === template.id)
                  ?.applicableNatures ??
                PROJECT_NATURES,
              businessTypeId:
                template.businessTypeId ??
                restoredBusinessTypes.find(
                  (item) => item.name === template.projectType,
                )?.id,
              nodes: template.nodes.map((link) => {
                const bundledLink = initialProjectTemplates
                  .find((item) => item.id === template.id)
                  ?.nodes.find((item) => item.nodeId === link.nodeId);
                const node = (
                  Array.isArray(state.standardNodes)
                    ? state.standardNodes
                    : initialStandardNodes
                ).find((item) => item.id === link.nodeId);
                return {
                  ...link,
                  deliverableRequirement:
                    link.deliverableRequirement ??
                    bundledLink?.deliverableRequirement ??
                    (node?.deliverable ? '必须提交' : '无需提交'),
                  deliverableName:
                    link.deliverableName ??
                    bundledLink?.deliverableName ??
                    node?.deliverable,
                  documentCategory:
                    link.documentCategory ??
                    bundledLink?.documentCategory ??
                    inferDeliverableDocumentCategory(node?.name ?? ''),
                };
              }),
            })),
          );
        if (Array.isArray(state.standardNodes))
          setStandardNodes(
            state.standardNodes.map((node) => {
              const initialNode = initialStandardNodes.find(
                (item) => item.id === node.id,
              );
              const categoryOption = restoredFieldOptions.find(
                (item) =>
                  item.group === 'milestone_category' &&
                  item.label === node.category,
              );
              return {
                ...node,
                applicableNatures:
                  node.applicableNatures ??
                  initialNode?.applicableNatures ??
                  PROJECT_NATURES,
                acceptanceMethodId:
                  node.acceptanceMethodId ??
                  initialNode?.acceptanceMethodId ??
                  (node.clientAcceptance ? 'ACC-002' : 'ACC-001'),
                categoryId:
                  node.categoryId ??
                  initialNode?.categoryId ??
                  categoryOption?.id ??
                  'CAT-002',
                category:
                  node.category ??
                  initialNode?.category ??
                  categoryOption?.label ??
                  node.category,
              };
            }),
          );
        if (Array.isArray(state.configAudits))
          setConfigAudits(state.configAudits);
      } catch {
        storageReadFailed.current = true;
        setStorageError('本地数据迁移失败，已停止自动保存以保护原始数据。');
      } finally {
        setRestored(true);
      }
    });
  }, []);

  useEffect(() => {
    tasksRef.current = tasks;
    projectsRef.current = projects;
    if (!restored || storageReadFailed.current) return;
    try {
      localStorage.setItem(
        'delivery-command-demo-v10',
        JSON.stringify({
          automationRuns,
          projects,
          tasks,
          milestonePlans,
          changeLogs,
          receivablePlans,
          paymentRecords,
          projectDocuments,
          qualityChecks,
          staff,
          roles,
          projectAccess,
          permissionOverrides,
          permissionAudits,
          currentUserId,
          projectTemplates,
          standardNodes,
          businessTypes,
          fieldOptions,
          configAudits,
          documentStorageBackend,
        }),
      );
      queueMicrotask(() => setStorageError(''));
    } catch {
      queueMicrotask(() =>
        setStorageError(
          '本地保存失败，刷新可能丢失本次修改。请释放浏览器存储空间，并导出当前数据备份。',
        ),
      );
    }
  }, [
    automationRuns,
    projects,
    tasks,
    milestonePlans,
    changeLogs,
    receivablePlans,
    paymentRecords,
    projectDocuments,
    qualityChecks,
    staff,
    roles,
    projectAccess,
    permissionOverrides,
    permissionAudits,
    currentUserId,
    projectTemplates,
    standardNodes,
    businessTypes,
    fieldOptions,
    configAudits,
    documentStorageBackend,
    restored,
  ]);

  useEffect(() => {
    if (!restored) return;
    if (
      (isConfigView && !canViewProjectConfig) ||
      (isAccessView && !canManageAccounts) ||
      (view === 'resources' && !canViewResources) ||
      (view === 'automation' && !canManageAutomation)
    ) {
      const redirectTimer = window.setTimeout(() => setView('portfolio'), 0);
      return () => window.clearTimeout(redirectTimer);
    }
  }, [
    canManageAccounts,
    canManageAutomation,
    canViewResources,
    canViewProjectConfig,
    isAccessView,
    isConfigView,
    restored,
    view,
  ]);

  useEffect(() => {
    if (!restored || accessibleProjects.length === 0) return;
    if (accessibleProjects.some((project) => project.id === selectedProject))
      return;
    const selectionTimer = window.setTimeout(
      () => setSelectedProject(accessibleProjects[0].id),
      0,
    );
    return () => window.clearTimeout(selectionTimer);
  }, [accessibleProjects, restored, selectedProject]);

  useEffect(() => {
    const modelContext = (
      document as Document & {
        modelContext?: {
          registerTool: (
            tool: {
              name: string;
              title: string;
              description: string;
              inputSchema: object;
              annotations: {
                readOnlyHint: boolean;
                untrustedContentHint: boolean;
              };
              execute: (input: unknown) => unknown;
            },
            options?: { signal?: AbortSignal },
          ) => void | Promise<void>;
        };
      }
    ).modelContext;
    if (!modelContext?.registerTool) return;

    const lifecycle = new AbortController();
    const allowedStatuses: TaskStatus[] = [
      '未开始',
      '进行中',
      '阻塞',
      '已完成',
      '已取消',
    ];
    void Promise.resolve(
      modelContext.registerTool(
        {
          name: 'update_task_status',
          title: '更新任务状态',
          description: '更新 Demo 中一个已有任务的状态，并同步刷新页面提示。',
          inputSchema: {
            type: 'object',
            properties: {
              taskId: { type: 'string', description: '任务编号，例如 T-128' },
              status: { type: 'string', enum: allowedStatuses },
              blockerReason: {
                type: 'string',
                description: '阻塞原因，状态为阻塞时必填',
              },
            },
            required: ['taskId', 'status'],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: false },
          execute(input) {
            if (!input || typeof input !== 'object')
              throw new Error('请输入任务编号和状态。');
            const { taskId, status, blockerReason } = input as {
              taskId?: unknown;
              status?: unknown;
              blockerReason?: unknown;
            };
            const currentTask =
              typeof taskId === 'string'
                ? tasksRef.current.find((task) => task.id === taskId)
                : undefined;
            if (!currentTask) throw new Error('任务编号不存在。');
            if (!canUpdateTask(currentTask))
              throw new Error('当前账号无权更新该任务。');
            if (
              typeof status !== 'string' ||
              !allowedStatuses.includes(status as TaskStatus)
            )
              throw new Error('任务状态不合法。');
            if (
              status === '阻塞' &&
              (typeof blockerReason !== 'string' || !blockerReason.trim())
            )
              throw new Error('请填写阻塞原因。');
            if (currentTask.status !== status) {
              const project = projectsRef.current.find((item) =>
                currentTask.projectId
                  ? item.id === currentTask.projectId
                  : item.client === currentTask.project,
              );
              recordChange({
                projectId: project?.id ?? 'PRJ-026',
                target: `${currentTask.id} · ${currentTask.title}`,
                field: '任务状态',
                before: currentTask.status,
                after: status,
                operator: '项目机器人',
                source: '机器人指令',
                reason: '通过机器人更新任务状态',
              });
              const nextActualCompletedAt =
                status === '已完成' ? TODAY : undefined;
              if (currentTask.actualCompletedAt !== nextActualCompletedAt) {
                recordChange({
                  projectId: project?.id ?? 'PRJ-026',
                  target: `${currentTask.id} · ${currentTask.title}`,
                  field: '实际完成日',
                  before: currentTask.actualCompletedAt ?? '—',
                  after: nextActualCompletedAt ?? '—',
                  operator: '项目机器人',
                  source: '机器人指令',
                  reason: '随任务状态同步更新系统日期字段',
                });
              }
              if (
                status === '阻塞' ||
                currentTask.blockerReason ||
                currentTask.blockerCategoryId
              ) {
                recordChange({
                  projectId: project?.id ?? 'PRJ-026',
                  target: `${currentTask.id} · ${currentTask.title}`,
                  field: '阻塞分类与原因',
                  before: currentTask.blockerReason
                    ? `${currentTask.blockerCategoryId ?? '待分类'} · ${currentTask.blockerReason}`
                    : '—',
                  after:
                    status === '阻塞'
                      ? `${currentTask.blockerCategoryId ?? 'BLK-005'} · ${String(blockerReason).trim()}`
                      : '—',
                  operator: '项目机器人',
                  source: '机器人指令',
                  reason: '随任务状态同步更新阻塞信息',
                });
              }
              setTasks((items) =>
                items.map((task) =>
                  task.id === taskId
                    ? {
                        ...task,
                        status: status as TaskStatus,
                        actualCompletedAt: nextActualCompletedAt,
                        blockerReason:
                          status === '阻塞'
                            ? String(blockerReason).trim()
                            : undefined,
                        blockerCategoryId:
                          status === '阻塞'
                            ? (task.blockerCategoryId ?? 'BLK-005')
                            : undefined,
                        updatedBy: task.owner,
                        updatedAt: formatBeijingTime(),
                      }
                    : task,
                ),
              );
            }
            setNotice(
              `任务 ${String(taskId)} 已更新为「${String(status)}」，系统已记录本次修改。`,
            );
            return { taskId, status, updated: true };
          },
        },
        { signal: lifecycle.signal },
      ),
    ).catch(() => undefined);

    return () => lifecycle.abort();
  }, [
    canUpdateTask,
    currentUserId,
    effectivePermissions,
    projectAccess,
    projects,
    recordChange,
  ]);

  function chooseProject(
    project: Project,
    startTab: ProjectWorkspaceTab = 'gantt',
  ) {
    if (!canAccessProject(project.id)) {
      setNotice('当前账号未被授权查看该项目。');
      return;
    }
    setSelectedProject(project.id);
    setProjectStartTab(startTab);
    setView('project');
  }

  function saveProjectProfile(
    projectId: string,
    nextProject: Project,
    reason: string,
  ) {
    const original = projects.find((item) => item.id === projectId);
    if (!original) return;
    if (!canManageProject(projectId)) {
      setNotice('当前账号对该项目只有只读或任务更新权限，不能修改项目档案。');
      return;
    }
    if (!validDateRange(nextProject.start, nextProject.due) || !reason.trim()) {
      setNotice('请填写有效日期范围和修改原因。');
      return;
    }
    const summary = financeSummary(original, receivablePlans, paymentRecords);
    if (
      projectNature(original) !== projectNature(nextProject) &&
      (summary.scheduledAmount > 0 || summary.collected > 0)
    ) {
      setNotice('已有分期或到账的项目不能改变项目属性。');
      return;
    }
    if (
      nextProject.contractAmount !== original.contractAmount &&
      (!canManageReceivablePlan ||
        !validMoney(nextProject.contractAmount) ||
        nextProject.contractAmount <
          Math.max(summary.scheduledAmount, summary.collected))
    ) {
      setNotice(
        '合同金额调整需要财务权限，且不能低于分期计划或已收金额。请在项目款项中调整。',
      );
      return;
    }
    const businessType = businessTypes.find(
      (item) => item.id === nextProject.businessTypeId,
    );
    const next: Project = {
      ...nextProject,
      id: original.id,
      // 第一版采用“一项目一种币种”，项目创建后由所有分期与到账记录共同继承。
      currency: original.currency,
      type: businessType?.name ?? nextProject.type,
      client:
        projectNature(nextProject) === '客户项目'
          ? nextProject.client.trim()
          : '公司内部',
      contractAmount:
        projectNature(nextProject) === '客户项目'
          ? nextProject.contractAmount
          : 0,
      updatedBy: currentUser?.name ?? original.manager,
      updatedAt: formatBeijingTime(),
    };
    const formatMembers = (ids: string[] | undefined) =>
      (ids ?? [])
        .map((id) => staff.find((person) => person.id === id)?.name ?? id)
        .join('、') || '—';
    const comparisons: Array<[string, string, string]> = [
      ['项目名称', original.name, next.name],
      ['项目属性', projectNature(original), projectNature(next)],
      ['主业务类型', original.type, next.type],
      ['项目负责人', original.manager, next.manager],
      ['所属部门', original.department ?? '—', next.department ?? '—'],
      [
        '项目成员',
        formatMembers(original.memberIds),
        formatMembers(next.memberIds),
      ],
      ['计划开始日', original.start, next.start],
      ['计划完成日', original.due, next.due],
      [
        '实际完成日',
        original.actualCompletedAt ?? '—',
        next.actualCompletedAt ?? '—',
      ],
      ['项目状态', original.status, next.status],
      [
        '优先级',
        fieldOptions.find((item) => item.id === original.priorityId)?.label ??
          '—',
        fieldOptions.find((item) => item.id === next.priorityId)?.label ?? '—',
      ],
      ['项目目标与范围', original.goalScope ?? '—', next.goalScope ?? '—'],
      ['客户', original.client, next.client],
      [
        '来源商机',
        original.customerDetails?.opportunityId ?? '—',
        next.customerDetails?.opportunityId ?? '—',
      ],
      [
        '合同记录',
        original.customerDetails?.contractId ?? '—',
        next.customerDetails?.contractId ?? '—',
      ],
      [
        '合同编号',
        original.customerDetails?.contractNo ?? '—',
        next.customerDetails?.contractNo ?? '—',
      ],
      [
        '合同签署日',
        original.customerDetails?.contractSignedAt ?? '—',
        next.customerDetails?.contractSignedAt ?? '—',
      ],
      [
        '首付款到账日',
        original.customerDetails?.firstPaymentAt ?? '—',
        next.customerDetails?.firstPaymentAt ?? '—',
      ],
      [
        '客户项目联系人',
        original.customerDetails?.contact ?? '—',
        next.customerDetails?.contact ?? '—',
      ],
      [
        '客户验收人',
        original.customerDetails?.acceptanceOwner ?? '—',
        next.customerDetails?.acceptanceOwner ?? '—',
      ],
      [
        '签约合同金额（含税）',
        formatMoney(original.contractAmount, original.currency),
        formatMoney(next.contractAmount, next.currency),
      ],
      [
        '客户承诺验收日',
        original.customerDetails?.promisedAcceptanceDate ?? '—',
        next.customerDetails?.promisedAcceptanceDate ?? '—',
      ],
      [
        '合同交付范围',
        original.customerDetails?.contractScope ?? '—',
        next.customerDetails?.contractScope ?? '—',
      ],
      [
        '客户依赖事项',
        original.customerDetails?.clientDependencies ?? '—',
        next.customerDetails?.clientDependencies ?? '—',
      ],
      [
        '发起部门',
        original.internalDetails?.initiatingDepartment ?? '—',
        next.internalDetails?.initiatingDepartment ?? '—',
      ],
      [
        '项目发起人',
        original.internalDetails?.sponsor ?? '—',
        next.internalDetails?.sponsor ?? '—',
      ],
      [
        '战略目标 / OKR',
        original.internalDetails?.strategicGoal ?? '—',
        next.internalDetails?.strategicGoal ?? '—',
      ],
      [
        '预期成果',
        original.internalDetails?.expectedOutcome ?? '—',
        next.internalDetails?.expectedOutcome ?? '—',
      ],
      [
        '内部验收人',
        original.internalDetails?.internalApprover ?? '—',
        next.internalDetails?.internalApprover ?? '—',
      ],
      [
        '预估项目价值（含税）',
        original.internalDetails?.estimatedProjectValue != null
          ? formatMoney(
              original.internalDetails.estimatedProjectValue,
              original.currency,
            )
          : '—',
        next.internalDetails?.estimatedProjectValue != null
          ? formatMoney(
              next.internalDetails.estimatedProjectValue,
              next.currency,
            )
          : '—',
      ],
      [
        '资源 / 预算上限',
        String(original.internalDetails?.budgetCap ?? '—'),
        String(next.internalDetails?.budgetCap ?? '—'),
      ],
      [
        '立项原因',
        original.internalDetails?.rationale ?? '—',
        next.internalDetails?.rationale ?? '—',
      ],
      [
        '预期收益 / 改善指标',
        original.internalDetails?.expectedBenefit ?? '—',
        next.internalDetails?.expectedBenefit ?? '—',
      ],
    ];
    const changed = comparisons.filter(([, before, after]) => before !== after);
    if (!changed.length) {
      setNotice(`项目「${next.name}」未发现需要保存的变化。`);
      return;
    }
    setProjects((items) =>
      items.map((item) => (item.id === projectId ? next : item)),
    );
    if (original.client !== next.client) {
      setTasks((items) =>
        items.map((task) =>
          !task.projectId && task.project === original.client
            ? { ...task, project: next.client }
            : task,
        ),
      );
    }
    changed.forEach(([field, before, after]) =>
      recordChange({
        projectId,
        target: `${projectId} · ${next.name}`,
        field,
        before,
        after,
        operator: currentUser?.name ?? next.manager,
        source: '项目档案',
        reason,
        objectType: '项目',
        objectId: projectId,
        impact:
          field === '主业务类型' || field === '项目属性'
            ? '项目总览统计与筛选；已有里程碑快照不变'
            : '项目主档与项目总览',
        operatorRole: currentUserRole?.label ?? '项目成员',
      }),
    );
    setNotice(
      `项目档案已更新，${changed.length} 项变化已按北京时间完整留痕；已有里程碑快照保持不变。`,
    );
  }

  function saveMilestone(
    projectId: string,
    originalName: string | null,
    nextMilestone: Milestone,
    reason: string,
  ) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (!canManageProject(projectId)) {
      setNotice('只有项目负责人或具备全局编辑权限的角色可以维护里程碑。');
      return;
    }
    const currentMilestones =
      milestonePlans[projectId] ?? getProjectWorkspace(project).milestones;
    const original = originalName
      ? currentMilestones.find((item) => item.name === originalName)
      : undefined;
    const next = hydrateMilestone(
      {
        ...nextMilestone,
        baselineDue:
          original && shortDate(original.due) !== shortDate(nextMilestone.due)
            ? (original.baselineDue ?? original.due)
            : nextMilestone.baselineDue,
      },
      project,
    );

    if (!original) {
      setMilestonePlans((plans) => ({
        ...plans,
        [projectId]: [...currentMilestones, next],
      }));
      recordChange({
        projectId,
        target: `${next.name} · 里程碑`,
        field: '新增里程碑',
        before: '—',
        after: `${shortDate(next.start)}—${shortDate(next.due)} · 权重 ${next.weight}%`,
        operator: project.manager,
        source: '项目工作台',
        reason,
      });
      const newTotal =
        currentMilestones.reduce((sum, item) => sum + item.weight, 0) +
        next.weight;
      setNotice(
        `已新增里程碑「${next.name}」并同步甘特图${newTotal === 100 ? '。' : `；当前权重合计 ${newTotal}%，请继续调整至 100%。`}`,
      );
      return;
    }

    const before = hydrateMilestone(original, project);
    const comparisons: Array<[string, string, string]> = [
      ['里程碑名称', before.name, next.name],
      ['里程碑分类', before.category ?? '—', next.category ?? '—'],
      ['计划开始日', shortDate(before.start), shortDate(next.start)],
      ['计划完成日', shortDate(before.due), shortDate(next.due)],
      ['负责人', before.owner, next.owner],
      ['阶段交付物', before.deliverable ?? '—', next.deliverable ?? '—'],
      [
        '交付物提交要求',
        before.deliverableRequirement ?? '建议提交',
        next.deliverableRequirement ?? '建议提交',
      ],
      [
        '交付资料分类',
        before.documentCategory ?? '—',
        next.documentCategory ?? '—',
      ],
      [
        '验收标准',
        before.acceptanceCriteria ?? '—',
        next.acceptanceCriteria ?? '—',
      ],
      ['验收人', before.approver ?? '—', next.approver ?? '—'],
      [
        '责任方',
        before.responsibility ?? '内部',
        next.responsibility ?? '内部',
      ],
      [
        '验收方式',
        before.acceptanceMethod ?? '—',
        next.acceptanceMethod ?? '—',
      ],
      [
        '需要客户验收',
        before.clientAcceptance ? '是' : '否',
        next.clientAcceptance ? '是' : '否',
      ],
      ['里程碑权重', `${before.weight}%`, `${next.weight}%`],
      ['前置里程碑', before.dependency ?? '无', next.dependency ?? '无'],
      [
        '客户承诺验收日',
        before.promisedAcceptanceDate ?? '—',
        next.promisedAcceptanceDate ?? '—',
      ],
      ['后置影响', before.postImpact ?? '—', next.postImpact ?? '—'],
    ];
    const changed = comparisons.filter(
      ([, previous, current]) => previous !== current,
    );
    if (!changed.length) {
      setNotice(`里程碑「${next.name}」未发现需要保存的变化。`);
      return;
    }

    setMilestonePlans((plans) => ({
      ...plans,
      [projectId]: currentMilestones.map((item) =>
        item.name === originalName ? next : item,
      ),
    }));
    changed.forEach(([field, previous, current]) =>
      recordChange({
        projectId,
        target: `${next.name} · 里程碑`,
        field,
        before: previous,
        after: current,
        operator: project.manager,
        source: '项目工作台',
        reason,
      }),
    );
    if (before.name !== next.name) {
      const affectedTasks = tasks.filter(
        (task) =>
          taskBelongsToProject(task, project) && task.milestone === before.name,
      );
      const affectedDocuments = projectDocuments.filter(
        (document) =>
          document.projectId === projectId &&
          document.milestoneName === before.name &&
          document.status !== '已作废',
      );
      setTasks((items) =>
        items.map((task) =>
          taskBelongsToProject(task, project) && task.milestone === before.name
            ? { ...task, milestone: next.name }
            : task,
        ),
      );
      setProjectDocuments((items) =>
        items.map((document) =>
          document.projectId === projectId &&
          document.milestoneName === before.name
            ? {
                ...document,
                milestoneName: next.name,
                updatedBy: currentUser?.name ?? project.manager,
                updatedAt: formatBeijingTime(),
              }
            : document,
        ),
      );
      affectedTasks.forEach((task) =>
        recordChange({
          projectId,
          target: `${task.id} · ${task.title}`,
          field: '所属里程碑',
          before: before.name,
          after: next.name,
          operator: project.manager,
          source: '系统联动',
          reason: '里程碑名称调整后同步关联任务',
        }),
      );
      affectedDocuments.forEach((document) =>
        recordChange({
          projectId,
          target: `${document.id} · ${document.title}`,
          field: '关联里程碑',
          before: before.name,
          after: next.name,
          operator: '项目机器人',
          source: '系统联动',
          reason: '里程碑名称调整后同步资料关联关系',
          objectType: '资料',
          objectId: document.id,
        }),
      );
    }
    const total = currentMilestones.reduce(
      (sum, item) =>
        sum + (item.name === originalName ? next.weight : item.weight),
      0,
    );
    setNotice(
      `里程碑「${next.name}」已更新，${changed.length} 项变化已留痕${total === 100 ? '。' : `；当前权重合计 ${total}%。`}`,
    );
  }

  function completeMilestone(projectId: string, milestoneName: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (!canManageProject(projectId)) {
      setNotice('当前账号无权确认该项目的阶段评审或客户验收。');
      return;
    }
    const currentMilestones =
      milestonePlans[projectId] ?? getProjectWorkspace(project).milestones;
    const milestone = currentMilestones.find(
      (item) => item.name === milestoneName,
    );
    if (!milestone || milestone.state === '已完成') return;
    const completed = {
      ...hydrateMilestone(milestone, project),
      state: '已完成' as ProjectStatus,
      progress: 100,
      actualCompletedAt: TODAY,
    };
    setMilestonePlans((plans) => ({
      ...plans,
      [projectId]: currentMilestones.map((item) =>
        item.name === milestoneName ? completed : item,
      ),
    }));
    recordChange({
      projectId,
      target: `${milestoneName} · 里程碑`,
      field: '里程碑状态',
      before: milestone.state,
      after: '已完成',
      operator: project.manager,
      source: '阶段评审',
      reason: completed.clientAcceptance
        ? '客户验收已确认通过'
        : '阶段评审已确认通过',
    });
    if (milestone.progress !== 100)
      recordChange({
        projectId,
        target: `${milestoneName} · 里程碑`,
        field: '系统进度',
        before: `${milestone.progress}%`,
        after: '100%',
        operator: '项目机器人',
        source: '系统计算',
        reason: '阶段验收通过后自动计为完成',
      });
    recordChange({
      projectId,
      target: `${milestoneName} · 里程碑`,
      field: '实际完成日',
      before: milestone.actualCompletedAt
        ? shortDate(milestone.actualCompletedAt)
        : '—',
      after: shortDate(TODAY),
      operator: project.manager,
      source: '阶段评审',
      reason: '记录阶段验收通过日期',
    });
    setNotice(
      `里程碑「${milestoneName}」已确认完成，实际完成日与全部变更已记录。`,
    );
  }

  function deleteMilestone(projectId: string, milestoneName: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (!canManageProject(projectId)) {
      setNotice('只有项目负责人或具备全局编辑权限的角色可以删除里程碑。');
      return;
    }
    const currentMilestones =
      milestonePlans[projectId] ?? getProjectWorkspace(project).milestones;
    const milestone = currentMilestones.find(
      (item) => item.name === milestoneName,
    );
    if (!milestone) return;
    if (currentMilestones.length <= 1) {
      setNotice('项目至少需要保留一个里程碑，当前节点不能删除。');
      return;
    }
    const relatedTasks = tasks.filter(
      (task) =>
        taskBelongsToProject(task, project) && task.milestone === milestoneName,
    );
    const relatedTaskIds = new Set(relatedTasks.map((task) => task.id));
    const affectedDocuments = projectDocuments.filter(
      (document) =>
        document.projectId === projectId &&
        document.status !== '已作废' &&
        (document.milestoneName === milestoneName ||
          Boolean(document.taskId && relatedTaskIds.has(document.taskId))),
    );
    const dependencyUpdates = currentMilestones.filter(
      (item) =>
        item.name !== milestoneName && item.dependency === milestoneName,
    );
    setMilestonePlans((plans) => ({
      ...plans,
      [projectId]: currentMilestones
        .filter((item) => item.name !== milestoneName)
        .map((item) =>
          item.dependency === milestoneName
            ? { ...item, dependency: '无' }
            : item,
        ),
    }));
    setTasks((items) =>
      items.filter(
        (task) =>
          !(
            taskBelongsToProject(task, project) &&
            task.milestone === milestoneName
          ),
      ),
    );
    setProjectDocuments((items) =>
      items.map((document) =>
        document.projectId === projectId &&
        (document.milestoneName === milestoneName ||
          Boolean(document.taskId && relatedTaskIds.has(document.taskId)))
          ? {
              ...document,
              associationType: '项目',
              milestoneName: undefined,
              taskId: undefined,
              updatedBy: currentUser?.name ?? project.manager,
              updatedAt: formatBeijingTime(),
            }
          : document,
      ),
    );
    recordChange({
      projectId,
      target: `${milestoneName} · 里程碑`,
      field: '删除里程碑',
      before: `${shortDate(milestone.start)}—${shortDate(milestone.due)} · 权重 ${milestone.weight}%`,
      after: '已从活动计划移除',
      operator: project.manager,
      source: '项目工作台',
      reason: '项目负责人确认该阶段不再纳入当前交付计划',
    });
    relatedTasks.forEach((task) =>
      recordChange({
        projectId,
        target: `${task.id} · ${task.title}`,
        field: '删除任务',
        before: `${task.milestone} · ${shortDate(task.start)}—${shortDate(task.end)}`,
        after: '随所属里程碑移除',
        operator: project.manager,
        source: '系统联动',
        reason: `所属里程碑「${milestoneName}」已删除`,
      }),
    );
    dependencyUpdates.forEach((item) =>
      recordChange({
        projectId,
        target: `${item.name} · 里程碑`,
        field: '前置里程碑',
        before: milestoneName,
        after: '无',
        operator: '项目机器人',
        source: '系统联动',
        reason: `前置里程碑「${milestoneName}」已删除`,
      }),
    );
    affectedDocuments.forEach((document) =>
      recordChange({
        projectId,
        target: `${document.id} · ${document.title}`,
        field: '关联位置',
        before:
          document.associationType === '任务'
            ? `${document.taskId} · ${document.milestoneName ?? milestoneName}`
            : (document.milestoneName ?? milestoneName),
        after: '项目级重要资料（原文件保留）',
        operator: '项目机器人',
        source: '系统联动',
        reason: `里程碑「${milestoneName}」已删除，资料保留并解除原关联`,
        objectType: '资料',
        objectId: document.id,
      }),
    );
    setNotice(
      `里程碑「${milestoneName}」已删除${relatedTasks.length ? `，其下 ${relatedTasks.length} 个任务已同步移除` : ''}${affectedDocuments.length ? `；${affectedDocuments.length} 份关联资料已保留为项目级资料` : ''}；两类甘特图与修改记录已更新。`,
    );
  }

  function saveTask(
    projectId: string,
    originalId: string | null,
    nextTask: Task,
    reason: string,
  ) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (!canManageProject(projectId)) {
      setNotice('只有项目负责人或具备全局编辑权限的角色可以新增或修改任务。');
      return;
    }
    const original = originalId
      ? tasks.find((item) => item.id === originalId)
      : undefined;
    const deliverableRequirement =
      nextTask.deliverableRequirement ??
      (nextTask.deliverable ? '建议提交' : '无需提交');
    const normalized: Task = {
      ...nextTask,
      projectId: project.id,
      project: project.client,
      due: shortDate(nextTask.end),
      deliverableRequirement,
      deliverable:
        deliverableRequirement === '无需提交'
          ? undefined
          : nextTask.deliverable?.trim() || `${nextTask.title}交付结果`,
      documentCategory:
        deliverableRequirement === '无需提交'
          ? undefined
          : (nextTask.documentCategory ??
            inferDeliverableDocumentCategory(nextTask.title)),
      collaborators: nextTask.collaborators ?? [],
      actualCompletedAt:
        nextTask.status === '已完成'
          ? (nextTask.actualCompletedAt ?? TODAY)
          : undefined,
      blockerReason:
        nextTask.status === '阻塞'
          ? (nextTask.blockerReason?.trim() ?? nextTask.note?.trim())
          : undefined,
      updatedBy: currentUser?.name ?? project.manager,
      updatedAt: formatBeijingTime(),
    };
    if (!original) {
      const highestId = tasks.reduce(
        (highest, item) =>
          Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
        0,
      );
      const created = { ...normalized, id: `T-${highestId + 1}` };
      setTasks((items) => [...items, created]);
      recordChange({
        projectId,
        target: `${created.id} · ${created.title}`,
        field: '新增任务',
        before: '—',
        after: `${created.milestone} · ${created.owner} · ${shortDate(created.start)}—${shortDate(created.end)} · ${created.deliverableRequirement}`,
        operator: project.manager,
        source: '项目工作台',
        reason,
      });
      setNotice(
        `任务「${created.title}」已新增到「${created.milestone}」，交付要求为「${created.deliverableRequirement}」，任务清单与单项目甘特图已同步。`,
      );
      return;
    }

    const comparisons: Array<[string, string, string]> = [
      ['任务名称', original.title, normalized.title],
      ['所属里程碑', original.milestone, normalized.milestone],
      ['任务负责人', original.owner, normalized.owner],
      ['计划开始日', shortDate(original.start), shortDate(normalized.start)],
      ['计划完成日', shortDate(original.end), shortDate(normalized.end)],
      ['净投入', `${original.effort} 人日`, `${normalized.effort} 人日`],
      ['责任方', original.responsibility, normalized.responsibility],
      ['任务状态', original.status, normalized.status],
      [
        '明确交付物',
        original.deliverable ?? '—',
        normalized.deliverable ?? '—',
      ],
      [
        '交付物提交要求',
        original.deliverableRequirement ??
          (original.deliverable ? '建议提交' : '无需提交'),
        normalized.deliverableRequirement ?? '无需提交',
      ],
      [
        '交付资料分类',
        original.documentCategory ?? '—',
        normalized.documentCategory ?? '—',
      ],
      [
        '协作人员',
        original.collaborators?.join('、') || '—',
        normalized.collaborators?.join('、') || '—',
      ],
      [
        '实际完成日',
        original.actualCompletedAt ?? '—',
        normalized.actualCompletedAt ?? '—',
      ],
      [
        '阻塞原因',
        original.blockerReason ?? original.note ?? '—',
        normalized.blockerReason ?? '—',
      ],
      [
        '阻塞分类',
        fieldOptions.find((item) => item.id === original.blockerCategoryId)
          ?.label ?? '—',
        fieldOptions.find((item) => item.id === normalized.blockerCategoryId)
          ?.label ?? '—',
      ],
      ['依赖事项', original.dependency ?? '—', normalized.dependency ?? '—'],
      [
        '依赖类型',
        fieldOptions.find((item) => item.id === original.dependencyTypeId)
          ?.label ?? '—',
        fieldOptions.find((item) => item.id === normalized.dependencyTypeId)
          ?.label ?? '—',
      ],
      [
        '上级任务',
        original.parentTaskId ?? '—',
        normalized.parentTaskId ?? '—',
      ],
      ['备注', original.note ?? '—', normalized.note ?? '—'],
    ];
    const changed = comparisons.filter(
      ([, previous, current]) => previous !== current,
    );
    if (!changed.length) {
      setNotice(`任务「${normalized.title}」未发现需要保存的变化。`);
      return;
    }
    setTasks((items) =>
      items.map((item) => (item.id === originalId ? normalized : item)),
    );
    changed.forEach(([field, previous, current]) =>
      recordChange({
        projectId,
        target: `${normalized.id} · ${normalized.title}`,
        field,
        before: previous,
        after: current,
        operator: project.manager,
        source: '项目工作台',
        reason,
      }),
    );
    setNotice(
      `任务「${normalized.title}」已更新，${changed.length} 项变化已留痕并同步甘特图。`,
    );
  }

  function deleteTask(projectId: string, taskId: string) {
    const project = projects.find((item) => item.id === projectId);
    const task = tasks.find((item) => item.id === taskId);
    if (!project || !task || !taskBelongsToProject(task, project)) return;
    if (!canManageProject(projectId)) {
      setNotice('只有项目负责人或具备全局编辑权限的角色可以删除任务。');
      return;
    }
    const childTasks = tasks.filter((item) => item.parentTaskId === taskId);
    const affectedDocuments = projectDocuments.filter(
      (document) =>
        document.projectId === projectId &&
        document.taskId === taskId &&
        document.status !== '已作废',
    );
    setTasks((items) =>
      items
        .filter((item) => item.id !== taskId)
        .map((item) =>
          item.parentTaskId === taskId
            ? {
                ...item,
                parentTaskId: undefined,
                updatedBy: currentUser?.name ?? project.manager,
                updatedAt: formatBeijingTime(),
              }
            : item,
        ),
    );
    setProjectDocuments((items) =>
      items.map((document) =>
        document.projectId === projectId && document.taskId === taskId
          ? {
              ...document,
              associationType: '里程碑',
              taskId: undefined,
              milestoneName: task.milestone,
              updatedBy: currentUser?.name ?? project.manager,
              updatedAt: formatBeijingTime(),
            }
          : document,
      ),
    );
    recordChange({
      projectId,
      target: `${task.id} · ${task.title}`,
      field: '删除任务',
      before: `${task.milestone} · ${task.owner} · ${shortDate(task.start)}—${shortDate(task.end)}`,
      after: '已从活动任务清单移除',
      operator: project.manager,
      source: '项目工作台',
      reason: '项目负责人确认该任务不再执行',
    });
    childTasks.forEach((child) =>
      recordChange({
        projectId,
        target: `${child.id} · ${child.title}`,
        field: '上级任务',
        before: taskId,
        after: '—',
        operator: project.manager,
        source: '系统联动',
        reason: `上级任务「${task.title}」已删除，子任务保留为普通任务`,
      }),
    );
    affectedDocuments.forEach((document) =>
      recordChange({
        projectId,
        target: `${document.id} · ${document.title}`,
        field: '关联位置',
        before: `${task.id} · ${task.title}`,
        after: `${task.milestone} · 里程碑（原文件保留）`,
        operator: '项目机器人',
        source: '系统联动',
        reason: '关联任务删除后，资料自动上移至所属里程碑',
        objectType: '资料',
        objectId: document.id,
      }),
    );
    setNotice(
      `任务「${task.title}」已删除${affectedDocuments.length ? `，${affectedDocuments.length} 份附件已保留到所属里程碑` : ''}；任务清单、单项目甘特图和修改记录已同步。`,
    );
  }

  function saveProjectDocument(
    projectId: string,
    originalId: string | null,
    draftDocument: ProjectDocumentDraft,
    reason: string,
  ) {
    const project = projects.find((item) => item.id === projectId);
    if (!project || !canEditProjectContent || !canAccessProject(projectId)) {
      setNotice('当前账号没有向该项目录入资料的权限。');
      return;
    }
    const original = originalId
      ? projectDocuments.find((item) => item.id === originalId)
      : undefined;
    if (
      original &&
      (original.projectId !== projectId ||
        !canReadDocument(
          original,
          currentUser,
          effectivePermissions,
          projectAccess,
        ))
    ) {
      setNotice('没有权限修改此资料。');
      return;
    }
    const canEditExisting =
      !original ||
      canManageProject(projectId) ||
      original.createdBy === currentUser?.name;
    if (!canEditExisting) {
      setNotice('当前账号只能修改自己录入的资料，重要定稿由项目负责人维护。');
      return;
    }

    const normalizedStatus: DocumentStatus =
      !canManageProject(projectId) && draftDocument.status === '已确认'
        ? '待确认'
        : draftDocument.status;
    const storedOnGitHub =
      draftDocument.category === '代码与发布' ||
      draftDocument.source === 'GitHub';
    const normalized: ProjectDocument = {
      ...draftDocument,
      id:
        original?.id ??
        `DOC-${projectId.replace(/[^A-Z0-9]/gi, '').slice(-6)}-${Date.now().toString().slice(-6)}`,
      projectId,
      title: draftDocument.title.trim(),
      location: draftDocument.location.trim(),
      version: draftDocument.version.trim() || '最新版本',
      summary: draftDocument.summary.trim(),
      milestoneName:
        draftDocument.associationType === '项目'
          ? undefined
          : draftDocument.milestoneName,
      taskId:
        draftDocument.associationType === '任务'
          ? draftDocument.taskId
          : undefined,
      status: normalizedStatus,
      createdBy: original?.createdBy ?? currentUser?.name ?? project.manager,
      updatedBy: currentUser?.name ?? project.manager,
      updatedAt: formatBeijingTime(),
      originStage: original?.originStage ?? '项目资料',
      customerName:
        original?.customerName ??
        (projectNature(project) === '客户项目' ? project.client : undefined),
      opportunityId: original?.opportunityId,
      opportunityName: original?.opportunityName,
      targetProjectId: original?.targetProjectId,
      transferState: original?.transferState,
      snapshotVersion: original?.snapshotVersion,
      storageBackend: storedOnGitHub
        ? 'GitHub'
        : (draftDocument.storageBackend ?? documentStorageBackend),
      storageState: storedOnGitHub
        ? '外部托管'
        : (draftDocument.storageState ?? original?.storageState ?? '待迁移'),
    };

    if (!original) {
      setProjectDocuments((items) => [normalized, ...items]);
      recordChange({
        projectId,
        target: `${normalized.id} · ${normalized.title}`,
        field: '新增项目资料',
        before: '—',
        after: `${normalized.category} · ${documentAssociationLabel(normalized)} · ${normalized.status}`,
        operator: normalized.updatedBy,
        source: normalized.capturedByRobot ? '资料机器人' : '项目工作台',
        reason,
        objectType: '资料',
        objectId: normalized.id,
      });
      setNotice(
        normalized.capturedByRobot
          ? `机器人已完成资料识别，「${normalized.title}」已归入项目资料并保留来源关系。`
          : `资料「${normalized.title}」已录入并关联到${documentAssociationLabel(normalized)}。`,
      );
      return;
    }

    const comparisons: Array<[string, string, string]> = [
      ['资料名称', original.title, normalized.title],
      ['资料分类', original.category, normalized.category],
      ['来源系统', original.source, normalized.source],
      ['来源位置', original.location, normalized.location],
      [
        '关联位置',
        documentAssociationLabel(original),
        documentAssociationLabel(normalized),
      ],
      ['当前版本', original.version, normalized.version],
      ['资料状态', original.status, normalized.status],
      [
        '重要文件',
        original.important ? '是' : '否',
        normalized.important ? '是' : '否',
      ],
      [
        '正式交付物',
        original.formalDeliverable ? '是' : '否',
        normalized.formalDeliverable ? '是' : '否',
      ],
      ['保存方式', original.archiveMode, normalized.archiveMode],
      ['查看范围', original.accessScope, normalized.accessScope],
      ['链接状态', original.linkState, normalized.linkState],
      [
        '存储位置',
        original.storageBackend ?? '未设置',
        normalized.storageBackend ?? '未设置',
      ],
      [
        '入库状态',
        original.storageState ?? '待迁移',
        normalized.storageState ?? '待迁移',
      ],
      ['上传文件', original.fileName ?? '—', normalized.fileName ?? '—'],
      ['资料摘要', original.summary, normalized.summary],
    ];
    const changed = comparisons.filter(
      ([, previous, current]) => previous !== current,
    );
    if (!changed.length) {
      setNotice(`资料「${normalized.title}」未发现需要保存的变化。`);
      return;
    }
    setProjectDocuments((items) =>
      items.map((item) => (item.id === original.id ? normalized : item)),
    );
    changed.forEach(([field, previous, current]) =>
      recordChange({
        projectId,
        target: `${normalized.id} · ${normalized.title}`,
        field,
        before: previous,
        after: current,
        operator: normalized.updatedBy,
        source: normalized.capturedByRobot ? '资料机器人' : '项目工作台',
        reason,
        objectType: '资料',
        objectId: normalized.id,
      }),
    );
    setNotice(
      `资料「${normalized.title}」已更新，${changed.length} 项变化已写入修改记录。`,
    );
  }

  function archiveProjectDocument(projectId: string, documentId: string) {
    const project = projects.find((item) => item.id === projectId);
    const document = projectDocuments.find((item) => item.id === documentId);
    if (
      !project ||
      !document ||
      document.projectId !== projectId ||
      !canAccessProject(projectId) ||
      !canEditProjectContent
    )
      return;
    if (
      !canManageProject(projectId) &&
      document.createdBy !== currentUser?.name
    ) {
      setNotice('只有项目负责人或资料录入人可以将该资料作废。');
      return;
    }
    setProjectDocuments((items) =>
      items.map((item) =>
        item.id === documentId
          ? {
              ...item,
              status: '已作废',
              updatedBy: currentUser?.name ?? project.manager,
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordChange({
      projectId,
      target: `${document.id} · ${document.title}`,
      field: '资料状态',
      before: document.status,
      after: '已作废（文件本体与历史版本不删除）',
      operator: currentUser?.name ?? project.manager,
      source: '项目工作台',
      reason: '资料录入人确认该记录不再作为当前有效版本',
      objectType: '资料',
      objectId: document.id,
    });
    setNotice(
      `资料「${document.title}」已作废；文件本体未删除，历史记录仍可追溯。`,
    );
  }

  function transferOpportunityDocuments(
    opportunityId: string,
    targetProjectId: string,
  ) {
    const project = projects.find((item) => item.id === targetProjectId);
    if (!project || !canManageProject(targetProjectId)) {
      setNotice('只有项目负责人或管理角色可以确认项目前期资料移交。');
      return;
    }
    const candidates = projectDocuments.filter(
      (document) =>
        document.opportunityId === opportunityId &&
        document.transferState === '待移交' &&
        !document.projectId,
    );
    if (!candidates.length) {
      setNotice('当前商机没有待移交资料。');
      return;
    }
    const updatedAt = formatBeijingTime();
    setProjectDocuments((items) =>
      items.map((document) =>
        candidates.some((candidate) => candidate.id === document.id)
          ? {
              ...document,
              projectId: targetProjectId,
              associationType: '项目',
              milestoneName: undefined,
              taskId: undefined,
              transferState: '已关联项目',
              snapshotVersion: document.version,
              updatedBy: currentUser?.name ?? project.manager,
              updatedAt,
            }
          : document,
      ),
    );
    candidates.forEach((document) =>
      recordChange({
        projectId: targetProjectId,
        target: `${document.id} · ${document.title}`,
        field: '资料流转',
        before: `${opportunityId} · 项目前期资料`,
        after: `${targetProjectId} · 项目级资料（固定 ${document.version}）`,
        operator: currentUser?.name ?? project.manager,
        source: '资料中心',
        reason: '合同已签署且首付款到账，项目负责人确认资料移交',
        objectType: '资料',
        objectId: document.id,
      }),
    );
    setNotice(
      `${candidates.length} 份项目前期资料已关联到「${projectDisplayName(project)}」；原始商机关系保留，关键版本已固定。`,
    );
  }

  function saveManualQualityCheck(
    projectId: string,
    checkId: string,
    submission: QualityCheckSubmission,
  ) {
    const project = projects.find((item) => item.id === projectId);
    const check = qualityChecks.find((item) => item.id === checkId);
    if (!project || !canAccessProject(projectId) || !canEditProjectContent) {
      setNotice('当前账号没有为该项目录入人工检测结果的权限。');
      return;
    }
    if (!check || check.projectId !== projectId) return;
    const checkedAt = formatBeijingTime();
    const checker = currentUser?.name ?? project.manager;
    setQualityChecks((items) =>
      items.map((item) =>
        item.id === checkId
          ? {
              ...item,
              method: '人工检查',
              result: submission.result,
              actualValue: submission.actualValue,
              evidenceType: submission.evidenceType,
              evidence: submission.evidence,
              evidenceStorageKey: submission.evidenceStorageKey,
              checkedBy: checker,
              checkedAt,
              reviewStatus:
                submission.result === '不通过' ||
                submission.result === '无法检测'
                  ? '需整改'
                  : '待复核',
              reviewedBy: undefined,
              reviewedAt: undefined,
            }
          : item,
      ),
    );
    recordChange({
      projectId,
      target: `${check.id} · ${check.name}`,
      field: '人工检测结果',
      before: `${check.result} · ${check.evidence}`,
      after: `${submission.result} · ${submission.evidenceType}：${submission.evidence}`,
      operator: checker,
      source: '项目工作台',
      reason: '人工执行固定检查并提交检测结果与证据',
      objectType: '验证',
      objectId: check.id,
    });
    setNotice(
      `检查项「${check.name}」的人工检测结果已保存，等待项目负责人复核。`,
    );
  }

  function reviewQualityCheck(
    projectId: string,
    checkId: string,
    reviewStatus: ValidationReviewStatus,
  ) {
    const project = projects.find((item) => item.id === projectId);
    const check = qualityChecks.find((item) => item.id === checkId);
    if (
      !project ||
      !check ||
      check.projectId !== projectId ||
      !canManageProject(projectId)
    ) {
      setNotice('只有项目负责人或管理角色可以确认交付验证结论。');
      return;
    }
    if (check.result === '待验证') {
      setNotice('请先录入人工检测结果和证据，再确认交付验证结论。');
      return;
    }
    const reviewedAt = formatBeijingTime();
    const reviewer = currentUser?.name ?? project.manager;
    setQualityChecks((items) =>
      items.map((item) =>
        item.id === checkId
          ? {
              ...item,
              reviewStatus,
              reviewedBy: reviewer,
              reviewedAt,
            }
          : item,
      ),
    );
    recordChange({
      projectId,
      target: `${check.id} · ${check.name}`,
      field: '人工复核结论',
      before: check.reviewStatus,
      after: reviewStatus,
      operator: reviewer,
      source: '项目工作台',
      reason: '项目负责人复核人工检测结果与证据',
      objectType: '验证',
      objectId: check.id,
    });
    setNotice(`检查项「${check.name}」已记录为「${reviewStatus}」。`);
  }

  function createValidationRemediationTask(projectId: string, checkId: string) {
    const project = projects.find((item) => item.id === projectId);
    const check = qualityChecks.find((item) => item.id === checkId);
    if (
      !project ||
      !check ||
      check.projectId !== projectId ||
      !canManageProject(projectId)
    ) {
      setNotice('只有项目负责人或管理角色可以创建验证整改任务。');
      return;
    }
    if (
      !['警告', '不通过', '无法检测'].includes(check.result) &&
      check.reviewStatus !== '需整改'
    ) {
      setNotice('只有异常检查项可以生成整改任务。');
      return;
    }
    if (check.remediationTaskId) {
      setNotice(`该问题已关联整改任务 ${check.remediationTaskId}。`);
      return;
    }
    const taskId = `FIX-${Date.now().toString().slice(-6)}`;
    const dueDate = addDays(TODAY, 3);
    const nextTask: Task = {
      id: taskId,
      title: `整改：${check.name}`,
      project: projectParty(project),
      projectId,
      milestone:
        check.milestoneName ?? getProjectWorkspace(project).currentMilestone,
      owner: check.owner || project.manager,
      collaborators: [],
      start: TODAY,
      end: dueDate,
      due: shortDate(dueDate),
      effort: 1,
      responsibility: '内部',
      status: '未开始',
      deliverable: `完成「${check.name}」整改并重新提交人工检测证据`,
      deliverableRequirement: '必须提交',
      documentCategory: '测试与验收',
      note: `${check.actualValue}；来源检查项 ${check.id}`,
      dependency: `依赖：${check.evidence}`,
      dependencyTypeId: 'DEP-001',
      updatedBy: currentUser?.name ?? project.manager,
      updatedAt: formatBeijingTime(),
    };
    setTasks((items) => [nextTask, ...items]);
    setQualityChecks((items) =>
      items.map((item) =>
        item.id === checkId
          ? {
              ...item,
              reviewStatus: '需整改',
              remediationTaskId: taskId,
              reviewedBy: currentUser?.name ?? project.manager,
              reviewedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordChange({
      projectId,
      target: `${check.id} · ${check.name}`,
      field: '整改任务',
      before: '未创建',
      after: `${taskId} · ${nextTask.title}`,
      operator: currentUser?.name ?? project.manager,
      source: '项目工作台',
      reason: '人工检测发现异常，项目负责人创建整改任务',
      objectType: '验证',
      objectId: check.id,
    });
    setNotice(`已创建整改任务 ${taskId}，并关联检查项「${check.name}」。`);
  }

  function updateTaskStatus(
    id: string,
    status: TaskStatus,
    source = '项目工作台',
    blockerReason?: string,
  ) {
    const task = tasks.find((item) => item.id === id);
    if (!task || task.status === status) return;
    if (
      status === '阻塞' &&
      !blockerReason?.trim() &&
      !task.blockerReason?.trim()
    ) {
      const reason = window.prompt('请填写阻塞原因（必填）');
      if (!reason?.trim()) {
        setNotice('未填写阻塞原因，任务未变更。');
        return;
      }
      blockerReason = reason.trim();
    }
    if (!canUpdateTask(task)) {
      setNotice('当前账号只能更新自己负责且已获项目授权的任务。');
      return;
    }
    const project = projects.find((item) =>
      task.projectId
        ? item.id === task.projectId
        : item.client === task.project,
    );
    const deliverableRequirement =
      task.deliverableRequirement ??
      (task.deliverable ? '建议提交' : '无需提交');
    const hasLinkedDeliverable = projectDocuments.some(
      (document) =>
        document.projectId === project?.id &&
        document.taskId === task.id &&
        document.status !== '已作废',
    );
    const nextActualCompletedAt = status === '已完成' ? TODAY : undefined;
    const nextBlockerReason =
      status === '阻塞'
        ? blockerReason?.trim() || task.blockerReason
        : undefined;
    const nextBlockerCategoryId =
      status === '阻塞' ? (task.blockerCategoryId ?? 'BLK-005') : undefined;
    recordChange({
      projectId: project?.id ?? selectedProject,
      target: `${task.id} · ${task.title}`,
      field: '任务状态',
      before: task.status,
      after: status,
      operator: task.owner,
      source,
      reason:
        status === '阻塞'
          ? '执行人登记阻塞并等待进一步处理'
          : '执行人更新任务进度',
    });
    if (task.actualCompletedAt !== nextActualCompletedAt) {
      recordChange({
        projectId: project?.id ?? selectedProject,
        target: `${task.id} · ${task.title}`,
        field: '实际完成日',
        before: task.actualCompletedAt ?? '—',
        after: nextActualCompletedAt ?? '—',
        operator: task.owner,
        source,
        reason:
          status === '已完成'
            ? '任务标记完成时自动记录北京时间日期'
            : '任务退出已完成状态，清除实际完成日',
      });
    }
    const blockerSummary = (
      categoryId: string | undefined,
      detail: string | undefined,
    ) =>
      detail
        ? `${fieldOptions.find((item) => item.id === categoryId)?.label ?? categoryId ?? '待分类'} · ${detail}`
        : '—';
    const previousBlocker = blockerSummary(
      task.blockerCategoryId,
      task.blockerReason,
    );
    const nextBlocker = blockerSummary(
      nextBlockerCategoryId,
      nextBlockerReason,
    );
    if (previousBlocker !== nextBlocker) {
      recordChange({
        projectId: project?.id ?? selectedProject,
        target: `${task.id} · ${task.title}`,
        field: '阻塞分类与原因',
        before: previousBlocker,
        after: nextBlocker,
        operator: task.owner,
        source,
        reason:
          status === '阻塞'
            ? '快捷登记阻塞，待执行人进一步确认详情'
            : '任务退出阻塞状态，关闭当前阻塞信息',
      });
    }
    setTasks((items) =>
      items.map((task) =>
        task.id === id
          ? {
              ...task,
              status,
              actualCompletedAt: nextActualCompletedAt,
              blockerReason: nextBlockerReason,
              blockerCategoryId: nextBlockerCategoryId,
              updatedBy: currentUser?.name ?? task.owner,
              updatedAt: formatBeijingTime(),
            }
          : task,
      ),
    );
    if (
      status === '已完成' &&
      deliverableRequirement !== '无需提交' &&
      !hasLinkedDeliverable
    ) {
      setNotice(
        `任务 ${id} 已完成，但尚未关联${deliverableRequirement === '必须提交' ? '必须提交的' : '建议提交的'}资料；请立即点击“提交资料”上传文件或关联飞书、GitHub、服务器入口。`,
      );
    } else {
      setNotice(`任务 ${id} 已更新为「${status}」，系统已记录本次修改。`);
    }
  }

  function delayTask(id: string, newEnd: string) {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    if (!validDateRange(task.start, newEnd) || newEnd <= task.end) {
      setNotice('延期日期必须晚于当前计划完成日。');
      return;
    }
    if (!canUpdateTask(task)) {
      setNotice('当前账号无权调整该任务的计划完成日。');
      return;
    }
    recordChange({
      projectId:
        projects.find((item) =>
          task.projectId
            ? item.id === task.projectId
            : item.client === task.project,
        )?.id ?? selectedProject,
      target: `${task.id} · ${task.title}`,
      field: '计划完成日',
      before: task.due,
      after: shortDate(newEnd),
      operator: task.owner,
      source: '机器人卡片',
      reason: '执行人确认需要延长完成时间',
    });
    setTasks((items) =>
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              due: shortDate(newEnd),
              end: newEnd,
              updatedBy: item.owner,
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    setDelayMode(false);
    setNotice(
      `任务 ${id} 已延期至 ${shortDate(newEnd)}，原日期、修改人和原因已记录。`,
    );
  }

  function saveReceivablePlan(
    projectId: string,
    originalId: string | null,
    nextPlan: ReceivablePlan,
    reason: string,
  ) {
    if (!canManageReceivablePlan) {
      setNotice('当前角色没有调整分期收款计划的权限。');
      return;
    }
    if (!canAccessProject(projectId)) {
      setNotice('当前账号未被授权访问该项目。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    const original = originalId
      ? receivablePlans.find((item) => item.id === originalId)
      : undefined;
    if (
      !validMoney(nextPlan.plannedAmount) ||
      !isValidDate(nextPlan.contractDueDate) ||
      !isValidDate(nextPlan.expectedDate) ||
      !nextPlan.name.trim() ||
      !nextPlan.owner.trim() ||
      !reason.trim() ||
      (original &&
        (original.projectId !== projectId ||
          nextPlan.plannedAmount <
            confirmedAmountForPlan(original.id, paymentRecords)))
    ) {
      setNotice(
        '分期信息无效，金额不得低于已确认收款，日期、负责人和原因必填。',
      );
      return;
    }
    const normalized = { ...nextPlan, projectId, note: nextPlan.note?.trim() };
    if (!original) {
      const created = {
        ...normalized,
        id: `AR-${Date.now().toString().slice(-8)}`,
      };
      setReceivablePlans((items) => [...items, created]);
      recordChange({
        projectId,
        target: `${created.name} · 分期应收`,
        field: '新增收款计划',
        before: '—',
        after: `${formatMoney(created.plannedAmount, project.currency)} · 合同日 ${shortDate(created.contractDueDate)} · 预计 ${shortDate(created.expectedDate)}`,
        operator: currentUser?.name ?? project.manager,
        source: '项目款项',
        reason,
      });
      setNotice(
        `已新增「${created.name}」收款计划，本月底预计待收金额已自动重算。`,
      );
      return;
    }
    const comparisons: Array<[string, string, string]> = [
      ['分期名称', original.name, normalized.name],
      ['收款触发条件', original.trigger, normalized.trigger],
      [
        '计划金额',
        formatMoney(original.plannedAmount, project.currency),
        formatMoney(normalized.plannedAmount, project.currency),
      ],
      [
        '合同应收日',
        shortDate(original.contractDueDate),
        shortDate(normalized.contractDueDate),
      ],
      [
        '预计收款日',
        shortDate(original.expectedDate),
        shortDate(normalized.expectedDate),
      ],
      ['跟进负责人', original.owner, normalized.owner],
      ['收款备注', original.note ?? '—', normalized.note ?? '—'],
    ];
    const changed = comparisons.filter(([, before, after]) => before !== after);
    if (!changed.length) {
      setNotice(`收款计划「${normalized.name}」未发现需要保存的变化。`);
      return;
    }
    setReceivablePlans((items) =>
      items.map((item) => (item.id === original.id ? normalized : item)),
    );
    changed.forEach(([field, before, after]) =>
      recordChange({
        projectId,
        target: `${normalized.name} · 分期应收`,
        field,
        before,
        after,
        operator: currentUser?.name ?? project.manager,
        source: '项目款项',
        reason,
      }),
    );
    setNotice(
      `收款计划「${normalized.name}」已更新，${changed.length} 项变化已留痕并重算回款预测。`,
    );
  }

  function deleteReceivablePlan(projectId: string, planId: string) {
    if (!canManageReceivablePlan) {
      setNotice('当前角色没有删除分期收款计划的权限。');
      return;
    }
    if (!canAccessProject(projectId)) {
      setNotice('当前账号未被授权访问该项目。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    const plan = receivablePlans.find((item) => item.id === planId);
    if (!project || !plan || plan.projectId !== projectId) return;
    if (paymentRecords.some((payment) => payment.receivableId === planId)) {
      setNotice(
        `「${plan.name}」已有收款或冲销记录，为保证账款链路可追溯，不能删除；可以修改后续预计日期。`,
      );
      return;
    }
    setReceivablePlans((items) => items.filter((item) => item.id !== planId));
    recordChange({
      projectId,
      target: `${plan.name} · 分期应收`,
      field: '删除收款计划',
      before: `${formatMoney(plan.plannedAmount, project.currency)} · 预计 ${shortDate(plan.expectedDate)}`,
      after: '已从活动收款计划移除',
      operator: currentUser?.name ?? project.manager,
      source: '项目款项',
      reason: '确认该分期不再纳入当前合同收款计划',
    });
    setNotice(
      `收款计划「${plan.name}」已删除，历史记录保留，本月底预计待收已自动重算。`,
    );
  }

  function recordPayment(projectId: string, payment: PaymentRecord) {
    if (!canRecordPayment) {
      setNotice('当前角色没有登记实际收款的权限。');
      return;
    }
    if (!canAccessProject(projectId)) {
      setNotice('当前账号未被授权访问该项目。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    const plan = receivablePlans.find(
      (item) =>
        item.id === payment.receivableId && item.projectId === projectId,
    );
    if (!project || !plan) return;
    const alreadyReceived = confirmedAmountForPlan(plan.id, paymentRecords);
    const remaining = Math.max(
      0,
      subtractMoney(plan.plannedAmount, alreadyReceived),
    );
    if (
      !validMoney(payment.amount) ||
      payment.amount > remaining ||
      !isValidDate(payment.receivedAt) ||
      payment.receivedAt > TODAY ||
      !payment.referenceNo.trim()
    ) {
      setNotice(
        `本次收款金额应大于 0 且不能超过该期剩余 ${formatMoney(remaining, project.currency)}。`,
      );
      return;
    }
    if (
      paymentRecords.some(
        (item) =>
          item.projectId === projectId &&
          item.status === '已确认' &&
          item.referenceNo === payment.referenceNo,
      )
    ) {
      setNotice(`凭证号 ${payment.referenceNo} 已登记，请核对后再提交。`);
      return;
    }
    const created: PaymentRecord = {
      ...payment,
      id: `PAY-${Date.now().toString().slice(-9)}`,
      projectId,
      recordedBy: currentUser?.name ?? '系统管理员',
      status: '已确认',
    };
    setPaymentRecords((items) => [created, ...items]);
    recordChange({
      projectId,
      target: `${plan.name} · ${created.id}`,
      field: '确认实际到账',
      before: `本期已收 ${formatMoney(alreadyReceived, project.currency)}`,
      after: `新增 ${formatMoney(created.amount, project.currency)} · 累计 ${formatMoney(alreadyReceived + created.amount, project.currency)}`,
      operator: created.recordedBy,
      source: '到账登记',
      reason:
        created.note?.trim() ||
        `${created.method}实际到账并核对凭证，凭证号 ${created.referenceNo || '未填写'}`,
    });
    setNotice(
      `已确认实际到账 ${formatMoney(created.amount, project.currency)}；该金额已计入已收款并同步更新月末预测。`,
    );
  }

  function reversePayment(
    projectId: string,
    paymentId: string,
    reason: string,
  ) {
    if (!canReversePayment) {
      setNotice('当前角色没有冲销实际收款的权限。');
      return;
    }
    if (!canAccessProject(projectId)) {
      setNotice('当前账号未被授权访问该项目。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    const payment = paymentRecords.find(
      (item) => item.id === paymentId && item.projectId === projectId,
    );
    if (!project || !payment || payment.status === '已冲销') return;
    if (!reason.trim()) {
      setNotice('请填写冲销原因。');
      return;
    }
    const plan = receivablePlans.find(
      (item) => item.id === payment.receivableId,
    );
    setPaymentRecords((items) =>
      items.map((item) =>
        item.id === paymentId
          ? {
              ...item,
              status: '已冲销',
              reversedAt: formatBeijingTime(),
              reverseReason: reason,
            }
          : item,
      ),
    );
    recordChange({
      projectId,
      target: `${plan?.name ?? '分期应收'} · ${payment.id}`,
      field: '实际收款冲销',
      before: `已确认 ${formatMoney(payment.amount, project.currency)} · ${shortDate(payment.receivedAt)}`,
      after: '已冲销（原记录保留）',
      operator: currentUser?.name ?? '系统管理员',
      source: '到账登记',
      reason,
    });
    setNotice(
      `收款记录 ${payment.id} 已冲销，原记录和原因保留，相关金额已自动回算。`,
    );
  }

  function updateContractAmount(
    projectId: string,
    amount: number,
    reason: string,
  ) {
    if (!canManageReceivablePlan) {
      setNotice('当前角色没有调整合同金额的权限。');
      return;
    }
    if (!canAccessProject(projectId)) {
      setNotice('当前账号未被授权访问该项目。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    if (!project || amount === project.contractAmount) return;
    const scheduled = receivablePlans
      .filter((plan) => plan.projectId === projectId)
      .reduce((sum, plan) => addMoney(sum, plan.plannedAmount), 0);
    const collected = paymentRecords
      .filter(
        (payment) =>
          payment.projectId === projectId && payment.status === '已确认',
      )
      .reduce((sum, payment) => addMoney(sum, payment.amount), 0);
    if (
      !validMoney(amount) ||
      !reason.trim() ||
      amount < Math.max(scheduled, collected)
    ) {
      setNotice(
        `合同金额不能低于当前分期计划或已收金额 ${formatMoney(Math.max(scheduled, collected), project.currency)}。`,
      );
      return;
    }
    setProjects((items) =>
      items.map((item) =>
        item.id === projectId ? { ...item, contractAmount: amount } : item,
      ),
    );
    recordChange({
      projectId,
      target: `${project.id} · ${project.name}`,
      field: '签约合同金额（含税）',
      before: formatMoney(project.contractAmount, project.currency),
      after: formatMoney(amount, project.currency),
      operator: currentUser?.name ?? project.manager,
      source: '项目款项',
      reason,
    });
    setNotice(
      `「${project.client}」含税签约合同金额已更新，修改前后金额与原因已留痕。`,
    );
  }

  function confirmProgressCheckIn() {
    const task = tasks.find((item) => item.id === 'T-128');
    if (!task || !canUpdateTask(task)) {
      setNotice('当前账号无权确认该任务进度。');
      return;
    }
    recordChange({
      projectId: 'PRJ-026',
      target: 'T-128 · 确认首批核心关键词与否定词',
      field: '本周进度确认',
      before: '未确认',
      after: '按计划进行',
      operator: '韩墨',
      source: '机器人卡片',
      reason: '周五例行进度确认',
    });
    setNotice('已确认「按计划进行」，本周更新时间与修改记录已刷新。');
  }

  function confirmAiTasks() {
    const additions: Task[] = [
      {
        id: 'T-171',
        projectId: 'PRJ-026',
        title: '补充第二批否定关键词',
        project: '华东精密装备',
        milestone: '广告准备与上线',
        owner: '韩墨',
        start: '2026-09-12',
        end: '2026-09-14',
        due: '09/14',
        effort: 1,
        responsibility: '内部',
        status: '未开始',
        deliverable: '第二批否定关键词清单',
        collaborators: ['林哲'],
        updatedBy: '林哲',
        updatedAt: formatBeijingTime(),
      },
      {
        id: 'T-172',
        projectId: 'PRJ-026',
        title: '整理 CE 认证资料清单',
        project: '华东精密装备',
        milestone: '独立站建设',
        owner: '韩墨',
        start: '2026-09-11',
        end: '2026-09-13',
        due: '09/13',
        effort: 0.5,
        responsibility: '客户',
        status: '未开始',
        deliverable: 'CE 认证资料缺口与收集清单',
        collaborators: ['周恺'],
        updatedBy: '林哲',
        updatedAt: formatBeijingTime(),
      },
      {
        id: 'T-173',
        projectId: 'PRJ-026',
        title: '完成移动端表单测试',
        project: '华东精密装备',
        milestone: '网站建设',
        owner: '周恺',
        start: '2026-09-14',
        end: '2026-09-15',
        due: '09/15',
        effort: 1,
        responsibility: '内部',
        status: '未开始',
        deliverable: '移动端表单测试记录',
        collaborators: ['韩墨'],
        updatedBy: '林哲',
        updatedAt: formatBeijingTime(),
      },
    ];
    if (!canManageProject('PRJ-026')) {
      setNotice('当前账号无权向此项目录入任务。');
      return;
    }
    const isNew = !tasks.some((task) => task.id === 'T-171');
    if (isNew) {
      setTasks((items) => [...items, ...additions]);
      recordChange({
        projectId: 'PRJ-026',
        target: 'AI 录入批次 · 会议纪要',
        field: '任务清单',
        before: '2 项任务',
        after: '新增 3 项任务',
        operator: '林哲',
        source: 'AI 录入助手',
        reason: '会议纪要自动提取并经项目负责人确认',
      });
    }
    setAiOpen(false);
    setNotice(
      isNew
        ? '已确认写入 3 个任务，甘特图与修改记录已同步更新。'
        : '这批任务已经写入，无需重复创建。',
    );
  }

  function createProject() {
    if (!canCreateProject) {
      setNotice('当前账号没有创建项目的权限。');
      return;
    }
    if (
      !draft.name.trim() ||
      !draft.businessTypeId ||
      !draft.manager ||
      !draft.department.trim() ||
      !draft.priorityId ||
      !draft.goalScope.trim() ||
      (draft.status === '已完成' && !draft.actualCompletedAt)
    ) {
      setNotice('请先补齐项目名称、业务类型、负责人、部门、优先级和目标范围。');
      return;
    }
    if (!validDateRange(draft.start, draft.deadline)) {
      setNotice('计划完成日不能早于计划开始日。');
      return;
    }
    const contractAmount = Number(draft.contractAmount);
    const estimatedProjectValue = Number(draft.estimatedProjectValue);
    if (
      draft.nature === '客户项目' &&
      (!draft.client.trim() ||
        !draft.opportunityId.trim() ||
        !draft.contractId.trim() ||
        !draft.contractNo.trim() ||
        !draft.contractSignedAt ||
        !draft.firstPaymentAt ||
        !draft.contact.trim() ||
        !draft.contractScope.trim() ||
        !Number.isFinite(contractAmount) ||
        contractAmount <= 0)
    ) {
      setNotice(
        '客户项目需要补齐客户、商机、合同、签署日、首付款到账日、联系人、交付范围和大于 0 的签约额。',
      );
      return;
    }
    if (
      draft.nature === '内部项目' &&
      (!draft.initiatingDepartment.trim() ||
        !draft.sponsor ||
        !draft.strategicGoal.trim() ||
        !draft.expectedOutcome.trim() ||
        !draft.internalApprover ||
        !draft.rationale.trim() ||
        !Number.isFinite(estimatedProjectValue) ||
        estimatedProjectValue <= 0)
    ) {
      setNotice(
        '内部项目需要补齐发起部门、发起人、战略目标、预期成果、验收人、立项原因和大于 0 的预估项目价值。',
      );
      return;
    }
    const template = selectedCreateTemplate;
    if (!template) {
      setNotice('所选项目模板已停用或其业务类型不可用，请重新选择可用模板。');
      return;
    }
    const year = draft.start.slice(0, 4);
    const projectId = nextSequenceId(
      `${draft.nature === '客户项目' ? 'C' : 'I'}-${year}`,
      projects.map((item) => item.id),
    );
    const project: Project = {
      id: projectId,
      name: draft.name,
      client: draft.nature === '客户项目' ? draft.client.trim() : '公司内部',
      type: template.projectType,
      manager: draft.manager,
      status: draft.status,
      health: '正常',
      actual: 0,
      planned: 0,
      start: draft.start,
      due: draft.deadline,
      next: '项目启动会 · 待排期',
      blocked: 0,
      overdue: 0,
      contractAmount: draft.nature === '客户项目' ? contractAmount : 0,
      currency: draft.currency,
      businessTypeId:
        template.businessTypeId ??
        businessTypes.find((item) => item.name === template.projectType)?.id,
      templateId: template.id,
      templateVersion: template.version,
      nature: draft.nature,
      department: draft.department.trim(),
      memberIds: draft.memberIds,
      priorityId: draft.priorityId,
      goalScope: draft.goalScope.trim(),
      actualCompletedAt:
        draft.status === '已完成' ? draft.actualCompletedAt : undefined,
      createdBy: currentUser?.name ?? draft.manager,
      createdAt: formatBeijingTime(),
      updatedBy: draft.manager,
      updatedAt: formatBeijingTime(),
      customerDetails:
        draft.nature === '客户项目'
          ? {
              opportunityId: draft.opportunityId.trim(),
              contractId: draft.contractId.trim(),
              contractNo: draft.contractNo.trim(),
              contractSignedAt: draft.contractSignedAt,
              firstPaymentAt: draft.firstPaymentAt,
              contact: draft.contact.trim(),
              acceptanceOwner: draft.acceptanceOwner.trim() || undefined,
              promisedAcceptanceDate: draft.promisedAcceptanceDate || undefined,
              contractScope: draft.contractScope.trim(),
              clientDependencies: draft.clientDependencies.trim() || undefined,
            }
          : undefined,
      internalDetails:
        draft.nature === '内部项目'
          ? {
              initiatingDepartment: draft.initiatingDepartment.trim(),
              sponsor: draft.sponsor,
              strategicGoal: draft.strategicGoal.trim(),
              expectedOutcome: draft.expectedOutcome.trim(),
              internalApprover: draft.internalApprover,
              rationale: draft.rationale.trim(),
              estimatedProjectValue,
              budgetCap: draft.budgetCap ? Number(draft.budgetCap) : undefined,
              expectedBenefit: draft.expectedBenefit.trim() || undefined,
            }
          : undefined,
    };
    setProjects((items) => [project, ...items]);
    setQualityChecks((items) => [
      ...items,
      ...buildInitialQualityChecks([project]),
    ]);
    const managerPerson = staff.find(
      (person) => person.name === project.manager,
    );
    const initialMembers: ProjectAccess[] = [
      ...(managerPerson
        ? [
            {
              projectId: project.id,
              personId: managerPerson.id,
              role: '项目负责人' as ProjectAccessRole,
            },
          ]
        : []),
      ...(project.memberIds ?? [])
        .filter((personId) => personId !== managerPerson?.id)
        .map((personId) => ({
          projectId: project.id,
          personId,
          role: '执行人' as ProjectAccessRole,
        })),
    ];
    setProjectAccess((items) => [...items, ...initialMembers]);
    const generatedMilestones = buildMilestonesFromConfig(
      project,
      template,
      standardNodes,
    );
    setMilestonePlans((plans) => ({
      ...plans,
      [project.id]: generatedMilestones,
    }));
    recordChange({
      projectId: project.id,
      target: `${project.id} · ${project.name}`,
      field: '项目创建',
      before: '—',
      after: `${project.nature} · ${template.name} · v${template.version} · ${generatedMilestones.length} 个里程碑 · ${project.nature === '内部项目' ? `预估价值 ${formatMoney(project.internalDetails?.estimatedProjectValue ?? 0, project.currency)} · ` : ''}${summarizeDeliverableRequirements(template.nodes)}`,
      operator: draft.manager,
      source: draft.nature === '客户项目' ? '签约信息流入' : '内部立项',
      reason:
        draft.nature === '客户项目'
          ? '合同已签署且首付款到账，创建交付项目'
          : '内部立项信息已确认，创建可验收项目',
      objectType: '项目',
      objectId: project.id,
      impact: '项目总览、项目工作台与新项目里程碑快照',
      operatorRole: '项目负责人',
    });
    setSelectedProject(project.id);
    setProjectStartTab('gantt');
    setNewProjectOpen(false);
    setView('project');
    setNotice(
      `${project.nature}「${project.name}」已创建，并按「${template.name} v${template.version}」生成 ${generatedMilestones.length} 个里程碑快照；后续模板修改不会改动本项目。`,
    );
  }

  function saveProjectTemplate(
    originalId: string | null,
    nextTemplate: ProjectTemplateConfig,
    reason: string,
  ) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const original = originalId
      ? projectTemplates.find((item) => item.id === originalId)
      : undefined;
    const duplicate = projectTemplates.some(
      (item) =>
        item.id !== originalId && item.name.trim() === nextTemplate.name.trim(),
    );
    if (duplicate) {
      setNotice(`项目模板名称「${nextTemplate.name}」已存在，请换一个名称。`);
      return;
    }
    const now = formatBeijingTime();
    if (!original) {
      const highestId = projectTemplates.reduce(
        (highest, item) =>
          Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
        0,
      );
      const created = {
        ...nextTemplate,
        id: `TPL-${String(highestId + 1).padStart(3, '0')}`,
        version: 1,
        updatedBy: currentUser?.name ?? '未知账号',
        updatedAt: now,
      };
      setProjectTemplates((items) => [...items, created]);
      recordConfigChange({
        operator: '刘若',
        target: `${created.name} · v1`,
        action: '创建项目模板',
        before: '—',
        after: `${created.projectType} · ${(created.applicableNatures ?? PROJECT_NATURES).join('/')} · ${created.nodes.length} 个标准里程碑 · ${summarizeDeliverableRequirements(created.nodes)} · 默认 ${created.defaultDays} 天`,
        impact: '立即可用于之后创建项目',
        reason,
      });
      setNotice(
        `项目模板「${created.name}」已创建，可立即用于新项目；现有项目不受影响。`,
      );
      return;
    }
    const next = {
      ...nextTemplate,
      id: original.id,
      version: original.version + 1,
      updatedBy: currentUser?.name ?? '未知账号',
      updatedAt: now,
    };
    setProjectTemplates((items) =>
      items.map((item) => (item.id === original.id ? next : item)),
    );
    recordConfigChange({
      operator: '刘若',
      target: `${next.name} · v${next.version}`,
      action: '修改项目模板',
      before: `${original.name} · ${original.projectType} · ${(original.applicableNatures ?? PROJECT_NATURES).join('/')} · ${original.nodes.length} 个里程碑 · ${summarizeDeliverableRequirements(original.nodes)} · ${original.defaultDays} 天`,
      after: `${next.name} · ${next.projectType} · ${(next.applicableNatures ?? PROJECT_NATURES).join('/')} · ${next.nodes.length} 个里程碑 · ${summarizeDeliverableRequirements(next.nodes)} · ${next.defaultDays} 天`,
      impact: '仅影响之后用该模板新建的项目；现有项目里程碑快照不变',
      reason,
    });
    setNotice(
      `模板「${next.name}」已升级为 v${next.version}；新项目使用新版本，现有项目保持原计划。`,
    );
  }

  function copyProjectTemplate(templateId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const original = projectTemplates.find((item) => item.id === templateId);
    if (!original) return;
    const highestId = projectTemplates.reduce(
      (highest, item) =>
        Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
      0,
    );
    const copied: ProjectTemplateConfig = {
      ...original,
      id: `TPL-${String(highestId + 1).padStart(3, '0')}`,
      name: `${original.name}（副本）`,
      status: '停用',
      version: 1,
      updatedBy: currentUser?.name ?? '未知账号',
      updatedAt: formatBeijingTime(),
      nodes: original.nodes.map((node) => ({ ...node })),
    };
    setProjectTemplates((items) => [...items, copied]);
    recordConfigChange({
      operator: '刘若',
      target: `${copied.name} · v1`,
      action: '复制项目模板',
      before: original.name,
      after: `${copied.nodes.length} 个里程碑 · 停用`,
      impact: '需启用后才可用于新建项目',
      reason: '基于现有交付路径创建可独立调整的模板',
    });
    setNotice(`已复制「${original.name}」，新副本当前为停用状态。`);
  }

  function toggleProjectTemplate(templateId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const template = projectTemplates.find((item) => item.id === templateId);
    if (!template) return;
    const nextStatus: ConfigStatus =
      template.status === '启用' ? '停用' : '启用';
    const businessType = businessTypes.find(
      (item) =>
        item.id === template.businessTypeId ||
        (!template.businessTypeId && item.name === template.projectType),
    );
    if (nextStatus === '启用' && businessType?.status !== '启用') {
      setNotice(
        `请先启用业务类型「${template.projectType}」，再启用该项目模板。`,
      );
      return;
    }
    if (
      nextStatus === '启用' &&
      !template.nodes.some((link) =>
        standardNodes.some(
          (node) => node.id === link.nodeId && node.status === '启用',
        ),
      )
    ) {
      setNotice('模板至少要包含一个启用中的标准里程碑，才能启用。');
      return;
    }
    setProjectTemplates((items) =>
      items.map((item) =>
        item.id === templateId
          ? {
              ...item,
              status: nextStatus,
              version: item.version + 1,
              updatedBy: currentUser?.name ?? '未知账号',
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordConfigChange({
      operator: '刘若',
      target: `${template.name} · v${template.version + 1}`,
      action: `${nextStatus}项目模板`,
      before: template.status,
      after: nextStatus,
      impact:
        nextStatus === '启用'
          ? '立即出现在新建项目模板选项中'
          : '不再允许新项目选择；现有项目不受影响',
      reason: '调整当前可选的项目交付模板',
    });
    if (draft.template === templateId && nextStatus === '停用') {
      const fallback = projectTemplates.find(
        (item) => item.id !== templateId && isTemplateAvailable(item),
      );
      if (fallback) setDraft((item) => ({ ...item, template: fallback.id }));
    }
    setNotice(
      `模板「${template.name}」已${nextStatus}，现有项目里程碑保持不变。`,
    );
  }

  function deleteProjectTemplate(templateId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const template = projectTemplates.find((item) => item.id === templateId);
    if (!template) return;
    const usedByProjects = projects.filter(
      (project) =>
        project.templateId === templateId ||
        (!project.templateId && project.type === template.projectType),
    ).length;
    if (usedByProjects) {
      setNotice(
        `模板「${template.name}」已有 ${usedByProjects} 个项目引用，不能删除；可以改为停用。`,
      );
      return;
    }
    setProjectTemplates((items) =>
      items.filter((item) => item.id !== templateId),
    );
    recordConfigChange({
      operator: '刘若',
      target: template.name,
      action: '删除项目模板',
      before: `v${template.version} · ${template.nodes.length} 个里程碑`,
      after: '已删除',
      impact: '不影响任何现有项目',
      reason: '清理未被使用的模板配置',
    });
    setNotice(`未被项目引用的模板「${template.name}」已删除，记录仍永久保留。`);
  }

  function saveStandardNode(
    originalId: string | null,
    nextNode: StandardNode,
    templateIds: string[],
    reason: string,
  ) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const original = originalId
      ? standardNodes.find((item) => item.id === originalId)
      : undefined;
    const duplicate = standardNodes.some(
      (item) =>
        item.id !== originalId && item.name.trim() === nextNode.name.trim(),
    );
    if (duplicate) {
      setNotice(`标准里程碑名称「${nextNode.name}」已存在，请换一个名称。`);
      return;
    }
    const now = formatBeijingTime();
    const nodeId =
      original?.id ??
      `NODE-${String(standardNodes.reduce((highest, item) => Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)), 0) + 1).padStart(3, '0')}`;
    const savedNode: StandardNode = {
      ...nextNode,
      id: nodeId,
      version: (original?.version ?? 0) + 1,
      updatedBy: currentUser?.name ?? '未知账号',
      updatedAt: now,
    };
    const invalidTemplate = projectTemplates.find((template) => {
      if (template.status !== '启用') return false;
      const futureIds = templateIds.includes(template.id)
        ? Array.from(
            new Set([...template.nodes.map((link) => link.nodeId), nodeId]),
          )
        : template.nodes
            .map((link) => link.nodeId)
            .filter((id) => id !== nodeId);
      return !futureIds.some((id) =>
        id === nodeId
          ? savedNode.status === '启用'
          : standardNodes.some(
              (item) => item.id === id && item.status === '启用',
            ),
      );
    });
    if (invalidTemplate) {
      setNotice(
        `不能保存：这会让已启用模板「${invalidTemplate.name}」失去全部可用节点。请先停用该模板或保留至少一个启用节点。`,
      );
      return;
    }
    setStandardNodes((items) =>
      original
        ? items.map((item) => (item.id === nodeId ? savedNode : item))
        : [...items, savedNode],
    );
    setProjectTemplates((items) =>
      items.map((template) => {
        const wasLinked = template.nodes.some((link) => link.nodeId === nodeId);
        const shouldLink = templateIds.includes(template.id);
        if (wasLinked === shouldLink) return template;
        const nodes: TemplateNodeLink[] = shouldLink
          ? [
              ...template.nodes,
              {
                nodeId,
                required: !savedNode.skippable,
                defaultDays: savedNode.defaultDays,
                deliverableRequirement: savedNode.skippable
                  ? '建议提交'
                  : '必须提交',
                deliverableName: savedNode.deliverable,
                documentCategory: inferDeliverableDocumentCategory(
                  savedNode.name,
                ),
              },
            ]
          : template.nodes.filter((link) => link.nodeId !== nodeId);
        return {
          ...template,
          nodes,
          version: template.version + 1,
          updatedBy: currentUser?.name ?? '未知账号',
          updatedAt: now,
        };
      }),
    );
    const beforeTemplates = original
      ? projectTemplates
          .filter((template) =>
            template.nodes.some((link) => link.nodeId === nodeId),
          )
          .map((template) => template.name)
      : [];
    const afterTemplates = projectTemplates
      .filter((template) => templateIds.includes(template.id))
      .map((template) => template.name);
    recordConfigChange({
      operator: '刘若',
      target: `${savedNode.name} · v${savedNode.version}`,
      action: original ? '修改标准里程碑' : '创建标准里程碑',
      before: original
        ? `${original.category} · ${(original.applicableNatures ?? PROJECT_NATURES).join('/')} · ${fieldOptions.find((item) => item.id === original.acceptanceMethodId)?.label ?? '未设置验收方式'} · ${original.defaultDays} 天 · 关联 ${beforeTemplates.join('、') || '无'}`
        : '—',
      after: `${savedNode.category} · ${(savedNode.applicableNatures ?? PROJECT_NATURES).join('/')} · ${fieldOptions.find((item) => item.id === savedNode.acceptanceMethodId)?.label ?? '未设置验收方式'} · ${savedNode.defaultDays} 天 · 关联 ${afterTemplates.join('、') || '无'}`,
      impact:
        '里程碑定义和关联模板立即更新；仅影响之后新建项目，现有项目快照不变',
      reason,
    });
    setNotice(
      `标准里程碑「${savedNode.name}」已保存${templateIds.length ? `并关联 ${templateIds.length} 个模板` : ''}；现有项目不受影响。`,
    );
  }

  function toggleStandardNode(nodeId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const node = standardNodes.find((item) => item.id === nodeId);
    if (!node) return;
    const nextStatus: ConfigStatus = node.status === '启用' ? '停用' : '启用';
    const invalidTemplate =
      nextStatus === '停用'
        ? projectTemplates.find(
            (template) =>
              template.status === '启用' &&
              template.nodes.some((link) => link.nodeId === nodeId) &&
              !template.nodes.some(
                (link) =>
                  link.nodeId !== nodeId &&
                  standardNodes.some(
                    (item) => item.id === link.nodeId && item.status === '启用',
                  ),
              ),
          )
        : undefined;
    if (invalidTemplate) {
      setNotice(
        `不能停用：标准里程碑「${node.name}」是已启用模板「${invalidTemplate.name}」的最后一个可用里程碑。`,
      );
      return;
    }
    setStandardNodes((items) =>
      items.map((item) =>
        item.id === nodeId
          ? {
              ...item,
              status: nextStatus,
              version: item.version + 1,
              updatedBy: currentUser?.name ?? '未知账号',
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordConfigChange({
      operator: '刘若',
      target: `${node.name} · v${node.version + 1}`,
      action: `${nextStatus}标准里程碑`,
      before: node.status,
      after: nextStatus,
      impact:
        nextStatus === '停用'
          ? '关联模板保留位置，但新项目生成计划时跳过此里程碑'
          : '关联模板的新项目重新包含此里程碑',
      reason: '调整标准里程碑的可用状态',
    });
    setNotice(
      `标准里程碑「${node.name}」已${nextStatus}；关联模板已更新，新项目生效，现有项目不变。`,
    );
  }

  function deleteStandardNode(nodeId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const node = standardNodes.find((item) => item.id === nodeId);
    if (!node) return;
    const linkedTemplates = projectTemplates.filter((template) =>
      template.nodes.some((link) => link.nodeId === nodeId),
    );
    if (linkedTemplates.length) {
      setNotice(
        `标准里程碑「${node.name}」仍关联 ${linkedTemplates.length} 个模板，请先解除关联或将里程碑停用。`,
      );
      return;
    }
    setStandardNodes((items) => items.filter((item) => item.id !== nodeId));
    recordConfigChange({
      operator: '刘若',
      target: node.name,
      action: '删除标准里程碑',
      before: `v${node.version} · ${node.category}`,
      after: '已删除',
      impact: '未关联模板，不影响项目生成',
      reason: '清理未被模板引用的标准里程碑配置',
    });
    setNotice(
      `未被模板引用的标准里程碑「${node.name}」已删除，变更记录仍保留。`,
    );
  }

  function saveBusinessType(
    originalId: string | null,
    nextType: BusinessType,
    reason: string,
  ) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return null;
    }
    const original = originalId
      ? businessTypes.find((item) => item.id === originalId)
      : undefined;
    const duplicateName = businessTypes.some(
      (item) =>
        item.id !== originalId && item.name.trim() === nextType.name.trim(),
    );
    const duplicateCode = businessTypes.some(
      (item) =>
        item.id !== originalId &&
        item.code.trim().toUpperCase() === nextType.code.trim().toUpperCase(),
    );
    if (duplicateName || duplicateCode) {
      setNotice(
        duplicateName
          ? `业务类型「${nextType.name}」已存在。`
          : `业务编码「${nextType.code}」已被使用。`,
      );
      return null;
    }
    const now = formatBeijingTime();
    const highestId = businessTypes.reduce(
      (highest, item) =>
        Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
      0,
    );
    const saved: BusinessType = {
      ...nextType,
      id: original?.id ?? `BT-${String(highestId + 1).padStart(3, '0')}`,
      code: nextType.code.trim().toUpperCase(),
      name: nextType.name.trim(),
      description: nextType.description.trim(),
      updatedBy: currentUser?.name ?? '未知账号',
      updatedAt: now,
    };
    setBusinessTypes((items) =>
      original
        ? items.map((item) => (item.id === original.id ? saved : item))
        : [...items, saved],
    );
    if (original && original.name !== saved.name) {
      setProjectTemplates((items) =>
        items.map((template) =>
          template.businessTypeId === original.id ||
          (!template.businessTypeId && template.projectType === original.name)
            ? {
                ...template,
                businessTypeId: original.id,
                projectType: saved.name,
              }
            : template,
        ),
      );
      setProjects((items) =>
        items.map((project) =>
          project.businessTypeId === original.id ||
          (!project.businessTypeId && project.type === original.name)
            ? { ...project, businessTypeId: original.id, type: saved.name }
            : project,
        ),
      );
    }
    recordConfigChange({
      operator: '刘若',
      target: saved.name,
      action: original ? '修改业务类型' : '创建业务类型',
      before: original
        ? `${original.name} · ${original.code} · ${original.status}`
        : '—',
      after: `${saved.name} · ${saved.code} · ${saved.status}`,
      impact: original
        ? '关联模板与当前显示名称同步更新；项目里程碑快照不变'
        : '立即可用于里程碑分类关联与项目模板配置',
      reason,
    });
    setNotice(
      `业务类型「${saved.name}」已${original ? '更新' : '创建'}并直接生效，修改记录已保存。`,
    );
    return saved;
  }

  function quickAddBusinessType(name: string) {
    const normalized = name.trim();
    const existing = businessTypes.find((item) => item.name === normalized);
    if (existing) {
      setNotice(`业务类型「${existing.name}」已存在，已为你选中。`);
      return existing;
    }
    const nextNumber =
      businessTypes.reduce(
        (highest, item) =>
          Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
        0,
      ) + 1;
    return saveBusinessType(
      null,
      {
        id: '',
        code: `BUSINESS_${String(nextNumber).padStart(2, '0')}`,
        name: normalized,
        description:
          '通过项目模板中的业务类型下拉快捷新增，详细说明可在业务类型页面补充。',
        status: '启用',
        sort: businessTypes.length + 1,
        updatedBy: currentUser?.name ?? '未知账号',
        updatedAt: '',
      },
      '在项目模板中快捷新增业务类型',
    );
  }

  function toggleBusinessType(typeId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const businessType = businessTypes.find((item) => item.id === typeId);
    if (!businessType) return;
    const nextStatus: ConfigStatus =
      businessType.status === '启用' ? '停用' : '启用';
    const affectedTemplates = projectTemplates.filter(
      (template) =>
        template.businessTypeId === typeId ||
        (!template.businessTypeId &&
          template.projectType === businessType.name),
    ).length;
    setBusinessTypes((items) =>
      items.map((item) =>
        item.id === typeId
          ? {
              ...item,
              status: nextStatus,
              updatedBy: currentUser?.name ?? '未知账号',
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordConfigChange({
      operator: '刘若',
      target: businessType.name,
      action: `${nextStatus}业务类型`,
      before: businessType.status,
      after: nextStatus,
      impact:
        nextStatus === '停用'
          ? `${affectedTemplates} 个关联模板不再允许新项目选择；现有项目不变`
          : `${affectedTemplates} 个关联模板恢复为可选`,
      reason: '调整当前业务类型的可用状态',
    });
    setNotice(
      `业务类型「${businessType.name}」已${nextStatus}${nextStatus === '停用' ? '，新项目将不再显示其模板' : ''}。`,
    );
  }

  function deleteBusinessType(typeId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const businessType = businessTypes.find((item) => item.id === typeId);
    if (!businessType) return;
    const templateCount = projectTemplates.filter(
      (template) =>
        template.businessTypeId === typeId ||
        (!template.businessTypeId &&
          template.projectType === businessType.name),
    ).length;
    const projectCount = projects.filter(
      (project) =>
        project.businessTypeId === typeId ||
        (!project.businessTypeId && project.type === businessType.name),
    ).length;
    const categoryCount = fieldOptions.filter(
      (option) =>
        option.group === 'milestone_category' &&
        option.businessTypeIds.includes(typeId),
    ).length;
    if (templateCount || projectCount || categoryCount) {
      setNotice(
        `业务类型「${businessType.name}」仍被 ${templateCount} 个模板、${projectCount} 个项目和 ${categoryCount} 个里程碑分类引用，不能删除；可以停用。`,
      );
      return;
    }
    setBusinessTypes((items) => items.filter((item) => item.id !== typeId));
    recordConfigChange({
      operator: '刘若',
      target: businessType.name,
      action: '删除业务类型',
      before: `${businessType.code} · ${businessType.status}`,
      after: '已删除',
      impact: '未被任何配置或项目引用，不影响现有数据',
      reason: '清理未使用的业务类型',
    });
    setNotice(
      `未被引用的业务类型「${businessType.name}」已删除，历史记录仍保留。`,
    );
  }

  function saveFieldOption(
    originalId: string | null,
    nextOption: FieldOption,
    reason: string,
  ) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return null;
    }
    const original = originalId
      ? fieldOptions.find((item) => item.id === originalId)
      : undefined;
    const duplicate = fieldOptions.some(
      (item) =>
        item.id !== originalId &&
        item.group === nextOption.group &&
        item.label.trim() === nextOption.label.trim(),
    );
    if (duplicate) {
      setNotice(
        `${fieldOptionGroupLabels[nextOption.group]}选项「${nextOption.label}」已存在。`,
      );
      return null;
    }
    const prefixes: Record<FieldOptionGroupKey, string> = {
      milestone_category: 'CAT',
      deliverable_type: 'DEL',
      acceptance_method: 'ACC',
      dependency_type: 'DEP',
      blocker_category: 'BLK',
      priority: 'PRI',
    };
    const prefix = prefixes[nextOption.group];
    const highestId = fieldOptions
      .filter((item) => item.group === nextOption.group)
      .reduce(
        (highest, item) =>
          Math.max(highest, Number(item.id.match(/\d+/)?.[0] ?? 0)),
        0,
      );
    const saved: FieldOption = {
      ...nextOption,
      id: original?.id ?? `${prefix}-${String(highestId + 1).padStart(3, '0')}`,
      label: nextOption.label.trim(),
      description: nextOption.description.trim(),
      updatedBy: currentUser?.name ?? '未知账号',
      updatedAt: formatBeijingTime(),
    };
    if (saved.group === 'milestone_category') {
      const incompatibleTemplate = projectTemplates.find((template) => {
        const templateBusinessTypeId =
          template.businessTypeId ??
          businessTypes.find((item) => item.name === template.projectType)?.id;
        if (
          !templateBusinessTypeId ||
          saved.businessTypeIds.includes(templateBusinessTypeId)
        )
          return false;
        return template.nodes.some((link) => {
          const node = standardNodes.find((item) => item.id === link.nodeId);
          return (
            node &&
            (node.categoryId === saved.id ||
              (original && node.category === original.label))
          );
        });
      });
      if (incompatibleTemplate) {
        setNotice(
          `不能移除该业务关联：项目模板「${incompatibleTemplate.name}」仍在使用此分类下的标准里程碑，请先调整模板。`,
        );
        return null;
      }
    }
    setFieldOptions((items) =>
      original
        ? items.map((item) => (item.id === original.id ? saved : item))
        : [...items, saved],
    );
    if (saved.group === 'milestone_category') {
      setStandardNodes((items) =>
        items.map((node) =>
          node.categoryId === saved.id ||
          (original && node.category === original.label)
            ? { ...node, categoryId: saved.id, category: saved.label }
            : node,
        ),
      );
    }
    recordConfigChange({
      operator: '刘若',
      target: `${fieldOptionGroupLabels[saved.group]} · ${saved.label}`,
      action: original ? '修改字段选项' : '创建字段选项',
      before: original ? `${original.label} · ${original.status}` : '—',
      after: `${saved.label} · ${saved.status}`,
      impact:
        saved.group === 'milestone_category'
          ? '用于标准里程碑归类和业务类型筛选；现有项目快照不变'
          : '立即出现在之后的对应下拉选项中',
      reason,
    });
    setNotice(
      `${fieldOptionGroupLabels[saved.group]}选项「${saved.label}」已${original ? '更新' : '新增'}并直接生效。`,
    );
    return saved;
  }

  function quickAddMilestoneCategory(label: string, businessTypeId: string) {
    const normalized = label.trim();
    const existing = fieldOptions.find(
      (item) =>
        item.group === 'milestone_category' && item.label === normalized,
    );
    if (existing) {
      setNotice(`里程碑分类「${existing.label}」已存在，已为你选中。`);
      return existing;
    }
    return saveFieldOption(
      null,
      {
        id: '',
        group: 'milestone_category',
        label: normalized,
        description:
          '通过标准里程碑编辑器快捷新增，可在字段选项管理中补充适用范围。',
        businessTypeIds: businessTypeId
          ? [businessTypeId]
          : ALL_BUSINESS_TYPE_IDS,
        status: '启用',
        sort:
          fieldOptions.filter((item) => item.group === 'milestone_category')
            .length + 1,
        updatedBy: currentUser?.name ?? '未知账号',
        updatedAt: '',
      },
      '在标准里程碑编辑器中快捷新增里程碑分类',
    );
  }

  function toggleFieldOption(optionId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const option = fieldOptions.find((item) => item.id === optionId);
    if (!option) return;
    const nextStatus: ConfigStatus = option.status === '启用' ? '停用' : '启用';
    setFieldOptions((items) =>
      items.map((item) =>
        item.id === optionId
          ? {
              ...item,
              status: nextStatus,
              updatedBy: currentUser?.name ?? '未知账号',
              updatedAt: formatBeijingTime(),
            }
          : item,
      ),
    );
    recordConfigChange({
      operator: '刘若',
      target: `${fieldOptionGroupLabels[option.group]} · ${option.label}`,
      action: `${nextStatus}字段选项`,
      before: option.status,
      after: nextStatus,
      impact:
        nextStatus === '停用'
          ? '历史记录继续显示，但新的录入不再提供该选项'
          : '恢复出现在对应下拉选择中',
      reason: '调整字段选项的可用状态',
    });
    setNotice(`选项「${option.label}」已${nextStatus}，历史数据保持不变。`);
  }

  function deleteFieldOption(optionId: string) {
    if (!canManageProjectConfig) {
      setNotice('当前账号没有管理项目配置的权限。');
      return;
    }
    const option = fieldOptions.find((item) => item.id === optionId);
    if (!option) return;
    const usedByNodes =
      option.group === 'milestone_category'
        ? standardNodes.filter(
            (node) =>
              node.categoryId === option.id || node.category === option.label,
          ).length
        : option.group === 'acceptance_method'
          ? standardNodes.filter(
              (node) => node.acceptanceMethodId === option.id,
            ).length
          : 0;
    const usedByProjects =
      option.group === 'priority'
        ? projects.filter((project) => project.priorityId === option.id).length
        : 0;
    const usedByProjectMilestones = Object.values(milestonePlans)
      .flat()
      .filter((milestone) =>
        option.group === 'milestone_category'
          ? milestone.category === option.label
          : option.group === 'acceptance_method'
            ? milestone.acceptanceMethod === option.label
            : false,
      ).length;
    const usedByTasks =
      option.group === 'dependency_type'
        ? tasks.filter((task) => task.dependencyTypeId === option.id).length
        : option.group === 'blocker_category'
          ? tasks.filter((task) => task.blockerCategoryId === option.id).length
          : 0;
    const references = [
      usedByNodes ? `${usedByNodes} 个标准里程碑` : '',
      usedByProjectMilestones
        ? `${usedByProjectMilestones} 个项目里程碑快照`
        : '',
      usedByProjects ? `${usedByProjects} 个项目` : '',
      usedByTasks ? `${usedByTasks} 个任务` : '',
    ].filter(Boolean);
    if (references.length) {
      setNotice(
        `${fieldOptionGroupLabels[option.group]}「${option.label}」仍被 ${references.join('、')}引用，不能删除；可以停用。`,
      );
      return;
    }
    setFieldOptions((items) => items.filter((item) => item.id !== optionId));
    recordConfigChange({
      operator: '刘若',
      target: `${fieldOptionGroupLabels[option.group]} · ${option.label}`,
      action: '删除字段选项',
      before: option.status,
      after: '已删除',
      impact: '未被业务数据引用，不影响历史记录',
      reason: '清理未使用的字段选项',
    });
    setNotice(`未被引用的选项「${option.label}」已删除。`);
  }

  function saveStaffMember(
    draft: StaffMember,
    reason: string,
  ): string | undefined {
    if (!canManageAccounts) return '当前账号没有管理人员权限。';
    const original = staff.find((person) => person.id === draft.id);
    const person = {
      ...draft,
      feishuId: draft.feishuId.trim(),
      wecomId: draft.wecomId?.trim() || undefined,
      name: draft.name.trim(),
      department: draft.department.trim(),
      title: draft.title.trim(),
      email: draft.email.trim(),
    };
    if (
      !person.name ||
      !person.department ||
      !person.title ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email) ||
      !reason.trim()
    )
      return '请填写姓名、部门、岗位、有效邮箱和变更原因。';
    if (
      staff.some(
        (item) =>
          item.id !== person.id &&
          ((person.feishuId.trim() &&
            item.feishuId === person.feishuId.trim()) ||
            (person.wecomId?.trim() && item.wecomId === person.wecomId.trim())),
      )
    )
      return '飞书或企业微信账号已经被其他人员绑定。';
    if (!roles.some((role) => role.key === person.role))
      return '请选择有效角色。';
    if (
      staff.some(
        (item) =>
          item.id !== person.id &&
          (item.name === person.name ||
            item.email.toLowerCase() === person.email.toLowerCase()),
      )
    )
      return '姓名或邮箱已存在。';
    if (
      original?.status === '在职' &&
      original.role === 'super_admin' &&
      (person.status !== '在职' || person.role !== 'super_admin') &&
      !staff.some(
        (item) =>
          item.id !== person.id &&
          item.role === 'super_admin' &&
          item.status === '在职',
      )
    )
      return '不能停用或降级最后一个在职超级管理员。';
    if (
      original &&
      person.status !== '在职' &&
      projectAccess.some(
        (item) =>
          item.personId === person.id &&
          item.role === '项目负责人' &&
          !projectAccess.some(
            (other) =>
              other.projectId === item.projectId &&
              other.personId !== person.id &&
              other.role === '项目负责人' &&
              staff.some(
                (member) =>
                  member.id === other.personId && member.status === '在职',
              ),
          ),
      )
    )
      return '该人员是项目的最后一位在职负责人，请先移交项目授权。';
    setStaff((items) =>
      original
        ? items.map((item) => (item.id === person.id ? person : item))
        : [...items, person],
    );
    if (original && original.name !== person.name) {
      const rename = (name: string) =>
        name === original.name ? person.name : name;
      setProjects((items) =>
        items.map((project) => ({
          ...project,
          manager: rename(project.manager),
        })),
      );
      setTasks((items) =>
        items.map((task) => ({
          ...task,
          owner: rename(task.owner),
          collaborators: task.collaborators?.map(rename),
        })),
      );
      setMilestonePlans((plans) =>
        Object.fromEntries(
          Object.entries(plans).map(([id, milestones]) => [
            id,
            milestones.map((milestone) => ({
              ...milestone,
              owner: rename(milestone.owner),
              approver: milestone.approver
                ? rename(milestone.approver)
                : undefined,
            })),
          ]),
        ),
      );
      setReceivablePlans((items) =>
        items.map((plan) => ({ ...plan, owner: rename(plan.owner) })),
      );
      setQualityChecks((items) =>
        items.map((check) => ({ ...check, owner: rename(check.owner) })),
      );
    }
    recordPermissionChange({
      operator: currentUser?.name ?? '未知账号',
      target: person.name,
      action: original ? '编辑人员' : '新增人员',
      before: original ? JSON.stringify(original) : '无',
      after: JSON.stringify(person),
      scope: '人员目录',
      source: '人员与权限',
      reason: reason.trim(),
    });
    setNotice(`已保存人员「${person.name}」。`);
  }

  function updateStaffRole(
    personId: string,
    nextRole: SystemRoleKey,
    reason: string,
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const person = staff.find((item) => item.id === personId);
    const previousRole = roles.find((item) => item.key === person?.role);
    const nextRoleInfo = roles.find((item) => item.key === nextRole);
    if (!person || !nextRoleInfo || person.role === nextRole) return;
    if (
      person.role === 'super_admin' &&
      nextRole !== 'super_admin' &&
      staff.filter(
        (item) => item.role === 'super_admin' && item.status === '在职',
      ).length <= 1
    ) {
      setNotice('必须保留一名在职超级管理员。');
      return;
    }
    setStaff((items) =>
      items.map((item) =>
        item.id === personId ? { ...item, role: nextRole } : item,
      ),
    );
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: person.name,
      action: '调整系统角色',
      before: previousRole?.label ?? person.role,
      after: nextRoleInfo.label,
      scope: '系统角色',
      source: '人员与权限',
      reason,
    });
    setNotice(
      `「${person.name}」的系统角色已立即生效为「${nextRoleInfo.label}」，本次变化已记录。`,
    );
  }

  function updateRoleTemplate(
    roleKey: SystemRoleKey,
    permissions: PermissionKey[],
    reason: string,
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const role = roles.find((item) => item.key === roleKey);
    if (!role || role.locked) {
      setNotice('超级管理员是安全保底角色，Demo 中不允许修改。');
      return;
    }
    const normalizedPermissions = expandPermissionDependencies(permissions);
    const previous =
      role.permissions.map((key) => permissionLabels[key]).join('、') ||
      '仅基础查看';
    const next =
      normalizedPermissions.map((key) => permissionLabels[key]).join('、') ||
      '仅基础查看';
    if (previous === next) return;
    setRoles((items) =>
      items.map((item) =>
        item.key === roleKey
          ? { ...item, permissions: normalizedPermissions }
          : item,
      ),
    );
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: role.label,
      action: '修改角色模板',
      before: previous,
      after: next,
      scope: role.scope,
      source: '人员与权限',
      reason,
    });
    setNotice(
      `角色「${role.label}」的权限模板已更新，关联人员将立即按新模板生效。`,
    );
  }

  function createRoleTemplate(
    role: Pick<RoleTemplate, 'label' | 'description' | 'scope' | 'permissions'>,
    reason: string,
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const label = role.label.trim();
    if (
      !label ||
      roles.some(
        (item) =>
          item.label.trim().toLocaleLowerCase() === label.toLocaleLowerCase(),
      )
    ) {
      setNotice(!label ? '角色名称不能为空。' : `角色「${label}」已存在。`);
      return;
    }
    const createdRole: RoleTemplate = {
      key: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      description: role.description.trim(),
      scope: role.scope.trim(),
      permissions: expandPermissionDependencies(role.permissions),
    };
    setRoles((items) => [...items, createdRole]);
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: createdRole.label,
      action: '新增角色',
      before: '不存在',
      after:
        createdRole.permissions
          .map((key) => permissionLabels[key])
          .join('、') || '仅基础查看',
      scope: createdRole.scope,
      source: '人员与权限',
      reason,
    });
    setNotice(`角色「${createdRole.label}」已新增，可在人员列表中分配使用。`);
  }

  function deleteRoleTemplate(roleKey: SystemRoleKey, reason: string) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const role = roles.find((item) => item.key === roleKey);
    if (!role) return;
    if (isBuiltInSystemRole(roleKey)) {
      setNotice('系统内置角色用于保证基础权限结构，不允许删除。');
      return;
    }
    const assignedPeople = staff.filter((person) => person.role === roleKey);
    if (assignedPeople.length > 0) {
      setNotice(
        `角色「${role.label}」仍有 ${assignedPeople.length} 人使用，请先调整人员角色。`,
      );
      return;
    }
    setRoles((items) => items.filter((item) => item.key !== roleKey));
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: role.label,
      action: '删除角色',
      before:
        role.permissions.map((key) => permissionLabels[key]).join('、') ||
        '仅基础查看',
      after: '已删除',
      scope: role.scope,
      source: '人员与权限',
      reason,
    });
    setNotice(`自定义角色「${role.label}」已删除，本次变化已记录。`);
  }

  function updatePermissionOverride(
    personId: string,
    grants: PermissionKey[],
    revokes: PermissionKey[],
    reason: string,
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const person = staff.find((item) => item.id === personId);
    if (!person) return;
    if (person.role === 'super_admin') {
      setNotice('超级管理员是安全保底角色，不接受个人例外权限。');
      return;
    }
    const revokeSet = new Set(revokes);
    if (revokeSet.has('view_project_config'))
      revokeSet.add('manage_project_config');
    if (revokeSet.has('view_project_finance')) {
      revokeSet.add('manage_receivable_plan');
      revokeSet.add('record_payment');
      revokeSet.add('reverse_payment');
    }
    const normalizedGrants = expandPermissionDependencies(grants).filter(
      (permission) => !revokeSet.has(permission),
    );
    const normalizedRevokes = [...revokeSet].filter(
      (permission) => !normalizedGrants.includes(permission),
    );
    const previous = permissionOverrides.find(
      (item) => item.personId === personId,
    );
    const describe = (
      grantList: PermissionKey[],
      revokeList: PermissionKey[],
    ) =>
      [
        grantList.length
          ? `额外允许：${grantList.map((key) => permissionLabels[key]).join('、')}`
          : '',
        revokeList.length
          ? `明确禁止：${revokeList.map((key) => permissionLabels[key]).join('、')}`
          : '',
      ]
        .filter(Boolean)
        .join('；') || '无个人例外，完全继承角色模板';
    const before = describe(previous?.grants ?? [], previous?.revokes ?? []);
    const after = describe(normalizedGrants, normalizedRevokes);
    if (before === after) {
      setNotice(`「${person.name}」的个人例外权限没有变化。`);
      return;
    }
    setPermissionOverrides((items) => {
      const remaining = items.filter((item) => item.personId !== personId);
      if (!normalizedGrants.length && !normalizedRevokes.length)
        return remaining;
      return [
        ...remaining,
        {
          personId,
          grants: normalizedGrants,
          revokes: normalizedRevokes,
          updatedBy: currentUser?.name ?? '系统管理员',
          updatedAt: formatBeijingTime(),
        },
      ];
    });
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: person.name,
      action: '调整个人例外权限',
      before,
      after,
      scope: '模块与操作权限',
      source: '人员与权限',
      reason,
      objectId: person.id,
    });
    setNotice(
      `「${person.name}」的个人例外权限已立即生效，并已写入权限变更记录。`,
    );
  }

  function switchDemoUser(personId: string) {
    const nextUser = staff.find(
      (person) => person.id === personId && person.status === '在职',
    );
    if (!nextUser) return;
    const nextPermissions = effectivePermissionsFor(
      nextUser,
      roles,
      permissionOverrides,
    );
    const nextProjects = nextPermissions.includes('view_all_projects')
      ? projects
      : projects.filter((project) =>
          projectAccess.some(
            (access) =>
              access.projectId === project.id &&
              access.personId === nextUser.id,
          ),
        );
    setCurrentUserId(nextUser.id);
    setView('portfolio');
    setProjectStartTab('gantt');
    setSelectedProject(nextProjects[0]?.id ?? '');
    setSearch('');
    setNewProjectOpen(false);
    setAiOpen(false);
    setNotice(
      `权限演示已切换为「${nextUser.name}」；当前可查看 ${nextProjects.length} 个项目。`,
    );
  }

  function updateProjectMember(
    projectId: string,
    personId: string,
    nextRole: ProjectAccessRole | null,
    reason: string,
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const project = projects.find((item) => item.id === projectId);
    const person = staff.find((item) => item.id === personId);
    const current = projectAccess.find(
      (item) => item.projectId === projectId && item.personId === personId,
    );
    if (!project || !person || current?.role === nextRole) return;
    if (
      nextRole !== '项目负责人' &&
      current?.role === '项目负责人' &&
      projectAccess.filter(
        (item) => item.projectId === projectId && item.role === '项目负责人',
      ).length === 1
    ) {
      setNotice('每个项目至少需要保留一名项目负责人，请先指定新的负责人。');
      return;
    }
    setProjectAccess((items) => {
      const remaining = items.filter(
        (item) => !(item.projectId === projectId && item.personId === personId),
      );
      return nextRole
        ? [...remaining, { projectId, personId, role: nextRole }]
        : remaining;
    });
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: `${projectDisplayName(project)} · ${person.name}`,
      action: current
        ? nextRole
          ? '调整项目角色'
          : '移除项目成员'
        : '添加项目成员',
      before: current?.role ?? '未授权',
      after: nextRole ?? '已移除',
      scope: project.id,
      source: '人员与权限',
      reason,
    });
    setNotice(
      nextRole
        ? `「${person.name}」在「${projectDisplayName(project)}」的${nextRole}权限已立即生效。`
        : `「${person.name}」在「${projectDisplayName(project)}」的访问权限已立即移除。`,
    );
  }

  function updateWecomBinding(
    personId: string,
    action: 'bind' | 'toggle-login' | 'unbind',
  ) {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    const person = staff.find((item) => item.id === personId);
    if (!person) return;
    if (action === 'toggle-login' && !person.wecomId) {
      setNotice('请先完成企业微信账号绑定。');
      return;
    }
    const before = person.wecomId
      ? `已绑定${person.optionalWecomLogin ? ' · 可登录' : ' · 仅通知'}`
      : '未绑定';
    const nextPerson: StaffMember =
      action === 'bind'
        ? {
            ...person,
            wecomId: `wecom_${person.id.slice(-3)}`,
            optionalWecomLogin: false,
          }
        : action === 'unbind'
          ? { ...person, wecomId: undefined, optionalWecomLogin: false }
          : { ...person, optionalWecomLogin: !person.optionalWecomLogin };
    const after = nextPerson.wecomId
      ? `已绑定${nextPerson.optionalWecomLogin ? ' · 可登录' : ' · 仅通知'}`
      : '未绑定';
    setStaff((items) =>
      items.map((item) => (item.id === personId ? nextPerson : item)),
    );
    recordPermissionChange({
      operator: currentUser?.name ?? '系统管理员',
      target: person.name,
      action:
        action === 'bind'
          ? '绑定企业微信'
          : action === 'unbind'
            ? '解除企业微信绑定'
            : '调整可选登录',
      before,
      after,
      scope: '登录方式',
      source: '账号绑定',
      reason:
        action === 'toggle-login'
          ? '调整企业微信是否可作为备用登录入口'
          : '维护同一员工的跨平台身份映射',
    });
    setNotice(
      `「${person.name}」的企业微信账号状态已立即生效为“${after}”，本次变化已记录。`,
    );
  }

  function syncPeopleFromFeishu() {
    if (!canManageAccounts) {
      setNotice('当前账号没有管理人员与权限的权限。');
      return;
    }
    if (syncingPeople) return;
    setSyncingPeople(true);
    window.setTimeout(() => {
      const syncedAt = formatBeijingTime();
      setStaff((items) =>
        items.map((item) => ({ ...item, lastSync: syncedAt })),
      );
      recordPermissionChange({
        operator: '飞书同步服务',
        target: `${staff.length} 名员工`,
        action: '同步员工资料',
        before: '上次同步 09/11 09:32',
        after: `同步完成 ${syncedAt}`,
        scope: '人员资料',
        source: '飞书同步',
        reason: '管理员手动触发通讯录增量同步',
      });
      setSyncingPeople(false);
      setNotice(
        `模拟同步完成：更新 ${staff.length} 名演示人员的同步时间，未调用飞书接口。`,
      );
    }, 700);
  }

  return (
    <SidebarProvider>
      {storageError && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-[100] rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 shadow-lg"
        >
          {storageError}
          <Button
            variant="outline"
            className="ml-3"
            onClick={() => {
              const state = {
                automationRuns,
                projects,
                tasks,
                milestonePlans,
                changeLogs,
                receivablePlans,
                paymentRecords,
                projectDocuments,
                qualityChecks,
                staff,
                roles,
                projectAccess,
                permissionOverrides,
                permissionAudits,
                currentUserId,
                projectTemplates,
                standardNodes,
                businessTypes,
                fieldOptions,
                configAudits,
                documentStorageBackend,
              };
              let raw = JSON.stringify(state);
              if (storageReadFailed.current) {
                try {
                  raw = localStorage.getItem(STATE_KEY) ?? raw;
                } catch {
                  setNotice('无法访问原存储，仅导出当前可读取的数据。');
                }
              }
              downloadText(
                `项目数据备份-${TODAY}.json`,
                raw ?? JSON.stringify(state),
                'application/json',
              );
            }}
          >
            导出数据备份
          </Button>
        </div>
      )}
      <Sidebar
        collapsible="icon"
        className="border-r-0 bg-[#0d1c37] text-white"
      >
        <SidebarHeader className="px-4 pb-4 pt-5">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white shadow-[0_8px_24px_rgb(37_99_235/35%)]">
              <Target className="size-5" />
              <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-[#0d1c37] bg-emerald-400" />
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <div className="truncate text-sm font-semibold tracking-wide">
                出海项目中枢
              </div>
              <div className="mt-0.5 text-[11px] text-blue-200/65">
                DELIVERY COMMAND
              </div>
            </div>
          </div>
        </SidebarHeader>
        <SidebarSeparator className="bg-white/10" />
        <SidebarContent>
          <SidebarGroup className="px-3 py-5">
            <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-[0.12em] text-blue-200/45">
              工作空间
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const badge =
                    item.key === 'tasks'
                      ? String(visiblePersonalTasks.length)
                      : item.badge;
                  return (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton
                        tooltip={item.label}
                        isActive={view === item.key}
                        onClick={() => {
                          setView(item.key);
                          setSearch('');
                        }}
                        className="h-10 rounded-xl px-3 text-blue-100/70 hover:bg-white/8 hover:text-white data-active:bg-blue-500 data-active:text-white"
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                      {badge && badge !== '0' && (
                        <SidebarMenuBadge className="right-2 top-2.5 bg-white/8 text-blue-100/70">
                          {badge}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {canViewProjectConfig && (
            <SidebarGroup className="px-3 pb-4">
              <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-[0.12em] text-blue-200/45">
                项目配置
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {configNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton
                          tooltip={item.label}
                          isActive={view === item.key}
                          onClick={() => {
                            setView(item.key);
                            setSearch('');
                          }}
                          className="h-10 rounded-xl px-3 text-blue-100/70 hover:bg-white/8 hover:text-white data-active:bg-violet-500 data-active:text-white"
                        >
                          <Icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                        {item.badge && (
                          <SidebarMenuBadge className="right-2 top-2.5 bg-violet-400/15 text-violet-200">
                            {item.badge}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
          {canManageAccounts && (
            <SidebarGroup className="px-3 pb-4">
              <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-[0.12em] text-blue-200/45">
                人员与权限
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {accessNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton
                          tooltip={item.label}
                          isActive={view === item.key}
                          onClick={() => {
                            setView(item.key);
                            setSearch('');
                          }}
                          className="h-10 rounded-xl px-3 text-blue-100/70 hover:bg-white/8 hover:text-white data-active:bg-cyan-500 data-active:text-white"
                        >
                          <Icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                        {item.badge && (
                          <SidebarMenuBadge className="right-2 top-2.5 bg-cyan-400/15 text-cyan-200">
                            {item.badge}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
          {canManageAutomation && (
            <SidebarGroup className="mt-auto px-3 pb-4">
              <div className="rounded-2xl border border-white/8 bg-white/5 p-3 group-data-[collapsible=icon]:hidden">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <Zap className="size-3.5" /> 自动化演示（未接消息服务）
                </div>
                <p className="mt-2 text-[11px] leading-5 text-blue-100/45">
                  下次任务：周五 16:00
                  <br />
                  预计提醒 3 人
                </p>
              </div>
            </SidebarGroup>
          )}
        </SidebarContent>
        <SidebarFooter className="border-t border-white/8 px-3 py-3">
          <div className="flex items-center gap-3 overflow-hidden rounded-xl px-2 py-1.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-cyan-400 text-xs font-bold text-white">
              {currentUser?.name.slice(0, 1) ?? '管'}
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <div className="truncate text-xs font-semibold text-white">
                {currentUser?.name ?? '系统管理员'}
              </div>
              <div className="text-[11px] text-blue-100/45">
                {currentUserRole?.label ?? '系统管理员'}
                {permissionOverrides.some(
                  (override) => override.personId === currentUser?.id,
                )
                  ? ' · 有个人例外'
                  : ''}
              </div>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-[#f5f7fb]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7">
          <SidebarTrigger className="text-slate-500" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-950">
              {titleMap[view].title}
            </h1>
            <p className="hidden truncate text-xs text-slate-400 sm:block">
              {titleMap[view].subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 p-1.5 sm:px-2">
            <span className="hidden whitespace-nowrap px-1 text-[11px] font-semibold text-violet-700 lg:inline">
              权限演示
            </span>
            <Select
              value={currentUser?.id ?? ''}
              onValueChange={(value) => value && switchDemoUser(String(value))}
            >
              <SelectTrigger
                className="h-8 w-11 border-violet-200 bg-white px-2 text-xs shadow-none sm:w-[210px] sm:px-3"
                aria-label="切换权限演示账号"
              >
                <SelectValue>
                  <span className="sm:hidden">
                    {currentUser?.name.slice(0, 1)}
                  </span>
                  <span className="hidden sm:inline">
                    {currentUser?.name} · {currentUserRole?.label}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {staff
                  .filter((person) => person.status === '在职')
                  .map((person) => (
                    <SelectItem key={person.id} value={person.id}>
                      {person.name} ·{' '}
                      {roles.find((role) => role.key === person.role)?.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          {view === 'people' && canManageAccounts && (
            <div className="relative hidden lg:block">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索姓名、部门或职位"
                className="h-10 w-64 rounded-xl border-slate-200 bg-slate-50 pl-9 shadow-none"
                aria-label="搜索人员"
              />
            </div>
          )}
          {!isAdminView && (canEditProjectContent || canCreateProject) && (
            <Button
              variant="outline"
              size="lg"
              className="hidden h-10 rounded-xl border-slate-200 bg-white sm:flex"
              onClick={() => {
                setAiParsed(false);
                setAiOpen(true);
              }}
            >
              <Sparkles className="text-violet-600" /> AI 录入
            </Button>
          )}
          {!isAdminView && canCreateProject && (
            <Button
              size="lg"
              className="h-10 rounded-xl bg-blue-600 px-3.5 text-white shadow-[0_8px_20px_rgb(37_99_235/20%)] hover:bg-blue-700"
              onClick={() => setNewProjectOpen(true)}
            >
              <Plus /> <span className="hidden sm:inline">新建项目</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-lg"
            className="relative rounded-xl text-slate-500"
          >
            <Bell />
            <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-white bg-rose-500" />
            <span className="sr-only">通知</span>
          </Button>
        </header>

        {notice && (
          <output
            className="mx-4 mt-4 flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 sm:mx-7"
            aria-live="polite"
          >
            <CheckCircle2 className="size-4 shrink-0" />
            <span className="flex-1">{notice}</span>
            <button
              onClick={() => setNotice('')}
              className="rounded-md p-1 hover:bg-blue-100"
              aria-label="关闭提示"
            >
              <X className="size-4" />
            </button>
          </output>
        )}

        <div className="p-4 sm:p-7">
          <ActivePermissionSummary
            user={currentUser}
            role={currentUserRole}
            permissions={effectivePermissions}
            override={permissionOverrides.find(
              (item) => item.personId === currentUser?.id,
            )}
            accessibleProjectCount={accessibleProjects.length}
            totalProjectCount={projects.length}
          />
          {isAccessView && <PermissionPolicyBanner />}
          {isConfigView && (
            <ConfigFlowBanner
              canManage={canManageProjectConfig}
              roleLabel={currentUserRole?.label ?? '当前角色'}
            />
          )}
          {view === 'portfolio' && (
            <>
              <PortfolioScopeFilters
                projects={accessibleProjects}
                filteredCount={filteredProjects.length}
                businessTypes={businessTypes}
                natureFilter={natureFilter}
                setNatureFilter={setNatureFilter}
                businessTypeFilter={businessTypeFilter}
                setBusinessTypeFilter={setBusinessTypeFilter}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                managerFilter={managerFilter}
                setManagerFilter={setManagerFilter}
                healthFilter={healthFilter}
                setHealthFilter={setHealthFilter}
                search={search}
                setSearch={setSearch}
                onReset={() => {
                  setNatureFilter('全部项目');
                  setBusinessTypeFilter('全部业务');
                  setStatusFilter('全部状态');
                  setManagerFilter('全部负责人');
                  setHealthFilter('全部');
                  setSearch('');
                }}
              />
              <PortfolioView
                key={currentUser?.id}
                projects={filteredProjects}
                milestonePlans={milestonePlans}
                receivablePlans={receivablePlans}
                paymentRecords={paymentRecords}
                canViewFinance={canViewProjectFinance}
                canCreateProject={canCreateProject}
                healthFilter={healthFilter}
                setHealthFilter={setHealthFilter}
                chooseProject={chooseProject}
                setNewProjectOpen={setNewProjectOpen}
                onBusinessTypeFilter={setBusinessTypeFilter}
              />
            </>
          )}
          {view === 'documents' && (
            <DocumentCenterView
              documents={visibleProjectDocuments}
              projects={accessibleProjects}
              tasks={tasks}
              milestonePlans={milestonePlans}
              storageBackend={documentStorageBackend}
              onStorageBackendChange={(backend) => {
                if (
                  !canManageProjectConfig ||
                  backend === documentStorageBackend
                )
                  return;
                recordConfigChange({
                  operator: currentUser?.name ?? '未知账号',
                  target: '文件存储策略',
                  action: '切换存储策略',
                  before: documentStorageBackend,
                  after: backend,
                  impact:
                    '影响后续文件的存储策略标记；当前文件仍保存在此浏览器',
                  reason: '配置管理员调整存储策略',
                });
                setDocumentStorageBackend(backend);
              }}
              currentUserName={currentUser?.name ?? '当前账号'}
              canViewRestricted={Boolean(
                currentUser &&
                ['super_admin', 'pmo', 'management'].includes(currentUser.role),
              )}
              canManage={canEditProjectContent}
              canConfigureStorage={canManageProjectConfig}
              onTransfer={transferOpportunityDocuments}
              onSaveDocument={saveProjectDocument}
              onOpenProject={(projectId) => {
                setSelectedProject(projectId);
                setProjectStartTab('documents');
                setView('project');
              }}
            />
          )}
          {view === 'project' && accessibleProjects.length > 0 && (
            <ProjectView
              key={currentProject.id}
              project={currentProject}
              initialTab={projectStartTab}
              projects={accessibleProjects}
              selectedProject={selectedProject}
              onSelectProject={(projectId) => {
                setSelectedProject(projectId);
                const nextProject = projects.find(
                  (item) => item.id === projectId,
                );
                if (nextProject)
                  setNotice(`已切换至「${projectDisplayName(nextProject)}」。`);
              }}
              tasks={tasks}
              milestones={
                milestonePlans[currentProject.id] ??
                getProjectWorkspace(currentProject).milestones
              }
              changeLogs={changeLogs}
              receivablePlans={receivablePlans.filter(
                (plan) => plan.projectId === currentProject.id,
              )}
              paymentRecords={paymentRecords.filter(
                (payment) => payment.projectId === currentProject.id,
              )}
              documents={visibleProjectDocuments.filter(
                (document) => document.projectId === currentProject.id,
              )}
              qualityChecks={qualityChecks.filter(
                (check) => check.projectId === currentProject.id,
              )}
              canViewFinance={canViewProjectFinance}
              canManageReceivablePlan={canManageReceivablePlan}
              canRecordPayment={canRecordPayment}
              canReversePayment={canReversePayment}
              canManageProject={canManageProject(currentProject.id)}
              canSubmitValidation={Boolean(
                canManageProject(currentProject.id) ||
                (canEditProjectContent &&
                  currentProjectAccess?.role === '执行人'),
              )}
              canContributeDocuments={
                canEditProjectContent && canAccessProject(currentProject.id)
              }
              canViewRestrictedDocuments={Boolean(
                currentUser &&
                ['super_admin', 'pmo', 'management'].includes(currentUser.role),
              )}
              currentUserName={currentUser?.name ?? '当前账号'}
              storageBackend={documentStorageBackend}
              canUpdateTask={canUpdateTask}
              projectAccessRole={currentProjectAccess?.role}
              updateTaskStatus={updateTaskStatus}
              onSaveMilestone={(originalName, milestone, reason) =>
                saveMilestone(
                  currentProject.id,
                  originalName,
                  milestone,
                  reason,
                )
              }
              onCompleteMilestone={(milestoneName) =>
                completeMilestone(currentProject.id, milestoneName)
              }
              onDeleteMilestone={(milestoneName) =>
                deleteMilestone(currentProject.id, milestoneName)
              }
              onSaveTask={(originalId, task, reason) =>
                saveTask(currentProject.id, originalId, task, reason)
              }
              onDeleteTask={(taskId) => deleteTask(currentProject.id, taskId)}
              onSaveDocument={(originalId, document, reason) =>
                saveProjectDocument(
                  currentProject.id,
                  originalId,
                  document,
                  reason,
                )
              }
              onArchiveDocument={(documentId) =>
                archiveProjectDocument(currentProject.id, documentId)
              }
              onSaveQualityCheck={(checkId, submission) =>
                saveManualQualityCheck(currentProject.id, checkId, submission)
              }
              onReviewQualityCheck={(checkId, reviewStatus) =>
                reviewQualityCheck(currentProject.id, checkId, reviewStatus)
              }
              onCreateValidationRemediation={(checkId) =>
                createValidationRemediationTask(currentProject.id, checkId)
              }
              onSaveReceivablePlan={(originalId, plan, reason) =>
                saveReceivablePlan(currentProject.id, originalId, plan, reason)
              }
              onDeleteReceivablePlan={(planId) =>
                deleteReceivablePlan(currentProject.id, planId)
              }
              onRecordPayment={(payment) =>
                recordPayment(currentProject.id, payment)
              }
              onReversePayment={(paymentId, reason) =>
                reversePayment(currentProject.id, paymentId, reason)
              }
              onUpdateContractAmount={(amount, reason) =>
                updateContractAmount(currentProject.id, amount, reason)
              }
              standardNodes={currentProjectStandardNodes}
              onSaveProject={(project, reason) =>
                saveProjectProfile(currentProject.id, project, reason)
              }
              businessTypes={businessTypes}
              fieldOptions={fieldOptions}
              staff={staff}
            />
          )}
          {view === 'project' && accessibleProjects.length === 0 && (
            <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
              <KeyRound className="mx-auto size-9 text-slate-300" />
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                当前账号尚未获得项目授权
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                请由权限管理员在“项目授权”中加入项目，授权后会立即出现在总览和工作台。
              </p>
            </div>
          )}
          {view === 'tasks' && (
            <TasksView
              tasks={visiblePersonalTasks}
              fieldOptions={fieldOptions}
              updateTaskStatus={updateTaskStatus}
              canUpdateTask={canUpdateTask}
              currentUserName={currentUser?.name ?? '当前账号'}
              onOpenDocuments={(task) => {
                const project = projects.find((item) =>
                  task.projectId
                    ? item.id === task.projectId
                    : item.client === task.project,
                );
                if (!project) return;
                chooseProject(project, 'documents');
                setNotice(
                  `请在项目资料中新增资料，并将关联位置设为任务「${task.id} · ${task.title}」。`,
                );
              }}
            />
          )}
          {view === 'resources' && canViewResources && canViewResources && (
            <ResourcesView />
          )}
          {view === 'automation' &&
            canManageAutomation &&
            canManageAutomation && (
              <>
                <AutomationConsole
                  tasks={visiblePersonalTasks}
                  projectCount={accessibleProjects.length}
                  today={TODAY}
                  financeText={
                    canViewProjectFinance
                      ? PROJECT_CURRENCIES.map((currency) => {
                          const summaries = accessibleProjects
                            .filter(
                              (project) =>
                                projectNature(project) === '客户项目' &&
                                project.currency === currency,
                            )
                            .map((project) =>
                              financeSummary(
                                project,
                                receivablePlans,
                                paymentRecords,
                              ),
                            );
                          return `${currency} 已收 ${addMoney(...summaries.map((item) => item.collected))}，待收 ${addMoney(...summaries.map((item) => item.outstanding))}`;
                        }).join('；')
                      : '当前账号无财务权限'
                  }
                  runs={automationRuns.filter(
                    (run) =>
                      run.ownerId === currentUserId &&
                      (!(run.requiresFinance ?? run.kind === '周报') ||
                        canViewProjectFinance),
                  )}
                  onRun={(run) => {
                    if (canManageAutomation)
                      setAutomationRuns((items) => [
                        {
                          ...run,
                          ownerId: currentUserId,
                          requiresFinance:
                            run.kind === '周报' && canViewProjectFinance,
                        },
                        ...items,
                      ]);
                  }}
                />
                <AutomationView
                  delayMode={delayMode}
                  setDelayMode={setDelayMode}
                  onAction={(message) => setNotice(message)}
                  onDelay={delayTask}
                  onCheckIn={confirmProgressCheckIn}
                  updateTaskStatus={updateTaskStatus}
                />
              </>
            )}
          {view === 'business-types' && (
            <BusinessTypesView
              businessTypes={businessTypes}
              templates={projectTemplates}
              projects={projects}
              fieldOptions={fieldOptions}
              canManage={canManageProjectConfig}
              onSave={saveBusinessType}
              onToggle={toggleBusinessType}
              onDelete={deleteBusinessType}
            />
          )}
          {view === 'templates' && (
            <ProjectTemplatesView
              templates={projectTemplates}
              standardNodes={standardNodes}
              projects={projects}
              businessTypes={businessTypes}
              milestoneCategories={fieldOptions.filter(
                (item) => item.group === 'milestone_category',
              )}
              canManage={canManageProjectConfig}
              onSave={saveProjectTemplate}
              onQuickAddBusinessType={quickAddBusinessType}
              onCopy={copyProjectTemplate}
              onToggle={toggleProjectTemplate}
              onDelete={deleteProjectTemplate}
            />
          )}
          {view === 'standard-nodes' && (
            <StandardMilestonesViewV2
              nodes={standardNodes}
              templates={projectTemplates}
              businessTypes={businessTypes}
              milestoneCategories={fieldOptions.filter(
                (item) => item.group === 'milestone_category',
              )}
              acceptanceMethods={fieldOptions.filter(
                (item) => item.group === 'acceptance_method',
              )}
              canManage={canManageProjectConfig}
              onSave={saveStandardNode}
              onQuickAddCategory={quickAddMilestoneCategory}
              onToggle={toggleStandardNode}
              onDelete={deleteStandardNode}
            />
          )}
          {view === 'field-options' && (
            <FieldOptionsView
              options={fieldOptions}
              businessTypes={businessTypes}
              standardNodes={standardNodes}
              milestonePlans={milestonePlans}
              projects={projects}
              tasks={tasks}
              canManage={canManageProjectConfig}
              onSave={saveFieldOption}
              onToggle={toggleFieldOption}
              onDelete={deleteFieldOption}
            />
          )}
          {view === 'config-audit' && (
            <ConfigAuditViewV2
              audits={configAudits}
              onExport={(rows) => {
                exportRecords(`配置审计-${TODAY}.csv`, rows);
                setNotice(`已导出 ${rows.length} 条配置变更记录。`);
              }}
            />
          )}
          {view === 'people' && canManageAccounts && (
            <>
              <StaffEditor
                staff={staff}
                roles={roles}
                onSave={saveStaffMember}
              />
              <PeopleView
                staff={staff}
                roles={roles}
                projectAccess={projectAccess}
                permissionOverrides={permissionOverrides}
                query={search}
                setQuery={setSearch}
                syncing={syncingPeople}
                onSync={syncPeopleFromFeishu}
                onUpdateRole={updateStaffRole}
                onUpdateOverride={updatePermissionOverride}
              />
            </>
          )}
          {view === 'roles' && canManageAccounts && (
            <RolesView
              roles={roles}
              staff={staff}
              onSave={updateRoleTemplate}
              onCreate={createRoleTemplate}
              onDelete={deleteRoleTemplate}
            />
          )}
          {view === 'project-access' && canManageAccounts && (
            <ProjectAccessView
              projects={projects}
              staff={staff}
              access={projectAccess}
              onChange={updateProjectMember}
            />
          )}
          {view === 'bindings' && canManageAccounts && (
            <BindingsView staff={staff} onChange={updateWecomBinding} />
          )}
          {view === 'permission-audit' && canManageAccounts && (
            <PermissionAuditView
              audits={permissionAudits}
              onExport={(rows) => {
                exportRecords(`权限审计-${TODAY}.csv`, rows);
                setNotice(`已导出 ${rows.length} 条权限变更记录。`);
              }}
            />
          )}
        </div>
      </SidebarInset>

      <Dialog
        open={canCreateProject && newProjectOpen}
        onOpenChange={setNewProjectOpen}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-4xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle className="text-xl font-semibold">
              新建项目
            </DialogTitle>
            <DialogDescription>
              一次完成项目主档录入；客户项目与内部项目使用不同的专属字段。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label>项目属性</Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                {PROJECT_NATURES.map((nature) => (
                  <button
                    key={nature}
                    type="button"
                    onClick={() => {
                      const nextTemplate = projectTemplates.find(
                        (template) =>
                          isTemplateAvailable(template) &&
                          (
                            template.applicableNatures ?? PROJECT_NATURES
                          ).includes(nature) &&
                          (template.businessTypeId ??
                            businessTypes.find(
                              (item) => item.name === template.projectType,
                            )?.id) === draft.businessTypeId,
                      );
                      setDraft({
                        ...draft,
                        nature,
                        template: nextTemplate?.id ?? '',
                      });
                    }}
                    className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${draft.nature === nature ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {nature}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400">
                项目属性是稳定统计维度，不支持快捷新增。
              </p>
            </div>
            <div className="space-y-2">
              <Label>主业务类型</Label>
              <Select
                value={draft.businessTypeId}
                onValueChange={(value) => {
                  if (!value) return;
                  const businessTypeId = String(value);
                  const nextTemplate = projectTemplates.find(
                    (template) =>
                      isTemplateAvailable(template) &&
                      (template.applicableNatures ?? PROJECT_NATURES).includes(
                        draft.nature,
                      ) &&
                      (template.businessTypeId ??
                        businessTypes.find(
                          (item) => item.name === template.projectType,
                        )?.id) === businessTypeId,
                  );
                  setDraft({
                    ...draft,
                    businessTypeId,
                    template: nextTemplate?.id ?? '',
                  });
                }}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {businessTypes.find(
                      (item) => item.id === draft.businessTypeId,
                    )?.name ?? '请选择业务类型'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {businessTypes
                    .filter((item) => item.status === '启用')
                    .sort((a, b) => a.sort - b.sort)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {draft.nature === '客户项目' && (
              <div className="space-y-2">
                <Label htmlFor="client">客户名称</Label>
                <Input
                  id="client"
                  value={draft.client}
                  onChange={(event) =>
                    setDraft({ ...draft, client: event.target.value })
                  }
                  placeholder="例如：远峰机械"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="project-name">项目名称</Label>
              <Input
                id="project-name"
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                placeholder="例如：欧洲市场 0—1"
              />
            </div>
            <div className="space-y-2">
              <Label>项目模板</Label>
              <Select
                value={selectedCreateTemplate?.id ?? ''}
                onValueChange={(value) =>
                  value && setDraft({ ...draft, template: String(value) })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {selectedCreateTemplate
                      ? `${selectedCreateTemplate.name} · v${selectedCreateTemplate.version}`
                      : '请选择模板'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {projectTemplates
                    .filter(isTemplateCompatibleWithDraft)
                    .map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name} · v{template.version}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-400">
                仅显示同时匹配当前项目属性和主业务类型的启用模板。
              </p>
            </div>
            <div className="space-y-2">
              <Label>项目负责人</Label>
              <Select
                value={draft.manager}
                onValueChange={(value) => {
                  if (!value) return;
                  const manager = String(value);
                  const person = staff.find((item) => item.name === manager);
                  setDraft({
                    ...draft,
                    manager,
                    department: person?.department ?? draft.department,
                  });
                }}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>{draft.manager}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {staff
                    .filter((person) => person.status === '在职')
                    .map((person) => (
                      <SelectItem key={person.id} value={person.name}>
                        {person.name} · {person.department}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-department">所属部门</Label>
              <Input
                id="project-department"
                value={draft.department}
                onChange={(event) =>
                  setDraft({ ...draft, department: event.target.value })
                }
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>项目成员（可选）</Label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 p-3">
                {staff
                  .filter((person) => person.status === '在职')
                  .map((person) => {
                    const checked = draft.memberIds.includes(person.id);
                    return (
                      <button
                        type="button"
                        key={person.id}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            memberIds: checked
                              ? draft.memberIds.filter((id) => id !== person.id)
                              : [...draft.memberIds, person.id],
                          })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${checked ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}
                      >
                        {checked ? '✓ ' : ''}
                        {person.name}
                      </button>
                    );
                  })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-start">计划开始日</Label>
              <Input
                id="project-start"
                type="date"
                value={draft.start}
                onChange={(event) =>
                  setDraft({ ...draft, start: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline">计划完成日</Label>
              <Input
                id="deadline"
                type="date"
                value={draft.deadline}
                onChange={(event) =>
                  setDraft({ ...draft, deadline: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>项目状态</Label>
              <Select
                value={draft.status}
                onValueChange={(value) =>
                  value &&
                  setDraft({ ...draft, status: String(value) as ProjectStatus })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>{draft.status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(
                    [
                      '未开始',
                      '进行中',
                      '阻塞',
                      '已完成',
                      '已取消',
                    ] as ProjectStatus[]
                  ).map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>优先级</Label>
              <Select
                value={draft.priorityId}
                onValueChange={(value) =>
                  value && setDraft({ ...draft, priorityId: String(value) })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {fieldOptions.find(
                      (option) => option.id === draft.priorityId,
                    )?.label ?? '请选择优先级'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {fieldOptions
                    .filter(
                      (option) =>
                        option.group === 'priority' && option.status === '启用',
                    )
                    .sort((a, b) => a.sort - b.sort)
                    .map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {draft.status === '已完成' && (
              <div className="space-y-2">
                <Label htmlFor="project-actual-complete">实际完成日</Label>
                <Input
                  id="project-actual-complete"
                  type="date"
                  value={draft.actualCompletedAt}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      actualCompletedAt: event.target.value,
                    })
                  }
                />
              </div>
            )}
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="project-goal">项目目标与范围</Label>
              <textarea
                id="project-goal"
                value={draft.goalScope}
                onChange={(event) =>
                  setDraft({ ...draft, goalScope: event.target.value })
                }
                placeholder="说明要解决的问题、范围边界与成功标准"
                className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {draft.nature === '客户项目' && (
              <div className="space-y-2">
                <Label htmlFor="contract-amount">签约合同金额（含税）</Label>
                <Input
                  id="contract-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.contractAmount}
                  onChange={(event) =>
                    setDraft({ ...draft, contractAmount: event.target.value })
                  }
                  placeholder="例如：180000"
                />
              </div>
            )}
            {draft.nature === '客户项目' && (
              <div className="space-y-2">
                <Label>项目币种</Label>
                <Select
                  value={draft.currency}
                  onValueChange={(value) =>
                    value &&
                    setDraft({
                      ...draft,
                      currency: String(value) as ProjectCurrency,
                    })
                  }
                >
                  <SelectTrigger
                    className="h-9 w-full"
                    aria-label="选择项目币种"
                  >
                    <SelectValue>
                      {PROJECT_CURRENCY_LABELS[draft.currency]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECT_CURRENCIES.map((currency) => (
                      <SelectItem key={currency} value={currency}>
                        {PROJECT_CURRENCY_LABELS[currency]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-400">
                  创建后锁定；合同额、分期计划与到账记录全部继承该币种。
                </p>
              </div>
            )}
            {draft.nature === '客户项目' && (
              <div className="grid gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-5 text-blue-800 sm:col-span-2 sm:grid-cols-3">
                <div>
                  <span className="block text-blue-500">合同额口径</span>
                  <strong>{FINANCE_POLICY.contractAmountBasis}</strong>
                </div>
                <div>
                  <span className="block text-blue-500">已收款口径</span>
                  <strong>{FINANCE_POLICY.collectionRecognition}</strong>
                </div>
                <div>
                  <span className="block text-blue-500">币种口径</span>
                  <strong>{FINANCE_POLICY.currencyRule}</strong>
                </div>
              </div>
            )}
            {draft.nature === '客户项目' ? (
              <div className="grid gap-5 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 sm:col-span-2 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <h3 className="font-semibold text-emerald-900">
                    客户与合同准入信息
                  </h3>
                  <p className="mt-1 text-xs text-emerald-700/70">
                    正式系统将由客户、商机与合同模块自动带入；Demo
                    中在此一次确认。
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="opportunity-id">来源商机编号</Label>
                  <Input
                    id="opportunity-id"
                    value={draft.opportunityId}
                    onChange={(event) =>
                      setDraft({ ...draft, opportunityId: event.target.value })
                    }
                    placeholder="OPP-2026-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-id">合同记录编号</Label>
                  <Input
                    id="contract-id"
                    value={draft.contractId}
                    onChange={(event) =>
                      setDraft({ ...draft, contractId: event.target.value })
                    }
                    placeholder="CTR-2026-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-no">合同编号</Label>
                  <Input
                    id="contract-no"
                    value={draft.contractNo}
                    onChange={(event) =>
                      setDraft({ ...draft, contractNo: event.target.value })
                    }
                    placeholder="GSAI-2026-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customer-contact">客户项目联系人</Label>
                  <Input
                    id="customer-contact"
                    value={draft.contact}
                    onChange={(event) =>
                      setDraft({ ...draft, contact: event.target.value })
                    }
                    placeholder="姓名 / 职务"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-signed-at">合同签署日</Label>
                  <Input
                    id="contract-signed-at"
                    type="date"
                    value={draft.contractSignedAt}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        contractSignedAt: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="first-payment-at">首付款到账日</Label>
                  <Input
                    id="first-payment-at"
                    type="date"
                    value={draft.firstPaymentAt}
                    onChange={(event) =>
                      setDraft({ ...draft, firstPaymentAt: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="acceptance-owner">客户验收人（可选）</Label>
                  <Input
                    id="acceptance-owner"
                    value={draft.acceptanceOwner}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        acceptanceOwner: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="promised-acceptance-date">
                    客户承诺验收日（可选）
                  </Label>
                  <Input
                    id="promised-acceptance-date"
                    type="date"
                    value={draft.promisedAcceptanceDate}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        promisedAcceptanceDate: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="contract-scope">合同交付范围</Label>
                  <textarea
                    id="contract-scope"
                    value={draft.contractScope}
                    onChange={(event) =>
                      setDraft({ ...draft, contractScope: event.target.value })
                    }
                    className="min-h-20 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="client-dependencies">
                    客户依赖事项（可选）
                  </Label>
                  <textarea
                    id="client-dependencies"
                    value={draft.clientDependencies}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        clientDependencies: event.target.value,
                      })
                    }
                    className="min-h-20 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-100"
                  />
                </div>
              </div>
            ) : (
              <div className="grid gap-5 rounded-2xl border border-violet-100 bg-violet-50/40 p-4 sm:col-span-2 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <h3 className="font-semibold text-violet-900">
                    内部立项信息
                  </h3>
                  <p className="mt-1 text-xs text-violet-700/70">
                    只有具备明确目标、责任人、起止日期和可验收成果的内部事项才进入项目管理。
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="estimated-project-value">
                    预估项目价值（含税）
                  </Label>
                  <Input
                    id="estimated-project-value"
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.estimatedProjectValue}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        estimatedProjectValue: event.target.value,
                      })
                    }
                    placeholder="例如：200000"
                  />
                </div>
                <div className="space-y-2">
                  <Label>项目币种</Label>
                  <Select
                    value={draft.currency}
                    onValueChange={(value) =>
                      value &&
                      setDraft({
                        ...draft,
                        currency: String(value) as ProjectCurrency,
                      })
                    }
                  >
                    <SelectTrigger
                      className="h-9 w-full bg-white"
                      aria-label="选择内部项目币种"
                    >
                      <SelectValue>
                        {PROJECT_CURRENCY_LABELS[draft.currency]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {PROJECT_CURRENCIES.map((currency) => (
                        <SelectItem key={currency} value={currency}>
                          {PROJECT_CURRENCY_LABELS[currency]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-violet-700/70">
                    用于内部价值评估，不进入客户项目回款统计；创建后锁定。
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="initiating-department">发起部门</Label>
                  <Input
                    id="initiating-department"
                    value={draft.initiatingDepartment}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        initiatingDepartment: event.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>项目发起人</Label>
                  <Select
                    value={draft.sponsor}
                    onValueChange={(value) =>
                      value && setDraft({ ...draft, sponsor: String(value) })
                    }
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {staff
                        .filter((person) => person.status === '在职')
                        .map((person) => (
                          <SelectItem key={person.id} value={person.name}>
                            {person.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="strategic-goal">战略目标 / OKR</Label>
                  <Input
                    id="strategic-goal"
                    value={draft.strategicGoal}
                    onChange={(event) =>
                      setDraft({ ...draft, strategicGoal: event.target.value })
                    }
                    placeholder="说明与公司目标的关系"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="expected-outcome">预期成果</Label>
                  <textarea
                    id="expected-outcome"
                    value={draft.expectedOutcome}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        expectedOutcome: event.target.value,
                      })
                    }
                    className="min-h-20 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                  />
                </div>
                <div className="space-y-2">
                  <Label>内部验收人</Label>
                  <Select
                    value={draft.internalApprover}
                    onValueChange={(value) =>
                      value &&
                      setDraft({ ...draft, internalApprover: String(value) })
                    }
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {staff
                        .filter((person) => person.status === '在职')
                        .map((person) => (
                          <SelectItem key={person.id} value={person.name}>
                            {person.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="budget-cap">资源 / 预算上限（可选）</Label>
                  <Input
                    id="budget-cap"
                    type="number"
                    min="0"
                    value={draft.budgetCap}
                    onChange={(event) =>
                      setDraft({ ...draft, budgetCap: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="project-rationale">立项原因</Label>
                  <textarea
                    id="project-rationale"
                    value={draft.rationale}
                    onChange={(event) =>
                      setDraft({ ...draft, rationale: event.target.value })
                    }
                    className="min-h-20 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="expected-benefit">
                    预期收益 / 改善指标（可选）
                  </Label>
                  <Input
                    id="expected-benefit"
                    value={draft.expectedBenefit}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        expectedBenefit: event.target.value,
                      })
                    }
                  />
                </div>
              </div>
            )}
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 sm:col-span-2">
              <div className="flex items-center justify-between gap-3 text-sm font-semibold text-blue-800">
                <span className="flex items-center gap-2">
                  <Sparkles className="size-4" /> 生成里程碑快照
                </span>
                {selectedCreateTemplate && (
                  <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px]">
                    {selectedCreateTemplate.nodes.length} 个里程碑 · v
                    {selectedCreateTemplate.version}
                  </span>
                )}
              </div>
              {selectedCreateTemplate ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedCreateTemplate.nodes.map((link, index) => {
                      const node = standardNodes.find(
                        (item) => item.id === link.nodeId,
                      );
                      return node?.status === '启用' ? (
                        <span
                          key={link.nodeId}
                          className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-blue-700 shadow-sm"
                        >
                          {index + 1}. {node.name}
                          {' · '}
                          {link.deliverableRequirement === '无需提交'
                            ? '无需文件'
                            : link.deliverableRequirement}
                        </span>
                      ) : null;
                    })}
                  </div>
                  <p className="mt-3 text-xs leading-5 text-blue-700/75">
                    系统按项目期限自动排期，并保存当前模板与标准里程碑版本。以后调整配置，不会覆盖已建项目。
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs text-rose-600">
                  当前项目属性与业务类型没有兼容的启用模板，请先在“项目模板”中调整。
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setNewProjectOpen(false)}>
              取消
            </Button>
            <Button className="bg-blue-600 text-white" onClick={createProject}>
              创建并生成计划
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="rounded-2xl p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Sparkles className="size-5" />
            </div>
            <DialogTitle className="text-xl font-semibold">
              AI 录入助手
            </DialogTitle>
            <DialogDescription>
              粘贴会议纪要或直接描述，系统会提取任务、负责人和时间。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6 py-5">
            <textarea
              className="min-h-32 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
              defaultValue="华东精密项目：韩墨明天下班前完成关键词确认；客户周五前补齐CE认证资料；周恺下周一完成移动端表单测试。"
              aria-label="会议纪要或任务描述"
            />
            {!aiParsed ? (
              <Button
                className="w-full bg-violet-600 text-white hover:bg-violet-700"
                onClick={() => setAiParsed(true)}
              >
                <Sparkles /> 解析内容
              </Button>
            ) : (
              <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-violet-900">
                    识别到 3 个任务
                  </span>
                  <span className="text-xs text-violet-600">等待确认</span>
                </div>
                {[
                  ['确认核心关键词', '韩墨', '明天 18:00'],
                  ['补齐 CE 认证资料', '客户责任方', '本周五'],
                  ['移动端表单测试', '周恺', '下周一'],
                ].map((item) => (
                  <div
                    key={item[0]}
                    className="mb-2 flex items-center gap-3 rounded-lg bg-white px-3 py-2.5 text-sm shadow-sm last:mb-0"
                  >
                    <Check className="size-4 text-violet-600" />
                    <span className="flex-1 font-medium text-slate-800">
                      {item[0]}
                    </span>
                    <span className="text-xs text-slate-500">{item[1]}</span>
                    <span className="text-xs text-slate-500">{item[2]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {aiParsed && (
            <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
              <Button variant="outline" onClick={() => setAiParsed(false)}>
                重新解析
              </Button>
              <Button
                className="bg-violet-600 text-white"
                onClick={confirmAiTasks}
              >
                确认写入任务
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}

function ConfigFlowBanner({
  canManage,
  roleLabel,
}: {
  canManage: boolean;
  roleLabel: string;
}) {
  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-blue-50 shadow-sm">
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
            <Settings2 className="size-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-950">
              项目标准化配置中心
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              业务类型限定可用分类，标准里程碑由模板编排；创建项目后生成独立的里程碑快照。
            </p>
          </div>
        </div>
        <div className="flex min-w-max items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
            业务类型
          </span>
          <ChevronRight className="size-4 text-slate-300" />
          <span className="rounded-lg bg-violet-100 px-3 py-2 text-violet-700">
            标准里程碑
          </span>
          <ChevronRight className="size-4 text-slate-300" />
          <span className="rounded-lg bg-blue-100 px-3 py-2 text-blue-700">
            项目模板
          </span>
          <ChevronRight className="size-4 text-slate-300" />
          <span className="rounded-lg bg-emerald-100 px-3 py-2 text-emerald-700">
            项目快照
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-100 bg-white/60 px-5 py-2.5 text-xs text-slate-500 sm:px-6">
        <span>
          <span className="font-semibold text-violet-700">生效规则：</span>
          配置修改直接用于之后创建的项目；已创建项目的里程碑、任务和甘特图不会被自动覆盖。
        </span>
        <span
          className={`rounded-full px-2.5 py-1 font-semibold ${canManage ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}
        >
          {roleLabel} · {canManage ? '可管理' : '只读'}
        </span>
      </div>
    </section>
  );
}

function BusinessTypesView({
  businessTypes,
  templates,
  projects,
  fieldOptions,
  canManage,
  onSave,
  onToggle,
  onDelete,
}: {
  businessTypes: BusinessType[];
  templates: ProjectTemplateConfig[];
  projects: Project[];
  fieldOptions: FieldOption[];
  canManage: boolean;
  onSave: (
    originalId: string | null,
    businessType: BusinessType,
    reason: string,
  ) => BusinessType | null;
  onToggle: (typeId: string) => void;
  onDelete: (typeId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('全部状态');
  const [editor, setEditor] = useState<BusinessType | null | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState<BusinessType | null>(null);
  const filtered = [...businessTypes]
    .sort((a, b) => a.sort - b.sort)
    .filter((item) => {
      const normalized = query.trim().toLowerCase();
      return (
        (!normalized ||
          `${item.name}${item.code}${item.description}`
            .toLowerCase()
            .includes(normalized)) &&
        (status === '全部状态' || item.status === status)
      );
    });
  const enabled = businessTypes.filter((item) => item.status === '启用').length;
  const linkedCategories = fieldOptions.filter(
    (item) =>
      item.group === 'milestone_category' && item.businessTypeIds.length > 0,
  ).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={BriefcaseBusiness}
          label="业务类型"
          value={String(businessTypes.length)}
          detail={`${enabled} 个启用中`}
          tone="blue"
        />
        <MetricCard
          icon={Layers3}
          label="关联项目模板"
          value={String(templates.length)}
          detail="一个业务类型可配置多个模板"
          tone="green"
        />
        <MetricCard
          icon={LibraryBig}
          label="关联里程碑分类"
          value={String(linkedCategories)}
          detail="分类可跨业务类型复用"
          tone="amber"
        />
        <MetricCard
          icon={ShieldCheck}
          label="配置权限"
          value={canManage ? '可管理' : '只读'}
          detail="授权统一来自人员与权限"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BriefcaseBusiness className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">业务类型</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              统一公司业务口径；模板和里程碑分类均从这里选择，不再手工重复输入。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索业务类型"
                className="h-9 pl-9 sm:w-56"
              />
            </div>
            <Select
              value={status}
              onValueChange={(value) => value && setStatus(String(value))}
            >
              <SelectTrigger className="h-9 w-[130px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
            {canManage && (
              <Button
                className="bg-violet-600 text-white hover:bg-violet-700"
                onClick={() => setEditor(null)}
              >
                <Plus />
                新增业务类型
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1180px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">业务类型</TableHead>
                <TableHead>业务说明</TableHead>
                <TableHead>关联模板</TableHead>
                <TableHead>里程碑分类</TableHead>
                <TableHead>现有项目</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>最后更新</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => {
                const templateCount = templates.filter(
                  (template) =>
                    template.businessTypeId === item.id ||
                    (!template.businessTypeId &&
                      template.projectType === item.name),
                ).length;
                const projectCount = projects.filter(
                  (project) =>
                    project.businessTypeId === item.id ||
                    (!project.businessTypeId && project.type === item.name),
                ).length;
                const categoryCount = fieldOptions.filter(
                  (option) =>
                    option.group === 'milestone_category' &&
                    option.businessTypeIds.includes(item.id),
                ).length;
                return (
                  <TableRow key={item.id} className="align-top">
                    <TableCell className="py-4 pl-6">
                      <div className="text-sm font-semibold text-slate-900">
                        {item.name}
                      </div>
                      <div className="mt-1 text-xs font-medium text-violet-600">
                        {item.id} · {item.code}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-80 text-xs leading-5 text-slate-500">
                        {item.description}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {templateCount}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">个</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {categoryCount}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">类</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {projectCount}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">个</span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${item.status === '启用' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {item.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-slate-700">
                        {item.updatedBy}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {item.updatedAt}
                      </div>
                    </TableCell>
                    <TableCell className="pr-6">
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setEditor(item)}
                              aria-label={`修改${item.name}`}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onToggle(item.id)}
                            >
                              {item.status === '启用' ? '停用' : '启用'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-rose-600"
                              onClick={() => setDeleting(item)}
                              aria-label={`删除${item.name}`}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">只读</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合条件的业务类型
          </div>
        )}
        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 text-xs leading-5 text-slate-500">
          <span className="font-semibold text-slate-700">停用规则：</span>
          停用后，该业务类型的模板不再出现在新建项目中；已有项目和里程碑快照继续保留。被引用的业务类型不能删除。
        </div>
      </section>
      {editor !== undefined && (
        <BusinessTypeDialog
          businessType={editor}
          onOpenChange={(open) => !open && setEditor(undefined)}
          onSave={(id, next, reason) => {
            const saved = onSave(id, next, reason);
            if (saved) setEditor(undefined);
          }}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除业务类型“{deleting?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              只有未被项目、模板和里程碑分类引用的业务类型才能删除。已有引用时应改为停用。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BusinessTypeDialog({
  businessType,
  onOpenChange,
  onSave,
}: {
  businessType: BusinessType | null;
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    businessType: BusinessType,
    reason: string,
  ) => void;
}) {
  const [form, setForm] = useState({
    name: businessType?.name ?? '',
    code: businessType?.code ?? '',
    description: businessType?.description ?? '',
    status: businessType?.status ?? ('启用' as ConfigStatus),
    sort: businessType?.sort ?? 99,
    reason: businessType ? '' : '新增公司可交付的业务类型',
  });
  const [error, setError] = useState('');
  function submit() {
    if (!form.name.trim() || !form.code.trim() || !form.description.trim())
      return setError('请填写业务类型名称、编码和业务说明。');
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      businessType?.id ?? null,
      {
        id: businessType?.id ?? '',
        name: form.name,
        code: form.code,
        description: form.description,
        status: form.status,
        sort: Math.max(1, form.sort),
        updatedBy: businessType?.updatedBy ?? '刘若',
        updatedAt: businessType?.updatedAt ?? '',
      },
      form.reason.trim(),
    );
  }
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {businessType ? '修改业务类型' : '新增业务类型'}
          </DialogTitle>
          <DialogDescription>
            保存后立即用于项目模板和里程碑分类下拉；已有项目计划不会被重写。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>业务类型名称</Label>
            <Input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="例如：海外社媒运营"
            />
          </div>
          <div className="space-y-2">
            <Label>业务编码</Label>
            <Input
              value={form.code}
              onChange={(event) =>
                setForm({ ...form, code: event.target.value.toUpperCase() })
              }
              placeholder="例如：SOCIAL_MEDIA"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>业务说明</Label>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div className="space-y-2">
            <Label>状态</Label>
            <Select
              value={form.status}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, status: String(value) as ConfigStatus })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>{form.status}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>显示顺序</Label>
            <Input
              type="number"
              min="1"
              value={form.sort}
              onChange={(event) =>
                setForm({ ...form, sort: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              配置原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存并立即生效
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FieldOptionsView({
  options,
  businessTypes,
  standardNodes,
  milestonePlans,
  projects,
  tasks,
  canManage,
  onSave,
  onToggle,
  onDelete,
}: {
  options: FieldOption[];
  businessTypes: BusinessType[];
  standardNodes: StandardNode[];
  milestonePlans: Record<string, Milestone[]>;
  projects: Project[];
  tasks: Task[];
  canManage: boolean;
  onSave: (
    originalId: string | null,
    option: FieldOption,
    reason: string,
  ) => FieldOption | null;
  onToggle: (optionId: string) => void;
  onDelete: (optionId: string) => void;
}) {
  const [group, setGroup] = useState<FieldOptionGroupKey>('milestone_category');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<FieldOption | null | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState<FieldOption | null>(null);
  const filtered = options
    .filter(
      (option) =>
        option.group === group &&
        (!query.trim() ||
          `${option.label}${option.description}`
            .toLowerCase()
            .includes(query.trim().toLowerCase())),
    )
    .sort((a, b) => a.sort - b.sort);
  const enabled = filtered.filter((item) => item.status === '启用').length;
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Settings2}
          label="字段选项组"
          value={String(Object.keys(fieldOptionGroupLabels).length)}
          detail="统一管理可重复选择的字段"
          tone="blue"
        />
        <MetricCard
          icon={LibraryBig}
          label={fieldOptionGroupLabels[group]}
          value={String(filtered.length)}
          detail={`${enabled} 个启用中`}
          tone="green"
        />
        <MetricCard
          icon={BriefcaseBusiness}
          label="业务关联分类"
          value={String(
            options.filter(
              (item) =>
                item.group === 'milestone_category' &&
                item.businessTypeIds.length,
            ).length,
          )}
          detail="支持一类适用于多个业务"
          tone="amber"
        />
        <MetricCard
          icon={ShieldCheck}
          label="录入方式"
          value="选择为主"
          detail="唯一说明仍保留人工填写"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Settings2 className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">字段选项管理</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              统一选项名称和可用范围；被业务数据引用的选项只能停用，不能直接删除。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={group}
              onValueChange={(value) =>
                value && setGroup(String(value) as FieldOptionGroupKey)
              }
            >
              <SelectTrigger className="h-9 w-[155px] bg-white">
                <SelectValue>{fieldOptionGroupLabels[group]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.keys(fieldOptionGroupLabels) as FieldOptionGroupKey[]
                ).map((key) => (
                  <SelectItem key={key} value={key}>
                    {fieldOptionGroupLabels[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索选项"
                className="h-9 pl-9 sm:w-56"
              />
            </div>
            {canManage && (
              <Button
                className="bg-violet-600 text-white hover:bg-violet-700"
                onClick={() => setEditor(null)}
              >
                <Plus />
                新增选项
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1280px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">选项</TableHead>
                <TableHead>用途说明</TableHead>
                <TableHead>适用业务类型</TableHead>
                <TableHead>引用数量</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>最后更新</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((option) => {
                const usage =
                  option.group === 'milestone_category'
                    ? standardNodes.filter(
                        (node) =>
                          node.categoryId === option.id ||
                          node.category === option.label,
                      ).length
                    : option.group === 'acceptance_method'
                      ? standardNodes.filter(
                          (node) => node.acceptanceMethodId === option.id,
                        ).length
                      : option.group === 'priority'
                        ? projects.filter(
                            (project) => project.priorityId === option.id,
                          ).length
                        : option.group === 'dependency_type'
                          ? tasks.filter(
                              (task) => task.dependencyTypeId === option.id,
                            ).length
                          : option.group === 'blocker_category'
                            ? tasks.filter(
                                (task) => task.blockerCategoryId === option.id,
                              ).length
                            : 0;
                const projectMilestoneUsage = Object.values(milestonePlans)
                  .flat()
                  .filter((milestone) =>
                    option.group === 'milestone_category'
                      ? milestone.category === option.label
                      : option.group === 'acceptance_method'
                        ? milestone.acceptanceMethod === option.label
                        : false,
                  ).length;
                return (
                  <TableRow key={option.id} className="align-top">
                    <TableCell className="py-4 pl-6">
                      <div className="text-sm font-semibold text-slate-900">
                        {option.label}
                      </div>
                      <div className="mt-1 text-xs font-medium text-violet-600">
                        {option.id} · 顺序 {option.sort}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-80 text-xs leading-5 text-slate-500">
                        {option.description}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-72 flex-wrap gap-1">
                        {option.group === 'milestone_category' ? (
                          option.businessTypeIds.map((id) => (
                            <span
                              key={id}
                              className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700"
                            >
                              {businessTypes.find((item) => item.id === id)
                                ?.name ?? id}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">
                            全局通用
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {usage + projectMilestoneUsage}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">处</span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${option.status === '启用' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {option.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-slate-700">
                        {option.updatedBy}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {option.updatedAt}
                      </div>
                    </TableCell>
                    <TableCell className="pr-6">
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setEditor(option)}
                              aria-label={`修改${option.label}`}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onToggle(option.id)}
                            >
                              {option.status === '启用' ? '停用' : '启用'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-rose-600"
                              onClick={() => setDeleting(option)}
                              aria-label={`删除${option.label}`}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">只读</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            当前选项组还没有内容
          </div>
        )}
        <div className="border-t border-slate-100 bg-blue-50/60 px-6 py-4 text-xs leading-5 text-blue-800">
          <span className="font-semibold">录入原则：</span>
          需要统一统计、重复使用的内容采用下拉选项；项目名称、交付物说明、验收标准和阻塞详情等唯一内容继续人工填写。
        </div>
      </section>
      {editor !== undefined && (
        <FieldOptionDialog
          option={editor}
          initialGroup={group}
          businessTypes={businessTypes}
          onOpenChange={(open) => !open && setEditor(undefined)}
          onSave={(id, next, reason) => {
            const saved = onSave(id, next, reason);
            if (saved) {
              setGroup(saved.group);
              setEditor(undefined);
            }
          }}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除选项“{deleting?.label}”？</AlertDialogTitle>
            <AlertDialogDescription>
              被标准里程碑或业务数据引用的选项不能删除；停用后历史记录仍会正常显示。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function FieldOptionDialog({
  option,
  initialGroup,
  businessTypes,
  onOpenChange,
  onSave,
}: {
  option: FieldOption | null;
  initialGroup: FieldOptionGroupKey;
  businessTypes: BusinessType[];
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    option: FieldOption,
    reason: string,
  ) => void;
}) {
  const [form, setForm] = useState({
    group: option?.group ?? initialGroup,
    label: option?.label ?? '',
    description: option?.description ?? '',
    businessTypeIds: option?.businessTypeIds ?? ([] as string[]),
    status: option?.status ?? ('启用' as ConfigStatus),
    sort: option?.sort ?? 99,
    reason: option ? '' : '新增统一字段选项，减少人工输入差异',
  });
  const [error, setError] = useState('');
  function submit() {
    if (!form.label.trim() || !form.description.trim())
      return setError('请填写选项名称和用途说明。');
    if (form.group === 'milestone_category' && !form.businessTypeIds.length)
      return setError('里程碑分类至少需要关联一个业务类型。');
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      option?.id ?? null,
      {
        id: option?.id ?? '',
        group: form.group,
        label: form.label,
        description: form.description,
        businessTypeIds:
          form.group === 'milestone_category' ? form.businessTypeIds : [],
        status: form.status,
        sort: Math.max(1, form.sort),
        updatedBy: option?.updatedBy ?? '刘若',
        updatedAt: option?.updatedAt ?? '',
      },
      form.reason.trim(),
    );
  }
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {option
              ? `修改${fieldOptionGroupLabels[option.group]}选项`
              : '新增字段选项'}
          </DialogTitle>
          <DialogDescription>
            保存后直接出现在对应下拉中；历史记录使用稳定编号，不因名称调整而断开。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>选项组</Label>
            <Select
              value={form.group}
              disabled={Boolean(option)}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  group: String(value) as FieldOptionGroupKey,
                  businessTypeIds:
                    String(value) === 'milestone_category'
                      ? form.businessTypeIds
                      : [],
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>{fieldOptionGroupLabels[form.group]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.keys(fieldOptionGroupLabels) as FieldOptionGroupKey[]
                ).map((key) => (
                  <SelectItem key={key} value={key}>
                    {fieldOptionGroupLabels[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>选项名称</Label>
            <Input
              value={form.label}
              onChange={(event) =>
                setForm({ ...form, label: event.target.value })
              }
              placeholder="请输入统一名称"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>用途说明</Label>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          {form.group === 'milestone_category' && (
            <div className="space-y-2 sm:col-span-2">
              <Label>适用业务类型</Label>
              <div className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                {businessTypes.map((businessType) => {
                  const checked = form.businessTypeIds.includes(
                    businessType.id,
                  );
                  return (
                    <button
                      type="button"
                      key={businessType.id}
                      onClick={() =>
                        setForm({
                          ...form,
                          businessTypeIds: checked
                            ? form.businessTypeIds.filter(
                                (id) => id !== businessType.id,
                              )
                            : [...form.businessTypeIds, businessType.id],
                        })
                      }
                      className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left ${checked ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-white'} ${businessType.status === '停用' ? 'opacity-60' : ''}`}
                    >
                      <span
                        className={`flex size-5 items-center justify-center rounded ${checked ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}
                      >
                        {checked ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Plus className="size-3.5" />
                        )}
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">
                          {businessType.name}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {businessType.status}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400">
                同一个里程碑分类可以被多个业务类型复用。
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label>状态</Label>
            <Select
              value={form.status}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, status: String(value) as ConfigStatus })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>显示顺序</Label>
            <Input
              type="number"
              min="1"
              value={form.sort}
              onChange={(event) =>
                setForm({ ...form, sort: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              配置原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存并立即生效
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProjectTemplatesView({
  templates,
  standardNodes,
  projects,
  businessTypes,
  milestoneCategories,
  canManage,
  onSave,
  onQuickAddBusinessType,
  onCopy,
  onToggle,
  onDelete,
}: {
  templates: ProjectTemplateConfig[];
  standardNodes: StandardNode[];
  projects: Project[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  canManage: boolean;
  onSave: (
    originalId: string | null,
    template: ProjectTemplateConfig,
    reason: string,
  ) => void;
  onQuickAddBusinessType: (name: string) => BusinessType | null;
  onCopy: (templateId: string) => void;
  onToggle: (templateId: string) => void;
  onDelete: (templateId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('全部状态');
  const [editor, setEditor] = useState<
    ProjectTemplateConfig | null | undefined
  >(undefined);
  const [deleting, setDeleting] = useState<ProjectTemplateConfig | null>(null);
  const filtered = templates.filter((template) => {
    const normalized = query.trim().toLowerCase();
    return (
      (!normalized ||
        `${template.name}${template.projectType}${template.description}`
          .toLowerCase()
          .includes(normalized)) &&
      (status === '全部状态' || template.status === status)
    );
  });
  const enabled = templates.filter(
    (template) => template.status === '启用',
  ).length;
  const used = templates.filter((template) =>
    projects.some(
      (project) =>
        project.templateId === template.id ||
        (!project.templateId && project.type === template.projectType),
    ),
  ).length;
  const sharedNodes = standardNodes.filter(
    (node) =>
      templates.filter((template) =>
        template.nodes.some((link) => link.nodeId === node.id),
      ).length > 1,
  ).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Layers3}
          label="项目模板"
          value={String(templates.length)}
          detail={`${enabled} 个已启用，可用于新建项目`}
          tone="blue"
        />
        <MetricCard
          icon={LibraryBig}
          label="已关联标准里程碑"
          value={String(
            new Set(
              templates.flatMap((template) =>
                template.nodes.map((link) => link.nodeId),
              ),
            ).size,
          )}
          detail="统一引用里程碑库，不重复维护"
          tone="green"
        />
        <MetricCard
          icon={Link2}
          label="复用里程碑"
          value={String(sharedNodes)}
          detail="同时被两个及以上模板使用"
          tone="amber"
        />
        <MetricCard
          icon={BriefcaseBusiness}
          label="已有项目采用"
          value={String(used)}
          detail="项目创建后保留独立快照"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Layers3 className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">项目模板</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              先选择业务类型，再编排其适用的标准里程碑；修改会自动产生新版本。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索模板"
                className="h-9 pl-9 sm:w-56"
              />
            </div>
            <Select
              value={status}
              onValueChange={(value) => value && setStatus(String(value))}
            >
              <SelectTrigger className="h-9 w-[130px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
            {canManage && (
              <Button
                className="bg-violet-600 text-white hover:bg-violet-700"
                onClick={() => setEditor(null)}
              >
                <Plus />
                新增模板
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:p-6 xl:grid-cols-2">
          {filtered.map((template) => {
            const nodes = template.nodes
              .map((link) => ({
                link,
                node: standardNodes.find((node) => node.id === link.nodeId),
              }))
              .filter((item) => item.node);
            const projectCount = projects.filter(
              (project) =>
                project.templateId === template.id ||
                (!project.templateId && project.type === template.projectType),
            ).length;
            return (
              <article
                key={template.id}
                className={`rounded-2xl border bg-white p-5 transition hover:shadow-md ${template.status === '启用' ? 'border-slate-200' : 'border-slate-200 opacity-70'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-violet-600">
                        {template.id}
                      </span>
                      <span
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold ${template.status === '启用' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {template.status}
                      </span>
                      <span className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">
                        v{template.version}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                        {businessTypes.find(
                          (item) => item.id === template.businessTypeId,
                        )?.name ?? template.projectType}
                      </span>
                      {(template.applicableNatures ?? PROJECT_NATURES).map(
                        (nature) => (
                          <span
                            key={nature}
                            className={`rounded-md px-2 py-1 text-[11px] font-semibold ${nature === '客户项目' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}
                          >
                            {nature}
                          </span>
                        ),
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-slate-950">
                      {template.name}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      {template.description}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditor(template)}
                        aria-label={`修改${template.name}`}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onCopy(template.id)}
                        aria-label={`复制${template.name}`}
                      >
                        <Copy />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-rose-600"
                        onClick={() => setDeleting(template)}
                        aria-label={`删除${template.name}`}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="text-lg font-semibold text-slate-900">
                      {nodes.length}
                    </div>
                    <div className="text-[11px] text-slate-400">标准里程碑</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-slate-900">
                      {template.defaultDays}
                    </div>
                    <div className="text-[11px] text-slate-400">默认天数</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-slate-900">
                      {projectCount}
                    </div>
                    <div className="text-[11px] text-slate-400">项目采用</div>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="mb-2 text-xs font-semibold text-slate-500">
                    里程碑路径
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {nodes.map(({ link, node }, index) => (
                      <span
                        key={link.nodeId}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium ${node?.status === '启用' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400 line-through'}`}
                      >
                        {index + 1}. {node?.name}
                        {link.required ? '' : ' · 可选'}
                        {' · '}
                        {link.deliverableRequirement === '无需提交'
                          ? '无需文件'
                          : link.deliverableRequirement}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-400">
                    {template.updatedBy} · {template.updatedAt}
                  </div>
                  {canManage ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToggle(template.id)}
                    >
                      {template.status === '启用' ? '停用模板' : '启用模板'}
                    </Button>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      只读查看
                    </span>
                  )}
                </div>
              </article>
            );
          })}
          {!filtered.length && (
            <div className="py-16 text-center text-sm text-slate-400 xl:col-span-2">
              没有符合条件的项目模板
            </div>
          )}
        </div>
      </section>
      {editor !== undefined && (
        <ProjectTemplateDialogV2
          template={editor}
          nodes={standardNodes}
          businessTypes={businessTypes}
          milestoneCategories={milestoneCategories}
          onQuickAddBusinessType={onQuickAddBusinessType}
          onOpenChange={(open) => !open && setEditor(undefined)}
          onSave={(id, next, reason) => {
            onSave(id, next, reason);
            setEditor(undefined);
          }}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除项目模板“{deleting?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              只有从未被项目引用的模板才能删除。若已有项目采用，系统会阻止删除并建议改为停用。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function LegacyProjectTemplateDialog({
  template,
  nodes,
  businessTypes,
  milestoneCategories,
  onQuickAddBusinessType,
  onOpenChange,
  onSave,
}: {
  template: ProjectTemplateConfig | null;
  nodes: StandardNode[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  onQuickAddBusinessType: (name: string) => BusinessType | null;
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    template: ProjectTemplateConfig,
    reason: string,
  ) => void;
}) {
  const [error, setError] = useState('');
  const initialBusinessType =
    businessTypes.find(
      (item) =>
        item.id === template?.businessTypeId ||
        item.name === template?.projectType,
    ) ?? businessTypes.find((item) => item.status === '启用');
  const [form, setForm] = useState({
    name: template?.name ?? '',
    businessTypeId: initialBusinessType?.id ?? '',
    projectType: initialBusinessType?.name ?? template?.projectType ?? '',
    description: template?.description ?? '',
    defaultDays: template?.defaultDays ?? 60,
    status: template?.status ?? ('停用' as ConfigStatus),
    applicableNatures:
      template?.applicableNatures ?? ([...PROJECT_NATURES] as ProjectNature[]),
    nodes:
      template?.nodes.map((link) => {
        const node = nodes.find((item) => item.id === link.nodeId);
        return {
          ...link,
          deliverableRequirement:
            link.deliverableRequirement ??
            (node?.deliverable ? '必须提交' : '无需提交'),
          deliverableName: link.deliverableName ?? node?.deliverable,
          documentCategory:
            link.documentCategory ??
            inferDeliverableDocumentCategory(node?.name ?? ''),
        };
      }) ?? ([] as TemplateNodeLink[]),
    reason: template ? '' : '新增一套可复用的项目交付路径',
  });
  const [_addingBusinessType, setAddingBusinessType] = useState(false);
  const [newBusinessTypeName, setNewBusinessTypeName] = useState('');
  const linkedIds = new Set(form.nodes.map((link) => link.nodeId));
  const _compatibleNodes = nodes.filter((node) => {
    if (linkedIds.has(node.id)) return true;
    const category = milestoneCategories.find(
      (item) => item.id === node.categoryId || item.label === node.category,
    );
    return !category || category.businessTypeIds.includes(form.businessTypeId);
  });

  function toggleNode(node: StandardNode) {
    setForm((current) => ({
      ...current,
      nodes: current.nodes.some((link) => link.nodeId === node.id)
        ? current.nodes.filter((link) => link.nodeId !== node.id)
        : [
            ...current.nodes,
            {
              nodeId: node.id,
              required: !node.skippable,
              defaultDays: node.defaultDays,
              deliverableRequirement: node.skippable ? '建议提交' : '必须提交',
              deliverableName: node.deliverable,
              documentCategory: inferDeliverableDocumentCategory(node.name),
            },
          ],
    }));
  }

  function moveNode(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= form.nodes.length) return;
    const reordered = [...form.nodes];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    setForm({ ...form, nodes: reordered });
  }

  function submit() {
    const selectedBusinessType = businessTypes.find(
      (item) => item.id === form.businessTypeId,
    );
    if (!form.name.trim() || !selectedBusinessType || !form.description.trim())
      return setError('请填写模板名称、业务类型和适用说明。');
    if (!form.nodes.length) return setError('请至少关联一个标准里程碑。');
    const incompatible = form.nodes.find((link) => {
      const node = nodes.find((item) => item.id === link.nodeId);
      const category = milestoneCategories.find(
        (item) => item.id === node?.categoryId || item.label === node?.category,
      );
      return (
        category && !category.businessTypeIds.includes(selectedBusinessType.id)
      );
    });
    if (incompatible)
      return setError(
        `“${nodes.find((item) => item.id === incompatible.nodeId)?.name ?? incompatible.nodeId}”的里程碑分类不适用于当前业务类型，请先调整关联。`,
      );
    if (form.status === '启用' && selectedBusinessType.status !== '启用')
      return setError('已停用的业务类型不能启用项目模板。');
    if (
      form.status === '启用' &&
      !form.nodes.some(
        (link) =>
          nodes.find((node) => node.id === link.nodeId)?.status === '启用',
      )
    )
      return setError('启用模板至少要包含一个启用中的标准里程碑。');
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      template?.id ?? null,
      {
        id: template?.id ?? '',
        name: form.name.trim(),
        businessTypeId: selectedBusinessType.id,
        projectType: selectedBusinessType.name,
        description: form.description.trim(),
        defaultDays: Math.max(1, form.defaultDays),
        status: form.status,
        version: template?.version ?? 0,
        nodes: form.nodes,
        updatedBy: template?.updatedBy ?? '刘若',
        updatedAt: template?.updatedAt ?? '',
      },
      form.reason.trim(),
    );
  }

  function _addBusinessType() {
    if (!newBusinessTypeName.trim())
      return setError('请输入要新增的业务类型名称。');
    const created = onQuickAddBusinessType(newBusinessTypeName.trim());
    if (!created) return;
    setForm((current) => ({
      ...current,
      businessTypeId: created.id,
      projectType: created.name,
    }));
    setNewBusinessTypeName('');
    setAddingBusinessType(false);
    setError('');
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {template ? `修改项目模板 · v${template.version}` : '新增项目模板'}
          </DialogTitle>
          <DialogDescription>
            从标准节点库选择节点并编排顺序。保存后生成新版本，仅作用于之后创建的项目。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>模板名称</Label>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="例如：轻量独立站建设"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>业务类型</Label>
                <Input
                  value={form.projectType}
                  onChange={(event) =>
                    setForm({ ...form, projectType: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>默认周期（天）</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.defaultDays}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      defaultDays: Number(event.target.value),
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>适用说明</Label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
              />
            </div>
            <div className="space-y-2">
              <Label>模板状态</Label>
              <Select
                value={form.status}
                onValueChange={(value) =>
                  value &&
                  setForm({ ...form, status: String(value) as ConfigStatus })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>{form.status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="启用">启用 · 可用于新建项目</SelectItem>
                  <SelectItem value="停用">停用 · 仅保留配置</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800">
              <span className="font-semibold">版本与快照：</span>
              保存修改后模板版本
              +1。现有项目继续使用创建时的里程碑快照，不会被批量改写。
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Label>已编排节点（{form.nodes.length}）</Label>
                <span className="text-xs text-slate-400">
                  可排序、改天数与必选项
                </span>
              </div>
              <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {form.nodes.map((link, index) => {
                  const node = nodes.find((item) => item.id === link.nodeId);
                  return (
                    <div
                      key={link.nodeId}
                      className="grid grid-cols-[30px_minmax(0,1fr)_80px_70px_76px] items-center gap-2 rounded-lg bg-white px-2 py-2 shadow-sm"
                    >
                      <span className="flex size-7 items-center justify-center rounded-md bg-violet-50 text-xs font-semibold text-violet-700">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-800">
                          {node?.name ?? link.nodeId}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {node?.status === '停用'
                            ? '节点已停用'
                            : node?.category}
                        </div>
                      </div>
                      <Input
                        type="number"
                        min="1"
                        value={link.defaultDays}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            nodes: form.nodes.map((item) =>
                              item.nodeId === link.nodeId
                                ? {
                                    ...item,
                                    defaultDays: Number(event.target.value),
                                  }
                                : item,
                            ),
                          })
                        }
                        className="h-8"
                        aria-label={`${node?.name}默认天数`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            nodes: form.nodes.map((item) =>
                              item.nodeId === link.nodeId
                                ? { ...item, required: !item.required }
                                : item,
                            ),
                          })
                        }
                        className={`rounded-md px-2 py-1.5 text-[11px] font-semibold ${link.required ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {link.required ? '必选' : '可选'}
                      </button>
                      <div className="flex">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => moveNode(index, -1)}
                          disabled={index === 0}
                        >
                          <ChevronUp />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => moveNode(index, 1)}
                          disabled={index === form.nodes.length - 1}
                        >
                          <ChevronDown />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {!form.nodes.length && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    从下方节点库选择节点
                  </div>
                )}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label>标准节点库</Label>
                <span className="text-xs text-slate-400">点击添加 / 移除</span>
              </div>
              <div className="mt-2 grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">
                {nodes.map((node) => (
                  <button
                    type="button"
                    key={node.id}
                    onClick={() => toggleNode(node)}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition ${linkedIds.has(node.id) ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-white hover:border-slate-300'} ${node.status === '停用' ? 'opacity-60' : ''}`}
                  >
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded ${linkedIds.has(node.id) ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}
                    >
                      {linkedIds.has(node.id) ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-slate-700">
                        {node.name}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-slate-400">
                        {node.category} · {node.defaultDays} 天
                        {node.status === '停用' ? ' · 已停用' : ''}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                配置原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                value={form.reason}
                onChange={(event) =>
                  setForm({ ...form, reason: event.target.value })
                }
                placeholder="例如：增加客户策略评审，避免建站范围反复"
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存配置并生成新版本
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProjectTemplateDialogV2({
  template,
  nodes,
  businessTypes,
  milestoneCategories,
  onQuickAddBusinessType,
  onOpenChange,
  onSave,
}: {
  template: ProjectTemplateConfig | null;
  nodes: StandardNode[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  onQuickAddBusinessType: (name: string) => BusinessType | null;
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    template: ProjectTemplateConfig,
    reason: string,
  ) => void;
}) {
  const initialBusinessType =
    businessTypes.find(
      (item) =>
        item.id === template?.businessTypeId ||
        item.name === template?.projectType,
    ) ?? businessTypes.find((item) => item.status === '启用');
  const [form, setForm] = useState({
    name: template?.name ?? '',
    businessTypeId: initialBusinessType?.id ?? '',
    description: template?.description ?? '',
    defaultDays: template?.defaultDays ?? 60,
    status: template?.status ?? ('停用' as ConfigStatus),
    applicableNatures:
      template?.applicableNatures ?? ([...PROJECT_NATURES] as ProjectNature[]),
    nodes:
      template?.nodes.map((link) => ({ ...link })) ??
      ([] as TemplateNodeLink[]),
    reason: template ? '' : '新增一套可复用的项目交付路径',
  });
  const [error, setError] = useState('');
  const [addingBusinessType, setAddingBusinessType] = useState(false);
  const [newBusinessTypeName, setNewBusinessTypeName] = useState('');
  const linkedIds = new Set(form.nodes.map((link) => link.nodeId));
  const compatibleNodes = nodes.filter((node) => {
    const category = milestoneCategories.find(
      (item) => item.id === node.categoryId || item.label === node.category,
    );
    return (
      linkedIds.has(node.id) ||
      !category ||
      (category.businessTypeIds.includes(form.businessTypeId) &&
        (node.applicableNatures ?? PROJECT_NATURES).some((nature) =>
          form.applicableNatures.includes(nature),
        ))
    );
  });

  function moveMilestone(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= form.nodes.length) return;
    const reordered = [...form.nodes];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    setForm({ ...form, nodes: reordered });
  }

  function toggleMilestone(node: StandardNode) {
    setForm((current) => ({
      ...current,
      nodes: current.nodes.some((link) => link.nodeId === node.id)
        ? current.nodes.filter((link) => link.nodeId !== node.id)
        : [
            ...current.nodes,
            {
              nodeId: node.id,
              required: !node.skippable,
              defaultDays: node.defaultDays,
              deliverableRequirement: node.skippable ? '建议提交' : '必须提交',
              deliverableName: node.deliverable,
              documentCategory: inferDeliverableDocumentCategory(node.name),
            },
          ],
    }));
  }

  function quickAdd() {
    if (!newBusinessTypeName.trim())
      return setError('请输入要新增的业务类型名称。');
    const created = onQuickAddBusinessType(newBusinessTypeName.trim());
    if (!created) return;
    setForm((current) => ({ ...current, businessTypeId: created.id }));
    setAddingBusinessType(false);
    setNewBusinessTypeName('');
    setError('');
  }

  function submit() {
    const businessType = businessTypes.find(
      (item) => item.id === form.businessTypeId,
    );
    if (!form.name.trim() || !businessType || !form.description.trim())
      return setError('请填写模板名称、业务类型和适用说明。');
    if (!form.applicableNatures.length)
      return setError('请至少选择一种适用项目属性。');
    if (!form.nodes.length) return setError('请至少选择一个标准里程碑。');
    const incompatible = form.nodes.find((link) => {
      const node = nodes.find((item) => item.id === link.nodeId);
      const category = milestoneCategories.find(
        (item) => item.id === node?.categoryId || item.label === node?.category,
      );
      return (
        (category && !category.businessTypeIds.includes(businessType.id)) ||
        (node &&
          !form.applicableNatures.every((nature) =>
            (node.applicableNatures ?? PROJECT_NATURES).includes(nature),
          ))
      );
    });
    if (incompatible)
      return setError(
        `标准里程碑“${nodes.find((item) => item.id === incompatible.nodeId)?.name ?? incompatible.nodeId}”不适用于当前业务类型。`,
      );
    if (form.status === '启用' && businessType.status !== '启用')
      return setError('已停用的业务类型不能启用项目模板。');
    const missingDeliverable = form.nodes.find(
      (link) =>
        link.deliverableRequirement !== '无需提交' &&
        !link.deliverableName?.trim(),
    );
    if (missingDeliverable)
      return setError(
        `里程碑“${nodes.find((item) => item.id === missingDeliverable.nodeId)?.name ?? missingDeliverable.nodeId}”需要填写交付物或文件名称。`,
      );
    if (
      form.status === '启用' &&
      !form.nodes.some((link) =>
        nodes.some((node) => node.id === link.nodeId && node.status === '启用'),
      )
    )
      return setError('启用模板至少要包含一个启用中的标准里程碑。');
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      template?.id ?? null,
      {
        id: template?.id ?? '',
        name: form.name.trim(),
        businessTypeId: businessType.id,
        projectType: businessType.name,
        description: form.description.trim(),
        defaultDays: Math.max(1, form.defaultDays),
        status: form.status,
        version: template?.version ?? 0,
        nodes: form.nodes,
        applicableNatures: form.applicableNatures,
        updatedBy: template?.updatedBy ?? '刘若',
        updatedAt: template?.updatedAt ?? '',
      },
      form.reason.trim(),
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {template ? `修改项目模板 · v${template.version}` : '新增项目模板'}
          </DialogTitle>
          <DialogDescription>
            编排里程碑时同时设置交付物或文件要求；保存后生成新版本，仅影响之后创建的项目。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>模板名称</Label>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="例如：轻量独立站建设"
              />
            </div>
            <div className="space-y-2">
              <Label>业务类型</Label>
              <Select
                value={form.businessTypeId}
                onValueChange={(value) => {
                  if (!value) return;
                  if (value === '__add_business_type__')
                    return setAddingBusinessType(true);
                  setForm({ ...form, businessTypeId: String(value) });
                }}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="请选择业务类型">
                    {
                      businessTypes.find(
                        (item) => item.id === form.businessTypeId,
                      )?.name
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {businessTypes
                    .filter(
                      (item) =>
                        item.status === '启用' ||
                        item.id === form.businessTypeId,
                    )
                    .sort((a, b) => a.sort - b.sort)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                        {item.status === '停用' ? ' · 已停用' : ''}
                      </SelectItem>
                    ))}
                  <SelectItem value="__add_business_type__">
                    ＋ 新增业务类型
                  </SelectItem>
                </SelectContent>
              </Select>
              {addingBusinessType && (
                <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50 p-3">
                  <Input
                    value={newBusinessTypeName}
                    onChange={(event) =>
                      setNewBusinessTypeName(event.target.value)
                    }
                    placeholder="输入新业务类型名称"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setAddingBusinessType(false)}
                    >
                      取消
                    </Button>
                    <Button
                      size="sm"
                      className="bg-violet-600 text-white"
                      onClick={quickAdd}
                    >
                      新增并选中
                    </Button>
                  </div>
                </div>
              )}
              <p className="text-xs text-slate-400">
                下拉可快捷新增；完整修改、停用和删除请到“业务类型”页面。
              </p>
            </div>
            <div className="space-y-2">
              <Label>适用项目属性</Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-2">
                {PROJECT_NATURES.map((nature) => {
                  const checked = form.applicableNatures.includes(nature);
                  return (
                    <button
                      key={nature}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          applicableNatures: checked
                            ? form.applicableNatures.filter(
                                (item) => item !== nature,
                              )
                            : [...form.applicableNatures, nature],
                        })
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${checked ? 'border-violet-300 bg-violet-50 text-violet-700' : 'border-slate-100 text-slate-500'}`}
                    >
                      {checked ? '✓ ' : ''}
                      {nature}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label>默认周期（天）</Label>
              <Input
                type="number"
                min="1"
                value={form.defaultDays}
                onChange={(event) =>
                  setForm({ ...form, defaultDays: Number(event.target.value) })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>适用说明</Label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
              />
            </div>
            <div className="space-y-2">
              <Label>模板状态</Label>
              <Select
                value={form.status}
                onValueChange={(value) =>
                  value &&
                  setForm({ ...form, status: String(value) as ConfigStatus })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>{form.status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="启用">启用 · 可用于新建项目</SelectItem>
                  <SelectItem value="停用">停用 · 仅保留配置</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800">
              <span className="font-semibold">版本与快照：</span>
              保存修改后模板版本
              +1；现有项目的里程碑、任务和甘特图不会被批量改写。
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <Label>已编排里程碑（{form.nodes.length}）</Label>
                <span className="text-xs text-slate-400">
                  排序、周期、必选与交付要求
                </span>
              </div>
              <div className="mt-2 max-h-[420px] space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {form.nodes.map((link, index) => {
                  const node = nodes.find((item) => item.id === link.nodeId);
                  return (
                    <div
                      key={link.nodeId}
                      className="rounded-lg bg-white px-3 py-3 shadow-sm"
                    >
                      <div className="grid grid-cols-[30px_minmax(0,1fr)_78px] items-center gap-2 sm:grid-cols-[30px_minmax(0,1fr)_78px_66px_76px]">
                        <span className="flex size-7 items-center justify-center rounded-md bg-violet-50 text-xs font-semibold text-violet-700">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-800">
                            {node?.name ?? link.nodeId}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {node?.status === '停用'
                              ? '里程碑已停用'
                              : node?.category}
                          </div>
                        </div>
                        <Input
                          type="number"
                          min="1"
                          value={link.defaultDays}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              nodes: form.nodes.map((item) =>
                                item.nodeId === link.nodeId
                                  ? {
                                      ...item,
                                      defaultDays: Number(event.target.value),
                                    }
                                  : item,
                              ),
                            })
                          }
                          className="h-8"
                          aria-label={`${node?.name}默认天数`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              nodes: form.nodes.map((item) =>
                                item.nodeId === link.nodeId
                                  ? { ...item, required: !item.required }
                                  : item,
                              ),
                            })
                          }
                          className={`col-start-2 rounded-md px-2 py-1.5 text-[11px] font-semibold sm:col-start-auto ${link.required ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}
                        >
                          {link.required ? '必选' : '可选'}
                        </button>
                        <div className="col-start-3 row-start-2 flex sm:col-start-auto sm:row-start-auto">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => moveMilestone(index, -1)}
                            disabled={index === 0}
                            aria-label={`上移${node?.name ?? link.nodeId}`}
                          >
                            <ChevronUp />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => moveMilestone(index, 1)}
                            disabled={index === form.nodes.length - 1}
                            aria-label={`下移${node?.name ?? link.nodeId}`}
                          >
                            <ChevronDown />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[132px_minmax(0,1fr)_132px]">
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-slate-500">
                            交付要求
                          </span>
                          <Select
                            value={link.deliverableRequirement}
                            onValueChange={(value) =>
                              value &&
                              setForm({
                                ...form,
                                nodes: form.nodes.map((item) =>
                                  item.nodeId === link.nodeId
                                    ? {
                                        ...item,
                                        deliverableRequirement: String(
                                          value,
                                        ) as DeliverableRequirement,
                                      }
                                    : item,
                                ),
                              })
                            }
                          >
                            <SelectTrigger
                              className="h-8 w-full"
                              aria-label={`${node?.name}交付要求`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="必须提交">必须提交</SelectItem>
                              <SelectItem value="建议提交">建议提交</SelectItem>
                              <SelectItem value="无需提交">无需提交</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-slate-500">
                            交付物 / 文件名称
                          </span>
                          <Input
                            value={link.deliverableName ?? ''}
                            disabled={
                              link.deliverableRequirement === '无需提交'
                            }
                            onChange={(event) =>
                              setForm({
                                ...form,
                                nodes: form.nodes.map((item) =>
                                  item.nodeId === link.nodeId
                                    ? {
                                        ...item,
                                        deliverableName: event.target.value,
                                      }
                                    : item,
                                ),
                              })
                            }
                            placeholder={
                              link.deliverableRequirement === '无需提交'
                                ? '本阶段无需提交文件'
                                : '例如：需求确认单与方案文档'
                            }
                            className="h-8"
                            aria-label={`${node?.name}交付物或文件名称`}
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold text-slate-500">
                            资料分类
                          </span>
                          <Select
                            value={
                              link.documentCategory ??
                              inferDeliverableDocumentCategory(node?.name ?? '')
                            }
                            disabled={
                              link.deliverableRequirement === '无需提交'
                            }
                            onValueChange={(value) =>
                              value &&
                              setForm({
                                ...form,
                                nodes: form.nodes.map((item) =>
                                  item.nodeId === link.nodeId
                                    ? {
                                        ...item,
                                        documentCategory: String(
                                          value,
                                        ) as DocumentCategory,
                                      }
                                    : item,
                                ),
                              })
                            }
                          >
                            <SelectTrigger
                              className="h-8 w-full"
                              aria-label={`${node?.name}资料分类`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {DOCUMENT_CATEGORIES.map((category) => (
                                <SelectItem key={category} value={category}>
                                  {category}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!form.nodes.length && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    从下方标准里程碑库选择
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                模板只定义“需要提交什么”；真实文件在项目执行时上传或关联飞书、GitHub、服务器链接。
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label>标准里程碑库</Label>
                <span className="text-xs text-slate-400">已按业务类型筛选</span>
              </div>
              <div className="mt-2 grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">
                {compatibleNodes.map((node) => (
                  <button
                    type="button"
                    key={node.id}
                    onClick={() => toggleMilestone(node)}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition ${linkedIds.has(node.id) ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-white hover:border-slate-300'} ${node.status === '停用' ? 'opacity-60' : ''}`}
                  >
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded ${linkedIds.has(node.id) ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}
                    >
                      {linkedIds.has(node.id) ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-slate-700">
                        {node.name}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-slate-400">
                        {node.category} · {node.defaultDays} 天
                        {node.status === '停用' ? ' · 已停用' : ''}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                配置原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                value={form.reason}
                onChange={(event) =>
                  setForm({ ...form, reason: event.target.value })
                }
                placeholder="例如：增加客户策略评审，避免建站范围反复"
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存配置并生成新版本
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StandardMilestonesViewV2({
  nodes,
  templates,
  businessTypes,
  milestoneCategories,
  acceptanceMethods,
  canManage,
  onSave,
  onQuickAddCategory,
  onToggle,
  onDelete,
}: {
  nodes: StandardNode[];
  templates: ProjectTemplateConfig[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  acceptanceMethods: FieldOption[];
  canManage: boolean;
  onSave: (
    originalId: string | null,
    node: StandardNode,
    templateIds: string[],
    reason: string,
  ) => void;
  onQuickAddCategory: (
    label: string,
    businessTypeId: string,
  ) => FieldOption | null;
  onToggle: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [businessTypeFilter, setBusinessTypeFilter] = useState('全部业务');
  const [categoryFilter, setCategoryFilter] = useState('全部分类');
  const [status, setStatus] = useState('全部状态');
  const [editor, setEditor] = useState<StandardNode | null | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState<StandardNode | null>(null);
  const filtered = nodes.filter((node) => {
    const normalized = query.trim().toLowerCase();
    const category = milestoneCategories.find(
      (item) => item.id === node.categoryId || item.label === node.category,
    );
    return (
      (!normalized ||
        `${node.name}${node.category}${node.deliverable}${node.acceptanceCriteria}`
          .toLowerCase()
          .includes(normalized)) &&
      (businessTypeFilter === '全部业务' ||
        category?.businessTypeIds.includes(businessTypeFilter)) &&
      (categoryFilter === '全部分类' || category?.id === categoryFilter) &&
      (status === '全部状态' || node.status === status)
    );
  });
  const linked = nodes.filter((node) =>
    templates.some((template) =>
      template.nodes.some((link) => link.nodeId === node.id),
    ),
  ).length;
  const shared = nodes.filter(
    (node) =>
      templates.filter((template) =>
        template.nodes.some((link) => link.nodeId === node.id),
      ).length > 1,
  ).length;
  const clientMilestones = nodes.filter((node) => node.clientAcceptance).length;
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={LibraryBig}
          label="标准里程碑"
          value={String(nodes.length)}
          detail={`${nodes.filter((node) => node.status === '启用').length} 个启用中`}
          tone="blue"
        />
        <MetricCard
          icon={Link2}
          label="已被模板引用"
          value={String(linked)}
          detail={`${shared} 个里程碑跨模板复用`}
          tone="green"
        />
        <MetricCard
          icon={CheckCircle2}
          label="客户验收里程碑"
          value={String(clientMilestones)}
          detail="生成项目时自动设置验收人"
          tone="amber"
        />
        <MetricCard
          icon={Layers3}
          label="里程碑分类"
          value={String(milestoneCategories.length)}
          detail="分类与业务类型联动"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <LibraryBig className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">标准里程碑库</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              统一维护可复用的阶段成果；里程碑分类决定它适用于哪些业务类型。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索里程碑或交付物"
                className="h-9 pl-9 sm:w-60"
              />
            </div>
            <Select
              value={businessTypeFilter}
              onValueChange={(value) =>
                value && setBusinessTypeFilter(String(value))
              }
            >
              <SelectTrigger className="h-9 w-[135px] bg-white">
                <SelectValue>
                  {businessTypeFilter === '全部业务'
                    ? '全部业务'
                    : (businessTypes.find(
                        (item) => item.id === businessTypeFilter,
                      )?.name ?? '全部业务')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部业务">全部业务</SelectItem>
                {businessTypes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={categoryFilter}
              onValueChange={(value) =>
                value && setCategoryFilter(String(value))
              }
            >
              <SelectTrigger className="h-9 w-[145px] bg-white">
                <SelectValue>
                  {categoryFilter === '全部分类'
                    ? '全部分类'
                    : (milestoneCategories.find(
                        (item) => item.id === categoryFilter,
                      )?.label ?? '全部分类')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部分类">全部分类</SelectItem>
                {[...milestoneCategories]
                  .sort((a, b) => a.sort - b.sort)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(value) => value && setStatus(String(value))}
            >
              <SelectTrigger className="h-9 w-[115px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
            {canManage && (
              <Button
                className="bg-violet-600 text-white hover:bg-violet-700"
                onClick={() => setEditor(null)}
              >
                <Plus />
                新增里程碑
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1460px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">标准里程碑</TableHead>
                <TableHead>里程碑分类</TableHead>
                <TableHead>适用业务</TableHead>
                <TableHead>交付与验收</TableHead>
                <TableHead>周期 / 责任</TableHead>
                <TableHead>关联模板</TableHead>
                <TableHead>版本 / 更新</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((node) => {
                const category = milestoneCategories.find(
                  (item) =>
                    item.id === node.categoryId || item.label === node.category,
                );
                const linkedTemplates = templates.filter((template) =>
                  template.nodes.some((link) => link.nodeId === node.id),
                );
                return (
                  <TableRow key={node.id} className="align-top">
                    <TableCell className="py-4 pl-6">
                      <div className="text-sm font-semibold text-slate-900">
                        {node.name}
                      </div>
                      <div className="mt-1 text-xs font-medium text-violet-600">
                        {node.id}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                        {category?.label ?? node.category}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-60 flex-wrap gap-1">
                        {category?.businessTypeIds.map((id) => (
                          <span
                            key={id}
                            className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700"
                          >
                            {businessTypes.find((item) => item.id === id)
                              ?.name ?? id}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2 flex max-w-60 flex-wrap gap-1">
                        {(node.applicableNatures ?? PROJECT_NATURES).map(
                          (nature) => (
                            <span
                              key={nature}
                              className={`rounded-md px-2 py-1 text-[11px] font-medium ${nature === '客户项目' ? 'bg-cyan-50 text-cyan-700' : 'bg-violet-50 text-violet-700'}`}
                            >
                              {nature}
                            </span>
                          ),
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-80 text-xs leading-5 text-slate-600">
                        <span className="font-semibold text-slate-700">
                          交付：
                        </span>
                        {node.deliverable}
                      </div>
                      <div className="mt-1 max-w-80 text-xs leading-5 text-slate-400">
                        <span className="font-semibold">验收：</span>
                        {node.acceptanceCriteria}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-semibold text-slate-800">
                        {node.defaultDays} 天
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {node.responsibility}负责 ·{' '}
                        {acceptanceMethods.find(
                          (method) => method.id === node.acceptanceMethodId,
                        )?.label ??
                          (node.clientAcceptance ? '客户书面确认' : '内部评审')}
                      </div>
                      {node.skippable && (
                        <div className="mt-1 text-[11px] text-amber-600">
                          允许设为可选
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-56 flex-wrap gap-1">
                        {linkedTemplates.map((template) => (
                          <span
                            key={template.id}
                            className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
                          >
                            {template.name}
                          </span>
                        ))}
                        {!linkedTemplates.length && (
                          <span className="text-xs text-slate-400">未关联</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-slate-700">
                        v{node.version}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {node.updatedBy} · {node.updatedAt}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${node.status === '启用' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {node.status}
                      </span>
                    </TableCell>
                    <TableCell className="pr-6">
                      <div className="flex justify-end gap-1">
                        {canManage ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setEditor(node)}
                              aria-label={`修改${node.name}`}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onToggle(node.id)}
                            >
                              {node.status === '启用' ? '停用' : '启用'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-rose-600"
                              onClick={() => setDeleting(node)}
                              aria-label={`删除${node.name}`}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">只读</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合条件的标准里程碑
          </div>
        )}
        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 text-xs leading-5 text-slate-500">
          <span className="font-semibold text-slate-700">删除保护：</span>
          被任一项目模板引用的标准里程碑不能删除；停用后现有项目不变，新项目生成时跳过该里程碑。
        </div>
      </section>
      {editor !== undefined && (
        <StandardMilestoneDialogV2
          node={editor}
          templates={templates}
          businessTypes={businessTypes}
          milestoneCategories={milestoneCategories}
          acceptanceMethods={acceptanceMethods}
          onQuickAddCategory={onQuickAddCategory}
          onOpenChange={(open) => !open && setEditor(undefined)}
          onSave={(id, next, templateIds, reason) => {
            onSave(id, next, templateIds, reason);
            setEditor(undefined);
          }}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除标准里程碑“{deleting?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              被项目模板引用的标准里程碑不能删除；历史配置记录不会随删除消失。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function StandardMilestoneDialogV2({
  node,
  templates,
  businessTypes,
  milestoneCategories,
  acceptanceMethods,
  onQuickAddCategory,
  onOpenChange,
  onSave,
}: {
  node: StandardNode | null;
  templates: ProjectTemplateConfig[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  acceptanceMethods: FieldOption[];
  onQuickAddCategory: (
    label: string,
    businessTypeId: string,
  ) => FieldOption | null;
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    node: StandardNode,
    templateIds: string[],
    reason: string,
  ) => void;
}) {
  const linkedIds = templates
    .filter(
      (template) =>
        node && template.nodes.some((link) => link.nodeId === node.id),
    )
    .map((template) => template.id);
  const defaultCategory =
    milestoneCategories.find(
      (item) => item.id === node?.categoryId || item.label === node?.category,
    ) ?? milestoneCategories.find((item) => item.status === '启用');
  const defaults =
    node ??
    createStandardNode('', '新标准里程碑', defaultCategory?.id ?? 'CAT-002', 5);
  const [form, setForm] = useState({
    name: node?.name ?? '',
    categoryId: defaultCategory?.id ?? '',
    deliverable: node?.deliverable ?? '',
    acceptanceCriteria: node?.acceptanceCriteria ?? '',
    clientAcceptance: node?.clientAcceptance ?? false,
    acceptanceMethodId:
      node?.acceptanceMethodId ??
      (node?.clientAcceptance ? 'ACC-002' : 'ACC-001'),
    applicableNatures:
      node?.applicableNatures ?? ([...PROJECT_NATURES] as ProjectNature[]),
    defaultDays: node?.defaultDays ?? 5,
    responsibility: node?.responsibility ?? ('内部' as NodeResponsibility),
    skippable: node?.skippable ?? false,
    status: node?.status ?? ('启用' as ConfigStatus),
    templateIds: linkedIds,
    reason: node ? '' : '补充可复用的标准里程碑',
  });
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryBusinessTypeId, setNewCategoryBusinessTypeId] = useState(
    businessTypes.find((item) => item.status === '启用')?.id ?? '',
  );
  const [error, setError] = useState('');
  const category = milestoneCategories.find(
    (item) => item.id === form.categoryId,
  );
  const visibleTemplates = templates.filter(
    (template) =>
      form.templateIds.includes(template.id) ||
      (Boolean(
        category?.businessTypeIds.includes(
          template.businessTypeId ??
            businessTypes.find((item) => item.name === template.projectType)
              ?.id ??
            '',
        ),
      ) &&
        (template.applicableNatures ?? PROJECT_NATURES).every((nature) =>
          form.applicableNatures.includes(nature),
        )),
  );

  function quickAdd() {
    if (!newCategoryName.trim() || !newCategoryBusinessTypeId)
      return setError('请填写分类名称并选择适用业务类型。');
    const created = onQuickAddCategory(
      newCategoryName.trim(),
      newCategoryBusinessTypeId,
    );
    if (!created) return;
    setForm((current) => ({ ...current, categoryId: created.id }));
    setAddingCategory(false);
    setNewCategoryName('');
    setError('');
  }

  function submit() {
    const selectedCategory = milestoneCategories.find(
      (item) => item.id === form.categoryId,
    );
    if (
      !form.name.trim() ||
      !selectedCategory ||
      !form.deliverable.trim() ||
      !form.acceptanceCriteria.trim()
    )
      return setError('请填写里程碑名称、分类、交付物和验收标准。');
    if (!Number.isFinite(form.defaultDays) || form.defaultDays < 1)
      return setError('默认周期至少为 1 天。');
    if (!form.applicableNatures.length)
      return setError('请至少选择一种适用项目属性。');
    if (!form.acceptanceMethodId) return setError('请选择验收方式。');
    const incompatibleTemplate = templates.find(
      (template) =>
        form.templateIds.includes(template.id) &&
        (!selectedCategory.businessTypeIds.includes(
          template.businessTypeId ??
            businessTypes.find((item) => item.name === template.projectType)
              ?.id ??
            '',
        ) ||
          !(template.applicableNatures ?? PROJECT_NATURES).every((nature) =>
            form.applicableNatures.includes(nature),
          )),
    );
    if (incompatibleTemplate)
      return setError(
        `项目模板“${incompatibleTemplate.name}”的业务类型不适用于当前里程碑分类。`,
      );
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      node?.id ?? null,
      {
        ...defaults,
        id: node?.id ?? '',
        name: form.name.trim(),
        categoryId: selectedCategory.id,
        category: selectedCategory.label,
        deliverable: form.deliverable.trim(),
        acceptanceCriteria: form.acceptanceCriteria.trim(),
        clientAcceptance:
          form.acceptanceMethodId === 'ACC-002' &&
          form.applicableNatures.includes('客户项目'),
        acceptanceMethodId: form.acceptanceMethodId,
        applicableNatures: form.applicableNatures,
        defaultDays: form.defaultDays,
        responsibility: form.responsibility,
        skippable: form.skippable,
        status: form.status,
      },
      form.templateIds,
      form.reason.trim(),
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {node ? `修改标准里程碑 · v${node.version}` : '新增标准里程碑'}
          </DialogTitle>
          <DialogDescription>
            里程碑分类决定适用业务；项目模板只显示当前业务类型可以使用的标准里程碑。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>标准里程碑名称</Label>
            <Input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="例如：客户方案评审完成"
            />
          </div>
          <div className="space-y-2">
            <Label>里程碑分类</Label>
            <Select
              value={form.categoryId}
              onValueChange={(value) => {
                if (!value) return;
                if (value === '__add_category__')
                  return setAddingCategory(true);
                setForm({ ...form, categoryId: String(value) });
              }}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder="请选择分类">
                  {category?.label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {milestoneCategories
                  .filter(
                    (item) =>
                      item.status === '启用' || item.id === form.categoryId,
                  )
                  .sort((a, b) => a.sort - b.sort)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                      {item.status === '停用' ? ' · 已停用' : ''}
                    </SelectItem>
                  ))}
                <SelectItem value="__add_category__">
                  ＋ 新增里程碑分类
                </SelectItem>
              </SelectContent>
            </Select>
            {addingCategory && (
              <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50 p-3">
                <Input
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  placeholder="输入新分类名称"
                />
                <Select
                  value={newCategoryBusinessTypeId}
                  onValueChange={(value) =>
                    value && setNewCategoryBusinessTypeId(String(value))
                  }
                >
                  <SelectTrigger className="h-8 w-full bg-white">
                    <SelectValue>
                      {
                        businessTypes.find(
                          (item) => item.id === newCategoryBusinessTypeId,
                        )?.name
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {businessTypes
                      .filter((item) => item.status === '启用')
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAddingCategory(false)}
                  >
                    取消
                  </Button>
                  <Button
                    size="sm"
                    className="bg-violet-600 text-white"
                    onClick={quickAdd}
                  >
                    新增并选中
                  </Button>
                </div>
              </div>
            )}
          </div>
          <div className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
            <div className="text-xs font-semibold text-blue-800">
              适用业务类型
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {category?.businessTypeIds.map((id) => (
                <span
                  key={id}
                  className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-blue-700"
                >
                  {businessTypes.find((item) => item.id === id)?.name ?? id}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-blue-700/70">
              需要修改适用范围，请到“字段选项管理 → 里程碑分类”。
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>适用项目属性</Label>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-2">
              {PROJECT_NATURES.map((nature) => {
                const checked = form.applicableNatures.includes(nature);
                return (
                  <button
                    key={nature}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        applicableNatures: checked
                          ? form.applicableNatures.filter(
                              (item) => item !== nature,
                            )
                          : [...form.applicableNatures, nature],
                      })
                    }
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${checked ? 'border-violet-300 bg-violet-50 text-violet-700' : 'border-slate-100 text-slate-500'}`}
                  >
                    {checked ? '✓ ' : ''}
                    {nature}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>阶段交付物</Label>
            <textarea
              value={form.deliverable}
              onChange={(event) =>
                setForm({ ...form, deliverable: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>验收标准</Label>
            <textarea
              value={form.acceptanceCriteria}
              onChange={(event) =>
                setForm({ ...form, acceptanceCriteria: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div className="space-y-2">
            <Label>默认周期（天）</Label>
            <Input
              type="number"
              min="1"
              value={form.defaultDays}
              onChange={(event) =>
                setForm({ ...form, defaultDays: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>默认责任方</Label>
            <Select
              value={form.responsibility}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  responsibility: String(value) as NodeResponsibility,
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>{form.responsibility}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="内部">内部</SelectItem>
                <SelectItem value="客户">客户</SelectItem>
                <SelectItem value="双方">双方</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>验收方式</Label>
            <Select
              value={form.acceptanceMethodId}
              onValueChange={(value) =>
                value && setForm({ ...form, acceptanceMethodId: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>
                  {acceptanceMethods.find(
                    (method) => method.id === form.acceptanceMethodId,
                  )?.label ?? '请选择验收方式'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {acceptanceMethods
                  .filter(
                    (method) =>
                      method.status === '启用' ||
                      method.id === form.acceptanceMethodId,
                  )
                  .sort((a, b) => a.sort - b.sort)
                  .map((method) => (
                    <SelectItem key={method.id} value={method.id}>
                      {method.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>里程碑状态</Label>
            <Select
              value={form.status}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, status: String(value) as ConfigStatus })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:col-span-2">
            <Checkbox
              aria-label="允许模板将此里程碑设为可选"
              checked={form.skippable}
              onCheckedChange={(checked) =>
                setForm({ ...form, skippable: checked === true })
              }
            />
            <span>
              <span className="font-semibold text-slate-800">
                允许模板设为可选里程碑
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                适合复盘、增值服务等并非每个项目都强制执行的阶段。
              </span>
            </span>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>关联项目模板</Label>
            <div className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
              {visibleTemplates.map((template) => {
                const checked = form.templateIds.includes(template.id);
                return (
                  <button
                    type="button"
                    key={template.id}
                    onClick={() =>
                      setForm({
                        ...form,
                        templateIds: checked
                          ? form.templateIds.filter((id) => id !== template.id)
                          : [...form.templateIds, template.id],
                      })
                    }
                    className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left ${checked ? 'border-violet-300 bg-violet-50' : 'border-slate-100'}`}
                  >
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded ${checked ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}
                    >
                      {checked ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-800">
                        {template.name}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {template.projectType} · {template.status} · v
                        {template.version}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              配置原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              placeholder="例如：统一客户阶段评审与验收口径"
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存里程碑并更新关联
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LegacyStandardNodesView({
  nodes,
  templates,
  businessTypes: _businessTypes,
  milestoneCategories,
  canManage: _canManage,
  onSave,
  onQuickAddCategory: _onQuickAddCategory,
  onToggle,
  onDelete,
}: {
  nodes: StandardNode[];
  templates: ProjectTemplateConfig[];
  businessTypes: BusinessType[];
  milestoneCategories: FieldOption[];
  canManage: boolean;
  onSave: (
    originalId: string | null,
    node: StandardNode,
    templateIds: string[],
    reason: string,
  ) => void;
  onQuickAddCategory: (
    label: string,
    businessTypeId: string,
  ) => FieldOption | null;
  onToggle: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('全部分类');
  const [businessTypeFilter, _setBusinessTypeFilter] = useState('全部业务');
  const [status, setStatus] = useState('全部状态');
  const [editor, setEditor] = useState<StandardNode | null | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState<StandardNode | null>(null);
  const categories = milestoneCategories
    .filter((item) => item.status === '启用')
    .sort((a, b) => a.sort - b.sort)
    .map((item) => item.label);
  const filtered = nodes.filter((node) => {
    const normalized = query.trim().toLowerCase();
    const categoryOption = milestoneCategories.find(
      (item) => item.id === node.categoryId || item.label === node.category,
    );
    const matchesBusinessType =
      businessTypeFilter === '全部业务' ||
      categoryOption?.businessTypeIds.includes(businessTypeFilter);
    return (
      (!normalized ||
        `${node.name}${node.category}${node.deliverable}${node.acceptanceCriteria}`
          .toLowerCase()
          .includes(normalized)) &&
      (category === '全部分类' || node.category === category) &&
      matchesBusinessType &&
      (status === '全部状态' || node.status === status)
    );
  });
  const linked = nodes.filter((node) =>
    templates.some((template) =>
      template.nodes.some((link) => link.nodeId === node.id),
    ),
  ).length;
  const shared = nodes.filter(
    (node) =>
      templates.filter((template) =>
        template.nodes.some((link) => link.nodeId === node.id),
      ).length > 1,
  ).length;
  const clientNodes = nodes.filter((node) => node.clientAcceptance).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={LibraryBig}
          label="标准节点"
          value={String(nodes.length)}
          detail={`${nodes.filter((node) => node.status === '启用').length} 个启用中`}
          tone="blue"
        />
        <MetricCard
          icon={Link2}
          label="已被模板引用"
          value={String(linked)}
          detail={`${shared} 个节点跨模板复用`}
          tone="green"
        />
        <MetricCard
          icon={CheckCircle2}
          label="客户验收节点"
          value={String(clientNodes)}
          detail="生成项目时自动设置验收人"
          tone="amber"
        />
        <MetricCard
          icon={Layers3}
          label="关联项目模板"
          value={String(templates.length)}
          detail="一个节点可以关联多个模板"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <LibraryBig className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">标准节点库</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              统一维护节点定义；具体项目仍可在自己的里程碑中做个性化调整。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索节点或交付物"
                className="h-9 pl-9 sm:w-60"
              />
            </div>
            <Select
              value={category}
              onValueChange={(value) => value && setCategory(String(value))}
            >
              <SelectTrigger className="h-9 w-[135px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部分类">全部分类</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(value) => value && setStatus(String(value))}
            >
              <SelectTrigger className="h-9 w-[120px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
            <Button
              className="bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => setEditor(null)}
            >
              <Plus />
              新增节点
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1320px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">节点</TableHead>
                <TableHead>节点定义</TableHead>
                <TableHead>默认周期</TableHead>
                <TableHead>责任 / 验收</TableHead>
                <TableHead>关联模板</TableHead>
                <TableHead>版本 / 更新</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((node) => {
                const linkedTemplates = templates.filter((template) =>
                  template.nodes.some((link) => link.nodeId === node.id),
                );
                return (
                  <TableRow key={node.id} className="align-top">
                    <TableCell className="py-4 pl-6">
                      <div className="text-sm font-semibold text-slate-900">
                        {node.name}
                      </div>
                      <div className="mt-1 text-xs text-violet-600">
                        {node.id} · {node.category}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-80 text-xs leading-5 text-slate-600">
                        <span className="font-semibold text-slate-700">
                          交付：
                        </span>
                        {node.deliverable}
                      </div>
                      <div className="mt-1 max-w-80 text-xs leading-5 text-slate-400">
                        <span className="font-semibold">验收：</span>
                        {node.acceptanceCriteria}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-semibold text-slate-800">
                        {node.defaultDays} 天
                      </span>
                      <div className="mt-1 text-[11px] text-slate-400">
                        模板内可覆盖
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-slate-700">
                        {node.responsibility}负责
                      </div>
                      <div
                        className={`mt-2 inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${node.clientAcceptance ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {node.clientAcceptance ? '客户验收' : '内部评审'}
                      </div>
                      {node.skippable && (
                        <div className="mt-1 text-[11px] text-amber-600">
                          允许设为可选
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-56 flex-wrap gap-1">
                        {linkedTemplates.map((template) => (
                          <span
                            key={template.id}
                            className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700"
                          >
                            {template.name}
                          </span>
                        ))}
                        {!linkedTemplates.length && (
                          <span className="text-xs text-slate-400">未关联</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-slate-700">
                        v{node.version}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {node.updatedBy} · {node.updatedAt}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${node.status === '启用' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                      >
                        {node.status}
                      </span>
                    </TableCell>
                    <TableCell className="pr-6">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditor(node)}
                          aria-label={`修改${node.name}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onToggle(node.id)}
                        >
                          {node.status === '启用' ? '停用' : '启用'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-rose-600"
                          onClick={() => setDeleting(node)}
                          aria-label={`删除${node.name}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合条件的标准节点
          </div>
        )}
        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 text-xs leading-5 text-slate-500">
          <span className="font-semibold text-slate-700">删除保护：</span>
          被任一模板引用的节点不能删除；可先解除模板关联，或直接停用。停用后现有项目不变，新项目生成时会跳过该节点。
        </div>
      </section>
      {editor !== undefined && (
        <StandardNodeDialog
          node={editor}
          templates={templates}
          onOpenChange={(open) => !open && setEditor(undefined)}
          onSave={(id, next, templateIds, reason) => {
            onSave(id, next, templateIds, reason);
            setEditor(undefined);
          }}
        />
      )}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除标准节点“{deleting?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              被项目模板引用的节点不能删除。系统会先检查关联关系，历史配置记录不会随删除消失。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function StandardNodeDialog({
  node,
  templates,
  onOpenChange,
  onSave,
}: {
  node: StandardNode | null;
  templates: ProjectTemplateConfig[];
  onOpenChange: (open: boolean) => void;
  onSave: (
    originalId: string | null,
    node: StandardNode,
    templateIds: string[],
    reason: string,
  ) => void;
}) {
  const linkedIds = templates
    .filter(
      (template) =>
        node && template.nodes.some((link) => link.nodeId === node.id),
    )
    .map((template) => template.id);
  const defaults = node ?? createStandardNode('', '新标准节点', '通用节点', 5);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: node?.name ?? '',
    category: node?.category ?? '通用节点',
    deliverable: node?.deliverable ?? '',
    acceptanceCriteria: node?.acceptanceCriteria ?? '',
    clientAcceptance: node?.clientAcceptance ?? false,
    defaultDays: node?.defaultDays ?? 5,
    responsibility: node?.responsibility ?? ('内部' as NodeResponsibility),
    skippable: node?.skippable ?? false,
    status: node?.status ?? ('启用' as ConfigStatus),
    templateIds: linkedIds,
    reason: node ? '' : '补充可复用的标准交付节点',
  });

  function submit() {
    if (
      !form.name.trim() ||
      !form.category.trim() ||
      !form.deliverable.trim() ||
      !form.acceptanceCriteria.trim()
    )
      return setError('请填写节点名称、分类、交付物和验收标准。');
    if (!Number.isFinite(form.defaultDays) || form.defaultDays < 1)
      return setError('默认周期至少为 1 天。');
    if (!form.reason.trim())
      return setError('请填写本次配置原因，以便完整留痕。');
    onSave(
      node?.id ?? null,
      {
        ...defaults,
        id: node?.id ?? '',
        name: form.name.trim(),
        category: form.category.trim(),
        deliverable: form.deliverable.trim(),
        acceptanceCriteria: form.acceptanceCriteria.trim(),
        clientAcceptance: form.clientAcceptance,
        defaultDays: form.defaultDays,
        responsibility: form.responsibility,
        skippable: form.skippable,
        status: form.status,
      },
      form.templateIds,
      form.reason.trim(),
    );
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {node ? `修改标准节点 · v${node.version}` : '新增标准节点'}
          </DialogTitle>
          <DialogDescription>
            节点保存后可以关联多个项目模板；项目创建后仍保留自己的独立快照。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>节点名称</Label>
            <Input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="例如：客户方案评审"
            />
          </div>
          <div className="space-y-2">
            <Label>节点分类</Label>
            <Input
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value })
              }
              placeholder="通用节点或业务类型"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>阶段交付物</Label>
            <textarea
              value={form.deliverable}
              onChange={(event) =>
                setForm({ ...form, deliverable: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>验收标准</Label>
            <textarea
              value={form.acceptanceCriteria}
              onChange={(event) =>
                setForm({ ...form, acceptanceCriteria: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          <div className="space-y-2">
            <Label>默认周期（天）</Label>
            <Input
              type="number"
              min="1"
              value={form.defaultDays}
              onChange={(event) =>
                setForm({ ...form, defaultDays: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>默认责任方</Label>
            <Select
              value={form.responsibility}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  responsibility: String(value) as NodeResponsibility,
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="内部">内部</SelectItem>
                <SelectItem value="客户">客户</SelectItem>
                <SelectItem value="双方">双方</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>客户验收</Label>
            <Select
              value={form.clientAcceptance ? '需要' : '不需要'}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, clientAcceptance: value === '需要' })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="需要">需要客户确认</SelectItem>
                <SelectItem value="不需要">仅内部评审</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>节点状态</Label>
            <Select
              value={form.status}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, status: String(value) as ConfigStatus })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="启用">启用</SelectItem>
                <SelectItem value="停用">停用</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:col-span-2">
            <Checkbox
              aria-label="允许模板将此节点设为可选"
              checked={form.skippable}
              onCheckedChange={(checked) =>
                setForm({ ...form, skippable: checked === true })
              }
            />
            <span>
              <span className="font-semibold text-slate-800">
                允许模板将此节点设为可选
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                适合复盘、增值服务等并非每个项目都强制执行的阶段。
              </span>
            </span>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>关联项目模板</Label>
            <div className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
              {templates.map((template) => {
                const checked = form.templateIds.includes(template.id);
                return (
                  <button
                    type="button"
                    key={template.id}
                    onClick={() =>
                      setForm({
                        ...form,
                        templateIds: checked
                          ? form.templateIds.filter((id) => id !== template.id)
                          : [...form.templateIds, template.id],
                      })
                    }
                    className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left ${checked ? 'border-violet-300 bg-violet-50' : 'border-slate-100'}`}
                  >
                    <span
                      className={`flex size-5 shrink-0 items-center justify-center rounded ${checked ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}
                    >
                      {checked ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-800">
                        {template.name}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {template.status} · v{template.version}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400">
              也可以稍后进入“项目模板”页面调整节点关联与顺序。
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>
              配置原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              placeholder="例如：多个业务都需要在正式执行前确认验收口径"
              className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
          </div>
          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-violet-600 text-white hover:bg-violet-700"
            onClick={submit}
          >
            保存节点并更新关联
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfigAuditViewV2({
  audits,
  onExport,
}: {
  audits: ConfigAudit[];
  onExport: (rows: ConfigAudit[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [targetType, setTargetType] = useState('全部配置');
  const matchesTargetType = (audit: ConfigAudit) =>
    targetType === '全部配置' ||
    (targetType === '业务类型' && /业务类型/.test(audit.action)) ||
    (targetType === '项目模板' && /模板/.test(audit.action)) ||
    (targetType === '标准里程碑' && /里程碑|节点/.test(audit.action)) ||
    (targetType === '字段选项' && /字段选项/.test(audit.action));
  const filtered = audits.filter((audit) => {
    const date = /^\d{4}-/.test(audit.time)
      ? audit.time.slice(0, 10)
      : `${TODAY.slice(0, 4)}-${audit.time.slice(0, 5).replace('/', '-')}`;
    if ((fromDate && date < fromDate) || (toDate && date > toDate))
      return false;
    const normalized = query.trim().toLowerCase();
    return (
      (!normalized ||
        `${audit.time}${audit.operatorRole}${audit.before}${audit.after}${audit.target}${audit.operator}${audit.action}${audit.reason}${audit.impact}`
          .toLowerCase()
          .includes(normalized)) &&
      matchesTargetType(audit)
    );
  });
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap gap-3">
        <label htmlFor="audit-from-date">
          开始日期
          <Input
            id="audit-from-date"
            aria-label="审计开始日期"
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </label>
        <label htmlFor="audit-to-date">
          结束日期
          <Input
            id="audit-to-date"
            aria-label="审计结束日期"
            type="date"
            value={toDate}
            min={fromDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </label>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={History}
          label="配置变更总数"
          value={String(audits.length)}
          detail="所有记录按北京时间追加"
          tone="blue"
        />
        <MetricCard
          icon={BriefcaseBusiness}
          label="业务与字段变更"
          value={String(
            audits.filter((audit) => /业务类型|字段选项/.test(audit.action))
              .length,
          )}
          detail="主数据与下拉选项调整"
          tone="amber"
        />
        <MetricCard
          icon={LibraryBig}
          label="模板与里程碑变更"
          value={String(
            audits.filter((audit) => /模板|里程碑|节点/.test(audit.action))
              .length,
          )}
          detail="仅影响之后新建项目"
          tone="green"
        />
        <MetricCard
          icon={ShieldCheck}
          label="历史保护"
          value="永久"
          detail="只追加，不允许业务删除"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <History className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">配置变更记录</h2>
              <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                不可删除
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              覆盖业务类型、项目模板、标准里程碑和字段选项，记录修改前后、影响范围与原因。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索配置、操作人或原因"
                className="h-9 pl-9 sm:w-64"
              />
            </div>
            <Select
              value={targetType}
              onValueChange={(value) => value && setTargetType(String(value))}
            >
              <SelectTrigger className="h-9 w-[145px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  '全部配置',
                  '业务类型',
                  '项目模板',
                  '标准里程碑',
                  '字段选项',
                ].map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => onExport(filtered)}>
              <Copy />
              导出记录
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1360px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">时间 / 编号</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead>配置对象</TableHead>
                <TableHead>动作</TableHead>
                <TableHead>修改前</TableHead>
                <TableHead>修改后</TableHead>
                <TableHead>影响范围</TableHead>
                <TableHead className="pr-6">变更原因</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((audit) => (
                <TableRow key={audit.id} className="align-top">
                  <TableCell className="py-4 pl-6">
                    <div className="text-sm font-semibold tabular-nums text-slate-700">
                      {audit.time}
                    </div>
                    <div className="mt-1 text-xs text-violet-600">
                      {audit.id}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-slate-700">
                    {audit.operator}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-52 text-sm font-semibold text-slate-900">
                      {audit.target}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${/模板/.test(audit.action) ? 'bg-blue-50 text-blue-700' : /业务类型/.test(audit.action) ? 'bg-amber-50 text-amber-700' : 'bg-violet-50 text-violet-700'}`}
                    >
                      {audit.action
                        .replace(/标准节点/g, '标准里程碑')
                        .replace(/节点关联/g, '里程碑关联')
                        .replace(/模板节点/g, '模板里程碑')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-60 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.before.replace(/标准节点/g, '标准里程碑')}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-60 whitespace-normal text-xs font-semibold leading-5 text-slate-800">
                      {audit.after.replace(/标准节点/g, '标准里程碑')}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-72 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-800">
                      {audit.impact.replace(/节点/g, '里程碑')}
                    </div>
                  </TableCell>
                  <TableCell className="pr-6">
                    <div className="max-w-72 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.reason}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            当前筛选条件下没有配置变更记录
          </div>
        )}
        <div className="border-t border-slate-100 bg-amber-50/70 px-6 py-4 text-xs leading-5 text-amber-800">
          <span className="font-semibold">追溯规则：</span>
          配置修改直接生效并新增日志。项目创建时复制当时的标准里程碑字段与排期，之后只在项目自己的修改记录中继续留痕。
        </div>
      </section>
    </div>
  );
}

export function LegacyConfigAuditView({
  audits,
  onExport,
}: {
  audits: ConfigAudit[];
  onExport: () => void;
}) {
  const [query, setQuery] = useState('');
  const [targetType, setTargetType] = useState('全部配置');
  const filtered = audits.filter((audit) => {
    const normalized = query.trim().toLowerCase();
    const matchesQuery =
      !normalized ||
      `${audit.time}${audit.operatorRole}${audit.before}${audit.after}${audit.target}${audit.operator}${audit.action}${audit.reason}${audit.impact}`
        .toLowerCase()
        .includes(normalized);
    const matchesType =
      targetType === '全部配置' ||
      (targetType === '项目模板'
        ? /模板/.test(audit.action)
        : /节点/.test(audit.action));
    return matchesQuery && matchesType;
  });
  const templateChanges = audits.filter((audit) =>
    /模板/.test(audit.action),
  ).length;
  const nodeChanges = audits.filter((audit) =>
    /节点/.test(audit.action),
  ).length;
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={History}
          label="配置变更总数"
          value={String(audits.length)}
          detail="新增记录实时排在最前"
          tone="blue"
        />
        <MetricCard
          icon={Layers3}
          label="模板变更"
          value={String(templateChanges)}
          detail="创建、修改、复制与状态调整"
          tone="amber"
        />
        <MetricCard
          icon={LibraryBig}
          label="节点变更"
          value={String(nodeChanges)}
          detail="定义、关联和状态调整"
          tone="green"
        />
        <MetricCard
          icon={ShieldCheck}
          label="历史保护"
          value="永久"
          detail="记录只追加，不允许业务删除"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <History className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">配置变更记录</h2>
              <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                不可删除
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              记录操作人、修改前后、影响范围与原因，明确“配置变化”和“项目快照”之间的边界。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索配置、操作人或原因"
                className="h-9 pl-9 sm:w-64"
              />
            </div>
            <Select
              value={targetType}
              onValueChange={(value) => value && setTargetType(String(value))}
            >
              <SelectTrigger className="h-9 w-[130px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部配置">全部配置</SelectItem>
                <SelectItem value="业务类型">业务类型</SelectItem>
                <SelectItem value="项目模板">项目模板</SelectItem>
                <SelectItem value="标准里程碑">标准里程碑</SelectItem>
                <SelectItem value="字段选项">字段选项</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={onExport}>
              <Copy />
              导出记录
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1360px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">时间 / 编号</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead>配置对象</TableHead>
                <TableHead>动作</TableHead>
                <TableHead>修改前</TableHead>
                <TableHead>修改后</TableHead>
                <TableHead>影响范围</TableHead>
                <TableHead className="pr-6">变更原因</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((audit) => (
                <TableRow key={audit.id} className="align-top">
                  <TableCell className="py-4 pl-6">
                    <div className="text-sm font-semibold tabular-nums text-slate-700">
                      {audit.time}
                    </div>
                    <div className="mt-1 text-xs text-violet-600">
                      {audit.id}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-slate-700">
                    {audit.operator}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-52 text-sm font-semibold text-slate-900">
                      {audit.target}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${/模板/.test(audit.action) ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}
                    >
                      {audit.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-60 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.before}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-60 whitespace-normal text-xs font-semibold leading-5 text-slate-800">
                      {audit.after}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-72 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-800">
                      {audit.impact}
                    </div>
                  </TableCell>
                  <TableCell className="pr-6">
                    <div className="max-w-72 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.reason}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!filtered.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            当前筛选条件下没有配置变更记录
          </div>
        )}
        <div className="border-t border-slate-100 bg-amber-50/70 px-6 py-4 text-xs leading-5 text-amber-800">
          <span className="font-semibold">追溯规则：</span>
          模板和标准里程碑每次保存都会新增版本与日志。项目创建时复制当时的里程碑字段与排期，之后只在项目自己的“修改记录”中继续留痕。
        </div>
      </section>
    </div>
  );
}

function PortfolioModeSwitch({
  mode,
  canViewFinance,
  onChange,
}: {
  mode: 'delivery' | 'finance';
  canViewFinance: boolean;
  onChange: (mode: 'delivery' | 'finance') => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 px-1">
        <LayoutDashboard className="size-4 text-blue-600" />
        <span className="text-sm font-semibold text-slate-800">
          项目总览视图
        </span>
        <span className="hidden text-xs text-slate-400 sm:inline">
          交付和回款读取同一批项目
        </span>
      </div>
      <div className="flex rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => onChange('delivery')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none ${mode === 'delivery' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
        >
          <ChartGantt className="size-4" />
          交付视图
        </button>
        {canViewFinance && (
          <button
            type="button"
            onClick={() => onChange('finance')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none ${mode === 'finance' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <WalletCards className="size-4" />
            回款视图
          </button>
        )}
      </div>
    </div>
  );
}

function ReceivableStatusPill({
  status,
}: {
  status: ReturnType<typeof receivableStatus>;
}) {
  const tone = {
    已收款: 'bg-emerald-50 text-emerald-700',
    部分收款: 'bg-blue-50 text-blue-700',
    待收款: 'bg-slate-100 text-slate-600',
    已逾期: 'bg-rose-50 text-rose-700',
  }[status];
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${tone}`}
    >
      {status}
    </span>
  );
}

function FinancePortfolioView({
  projects,
  receivablePlans,
  paymentRecords,
  healthFilter,
  setHealthFilter,
  chooseProject,
  setNewProjectOpen,
  canCreateProject,
  onModeChange,
}: {
  projects: Project[];
  receivablePlans: ReceivablePlan[];
  paymentRecords: PaymentRecord[];
  healthFilter: string;
  setHealthFilter: (value: string) => void;
  chooseProject: (project: Project, startTab?: ProjectWorkspaceTab) => void;
  setNewProjectOpen: (open: boolean) => void;
  canCreateProject: boolean;
  onModeChange: (mode: 'delivery' | 'finance') => void;
}) {
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(
    projects[0]?.id ?? null,
  );
  const [currencyFilter, setCurrencyFilter] = useState<ProjectCurrency>(
    projects[0]?.currency ?? 'CNY',
  );
  const availableCurrencies = PROJECT_CURRENCIES.filter((currency) =>
    projects.some((project) => project.currency === currency),
  );
  const selectedCurrency = availableCurrencies.includes(currencyFilter)
    ? currencyFilter
    : (availableCurrencies[0] ?? 'CNY');
  const currencyProjects = projects.filter(
    (project) => project.currency === selectedCurrency,
  );
  const summaries = currencyProjects.map((project) => ({
    project,
    summary: financeSummary(project, receivablePlans, paymentRecords),
  }));
  const totals = summaries.reduce(
    (result, item) => ({
      contractAmount: addMoney(
        result.contractAmount,
        item.summary.contractAmount,
      ),
      collected: addMoney(result.collected, item.summary.collected),
      currentMonthCollected: addMoney(
        result.currentMonthCollected,
        item.summary.currentMonthCollected,
      ),
      dueByMonthEnd: addMoney(result.dueByMonthEnd, item.summary.dueByMonthEnd),
      nextMonthExpected: addMoney(
        result.nextMonthExpected,
        item.summary.nextMonthExpected,
      ),
      overdueAmount: addMoney(result.overdueAmount, item.summary.overdueAmount),
      overdueCount: result.overdueCount + item.summary.overdueCount,
    }),
    {
      contractAmount: 0,
      collected: 0,
      currentMonthCollected: 0,
      dueByMonthEnd: 0,
      nextMonthExpected: 0,
      overdueAmount: 0,
      overdueCount: 0,
    },
  );
  const { end: monthEnd } = monthBounds();
  const { start: nextMonthStart, end: nextMonthEnd } = nextMonthBounds();

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <PortfolioModeSwitch
        mode="finance"
        canViewFinance
        onChange={onModeChange}
      />
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0c3b3a] via-[#0f4a45] to-[#123b52] p-5 text-white shadow-[0_16px_50px_rgb(15_70_65/16%)] sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-100/65">
              <CircleDot className="size-3.5 text-emerald-300" /> 回款预测 ·
              实时计算 · {PROJECT_CURRENCY_LABELS[selectedCurrency]}
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className="text-4xl font-semibold tracking-tight">
                {formatMoneyCompact(totals.dueByMonthEnd, selectedCurrency)}
              </span>
              <span className="pb-1 text-sm text-emerald-50/65">
                本月底前预计待收
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/65">
              截止 {shortDate(monthEnd)}
              ，仅汇总当前币种项目在本月底前的未收余额；每确认一笔实际到账，系统立即从该数字中扣减。
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <div>
                <div className="text-xs text-emerald-50/50">汇总币种</div>
                <div className="mt-1 text-sm font-semibold text-white">
                  不同币种不直接相加
                </div>
              </div>
              <Select
                value={selectedCurrency}
                onValueChange={(value) => {
                  if (!value) return;
                  setCurrencyFilter(String(value) as ProjectCurrency);
                  setExpandedProjectId(null);
                }}
              >
                <SelectTrigger
                  className="h-9 min-w-36 border-white/15 bg-white text-slate-800"
                  aria-label="选择回款汇总币种"
                >
                  <SelectValue>
                    {PROJECT_CURRENCY_LABELS[selectedCurrency]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {availableCurrencies.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                      {PROJECT_CURRENCY_LABELS[currency]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/5 p-2">
              <div className="rounded-xl px-4 py-3">
                <div className="text-xs text-emerald-50/50">本月已收</div>
                <div className="mt-1 text-xl font-semibold text-emerald-200">
                  {formatMoneyCompact(
                    totals.currentMonthCollected,
                    selectedCurrency,
                  )}
                </div>
              </div>
              <div className="rounded-xl px-4 py-3">
                <div className="text-xs text-emerald-50/50">累计已收</div>
                <div className="mt-1 text-xl font-semibold text-white">
                  {formatMoneyCompact(totals.collected, selectedCurrency)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard
          icon={CircleDollarSign}
          label="签约合同金额（含税）"
          value={formatMoneyCompact(totals.contractAmount, selectedCurrency)}
          detail={`当前范围内的 ${PROJECT_CURRENCY_LABELS[selectedCurrency]} 项目`}
          tone="blue"
        />
        <MetricCard
          icon={Banknote}
          label="累计实际收款（已确认）"
          value={formatMoneyCompact(totals.collected, selectedCurrency)}
          detail={
            totals.contractAmount
              ? `确认到账口径 · 整体回款率 ${Math.round((totals.collected / totals.contractAmount) * 100)}%`
              : '尚无合同金额'
          }
          tone="green"
        />
        <MetricCard
          icon={ReceiptText}
          label="本月预计收款"
          value={formatMoneyCompact(totals.dueByMonthEnd, selectedCurrency)}
          detail={`截至 ${shortDate(monthEnd)} 的计划未收余额`}
          tone="amber"
        />
        <MetricCard
          icon={CalendarClock}
          label="下月预估收款"
          value={formatMoneyCompact(totals.nextMonthExpected, selectedCurrency)}
          detail={`${shortDate(nextMonthStart)}—${shortDate(nextMonthEnd)} 预计到期未收余额`}
          tone="blue"
        />
        <MetricCard
          icon={AlertTriangle}
          label="逾期未收"
          value={formatMoneyCompact(totals.overdueAmount, selectedCurrency)}
          detail={`${totals.overdueCount} 个分期已超过合同应收日`}
          tone="red"
        />
      </section>

      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              项目回款组合
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {PROJECT_CURRENCY_LABELS[selectedCurrency]} ·
              含税合同额、确认到账、月末预测与逾期余额同屏查看
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={healthFilter}
              onValueChange={(value) => value && setHealthFilter(String(value))}
            >
              <SelectTrigger className="h-9 bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部">全部健康度</SelectItem>
                <SelectItem value="正常">正常</SelectItem>
                <SelectItem value="预警">预警</SelectItem>
                <SelectItem value="严重">严重</SelectItem>
              </SelectContent>
            </Select>
            {canCreateProject && (
              <Button
                variant="outline"
                className="h-9"
                onClick={() => setNewProjectOpen(true)}
              >
                <Plus /> 添加
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1260px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">项目 / 客户</TableHead>
                <TableHead>签约合同金额</TableHead>
                <TableHead>累计已收</TableHead>
                <TableHead>本月已收</TableHead>
                <TableHead>本月底前预计待收</TableHead>
                <TableHead>下月预估收款</TableHead>
                <TableHead>逾期未收</TableHead>
                <TableHead>下一笔预计</TableHead>
                <TableHead className="pr-5 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summaries.map(({ project, summary }) => {
                const expanded = expandedProjectId === project.id;
                const projectPlans = receivablePlans
                  .filter((plan) => plan.projectId === project.id)
                  .sort(
                    (a, b) =>
                      timelineMs(a.expectedDate) - timelineMs(b.expectedDate),
                  );
                return (
                  <Fragment key={project.id}>
                    <TableRow>
                      <TableCell className="py-4 pl-6">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProjectId(expanded ? null : project.id)
                          }
                          className="flex items-start gap-2 text-left"
                        >
                          <ChevronRight
                            className={`mt-0.5 size-4 shrink-0 text-slate-400 transition ${expanded ? 'rotate-90' : ''}`}
                          />
                          <span>
                            <span className="block font-semibold text-slate-900">
                              {project.client} · {project.name}
                            </span>
                            <span className="mt-1 block text-xs text-slate-400">
                              {project.id} · {project.type} · {project.currency}
                            </span>
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="font-semibold text-slate-800">
                        {formatMoney(project.contractAmount, project.currency)}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-emerald-700">
                          {formatMoney(summary.collected, project.currency)}
                        </div>
                        <div className="mt-1 w-28">
                          <Progress
                            value={summary.collectionProgress}
                            className="h-1.5 [&_[data-slot=progress-indicator]]:bg-emerald-500"
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {summary.collectionProgress}%
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-slate-700">
                        {formatMoney(
                          summary.currentMonthCollected,
                          project.currency,
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-blue-700">
                          {formatMoney(summary.dueByMonthEnd, project.currency)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-cyan-700">
                          {formatMoney(
                            summary.nextMonthExpected,
                            project.currency,
                          )}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            summary.overdueAmount
                              ? 'font-semibold text-rose-600'
                              : 'text-slate-400'
                          }
                        >
                          {summary.overdueAmount
                            ? formatMoney(
                                summary.overdueAmount,
                                project.currency,
                              )
                            : '—'}
                        </span>
                        {summary.overdueCount > 0 && (
                          <div className="mt-1 text-[11px] text-rose-500">
                            {summary.overdueCount} 期
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {summary.nextPlan ? (
                          <>
                            <div className="font-medium text-slate-700">
                              {summary.nextPlan.plan.name}
                            </div>
                            <div className="mt-1 text-xs text-slate-400">
                              {shortDate(summary.nextPlan.plan.expectedDate)} ·{' '}
                              {formatMoney(
                                summary.nextPlan.remaining,
                                project.currency,
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">已全部收齐</span>
                        )}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => chooseProject(project, 'finance')}
                        >
                          查看款项
                        </Button>
                      </TableCell>
                    </TableRow>
                    {expanded && (
                      <TableRow className="bg-slate-50/60 hover:bg-slate-50/60">
                        <TableCell colSpan={9} className="px-6 py-4">
                          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                            {projectPlans.map((plan) => {
                              const received = confirmedAmountForPlan(
                                plan.id,
                                paymentRecords,
                              );
                              const remaining = Math.max(
                                0,
                                subtractMoney(plan.plannedAmount, received),
                              );
                              return (
                                <div
                                  key={plan.id}
                                  className="rounded-xl border border-slate-200 bg-white p-4"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <div className="font-semibold text-slate-800">
                                        {plan.name}
                                      </div>
                                      <div className="mt-1 text-xs text-slate-400">
                                        {plan.trigger}
                                      </div>
                                    </div>
                                    <ReceivableStatusPill
                                      status={receivableStatus(
                                        plan,
                                        paymentRecords,
                                      )}
                                    />
                                  </div>
                                  <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
                                    <div>
                                      <div className="text-slate-400">计划</div>
                                      <div className="mt-1 font-semibold text-slate-700">
                                        {formatMoneyCompact(
                                          plan.plannedAmount,
                                          project.currency,
                                        )}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-slate-400">已收</div>
                                      <div className="mt-1 font-semibold text-emerald-700">
                                        {formatMoneyCompact(
                                          received,
                                          project.currency,
                                        )}
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-slate-400">待收</div>
                                      <div className="mt-1 font-semibold text-blue-700">
                                        {formatMoneyCompact(
                                          remaining,
                                          project.currency,
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="mt-3 text-xs text-slate-500">
                                    合同 {shortDate(plan.contractDueDate)} ·
                                    预计 {shortDate(plan.expectedDate)}
                                  </div>
                                </div>
                              );
                            })}
                            {!projectPlans.length && (
                              <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400">
                                尚未建立分期收款计划
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!projects.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合当前筛选条件的项目
          </div>
        )}
        <div className="border-t border-slate-100 bg-blue-50/60 px-6 py-3 text-xs leading-5 text-blue-700">
          <span className="font-semibold">计算口径：</span>本月底前预计待收 =
          预计收款日不晚于 {shortDate(monthEnd)} 的各期计划金额 −
          对应已确认实际到账；下月预估收款 = 预计收款日在{' '}
          {shortDate(nextMonthStart)}—{shortDate(nextMonthEnd)}{' '}
          的各期未收余额。销售登记或付款承诺不计入，冲销会自动加回。合同额按含税口径；一个项目内只使用一种币种，不同币种必须切换后分别汇总。
        </div>
      </section>
    </div>
  );
}

function PortfolioScopeFilters({
  projects,
  filteredCount,
  businessTypes,
  natureFilter,
  setNatureFilter,
  businessTypeFilter,
  setBusinessTypeFilter,
  statusFilter,
  setStatusFilter,
  managerFilter,
  setManagerFilter,
  healthFilter,
  setHealthFilter,
  search,
  setSearch,
  onReset,
}: {
  projects: Project[];
  filteredCount: number;
  businessTypes: BusinessType[];
  natureFilter: '全部项目' | ProjectNature;
  setNatureFilter: (value: '全部项目' | ProjectNature) => void;
  businessTypeFilter: string;
  setBusinessTypeFilter: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  managerFilter: string;
  setManagerFilter: (value: string) => void;
  healthFilter: string;
  setHealthFilter: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  onReset: () => void;
}) {
  const managers = Array.from(
    new Set(projects.map((project) => project.manager)),
  );
  const activeFilters = [
    natureFilter !== '全部项目',
    businessTypeFilter !== '全部业务',
    statusFilter !== '全部状态',
    managerFilter !== '全部负责人',
    healthFilter !== '全部',
    Boolean(search.trim()),
  ].filter(Boolean).length;
  const selectedBusinessType = businessTypes.find(
    (item) => item.id === businessTypeFilter,
  );

  return (
    <section className="mx-auto mb-5 max-w-[1500px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-slate-950">当前查看范围</h2>
            <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
              {filteredCount} / {projects.length} 个项目
            </span>
            {activeFilters > 0 && (
              <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                {activeFilters} 个条件生效
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            指标、甘特图、项目清单、风险与未来节点共用同一范围。
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onReset}
          disabled={!activeFilters}
        >
          <RefreshCw /> 重置筛选
        </Button>
      </div>
      <div className="space-y-4 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap gap-2" aria-label="按项目属性筛选">
          {(['全部项目', ...PROJECT_NATURES] as const).map((nature) => (
            <button
              key={nature}
              type="button"
              onClick={() => setNatureFilter(nature)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${natureFilter === nature ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {nature}
              <span className="ml-1 opacity-60">
                {nature === '全部项目'
                  ? projects.length
                  : projects.filter(
                      (project) => projectNature(project) === nature,
                    ).length}
              </span>
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.25fr_repeat(4,minmax(130px,0.75fr))]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索项目名称、编号或客户"
              aria-label="搜索项目"
              className="h-9 pl-9"
            />
          </div>
          <Select
            value={businessTypeFilter}
            onValueChange={(value) =>
              value && setBusinessTypeFilter(String(value))
            }
          >
            <SelectTrigger className="h-9 w-full bg-white">
              <SelectValue>
                {selectedBusinessType?.name ?? '全部业务类型'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="全部业务">
                全部业务类型 · {projects.length}
              </SelectItem>
              {businessTypes
                .filter((item) => item.status === '启用')
                .sort((a, b) => a.sort - b.sort)
                .map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name} ·{' '}
                    {
                      projects.filter(
                        (project) => project.businessTypeId === item.id,
                      ).length
                    }
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <fieldset
            className="rounded-lg border p-2 text-xs"
            aria-label="项目状态筛选"
          >
            <legend>状态（可多选；未选表示全部）</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  '未开始',
                  '进行中',
                  '阻塞',
                  '已完成',
                  '已取消',
                ] as ProjectStatus[]
              ).map((status) => (
                <label key={status} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={statusFilter.split(',').includes(status)}
                    onChange={(event) => {
                      const values =
                        statusFilter === '全部状态'
                          ? []
                          : statusFilter.split(',');
                      const next = event.target.checked
                        ? [...values, status]
                        : values.filter((value) => value !== status);
                      setStatusFilter(
                        next.length ? next.join(',') : '全部状态',
                      );
                    }}
                  />
                  {status}
                </label>
              ))}
            </div>
          </fieldset>
          <Select
            value={managerFilter}
            onValueChange={(value) => value && setManagerFilter(String(value))}
          >
            <SelectTrigger className="h-9 w-full bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="全部负责人">全部负责人</SelectItem>
              {managers.map((manager) => (
                <SelectItem key={manager} value={manager}>
                  {manager}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={healthFilter}
            onValueChange={(value) => value && setHealthFilter(String(value))}
          >
            <SelectTrigger className="h-9 w-full bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="全部">全部健康度</SelectItem>
              {(['正常', '预警', '严重'] as Health[]).map((health) => (
                <SelectItem key={health} value={health}>
                  {health}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {selectedBusinessType && (
          <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
            已按主业务类型「{selectedBusinessType.name}
            」精确匹配；不会把「综合出海」按其交付内容重复计入。
          </div>
        )}
      </div>
    </section>
  );
}

function PortfolioView({
  projects,
  milestonePlans,
  receivablePlans,
  paymentRecords,
  canViewFinance,
  canCreateProject,
  healthFilter,
  setHealthFilter,
  chooseProject,
  setNewProjectOpen,
  onBusinessTypeFilter,
}: {
  projects: Project[];
  milestonePlans: Record<string, Milestone[]>;
  receivablePlans: ReceivablePlan[];
  paymentRecords: PaymentRecord[];
  canViewFinance: boolean;
  canCreateProject: boolean;
  healthFilter: string;
  setHealthFilter: (value: string) => void;
  chooseProject: (project: Project, startTab?: ProjectWorkspaceTab) => void;
  setNewProjectOpen: (open: boolean) => void;
  onBusinessTypeFilter: (businessTypeId: string) => void;
}) {
  const [mode, setMode] = useState<'delivery' | 'finance'>('delivery');
  const customerProjects = projects.filter(
    (project) => projectNature(project) === '客户项目',
  );
  if (mode === 'finance' && canViewFinance)
    return (
      <FinancePortfolioView
        projects={customerProjects}
        receivablePlans={receivablePlans}
        paymentRecords={paymentRecords}
        healthFilter={healthFilter}
        setHealthFilter={setHealthFilter}
        chooseProject={chooseProject}
        setNewProjectOpen={setNewProjectOpen}
        canCreateProject={canCreateProject}
        onModeChange={setMode}
      />
    );
  const averageActual = projects.length
    ? Math.round(
        projects.reduce((sum, project) => sum + project.actual, 0) /
          projects.length,
      )
    : 0;
  const averagePlanned = projects.length
    ? Math.round(
        projects.reduce((sum, project) => sum + project.planned, 0) /
          projects.length,
      )
    : 0;
  const variance = averageActual - averagePlanned;
  const healthCounts: Record<Health, number> = {
    正常: projects.filter((project) => project.health === '正常').length,
    预警: projects.filter((project) => project.health === '预警').length,
    严重: projects.filter((project) => project.health === '严重').length,
  };
  const upcomingMilestones = projects
    .flatMap((project) =>
      (
        milestonePlans[project.id] ?? getProjectWorkspace(project).milestones
      ).map((milestone) => ({
        project,
        milestone: hydrateMilestone(milestone, project),
      })),
    )
    .filter(({ milestone }) => {
      const days = (timelineMs(milestone.due) - timelineMs(TODAY)) / DAY_MS;
      return milestone.state !== '已完成' && days >= 0 && days <= 14;
    })
    .sort((a, b) => timelineMs(a.milestone.due) - timelineMs(b.milestone.due));
  const riskProjects = projects
    .filter(
      (project) =>
        project.health !== '正常' || project.blocked > 0 || project.overdue > 0,
    )
    .sort((a, b) => b.blocked + b.overdue - (a.blocked + a.overdue));
  const ownerLoads = new Map<string, number>();
  projects
    .filter(
      (project) => project.status === '进行中' || project.status === '阻塞',
    )
    .forEach((project) =>
      ownerLoads.set(
        project.manager,
        (ownerLoads.get(project.manager) ?? 0) + 1,
      ),
    );
  const overloadedOwners = [...ownerLoads.values()].filter(
    (count) => count >= 3,
  ).length;
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <PortfolioModeSwitch
        mode="delivery"
        canViewFinance={canViewFinance}
        onChange={setMode}
      />
      <section className="command-strip overflow-hidden rounded-2xl bg-[#102346] p-5 text-white shadow-[0_16px_50px_rgb(15_35_70/12%)] sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-blue-200/60">
              <CircleDot className="size-3.5 text-emerald-400" /> 交付态势 ·
              实时
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-2">
              <span className="text-4xl font-semibold tracking-tight">
                {averageActual}%
              </span>
              <span className="pb-1 text-sm text-blue-100/60">
                组合实际进度
              </span>
              <span
                className={`mb-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${variance < 0 ? 'bg-rose-400/15 text-rose-200' : 'bg-emerald-400/15 text-emerald-200'}`}
              >
                {variance < 0 ? '低于' : '高于'}计划 {Math.abs(variance)}%
              </span>
            </div>
            <div className="mt-5 h-2 max-w-xl overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-400 via-cyan-400 to-emerald-400"
                style={{ width: `${averageActual}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/8 bg-white/5 p-2">
            {(
              [
                ['正常', healthCounts.正常, 'text-emerald-300'],
                ['预警', healthCounts.预警, 'text-amber-300'],
                ['严重', healthCounts.严重, 'text-rose-300'],
              ] as Array<[Health, number, string]>
            ).map(([label, value, tone]) => (
              <div
                key={label}
                className="rounded-xl px-3 py-3 text-center hover:bg-white/5"
              >
                <div className={`text-2xl font-semibold ${tone}`}>{value}</div>
                <div className="mt-1 text-xs text-blue-100/50">{label}项目</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={BriefcaseBusiness}
          label="进行中项目"
          value={String(
            projects.filter(
              (project) =>
                project.status === '进行中' || project.status === '阻塞',
            ).length,
          )}
          detail={`当前范围共 ${projects.length} 个项目`}
          tone="blue"
        />
        <MetricCard
          icon={CalendarDays}
          label="未来14天里程碑"
          value={String(upcomingMilestones.length)}
          detail={`其中 ${upcomingMilestones.filter((item) => item.milestone.clientAcceptance).length} 个需要客户验收`}
          tone="green"
        />
        <MetricCard
          icon={AlertTriangle}
          label="存在阻塞的项目"
          value={String(
            projects.filter(
              (project) => project.blocked > 0 || project.status === '阻塞',
            ).length,
          )}
          detail={`${projects.reduce((sum, project) => sum + project.blocked, 0)} 个阻塞事项`}
          tone="red"
        />
        <MetricCard
          icon={Users}
          label="多项目负责人"
          value={String(overloadedOwners)}
          detail="当前范围同时负责 3 个及以上活跃项目"
          tone="amber"
        />
      </section>

      <MultiProjectGantt
        projects={projects}
        milestonePlans={milestonePlans}
        chooseProject={chooseProject}
      />

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="panel-card overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                项目组合
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                实际进度、计划基线与风险同屏对比
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={healthFilter}
                onValueChange={(value) =>
                  value && setHealthFilter(String(value))
                }
              >
                <SelectTrigger className="h-9 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="全部">全部健康度</SelectItem>
                  <SelectItem value="正常">正常</SelectItem>
                  <SelectItem value="预警">预警</SelectItem>
                  <SelectItem value="严重">严重</SelectItem>
                </SelectContent>
              </Select>
              {canCreateProject && (
                <Button
                  variant="outline"
                  className="h-9"
                  onClick={() => setNewProjectOpen(true)}
                >
                  <Plus /> 添加
                </Button>
              )}
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6 text-xs text-slate-500">
                  项目 / 归属
                </TableHead>
                <TableHead className="text-xs text-slate-500">健康度</TableHead>
                <TableHead className="text-xs text-slate-500">
                  项目进度
                </TableHead>
                <TableHead className="text-xs text-slate-500">
                  下一节点
                </TableHead>
                <TableHead className="text-xs text-slate-500">负责人</TableHead>
                <TableHead className="pr-5 text-right text-xs text-slate-500">
                  风险
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((project) => (
                <TableRow
                  key={project.id}
                  className="cursor-pointer"
                  onClick={() => chooseProject(project)}
                >
                  <TableCell className="py-4 pl-6">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      <span>{projectDisplayName(project)}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${projectNature(project) === '客户项目' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}
                      >
                        {projectNature(project)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                      <span>{project.id} ·</span>
                      <button
                        type="button"
                        className="rounded px-1 py-0.5 font-semibold text-blue-600 hover:bg-blue-50"
                        onClick={(event) => {
                          event.stopPropagation();
                          if (project.businessTypeId)
                            onBusinessTypeFilter(project.businessTypeId);
                        }}
                        title={`只查看${project.type}项目`}
                      >
                        {project.type}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <HealthPill health={project.health} />
                  </TableCell>
                  <TableCell>
                    <ProgressPair
                      actual={project.actual}
                      planned={project.planned}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-slate-700">
                      {project.next.split(' · ')[0]}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {project.next.split(' · ')[1]}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                        {project.manager[0]}
                      </span>
                      <span className="text-sm text-slate-700">
                        {project.manager}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <span
                      className={
                        project.blocked
                          ? 'font-semibold text-rose-600'
                          : 'text-slate-400'
                      }
                    >
                      {project.blocked ? `${project.blocked} 阻塞` : '—'}
                    </span>
                    <ChevronRight className="ml-2 inline size-4 text-slate-300" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {projects.length === 0 && (
            <div className="px-6 py-14 text-center text-sm text-slate-400">
              没有符合当前筛选条件的项目
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="panel-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-950">
                风险聚焦
              </h2>
              <span className="rounded-md bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-600">
                {riskProjects.length} 项
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {riskProjects.slice(0, 4).map((project) => (
                <button
                  key={project.id}
                  onClick={() => chooseProject(project)}
                  className="group flex w-full items-start gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-slate-200 hover:bg-slate-50"
                >
                  <span
                    className={`mt-1 size-2 shrink-0 rounded-full ${project.health === '严重' ? 'bg-rose-500' : 'bg-amber-500'}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-800">
                      {project.blocked
                        ? `${project.blocked} 个阻塞需协调`
                        : project.overdue
                          ? `${project.overdue} 项已逾期`
                          : '项目进度需关注'}
                    </span>
                    <span className="mt-1 block text-xs text-slate-400">
                      {projectParty(project)} ·{' '}
                      {project.actual - project.planned >= 0
                        ? '进度正常'
                        : `偏差 ${project.actual - project.planned}%`}
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 text-slate-300 transition group-hover:text-blue-500" />
                </button>
              ))}
              {!riskProjects.length && (
                <div className="rounded-xl bg-emerald-50 px-4 py-6 text-center text-sm text-emerald-700">
                  当前范围没有风险项目
                </div>
              )}
            </div>
          </div>
          <div className="panel-card p-5">
            <h2 className="text-base font-semibold text-slate-950">未来节点</h2>
            <div className="mt-4 space-y-4">
              {upcomingMilestones
                .slice(0, 5)
                .map(({ project, milestone }, index) => (
                  <button
                    key={`${project.id}-${milestone.name}`}
                    type="button"
                    onClick={() => chooseProject(project)}
                    className="relative flex w-full gap-3 text-left"
                  >
                    {index < Math.min(4, upcomingMilestones.length - 1) && (
                      <span className="absolute left-[19px] top-9 h-5 w-px bg-slate-100" />
                    )}
                    <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-600">
                      {shortDate(milestone.due)}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-800">
                        {milestone.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {projectParty(project)}
                        {milestone.clientAcceptance ? ' · 客户验收' : ''}
                      </div>
                    </div>
                  </button>
                ))}
              {!upcomingMilestones.length && (
                <div className="text-sm text-slate-400">
                  当前范围未来 14 天暂无里程碑
                </div>
              )}
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}

function MultiProjectGantt({
  projects,
  milestonePlans,
  chooseProject,
}: {
  projects: Project[];
  milestonePlans: Record<string, Milestone[]>;
  chooseProject: (project: Project) => void;
}) {
  if (!projects.length) return null;
  const earliest = projects.reduce(
    (value, project) =>
      timelineMs(project.start) < timelineMs(value) ? project.start : value,
    projects[0].start,
  );
  const latest = projects.reduce(
    (value, project) =>
      timelineMs(project.due) > timelineMs(value) ? project.due : value,
    projects[0].due,
  );
  const rangeStart = addDays(earliest, -3);
  const rangeEnd = addDays(latest, 4);
  const ticks = timelineTicks(rangeStart, rangeEnd, 14);
  const todayPosition = ganttPosition(TODAY, rangeStart, rangeEnd);
  const projectTone: Record<Health, string> = {
    正常: 'bg-blue-500',
    预警: 'bg-amber-500',
    严重: 'bg-rose-500',
  };

  return (
    <section className="gantt-single panel-card overflow-hidden p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <ChartGantt className="size-5 text-blue-600" />
            <h2 className="font-semibold text-slate-950">多项目甘特图</h2>
            <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
              组合视图
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            一行一个项目，对比合同周期、实际进度、关键里程碑与客户验收节点
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-blue-500" />
            正常
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-amber-500" />
            预警
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-rose-500" />
            严重
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rotate-45 bg-violet-500" />
            客户验收
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[1080px]">
          <div className="grid grid-cols-[280px_minmax(760px,1fr)] border-b border-slate-100 bg-slate-50/70">
            <div className="px-6 py-3 text-xs font-semibold text-slate-500">
              项目 / 合同周期
            </div>
            <div className="relative h-12 border-l border-slate-100">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute inset-y-0 border-l border-slate-200/80"
                  style={{
                    left: `${ganttPosition(tick, rangeStart, rangeEnd)}%`,
                  }}
                >
                  <span className="absolute left-2 top-3 whitespace-nowrap text-xs font-medium text-slate-400">
                    {shortDate(tick)}
                  </span>
                </span>
              ))}
              <span
                className="absolute inset-y-0 z-10 border-l-2 border-rose-400"
                style={{ left: `${todayPosition}%` }}
              >
                <span className="absolute -left-5 -top-0.5 rounded-b-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  今天
                </span>
              </span>
            </div>
          </div>
          {projects.map((project) => {
            const baseWorkspace = getProjectWorkspace(project);
            const workspace = {
              ...baseWorkspace,
              milestones:
                milestonePlans[project.id] ?? baseWorkspace.milestones,
            };
            const acceptanceDates = workspace.milestones
              .filter(
                (milestone) =>
                  hydrateMilestone(milestone, project).clientAcceptance,
              )
              .map((milestone) => milestone.due);
            return (
              <div
                key={project.id}
                className="grid grid-cols-[280px_minmax(760px,1fr)] border-b border-slate-100 last:border-b-0"
              >
                <button
                  className="group px-6 py-4 text-left hover:bg-slate-50"
                  onClick={() => chooseProject(project)}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                      {projectDisplayName(project)}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-slate-300 group-hover:text-blue-500" />
                  </span>
                  <span className="mt-1.5 block text-xs text-slate-400">
                    {shortDate(project.start)}—{shortDate(project.due)} ·{' '}
                    {project.manager}
                  </span>
                </button>
                <div className="relative min-h-16 border-l border-slate-100 gantt-grid">
                  {ticks.map((tick) => (
                    <span
                      key={tick}
                      className="absolute inset-y-0 border-l border-slate-100"
                      style={{
                        left: `${ganttPosition(tick, rangeStart, rangeEnd)}%`,
                      }}
                    />
                  ))}
                  <span
                    className="absolute inset-y-0 z-10 border-l border-rose-300"
                    style={{ left: `${todayPosition}%` }}
                  />
                  <div
                    className={`absolute top-5 h-6 overflow-hidden rounded-md ${projectTone[project.health]} shadow-sm`}
                    style={{
                      left: `${ganttPosition(project.start, rangeStart, rangeEnd)}%`,
                      width: `${ganttWidth(project.start, project.due, rangeStart, rangeEnd)}%`,
                    }}
                    title={`${projectDisplayName(project)}：${project.actual}%`}
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-slate-950/20"
                      style={{ width: `${project.actual}%` }}
                    />
                    <span className="relative z-10 block truncate px-2 pt-1 text-[11px] font-semibold text-white">
                      {project.actual}%
                    </span>
                  </div>
                  {workspace.milestones.map((milestone) => (
                    <span
                      key={milestone.name}
                      className={`absolute top-[17px] z-20 size-3 -translate-x-1/2 rounded-full border-2 border-white shadow-sm ${milestone.state === '已完成' ? 'bg-emerald-500' : milestone.state === '阻塞' ? 'bg-rose-600' : 'bg-slate-700'}`}
                      style={{
                        left: `${ganttPosition(milestone.due, rangeStart, rangeEnd)}%`,
                      }}
                      title={`${milestone.name} · ${milestone.due}`}
                    />
                  ))}
                  {acceptanceDates.map((date, index) => (
                    <span
                      key={`${date}-${index}`}
                      className="absolute top-[9px] z-30 size-2.5 -translate-x-1/2 rotate-45 border border-white bg-violet-500 shadow-sm"
                      style={{
                        left: `${ganttPosition(date, rangeStart, rangeEnd)}%`,
                      }}
                      title={`客户验收 · ${date}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-500">
        点击项目名称可进入单项目甘特图；彩色条内深色部分表示实际完成进度。
      </div>
    </section>
  );
}

type GanttRow = {
  id: string;
  label: string;
  meta: string;
  start: string;
  end: string;
  baselineEnd?: string;
  status: ProjectStatus;
  progress: number;
  kind: '里程碑' | '任务';
  responsibility: '内部' | '客户';
  clientAcceptance: boolean;
  milestone?: Milestone;
  task?: Task;
};

export function SingleProjectGantt({
  project,
  workspace,
  tasks,
  canManage,
  onAddMilestone,
  onEditMilestone,
  onDeleteMilestone,
  onAddTask,
  onEditTask,
  onDeleteTask,
  today = TODAY,
}: {
  project: Project;
  workspace: ProjectWorkspace;
  tasks: Task[];
  canManage: boolean;
  onAddMilestone: () => void;
  onEditMilestone: (milestone: Milestone) => void;
  onDeleteMilestone: (milestone: Milestone) => void;
  onAddTask: (milestoneName: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  today?: string;
}) {
  const [showTasks, setShowTasks] = useState(true);
  const [collapsedMilestones, setCollapsedMilestones] = useState<string[]>([]);
  const rangeStart = addDays(project.start, -2);
  const rangeEnd = addDays(project.due, 2);
  const interval =
    (timelineMs(rangeEnd) - timelineMs(rangeStart)) / DAY_MS > 70 ? 14 : 7;
  const ticks = timelineTicks(rangeStart, rangeEnd, interval);
  const todayPosition = ganttPosition(today, rangeStart, rangeEnd);
  const milestoneNames = new Set(
    workspace.milestones.map((milestone) => milestone.name),
  );
  const rows: GanttRow[] = workspace.milestones.flatMap((milestone) => {
    const details = hydrateMilestone(milestone, project);
    const milestoneTasks = tasks.filter(
      (task) => task.milestone === milestone.name,
    );
    const milestoneRow: GanttRow = {
      id: `M-${milestone.name}`,
      label: milestone.name,
      meta: `${milestone.owner} · 权重 ${milestone.weight}% · ${milestoneTasks.length} 项任务${details.clientAcceptance ? ' · 客户验收' : ''}`,
      start: milestone.start,
      end: milestone.due,
      baselineEnd: milestone.baselineDue,
      status: milestone.state,
      progress: milestone.progress,
      kind: '里程碑',
      responsibility: '内部',
      clientAcceptance: Boolean(details.clientAcceptance),
      milestone,
    };
    if (!showTasks || collapsedMilestones.includes(milestone.name))
      return [milestoneRow];
    const taskRows = milestoneTasks.map(
      (task): GanttRow => ({
        id: task.id,
        label: task.parentTaskId ? `↳ ${task.title}` : task.title,
        meta: `${task.owner} · ${task.effort} 人日 · ${task.responsibility}${task.parentTaskId ? ' · 子任务' : ''}`,
        start: task.start,
        end: task.end,
        status: task.status,
        progress:
          task.status === '已完成'
            ? 100
            : task.status === '进行中'
              ? 55
              : task.status === '阻塞'
                ? 45
                : 0,
        kind: '任务',
        responsibility: task.responsibility,
        clientAcceptance: false,
        task,
      }),
    );
    return [milestoneRow, ...taskRows];
  });
  if (showTasks) {
    tasks
      .filter((task) => !milestoneNames.has(task.milestone))
      .forEach((task) =>
        rows.push({
          id: task.id,
          label: task.parentTaskId ? `↳ ${task.title}` : task.title,
          meta: `${task.owner} · 原节点：${task.milestone}${task.parentTaskId ? ' · 子任务' : ''}`,
          start: task.start,
          end: task.end,
          status: task.status,
          progress:
            task.status === '已完成' ? 100 : task.status === '进行中' ? 55 : 0,
          kind: '任务',
          responsibility: task.responsibility,
          clientAcceptance: false,
          task,
        }),
      );
  }
  const barTone = (status: ProjectStatus, responsibility: '内部' | '客户') =>
    responsibility === '客户'
      ? 'bg-violet-500'
      : status === '已完成'
        ? 'bg-emerald-500'
        : status === '阻塞'
          ? 'bg-rose-500'
          : status === '未开始'
            ? 'bg-slate-400'
            : status === '已取消'
              ? 'bg-slate-300'
              : 'bg-blue-600';

  return (
    <section className="gantt-single panel-card overflow-hidden p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ChartGantt className="size-5 text-blue-600" />
            <h3 className="font-semibold text-slate-950">单项目甘特图</h3>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
              {shortDate(project.start)}—{shortDate(project.due)}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            任务按所属里程碑分组；
            {canManage
              ? '可直接在左侧新增、修改或删除节点与任务'
              : '当前账号以只读方式查看排期'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowTasks((value) => !value)}
          >
            {showTasks ? <ChevronUp /> : <ChevronDown />}
            {showTasks ? '收起任务' : '展开任务'}
          </Button>
          {canManage && (
            <>
              <Button variant="outline" size="sm" onClick={onAddMilestone}>
                <Plus /> 新增里程碑
              </Button>
              <Button
                size="sm"
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => onAddTask(workspace.milestones[0]?.name ?? '')}
              >
                <Plus /> 新增任务
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500 sm:px-6">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-slate-300" />
          原计划
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-blue-600" />
          进行中
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-emerald-500" />
          已完成
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-rose-500" />
          阻塞
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-violet-500" />
          客户责任方
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rotate-45 bg-violet-500" />
          客户验收点
        </span>
      </div>
      <GanttViewport targets={rows.map((row) => ({ id: row.id, label: `${row.kind} · ${row.label}`, detail: `${row.start} 至 ${row.end} · ${row.status}` }))}>
        <div className="gantt-chart min-w-[1150px]">
          <div className="grid grid-cols-[390px_minmax(760px,1fr)] border-b border-slate-100 bg-white">
            <div className="px-6 py-3 text-xs font-semibold text-slate-500">
              里程碑 / 对应任务 / 快捷操作
            </div>
            <div className="relative h-12 border-l border-slate-100">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute inset-y-0 border-l border-slate-200"
                  style={{
                    left: `${ganttPosition(tick, rangeStart, rangeEnd)}%`,
                  }}
                >
                  <span className="absolute left-2 top-3 whitespace-nowrap text-xs font-medium text-slate-400">
                    {shortDate(tick)}
                  </span>
                </span>
              ))}
              <span
                className="absolute inset-y-0 z-20 border-l-2 border-rose-400"
                style={{ left: `${todayPosition}%` }}
              >
                <span className="absolute -left-5 -top-0.5 rounded-b-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  今天
                </span>
              </span>
            </div>
          </div>
          {rows.map((row) => {
            const delayDays = row.baselineEnd
              ? Math.max(
                  0,
                  Math.round(
                    (timelineMs(row.end) - timelineMs(row.baselineEnd)) /
                      DAY_MS,
                  ),
                )
              : 0;
            return (
              <div
                key={row.id}
                className={`grid grid-cols-[390px_minmax(760px,1fr)] border-b border-slate-100 last:border-b-0 ${row.kind === '任务' ? 'bg-slate-50/45' : 'bg-white'}`}
              >
                <div
                  className={`flex items-center gap-3 px-6 py-3.5 ${row.kind === '任务' ? 'pl-11' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {row.milestone && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${!showTasks || collapsedMilestones.includes(row.label) ? '展开' : '收起'}${row.label}任务`}
                          aria-expanded={
                            showTasks &&
                            !collapsedMilestones.includes(row.label)
                          }
                          onClick={() => {
                            setShowTasks(true);
                            setCollapsedMilestones((current) =>
                              !showTasks || current.includes(row.label)
                                ? current.filter((name) => name !== row.label)
                                : [...current, row.label],
                            );
                          }}
                        >
                          {!showTasks ||
                          collapsedMilestones.includes(row.label) ? (
                            <ChevronRight />
                          ) : (
                            <ChevronDown />
                          )}
                        </Button>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${row.kind === '任务' ? 'bg-white text-slate-500 ring-1 ring-slate-200' : 'bg-blue-50 text-blue-700'}`}
                      >
                        {row.kind}
                      </span>
                      <span className="truncate text-sm font-semibold text-slate-800">
                        {row.label}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-400">
                      {row.meta} · {shortDate(row.start)}—{shortDate(row.end)}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      {row.milestone && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-blue-600"
                          onClick={() => onAddTask(row.milestone?.name ?? '')}
                          title={`在「${row.label}」下新增任务`}
                          aria-label={`在${row.label}下新增任务`}
                        >
                          <Plus className="size-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          row.milestone
                            ? onEditMilestone(row.milestone)
                            : row.task && onEditTask(row.task)
                        }
                        title={`修改${row.kind}`}
                        aria-label={`修改${row.label}`}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() =>
                          row.milestone
                            ? onDeleteMilestone(row.milestone)
                            : row.task && onDeleteTask(row.task)
                        }
                        title={`删除${row.kind}`}
                        aria-label={`删除${row.label}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
                <div className="gantt-track relative min-h-[62px] border-l border-slate-100">
                  {ticks.map((tick) => (
                    <span
                      key={tick}
                      className="absolute inset-y-0 border-l border-slate-100"
                      style={{
                        left: `${ganttPosition(tick, rangeStart, rangeEnd)}%`,
                      }}
                    />
                  ))}
                  <span
                    className="absolute inset-y-0 z-10 border-l border-rose-300"
                    style={{ left: `${todayPosition}%` }}
                  />
                  {row.baselineEnd && (
                    <div
                      className="absolute top-[44px] h-1.5 rounded-full bg-slate-300"
                      style={{
                        left: `${ganttPosition(row.start, rangeStart, rangeEnd)}%`,
                        width: `${ganttWidth(row.start, row.baselineEnd, rangeStart, rangeEnd)}%`,
                      }}
                      title={`原计划完成 ${row.baselineEnd}`}
                    />
                  )}
                  <button type="button"
                    className={`gantt-task-bar absolute top-[20px] h-5 overflow-hidden rounded-md ${barTone(row.status, row.responsibility)}`}
                    data-gantt-id={row.id}
                    tabIndex={0}
                    aria-label={`聚焦${row.label}：${row.start}至${row.end}，${row.status}`}
                    style={{
                      left: `${ganttPosition(row.start, rangeStart, rangeEnd)}%`,
                      width: `${ganttWidth(row.start, row.end, rangeStart, rangeEnd)}%`,
                    }}
                    title={`${row.label} · ${row.status} · ${row.start} 至 ${row.end}；双击居中放大`}
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-slate-950/20"
                      style={{ width: `${row.progress}%` }}
                    />
                    {ganttWidth(row.start, row.end, rangeStart, rangeEnd) > 8 && <span className="gantt-bar-label">{row.label}</span>}
                  </button>
                  {row.clientAcceptance && (
                    <span
                      className="absolute top-[17px] z-30 size-3 -translate-x-1/2 rotate-45 border-2 border-white bg-violet-600 shadow-sm"
                      style={{
                        left: `${ganttPosition(row.end, rangeStart, rangeEnd)}%`,
                      }}
                      title={`客户验收点 · ${row.label}`}
                    />
                  )}
                  {delayDays > 0 && (
                    <span
                      className="absolute top-[21px] z-20 -translate-x-1/2 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600"
                      style={{
                        left: `${ganttPosition(row.end, rangeStart, rangeEnd)}%`,
                      }}
                    >
                      +{delayDays}天
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </GanttViewport>
      <div className="border-t border-slate-100 bg-slate-50 px-6 py-3 text-xs text-slate-600">
        在任一入口保存后，列表、单项目甘特图和多项目甘特图立即读取同一份数据；删除记录仍可在“修改记录”中追溯。
      </div>
    </section>
  );
}

type DocumentCenterViewKey =
  | '资料工作台'
  | '客户资料'
  | '项目前期资料'
  | '项目交付资料'
  | '重要档案'
  | '待确认'
  | '历史资料';

function StorageBackendIcon({ backend }: { backend: DocumentStorageBackend }) {
  if (backend === '云对象存储') return <CloudUpload className="size-4" />;
  if (backend === '独立服务器') return <Server className="size-4" />;
  if (backend === '本地部署') return <HardDrive className="size-4" />;
  return <GitBranch className="size-4" />;
}

function DocumentStoragePolicy({
  backend,
  canConfigure,
  onChange,
}: {
  backend: SystemStorageBackend;
  canConfigure: boolean;
  onChange: (backend: SystemStorageBackend) => void;
}) {
  return (
    <section className="panel-card overflow-hidden p-0">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Database className="size-5 text-blue-600" />
            <h3 className="font-semibold text-slate-950">文件存储策略</h3>
            <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
              当前：{backend}
            </span>
          </div>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">
            当前为本地演示：文件实际保存在此浏览器，云与服务器选项仅记录目标策略。代码继续保存在
            GitHub；既有文件位置不变。
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
          <GitBranch className="size-3.5" /> 代码唯一来源：GitHub
        </span>
      </div>
      <div className="grid gap-px bg-slate-100 md:grid-cols-3">
        {SYSTEM_STORAGE_BACKENDS.map((option) => {
          const selected = backend === option.value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={!canConfigure}
              onClick={() => onChange(option.value)}
              className={`bg-white px-5 py-4 text-left transition-colors sm:px-6 ${selected ? 'ring-2 ring-inset ring-blue-500' : canConfigure ? 'hover:bg-blue-50/40' : 'cursor-default'} `}
              aria-pressed={selected}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <span
                  className={`flex size-8 items-center justify-center rounded-lg ${selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}
                >
                  <StorageBackendIcon backend={option.value} />
                </span>
                {option.title}
                {selected && (
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">
                    使用中
                  </span>
                )}
              </span>
              <span className="mt-2 block text-xs leading-5 text-slate-500">
                {option.detail}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function DocumentCenterView({
  documents,
  projects,
  tasks,
  milestonePlans,
  storageBackend,
  onStorageBackendChange,
  currentUserName,
  canViewRestricted,
  canManage,
  canConfigureStorage,
  onTransfer,
  onSaveDocument,
  onOpenProject,
}: {
  documents: ProjectDocument[];
  projects: Project[];
  tasks: Task[];
  milestonePlans: Record<string, Milestone[]>;
  storageBackend: SystemStorageBackend;
  onStorageBackendChange: (backend: SystemStorageBackend) => void;
  currentUserName: string;
  canViewRestricted: boolean;
  canManage: boolean;
  canConfigureStorage: boolean;
  onTransfer: (opportunityId: string, targetProjectId: string) => void;
  onSaveDocument: (
    projectId: string,
    originalId: string | null,
    document: ProjectDocumentDraft,
    reason: string,
  ) => void;
  onOpenProject: (projectId: string) => void;
}) {
  const [activeView, setActiveView] =
    useState<DocumentCenterViewKey>('资料工作台');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('全部分类');
  const [sourceFilter, setSourceFilter] = useState('全部来源');
  const [centerNotice, setCenterNotice] = useState('');
  const [uploadProjectId, setUploadProjectId] = useState(projects[0]?.id ?? '');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [centerEditingDocument, setCenterEditingDocument] =
    useState<ProjectDocument | null>(null);
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const uploadProject = projectById.get(uploadProjectId) ?? projects[0];
  const accessibleDocuments = documents;
  const activeDocuments = accessibleDocuments.filter(
    (document) => document.status !== '已作废',
  );
  const customerDocuments = activeDocuments.filter(
    (document) => document.originStage === '客户资料',
  );
  const opportunityDocuments = activeDocuments.filter((document) =>
    Boolean(document.opportunityId),
  );
  const deliveryDocuments = activeDocuments.filter((document) =>
    Boolean(document.projectId),
  );
  const pendingTransferDocuments = opportunityDocuments.filter(
    (document) => document.transferState === '待移交',
  );
  const pendingConfirmationDocuments = activeDocuments.filter(
    (document) => document.status === '待确认',
  );
  const importantDocuments = activeDocuments.filter(
    (document) => document.important,
  );

  const allViewItems: Array<{
    key: DocumentCenterViewKey;
    count: number;
    restricted?: boolean;
  }> = [
    { key: '资料工作台', count: activeDocuments.length },
    {
      key: '客户资料',
      count: customerDocuments.length,
      restricted: true,
    },
    {
      key: '项目前期资料',
      count: opportunityDocuments.length,
      restricted: true,
    },
    { key: '项目交付资料', count: deliveryDocuments.length },
    { key: '重要档案', count: importantDocuments.length },
    { key: '待确认', count: pendingConfirmationDocuments.length },
    {
      key: '历史资料',
      count: accessibleDocuments.filter(
        (document) => document.status === '已作废',
      ).length,
    },
  ];
  const viewItems = allViewItems.filter(
    (item) => !item.restricted || canViewRestricted,
  );

  const normalizedSearch = search.trim().toLowerCase();
  const filteredDocuments = accessibleDocuments
    .filter((document) => {
      const project = document.projectId
        ? projectById.get(document.projectId)
        : undefined;
      const matchesView =
        activeView === '历史资料'
          ? document.status === '已作废'
          : document.status !== '已作废' &&
            (activeView === '资料工作台' ||
              (activeView === '客户资料' &&
                document.originStage === '客户资料') ||
              (activeView === '项目前期资料' &&
                Boolean(document.opportunityId)) ||
              (activeView === '项目交付资料' && Boolean(document.projectId)) ||
              (activeView === '重要档案' && document.important) ||
              (activeView === '待确认' && document.status === '待确认'));
      const matchesCategory =
        categoryFilter === '全部分类' || document.category === categoryFilter;
      const matchesSource =
        sourceFilter === '全部来源' || document.source === sourceFilter;
      const matchesSearch =
        !normalizedSearch ||
        [
          document.title,
          document.location,
          document.customerName,
          document.opportunityId,
          document.opportunityName,
          document.version,
          project?.name,
          project?.client,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(normalizedSearch),
          );
      return matchesView && matchesCategory && matchesSource && matchesSearch;
    })
    .sort((left, right) => {
      const priority = (document: ProjectDocument) =>
        document.transferState === '待移交'
          ? 0
          : document.status === '待确认'
            ? 1
            : document.important
              ? 2
              : 3;
      return priority(left) - priority(right);
    });
  const displayedDocuments =
    activeView === '资料工作台'
      ? filteredDocuments.slice(0, 8)
      : filteredDocuments;
  const transferOpportunity = pendingTransferDocuments.find(
    (document) => document.opportunityId && document.targetProjectId,
  );
  const transferProject = transferOpportunity?.targetProjectId
    ? projectById.get(transferOpportunity.targetProjectId)
    : undefined;

  async function openDocument(document: ProjectDocument) {
    if (hasUploadedProjectFile(document)) {
      try {
        const opened = await openCachedProjectFile(document);
        setCenterNotice(
          opened
            ? `已打开「${document.title}」。`
            : '当前浏览器中没有找到该文件内容，请重新上传后再打开。',
        );
      } catch {
        setCenterNotice('文件读取失败，请检查浏览器文件存储权限后重试。');
      }
      return;
    }
    if (document.projectId) {
      if (
        isGithubProjectDocument(document) &&
        hasValidGithubLocation(document)
      ) {
        window.open(document.location, '_blank', 'noopener,noreferrer');
        setCenterNotice(`已打开「${document.title}」的 GitHub 位置。`);
        return;
      }
      setCenterNotice(
        isGithubProjectDocument(document)
          ? '请先补充有效的 GitHub 仓库、目录、Commit 或 Release 链接。'
          : '项目资料不再跳转飞书或企业微信，请直接上传文件到系统。',
      );
      return;
    }
    if (/^https?:\/\//i.test(document.location)) {
      window.open(document.location, '_blank', 'noopener,noreferrer');
      setCenterNotice(`已打开「${document.title}」的来源系统。`);
      return;
    }
    if (document.source === '公司服务器') {
      try {
        await navigator.clipboard.writeText(document.location);
        setCenterNotice('服务器路径已复制，可通过内部文件门户或桌面助手打开。');
      } catch {
        setCenterNotice(`服务器路径：${document.location}`);
      }
      return;
    }
    setCenterNotice(
      `当前为 Demo 资料入口：${document.location}；接入${document.source}后可直接打开。`,
    );
  }

  function editProjectDocument(document: ProjectDocument) {
    if (!document.projectId) return;
    setUploadProjectId(document.projectId);
    setCenterEditingDocument(document);
    setUploadDialogOpen(true);
  }

  function handleDocumentAction(document: ProjectDocument) {
    if (document.projectId) {
      const needsFileUpload =
        !isGithubProjectDocument(document) && !hasUploadedProjectFile(document);
      const needsGithubLink =
        isGithubProjectDocument(document) && !hasValidGithubLocation(document);
      if (needsFileUpload || needsGithubLink) {
        if (canManage) {
          editProjectDocument(document);
        } else {
          setCenterNotice(
            needsGithubLink
              ? '该代码资料尚未补充有效 GitHub 链接，请联系项目负责人。'
              : '该项目资料尚未上传到系统，请联系项目负责人完成上传。',
          );
        }
        return;
      }
    }
    void openDocument(document);
  }

  function contextLabel(document: ProjectDocument) {
    const project = document.projectId
      ? projectById.get(document.projectId)
      : undefined;
    if (project)
      return `${projectDisplayName(project)} · ${documentAssociationLabel(document)}`;
    if (document.opportunityId)
      return `${document.opportunityId} · ${document.opportunityName ?? '项目前置'}`;
    return `${document.customerName ?? '未关联客户'} · 客户档案`;
  }

  return (
    <div className="space-y-5">
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileArchive className="size-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-slate-950">
                统一资料中心
              </h2>
              <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                {activeDocuments.length} 份有效资料
              </span>
            </div>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">
              非代码项目文件统一上传到系统文件库，并按客户、商机、项目、里程碑和任务关系集中展示；代码资料仍跳转
              GitHub。
            </p>
          </div>
          {canManage && uploadProject && (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-80">
              <Select
                value={uploadProject.id}
                onValueChange={(value) =>
                  value && setUploadProjectId(String(value))
                }
              >
                <SelectTrigger
                  className="w-full bg-white"
                  aria-label="选择文件所属项目"
                >
                  <SelectValue>{projectDisplayName(uploadProject)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {projectDisplayName(project)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => {
                  setCenterEditingDocument(null);
                  setUploadDialogOpen(true);
                }}
              >
                <CloudUpload className="size-4" /> 上传项目文件
              </Button>
            </div>
          )}
        </div>

        <div className="grid gap-px bg-slate-100 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {[
            {
              label: '客户资料',
              detail: '企业资质、产品、认证与长期档案',
              value: customerDocuments.length,
              tone: 'text-cyan-700',
            },
            {
              label: '项目前期资料',
              detail: '背调、Check / Recheck、付费初稿与报价',
              value: opportunityDocuments.length,
              tone: 'text-violet-700',
            },
            {
              label: '项目交付资料',
              detail: '合同、需求基线、交付物、验收与交接',
              value: deliveryDocuments.length,
              tone: 'text-blue-700',
            },
          ].map((item, index) => (
            <Fragment key={item.label}>
              <div className="bg-white px-5 py-4 sm:px-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      {index + 1}. {item.label}
                    </div>
                    <div className="mt-1 text-xs leading-5 text-slate-400">
                      {item.detail}
                    </div>
                  </div>
                  <div className={`text-2xl font-semibold ${item.tone}`}>
                    {item.value}
                  </div>
                </div>
              </div>
              {index < 2 && (
                <div className="hidden items-center justify-center bg-slate-50 px-2 text-slate-300 lg:flex">
                  <ChevronRight className="size-4" />
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </section>

      <DocumentStoragePolicy
        backend={storageBackend}
        canConfigure={canConfigureStorage}
        onChange={(nextBackend) => {
          onStorageBackendChange(nextBackend);
          setCenterNotice(
            `之后上传的非代码文件将进入${nextBackend}；已有文件位置保持不变。`,
          );
        }}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: '待负责人确认',
            value: pendingConfirmationDocuments.length,
            detail: '成员或机器人已提交',
            tone: 'text-amber-700',
          },
          {
            label: '待移交到项目',
            value: pendingTransferDocuments.length,
            detail: '签约与首付款条件满足后确认',
            tone: 'text-violet-700',
          },
          {
            label: '重要档案',
            value: importantDocuments.length,
            detail: '合同、基线、正式方案与验收资料',
            tone: 'text-blue-700',
          },
          {
            label: '已固定关键版本',
            value: activeDocuments.filter((document) =>
              Boolean(document.snapshotVersion),
            ).length,
            detail: '流转后仍保留当时确认版本',
            tone: 'text-emerald-700',
          },
        ].map((item) => (
          <div key={item.label} className="panel-card p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400">
              {item.label}
            </div>
            <div className={`mt-2 text-3xl font-semibold ${item.tone}`}>
              {item.value}
            </div>
            <div className="mt-1 text-xs leading-5 text-slate-400">
              {item.detail}
            </div>
          </div>
        ))}
      </div>

      {transferOpportunity && transferProject && canManage && (
        <section className="flex flex-col gap-4 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-blue-50 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
              <ArrowUpRight className="size-5" />
            </div>
            <div>
              <div className="font-semibold text-slate-900">
                发现 {pendingTransferDocuments.length} 份待移交资料
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {transferOpportunity.opportunityId}{' '}
                已进入正式项目；确认后只增加项目关联，并固定当前版本，不复制文件、不删除商机来源。
              </p>
            </div>
          </div>
          <Button
            className="shrink-0 bg-violet-600 text-white hover:bg-violet-700"
            onClick={() =>
              onTransfer(
                transferOpportunity.opportunityId!,
                transferOpportunity.targetProjectId!,
              )
            }
          >
            确认移交到 {transferProject.id}
          </Button>
        </section>
      )}

      <section className="panel-card overflow-hidden p-0">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
            {viewItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${activeView === item.key ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {item.key} {item.count}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_200px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索客户、商机、项目、资料名称、版本或位置"
                className="pl-9"
                aria-label="搜索资料中心"
              />
            </div>
            <Select
              value={categoryFilter}
              onValueChange={(value) =>
                value && setCategoryFilter(String(value))
              }
            >
              <SelectTrigger className="w-full" aria-label="按资料分类筛选">
                <SelectValue>{categoryFilter}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部分类">全部分类</SelectItem>
                {DOCUMENT_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sourceFilter}
              onValueChange={(value) => value && setSourceFilter(String(value))}
            >
              <SelectTrigger className="w-full" aria-label="按资料来源筛选">
                <SelectValue>{sourceFilter}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部来源">全部来源</SelectItem>
                {DOCUMENT_SOURCES.map((source) => (
                  <SelectItem key={source} value={source}>
                    {source}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {centerNotice && (
            <output
              className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs leading-5 text-blue-800"
              aria-live="polite"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span className="flex-1">{centerNotice}</span>
              <button
                type="button"
                onClick={() => setCenterNotice('')}
                aria-label="关闭资料提示"
              >
                <X className="size-4" />
              </button>
            </output>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {displayedDocuments.map((document) => {
            const project = document.projectId
              ? projectById.get(document.projectId)
              : undefined;
            const isProjectDocument = Boolean(document.projectId);
            const uploadedFile = hasUploadedProjectFile(document);
            const githubDocument = isGithubProjectDocument(document);
            const needsSystemUpload =
              isProjectDocument && !githubDocument && !uploadedFile;
            const needsGithubLink =
              isProjectDocument &&
              githubDocument &&
              !hasValidGithubLocation(document);
            const openLabel = uploadedFile
              ? '打开文件'
              : needsSystemUpload
                ? canManage
                  ? '上传到系统'
                  : '待上传'
                : needsGithubLink
                  ? canManage
                    ? '补充 GitHub 链接'
                    : '待补链接'
                  : githubDocument && isProjectDocument
                    ? '打开 GitHub'
                    : document.source === '公司服务器'
                      ? '复制路径'
                      : '查看入口';
            const locationLabel = needsSystemUpload
              ? `待上传到${document.storageBackend ?? storageBackend} · 原来源：${document.source}`
              : needsGithubLink
                ? '尚未填写有效 GitHub 链接'
                : document.location;
            const displayedStorageState = needsSystemUpload
              ? '待上传'
              : needsGithubLink
                ? '待补链接'
                : (document.storageState ?? '待迁移');
            return (
              <article key={document.id} className="bg-white px-5 py-4 sm:px-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_210px_auto] lg:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                        <DocumentSourceIcon source={document.source} />
                      </span>
                      <h3 className="font-semibold text-slate-950">
                        {document.title}
                      </h3>
                      {document.important && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700">
                          <Star className="size-3 fill-current" /> 重要
                        </span>
                      )}
                      {document.formalDeliverable && (
                        <span className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">
                          正式交付物
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${!needsSystemUpload && !needsGithubLink && (document.storageState === '已上传' || document.storageState === '外部托管') ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                      >
                        <StorageBackendIcon
                          backend={document.storageBackend ?? storageBackend}
                        />
                        {displayedStorageState}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDocumentAction(document)}
                      className="group mt-2 flex max-w-full items-center gap-2 text-left text-sm font-semibold text-blue-700 hover:text-blue-800"
                    >
                      {needsSystemUpload ? (
                        <CloudUpload className="size-3.5 shrink-0" />
                      ) : (
                        <Link2 className="size-3.5 shrink-0" />
                      )}
                      <span className="truncate" title={locationLabel}>
                        {locationLabel}
                      </span>
                      {!needsSystemUpload && !needsGithubLink && (
                        <ExternalLink className="size-3.5 shrink-0 opacity-60" />
                      )}
                    </button>
                    <div className="mt-2 text-xs text-slate-400">
                      {contextLabel(document)}
                    </div>
                  </div>
                  <div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                      <span
                        className={`rounded-md px-2 py-1 ${documentStatusTone(document.status)}`}
                      >
                        {document.status}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                        {document.category}
                      </span>
                      {document.transferState &&
                        document.transferState !== '无需流转' && (
                          <span className="rounded-md bg-violet-50 px-2 py-1 text-violet-700">
                            {document.transferState}
                          </span>
                        )}
                    </div>
                    <div className="mt-2 text-xs font-medium text-slate-600">
                      {document.snapshotVersion
                        ? `固定版本：${document.snapshotVersion}`
                        : `当前版本：${document.version}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDocumentAction(document)}
                    >
                      {needsSystemUpload ? (
                        <CloudUpload className="size-3.5" />
                      ) : document.source === '公司服务器' &&
                        !isProjectDocument ? (
                        <Copy className="size-3.5" />
                      ) : (
                        <ExternalLink className="size-3.5" />
                      )}
                      {openLabel}
                    </Button>
                    {project && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-blue-700"
                        onClick={() => onOpenProject(project.id)}
                      >
                        进入项目
                      </Button>
                    )}
                  </div>
                </div>
                <details className="mt-3 border-t border-dashed border-slate-200 pt-2 text-xs text-slate-500">
                  <summary className="cursor-pointer font-medium text-slate-500">
                    查看摘要、权限与维护信息
                  </summary>
                  <div className="mt-2 grid gap-2 leading-5 sm:grid-cols-2 lg:grid-cols-4">
                    <span className="sm:col-span-2">
                      摘要：{document.summary}
                    </span>
                    <span>保存：{document.archiveMode}</span>
                    <span>权限：{document.accessScope}</span>
                    <span>来源：{document.source}</span>
                    <span>
                      存储：{document.storageBackend ?? storageBackend} ·{' '}
                      {document.storageState ?? '待迁移'}
                    </span>
                    {document.fileName && (
                      <span>
                        文件：{document.fileName} ·{' '}
                        {formatDocumentFileSize(document.fileSize)}
                      </span>
                    )}
                    <span>链接：{document.linkState}</span>
                    <span>
                      更新：{document.updatedBy} · {document.updatedAt}
                    </span>
                    <span>编号：{document.id}</span>
                  </div>
                </details>
              </article>
            );
          })}
          {!displayedDocuments.length && (
            <div className="px-6 py-14 text-center">
              <FileArchive className="mx-auto size-9 text-slate-200" />
              <div className="mt-3 text-sm font-semibold text-slate-600">
                当前条件下没有资料
              </div>
              <p className="mt-1 text-xs text-slate-400">
                调整视图或筛选条件后再试。
              </p>
            </div>
          )}
        </div>
        {activeView === '资料工作台' && filteredDocuments.length > 8 && (
          <div className="border-t border-slate-100 bg-slate-50 px-6 py-3 text-center text-xs text-slate-500">
            工作台优先展示待处理和重要资料；切换到对应分类可查看全部记录。
          </div>
        )}
      </section>
      {uploadDialogOpen && uploadProject && (
        <ProjectDocumentDialog
          open={uploadDialogOpen}
          onOpenChange={(nextOpen) => {
            setUploadDialogOpen(nextOpen);
            if (!nextOpen) setCenterEditingDocument(null);
          }}
          mode="manual"
          document={centerEditingDocument}
          project={uploadProject}
          milestones={
            milestonePlans[uploadProject.id] ??
            getProjectWorkspace(uploadProject).milestones
          }
          tasks={tasks.filter((task) =>
            taskBelongsToProject(task, uploadProject),
          )}
          canApprove={canManage}
          currentUserName={currentUserName}
          storageBackend={storageBackend}
          onSave={(originalId, document, reason) =>
            onSaveDocument(uploadProject.id, originalId, document, reason)
          }
        />
      )}
    </div>
  );
}

type DocumentFilter =
  | '全部资料'
  | '重要文件'
  | '待确认'
  | '里程碑交付物'
  | '任务附件'
  | '已作废';

function documentStatusTone(status: DocumentStatus) {
  return status === '已确认'
    ? 'bg-emerald-50 text-emerald-700'
    : status === '待确认'
      ? 'bg-amber-50 text-amber-700'
      : status === '已作废'
        ? 'bg-slate-100 text-slate-400 line-through'
        : 'bg-blue-50 text-blue-700';
}

function documentLinkTone(status: DocumentLinkState) {
  return status === '有效'
    ? 'bg-emerald-50 text-emerald-700'
    : status === '链接失效' || status === '无权限'
      ? 'bg-rose-50 text-rose-700'
      : 'bg-slate-100 text-slate-600';
}

function DocumentSourceIcon({ source }: { source: DocumentSource }) {
  if (source === 'GitHub') return <GitBranch className="size-4" />;
  if (source === '公司服务器') return <FolderOpen className="size-4" />;
  if (source === '本地文件') return <FileArchive className="size-4" />;
  if (source === '飞书文档') return <FileText className="size-4" />;
  return <Link2 className="size-4" />;
}

function ProjectDocumentsPanel({
  project,
  documents,
  milestones,
  tasks,
  canContribute,
  canManage,
  canViewFinance: _canViewFinance,
  canViewRestricted: _canViewRestricted,
  currentUserName,
  storageBackend,
  onSave,
  onArchive,
}: {
  project: Project;
  documents: ProjectDocument[];
  milestones: Milestone[];
  tasks: Task[];
  canContribute: boolean;
  canManage: boolean;
  canViewFinance: boolean;
  canViewRestricted: boolean;
  currentUserName: string;
  storageBackend: SystemStorageBackend;
  onSave: (
    originalId: string | null,
    document: ProjectDocumentDraft,
    reason: string,
  ) => void;
  onArchive: (documentId: string) => void;
}) {
  const [filter, setFilter] = useState<DocumentFilter>('全部资料');
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDocument, setEditingDocument] =
    useState<ProjectDocument | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProjectDocument | null>(
    null,
  );
  const [panelNotice, setPanelNotice] = useState('');

  const accessibleDocuments = documents;
  const activeDocuments = accessibleDocuments.filter(
    (document) => document.status !== '已作废',
  );
  const requirements = documentRequirementsFor(project);
  const completedRequirementKeys = new Set(
    activeDocuments
      .filter(
        (document) =>
          document.formalDeliverable &&
          document.status === '已确认' &&
          (hasUploadedProjectFile(document) ||
            (isGithubProjectDocument(document) &&
              hasValidGithubLocation(document))),
      )
      .map(documentRequirementKey)
      .filter((key): key is DocumentRequirement['key'] => Boolean(key)),
  );
  const missingRequirements = requirements.filter(
    (requirement) => !completedRequirementKeys.has(requirement.key),
  );
  const normalizedSearch = search.trim().toLowerCase();
  const visibleDocuments = accessibleDocuments.filter((document) => {
    const matchesFilter =
      filter === '已作废'
        ? document.status === '已作废'
        : document.status !== '已作废' &&
          (filter === '全部资料' ||
            (filter === '重要文件' && document.important) ||
            (filter === '待确认' && document.status === '待确认') ||
            (filter === '里程碑交付物' &&
              document.associationType === '里程碑') ||
            (filter === '任务附件' && document.associationType === '任务'));
    const matchesSearch =
      !normalizedSearch ||
      [
        document.title,
        document.category,
        document.source,
        document.location,
        document.version,
        document.milestoneName,
        document.taskId,
        document.summary,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(normalizedSearch),
        );
    return matchesFilter && matchesSearch;
  });

  function openManual() {
    setEditingDocument(null);
    setDialogOpen(true);
  }

  function openEditor(document: ProjectDocument) {
    setEditingDocument(document);
    setDialogOpen(true);
  }

  async function openDocument(document: ProjectDocument) {
    if (document.storageState === '已上传' && document.storageKey) {
      try {
        const opened = await openCachedProjectFile(document);
        setPanelNotice(
          opened
            ? `已打开「${document.title}」。`
            : '当前浏览器中没有找到该文件内容，请重新上传后再打开。',
        );
      } catch {
        setPanelNotice('文件读取失败，请检查浏览器文件存储权限后重试。');
      }
      return;
    }
    if (isGithubProjectDocument(document) && hasValidGithubLocation(document)) {
      window.open(document.location, '_blank', 'noopener,noreferrer');
      setPanelNotice(`已打开「${document.title}」的 GitHub 位置。`);
      return;
    }
    setPanelNotice(
      isGithubProjectDocument(document)
        ? '请先补充有效的 GitHub 仓库、目录、Commit 或 Release 链接。'
        : '项目资料不再跳转飞书或企业微信，请直接上传文件到系统。',
    );
  }

  const filters: Array<{ label: DocumentFilter; count: number }> = [
    { label: '全部资料', count: activeDocuments.length },
    {
      label: '重要文件',
      count: activeDocuments.filter((document) => document.important).length,
    },
    {
      label: '待确认',
      count: activeDocuments.filter((document) => document.status === '待确认')
        .length,
    },
    {
      label: '里程碑交付物',
      count: activeDocuments.filter(
        (document) => document.associationType === '里程碑',
      ).length,
    },
    {
      label: '任务附件',
      count: activeDocuments.filter(
        (document) => document.associationType === '任务',
      ).length,
    },
    {
      label: '已作废',
      count: accessibleDocuments.filter(
        (document) => document.status === '已作废',
      ).length,
    },
  ];

  return (
    <>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileArchive className="size-5 text-blue-600" />
              <h3 className="font-semibold text-slate-950">项目资料</h3>
              <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                {activeDocuments.length} 份有效资料
              </span>
            </div>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">
              非代码资料上传到系统文件库并关联项目、里程碑或任务；代码资料继续关联
              GitHub 仓库、目录、Commit 或 Release。
            </p>
          </div>
          {canContribute && (
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={openManual}
            >
              <CloudUpload className="size-4" /> 上传项目文件
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-3 border-b border-blue-100 bg-blue-50/60 px-5 py-3 text-xs sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <span className="inline-flex items-center gap-2 font-semibold text-blue-800">
            <StorageBackendIcon backend={storageBackend} />
            当前上传位置：{storageBackend}
          </span>
          <span className="text-blue-700/80">
            支持点击选择或拖拽上传；代码文件请保存到 GitHub 后录入链接。
          </span>
        </div>

        <div className="grid gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: '重要文件',
              value: activeDocuments.filter((document) => document.important)
                .length,
              detail: '合同、基线与正式交付物',
              tone: 'text-violet-700',
            },
            {
              label: '待负责人确认',
              value: activeDocuments.filter(
                (document) => document.status === '待确认',
              ).length,
              detail: '成员或机器人已提交',
              tone: 'text-amber-700',
            },
            {
              label: '缺少必备资料',
              value: missingRequirements.length,
              detail:
                missingRequirements.map((item) => item.label).join('、') ||
                '当前资料已齐套',
              tone:
                missingRequirements.length > 0
                  ? 'text-rose-700'
                  : 'text-emerald-700',
            },
            {
              label: '已确认定稿',
              value: activeDocuments.filter(
                (document) => document.status === '已确认',
              ).length,
              detail: '当前可作为有效版本使用',
              tone: 'text-emerald-700',
            },
          ].map((item) => (
            <div key={item.label} className="bg-slate-50 px-5 py-3 sm:px-6">
              <div className="text-xs text-slate-400">{item.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className={`text-xl font-semibold ${item.tone}`}>
                  {item.value}
                </span>
                <span
                  className="truncate text-xs text-slate-400"
                  title={item.detail}
                >
                  {item.detail}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
              {filters.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setFilter(item.label)}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${filter === item.label ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {item.label} {item.count}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索文件、来源、版本或关联节点"
                className="pl-9"
                aria-label="搜索项目资料"
              />
            </div>
          </div>
          {panelNotice && (
            <output
              className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs leading-5 text-blue-800"
              aria-live="polite"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span className="flex-1">{panelNotice}</span>
              <button
                type="button"
                onClick={() => setPanelNotice('')}
                aria-label="关闭资料提示"
              >
                <X className="size-4" />
              </button>
            </output>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {visibleDocuments.map((document) => {
            const canEditDocument =
              canManage || document.createdBy === currentUserName;
            const relatedTask = document.taskId
              ? tasks.find((task) => task.id === document.taskId)
              : undefined;
            const uploadedFile = hasUploadedProjectFile(document);
            const githubDocument = isGithubProjectDocument(document);
            const validGithubLocation = hasValidGithubLocation(document);
            const needsSystemUpload = !githubDocument && !uploadedFile;
            const needsGithubLocation = githubDocument && !validGithubLocation;
            const openLabel = uploadedFile
              ? '打开文件'
              : needsSystemUpload
                ? '上传到系统'
                : needsGithubLocation
                  ? '补充 GitHub 链接'
                  : '打开 GitHub';
            const primaryLocationLabel = uploadedFile
              ? `系统文件 · ${document.fileName ?? document.title}`
              : githubDocument
                ? document.location
                : `${document.title} · 原来源：${document.source}`;
            const displayedStorageState = needsSystemUpload
              ? '待上传'
              : needsGithubLocation
                ? '待补链接'
                : (document.storageState ?? '待迁移');
            return (
              <article
                key={document.id}
                className={`px-5 py-5 sm:px-6 ${document.status === '已作废' ? 'bg-slate-50/70 opacity-75' : 'bg-white'}`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl ${document.source === 'GitHub' ? 'bg-slate-900 text-white' : document.source === '公司服务器' ? 'bg-cyan-50 text-cyan-700' : 'bg-blue-50 text-blue-700'}`}
                      >
                        <DocumentSourceIcon source={document.source} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-slate-950">
                            {document.title}
                          </h4>
                          {document.important && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700">
                              <Star className="size-3 fill-current" /> 重要文件
                            </span>
                          )}
                          {document.formalDeliverable && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">
                              <FileCheck2 className="size-3" /> 正式交付物
                            </span>
                          )}
                          {document.capturedByRobot && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-fuchsia-50 px-2 py-1 text-[11px] font-semibold text-fuchsia-700">
                              <Bot className="size-3" /> 机器人整理
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${!needsSystemUpload && !needsGithubLocation && (document.storageState === '已上传' || document.storageState === '外部托管') ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                          >
                            <StorageBackendIcon
                              backend={
                                document.storageBackend ?? storageBackend
                              }
                            />
                            {displayedStorageState}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (needsSystemUpload || needsGithubLocation) {
                              if (canEditDocument) openEditor(document);
                              else
                                setPanelNotice(
                                  needsSystemUpload
                                    ? '该资料尚未上传，请联系项目负责人或资料录入人完成上传。'
                                    : '该代码资料尚未填写有效 GitHub 链接，请联系项目负责人补充。',
                                );
                              return;
                            }
                            void openDocument(document);
                          }}
                          aria-label={`${openLabel}：${document.title}`}
                          className={`group mt-3 flex w-full min-w-0 flex-col gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors sm:flex-row sm:items-center ${needsSystemUpload || needsGithubLocation ? 'border-amber-200 bg-amber-50/70 hover:border-amber-300 hover:bg-amber-50' : 'border-blue-200 bg-blue-50/70 hover:border-blue-300 hover:bg-blue-50'}`}
                        >
                          <span
                            className={`flex size-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ${needsSystemUpload || needsGithubLocation ? 'text-amber-700 ring-amber-100' : 'text-blue-700 ring-blue-100'}`}
                          >
                            {needsSystemUpload ? (
                              <CloudUpload className="size-4" />
                            ) : githubDocument ? (
                              <GitBranch className="size-4" />
                            ) : (
                              <FileArchive className="size-4" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-[11px] font-semibold ${needsSystemUpload || needsGithubLocation ? 'text-amber-700' : 'text-blue-600'}`}
                            >
                              {needsSystemUpload
                                ? `待上传到${storageBackend}`
                                : needsGithubLocation
                                  ? 'GitHub 链接待补充'
                                  : githubDocument
                                    ? 'GitHub 代码资料'
                                    : `已上传到${document.storageBackend ?? storageBackend}`}
                            </span>
                            <span
                              className="mt-1 block truncate text-sm font-semibold text-slate-900"
                              title={primaryLocationLabel}
                            >
                              {primaryLocationLabel}
                            </span>
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 self-start rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold transition-colors sm:self-auto ${needsSystemUpload || needsGithubLocation ? 'border-amber-200 text-amber-700 group-hover:bg-amber-600 group-hover:text-white' : 'border-blue-200 text-blue-700 group-hover:bg-blue-600 group-hover:text-white'}`}
                          >
                            {needsSystemUpload ? (
                              <CloudUpload className="size-3.5" />
                            ) : (
                              <ExternalLink className="size-3.5" />
                            )}
                            {openLabel}
                          </span>
                        </button>
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span
                            className={`rounded-md px-2 py-1 ${documentStatusTone(document.status)}`}
                          >
                            {document.status}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                            {document.category}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                            {document.version}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                            关联：{documentAssociationLabel(document)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <details className="mt-4 border-t border-dashed border-slate-200 pt-3 text-xs text-slate-500">
                      <summary className="cursor-pointer font-medium text-slate-500">
                        查看摘要、保存方式、权限与更新记录
                      </summary>
                      <p className="mt-2 leading-5 text-slate-600">
                        {document.summary}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-slate-400">
                        {relatedTask && (
                          <span>
                            关联任务：
                            <strong className="font-medium text-slate-600">
                              {relatedTask.id} · {relatedTask.title}
                            </strong>
                          </span>
                        )}
                        <span>
                          保存：
                          <strong className="font-medium text-slate-600">
                            {document.archiveMode}
                          </strong>
                        </span>
                        <span>
                          存储：
                          <strong className="font-medium text-slate-600">
                            {document.storageBackend ?? storageBackend} ·{' '}
                            {document.storageState ?? '待迁移'}
                          </strong>
                        </span>
                        {document.fileName && (
                          <span>
                            文件：
                            <strong className="font-medium text-slate-600">
                              {document.fileName} ·{' '}
                              {formatDocumentFileSize(document.fileSize)}
                            </strong>
                          </span>
                        )}
                        <span>
                          权限：
                          <strong className="font-medium text-slate-600">
                            {document.accessScope}
                          </strong>
                        </span>
                        <span
                          className={`rounded-md px-2 py-1 ${documentLinkTone(document.linkState)}`}
                        >
                          {document.linkState}
                        </span>
                        <span>
                          更新：
                          <strong className="font-medium text-slate-600">
                            {document.updatedBy} · {document.updatedAt}
                          </strong>
                        </span>
                      </div>
                    </details>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 lg:max-w-48 lg:justify-end">
                    {canEditDocument && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditor(document)}
                      >
                        <Pencil className="size-3.5" /> 修改
                      </Button>
                    )}
                    {canEditDocument && document.status !== '已作废' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => setArchiveTarget(document)}
                      >
                        <Trash2 className="size-3.5" /> 作废
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          {!visibleDocuments.length && (
            <div className="px-6 py-14 text-center">
              <FileArchive className="mx-auto size-9 text-slate-200" />
              <div className="mt-3 text-sm font-semibold text-slate-600">
                当前条件下没有资料
              </div>
              <p className="mt-1 text-xs text-slate-400">
                调整筛选，或直接拖拽、选择文件上传到系统。
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 border-t border-slate-100 bg-slate-50 px-5 py-4 text-xs leading-5 text-slate-500 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <p>
            删除任务或里程碑只会解除关联，资料会自动保留到上一级；重要文件与版本变化持续写入【修改记录】。
          </p>
          <div className="flex flex-wrap gap-2">
            {requirements.map((requirement) => {
              const complete = completedRequirementKeys.has(requirement.key);
              return (
                <span
                  key={requirement.key}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${complete ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                >
                  {complete ? (
                    <Check className="size-3" />
                  ) : (
                    <AlertTriangle className="size-3" />
                  )}
                  {requirement.label}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {dialogOpen && (
        <ProjectDocumentDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          mode="manual"
          document={editingDocument}
          project={project}
          milestones={milestones}
          tasks={tasks}
          canApprove={canManage}
          currentUserName={currentUserName}
          storageBackend={storageBackend}
          onSave={onSave}
        />
      )}

      <AlertDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              将资料“{archiveTarget?.title}”标记为已作废？
            </AlertDialogTitle>
            <AlertDialogDescription>
              系统不会删除外部文件或历史版本，只会从默认有效资料中移除，并在【修改记录】保留完整痕迹。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (archiveTarget) onArchive(archiveTarget.id);
                setArchiveTarget(null);
              }}
            >
              确认作废并保留历史
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ProjectDocumentDialog({
  open,
  onOpenChange,
  mode,
  document,
  initialValues,
  project,
  milestones,
  tasks,
  canApprove,
  currentUserName,
  storageBackend,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'assistant' | 'manual';
  document: ProjectDocument | null;
  initialValues?: ProjectDocumentPreset;
  project: Project;
  milestones: Milestone[];
  tasks: Task[];
  canApprove: boolean;
  currentUserName: string;
  storageBackend: SystemStorageBackend;
  onSave: (
    originalId: string | null,
    document: ProjectDocumentDraft,
    reason: string,
  ) => void;
}) {
  const initialForm: ProjectDocumentDraft = document
    ? {
        title: document.title,
        category: document.category,
        source: document.source,
        location: document.location,
        associationType: document.associationType,
        milestoneName: document.milestoneName,
        taskId: document.taskId,
        important: document.important,
        formalDeliverable: document.formalDeliverable,
        status: document.status,
        version: document.version,
        archiveMode: document.archiveMode,
        accessScope: document.accessScope,
        linkState: document.linkState,
        summary: document.summary,
        capturedByRobot: document.capturedByRobot,
        storageBackend: document.storageBackend,
        storageState: document.storageState,
        storageKey: document.storageKey,
        fileName: document.fileName,
        fileSize: document.fileSize,
        mimeType: document.mimeType,
        uploadedBy: document.uploadedBy,
        uploadedAt: document.uploadedAt,
      }
    : {
        title: '',
        category: '其他',
        source: '本地文件',
        location: '',
        associationType: '项目',
        important: false,
        formalDeliverable: false,
        status: '待确认',
        version: '最新版本',
        archiveMode: '关键版本归档',
        accessScope: '项目成员',
        linkState: '待验证',
        summary: '',
        capturedByRobot: mode === 'assistant',
        storageBackend,
        storageState: '待迁移',
        ...initialValues,
      };
  const [sourceInput, setSourceInput] = useState('');
  const [parsed, setParsed] = useState(mode === 'manual' || Boolean(document));
  const [form, setForm] = useState<ProjectDocumentDraft>(initialForm);
  const [reason, setReason] = useState(
    document
      ? ''
      : mode === 'assistant'
        ? `资料机器人识别并由${currentUserName}确认`
        : `${currentUserName}手动录入项目资料`,
  );
  const [error, setError] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittedRef = useRef(false);
  const activeMilestone =
    milestones.find(
      (milestone) => milestone.state === '进行中' || milestone.state === '阻塞',
    ) ?? milestones[0];
  const presetTargetLabel = initialValues
    ? initialValues.associationType === '任务'
      ? `任务 ${initialValues.taskId ?? ''}`.trim()
      : initialValues.associationType === '里程碑'
        ? `里程碑 ${initialValues.milestoneName ?? ''}`.trim()
        : '当前项目'
    : '';

  const associationValue =
    form.associationType === '任务'
      ? `task:${form.taskId ?? ''}`
      : form.associationType === '里程碑'
        ? `milestone:${form.milestoneName ?? ''}`
        : 'project';
  const usesGithubStorage =
    form.category === '代码与发布' || form.source === 'GitHub';

  function setAssociation(value: string) {
    if (value === 'project') {
      setForm({
        ...form,
        associationType: '项目',
        milestoneName: undefined,
        taskId: undefined,
      });
      return;
    }
    if (value.startsWith('milestone:')) {
      setForm({
        ...form,
        associationType: '里程碑',
        milestoneName: value.slice('milestone:'.length),
        taskId: undefined,
      });
      return;
    }
    const taskId = value.slice('task:'.length);
    const task = tasks.find((item) => item.id === taskId);
    setForm({
      ...form,
      associationType: '任务',
      taskId,
      milestoneName: task?.milestone,
    });
  }

  async function acceptUploadedFile(file: File) {
    if (!file.name.trim()) {
      setError('未能识别文件名称，请重新选择文件。');
      return;
    }
    const associationFolder =
      form.associationType === '任务'
        ? (form.taskId ?? '任务资料')
        : form.associationType === '里程碑'
          ? (form.milestoneName ?? '里程碑资料')
          : '项目级资料';
    const storageKey = `${project.id}/${associationFolder}/${Date.now()}-${file.name}`;
    const previousStorageKey = form.storageKey;
    setIsUploadingFile(true);
    try {
      await cacheDemoProjectFile(storageKey, file);
      if (
        previousStorageKey &&
        previousStorageKey !== storageKey &&
        previousStorageKey !== document?.storageKey
      )
        void deleteDemoProjectFile(previousStorageKey).catch(() => undefined);
      setForm((current) => ({
        ...current,
        title: current.title.trim() || file.name,
        source: '本地文件',
        location: `系统文件库 / ${project.id} / ${associationFolder} / ${file.name}`,
        archiveMode: '关键版本归档',
        linkState: '有效',
        storageBackend,
        storageState: '已上传',
        storageKey,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        uploadedBy: currentUserName,
        uploadedAt: formatBeijingTime(),
      }));
      setParsed(true);
      setError('');
    } catch {
      setError(
        '文件未能写入 Demo 本地缓存，请检查浏览器存储权限或更换文件后重试。',
      );
    } finally {
      setIsUploadingFile(false);
    }
  }

  function inferDocument() {
    const input = sourceInput.trim();
    if (!input) {
      setError('请粘贴文件链接、服务器路径，或用一句话说明这是什么资料。');
      return;
    }
    const lower = input.toLowerCase();
    const url = input.match(/https?:\/\/[^\s，。]+/i)?.[0];
    const serverPath = input.match(/\\\\[^\s，。]+/)?.[0];
    const source: DocumentSource = lower.includes('github.com')
      ? 'GitHub'
      : lower.includes('feishu') || input.includes('飞书')
        ? '飞书文档'
        : Boolean(serverPath) ||
            input.includes('服务器') ||
            lower.includes('nas')
          ? '公司服务器'
          : lower.includes('wecom') || input.includes('企业微信')
            ? '企业微信'
            : url
              ? '其他链接'
              : '本地文件';
    const category: DocumentCategory =
      input.includes('合同') || input.includes('报价')
        ? '合同与报价'
        : input.includes('需求') || input.includes('范围确认')
          ? '需求基线'
          : lower.includes('github') ||
              input.includes('代码') ||
              lower.includes('release') ||
              lower.includes('commit')
            ? '代码与发布'
            : input.includes('测试') || input.includes('验收')
              ? '测试与验收'
              : input.includes('交接') || input.includes('上线资料')
                ? '交接资料'
                : input.includes('方案') ||
                    input.includes('设计') ||
                    input.includes('视觉')
                  ? '方案与设计'
                  : input.includes('初稿') || input.includes('底稿')
                    ? '过程材料'
                    : '其他';
    const matchedTask = tasks.find(
      (task) => input.includes(task.id) || input.includes(task.title),
    );
    const matchedMilestone = milestones.find((milestone) =>
      input.includes(milestone.name),
    );
    const associationType: DocumentAssociationType = matchedTask
      ? '任务'
      : matchedMilestone || activeMilestone
        ? '里程碑'
        : '项目';
    const milestoneName =
      matchedTask?.milestone ?? matchedMilestone?.name ?? activeMilestone?.name;
    const important =
      category !== '过程材料' &&
      (['合同与报价', '需求基线', '测试与验收', '交接资料'].includes(
        category,
      ) ||
        /正式|定稿|确认版|重要|release/i.test(input));
    const formalDeliverable =
      important || /正式|定稿|验收|交接|release/i.test(input);
    const githubRepo = url
      ?.replace(/\/$/, '')
      .split('/')
      .filter(Boolean)
      .at(-1)
      ?.replace(/\.git$/i, '');
    const suggestedTitle =
      category === '合同与报价'
        ? `${project.name}合同与交付范围`
        : category === '需求基线'
          ? `${project.name}需求确认稿`
          : category === '测试与验收'
            ? `${project.name}测试与验收记录`
            : category === '交接资料'
              ? `${project.name}上线与交接资料`
              : category === '代码与发布'
                ? `${githubRepo ?? project.name}代码仓库`
                : category === '方案与设计'
                  ? `${project.name}方案或设计稿`
                  : (serverPath?.split('\\').filter(Boolean).at(-1) ??
                    `${project.name}项目资料`);
    const location = url ?? serverPath ?? input;
    setForm({
      title: suggestedTitle,
      category,
      source,
      location,
      associationType,
      milestoneName: associationType === '项目' ? undefined : milestoneName,
      taskId: matchedTask?.id,
      important,
      formalDeliverable,
      status: formalDeliverable ? '待确认' : '草稿',
      version:
        source === 'GitHub'
          ? 'main · 待固定 Commit / Release'
          : formalDeliverable
            ? 'v1.0 · 待确认'
            : '最新版本',
      archiveMode:
        important && source !== 'GitHub' ? '关键版本归档' : '仅保存链接',
      accessScope: category === '合同与报价' ? '项目负责人' : '项目成员',
      linkState: url ? '待验证' : '待接入',
      summary: `机器人识别为${category}，来源于${source}，建议关联到${associationType === '项目' ? '当前项目' : associationType === '任务' ? `${matchedTask?.id}任务` : `${milestoneName}里程碑`}。`,
      capturedByRobot: true,
      storageBackend: source === 'GitHub' ? 'GitHub' : storageBackend,
      storageState: source === 'GitHub' ? '外部托管' : '待迁移',
    });
    setParsed(true);
    setError('');
  }

  function submit() {
    if (!parsed) {
      setError('请先让机器人识别资料。');
      return;
    }
    if (!form.title.trim() || !form.location.trim()) {
      setError('请补齐资料名称和文件链接或位置。');
      return;
    }
    const usesGitHub =
      form.category === '代码与发布' || form.source === 'GitHub';
    if (usesGitHub && !/^https:\/\/github\.com\//i.test(form.location.trim())) {
      setError(
        '代码资料请填写完整的 GitHub 仓库、目录、Commit 或 Release 链接。',
      );
      return;
    }
    if (!usesGitHub && form.storageState !== '已上传') {
      setError('非代码项目资料必须先选择或拖拽文件，上传到系统文件库。');
      return;
    }
    if (form.associationType === '里程碑' && !form.milestoneName) {
      setError('请选择关联里程碑。');
      return;
    }
    if (form.associationType === '任务' && !form.taskId) {
      setError('请选择关联任务。');
      return;
    }
    if (!reason.trim()) {
      setError('请填写本次录入或修改原因，以便完整留痕。');
      return;
    }
    submittedRef.current = true;
    onSave(
      document?.id ?? null,
      usesGitHub
        ? {
            ...form,
            source: 'GitHub',
            storageBackend: 'GitHub',
            storageState: '外部托管',
            storageKey: undefined,
            fileName: undefined,
            fileSize: undefined,
            mimeType: undefined,
            uploadedBy: undefined,
            uploadedAt: undefined,
          }
        : form,
      reason.trim(),
    );
    onOpenChange(false);
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (
      !nextOpen &&
      !submittedRef.current &&
      form.storageKey &&
      form.storageKey !== document?.storageKey
    )
      void deleteDemoProjectFile(form.storageKey);
    onOpenChange(nextOpen);
  }

  async function previewUploadedFile() {
    if (!form.storageKey) return;
    try {
      const opened = await openCachedFileByKey(form.storageKey);
      if (!opened) setError('当前浏览器中没有找到该文件内容，请重新上传。');
    } catch {
      setError('文件读取失败，请检查浏览器文件存储权限后重试。');
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'assistant' && !document ? (
              <Sparkles className="size-5 text-violet-600" />
            ) : (
              <FileArchive className="size-5 text-blue-600" />
            )}
            <DialogTitle>
              {document
                ? `修改项目资料 · ${document.id}`
                : mode === 'assistant'
                  ? '机器人录入项目资料'
                  : initialValues
                    ? `上传/关联${presetTargetLabel}资料`
                    : '手动新增项目资料'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {mode === 'assistant' && !document
              ? `当前项目已自动确定为「${projectDisplayName(project)}」；粘贴链接或描述后，机器人预填其余信息。`
              : initialValues
                ? `已自动关联到「${projectDisplayName(project)}」的${presetTargetLabel}；非代码文件需上传到系统，代码填写 GitHub 链接。`
                : `非代码文件上传到${storageBackend}，代码资料填写 GitHub 链接；保存后完整留痕。`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          {mode === 'assistant' && !document && !parsed && (
            <>
              <div className="space-y-2">
                <Label htmlFor="document-source-input">
                  文件链接、服务器路径或一句话说明
                </Label>
                <textarea
                  id="document-source-input"
                  value={sourceInput}
                  onChange={(event) => setSourceInput(event.target.value)}
                  placeholder="例如：把这个飞书需求确认稿关联到项目启动里程碑，作为正式需求基线"
                  className="min-h-32 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  快速体验示例
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    '飞书文档：海外获客需求确认稿，关联项目启动里程碑，作为正式需求基线',
                    'https://github.com/hopeoverseas/gsai-project-manager 本次 Release 关联到验收与交接',
                    '\\\\GSAI-FILES\\交付项目\\PRJ-026\\客户定稿',
                  ].map((sample, index) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setSourceInput(sample)}
                      className="rounded-lg border border-violet-100 bg-violet-50 px-3 py-2 text-left text-xs font-medium text-violet-700 hover:bg-violet-100"
                    >
                      示例 {index + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 rounded-xl border border-violet-100 bg-violet-50/60 p-4 text-xs leading-5 text-violet-800 sm:grid-cols-3">
                <div>
                  <div className="font-semibold">自动识别来源</div>
                  <p className="mt-1 text-violet-700/70">
                    飞书、GitHub、企业微信或服务器
                  </p>
                </div>
                <div>
                  <div className="font-semibold">自动匹配关联</div>
                  <p className="mt-1 text-violet-700/70">
                    项目、里程碑、任务与文件分类
                  </p>
                </div>
                <div>
                  <div className="font-semibold">人工最后确认</div>
                  <p className="mt-1 text-violet-700/70">
                    重要性、正式版本与查看范围
                  </p>
                </div>
              </div>
            </>
          )}

          {parsed && (
            <>
              {mode === 'assistant' && !document && (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  <div>
                    <div className="font-semibold">
                      已自动填写来源、名称、版本、状态、摘要和权限
                    </div>
                    <p className="mt-1 text-xs leading-5 text-emerald-700/80">
                      您只需确认关联位置、资料分类和是否属于重要文件。
                    </p>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>关联位置</Label>
                  <Select
                    value={associationValue}
                    onValueChange={(value) =>
                      value && setAssociation(String(value))
                    }
                  >
                    <SelectTrigger
                      className="w-full"
                      aria-label="选择资料关联位置"
                    >
                      <SelectValue>
                        {form.associationType === '项目'
                          ? '当前项目'
                          : form.associationType === '任务'
                            ? `${form.taskId} · 任务`
                            : `${form.milestoneName} · 里程碑`}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="project">当前项目</SelectItem>
                      {milestones.map((milestone) => (
                        <SelectItem
                          key={milestone.name}
                          value={`milestone:${milestone.name}`}
                        >
                          {milestone.name} · 里程碑
                        </SelectItem>
                      ))}
                      {tasks.map((task) => (
                        <SelectItem key={task.id} value={`task:${task.id}`}>
                          {task.id} · {task.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>资料分类</Label>
                  <Select
                    value={form.category}
                    onValueChange={(value) => {
                      if (!value) return;
                      const category = String(value) as DocumentCategory;
                      setForm({
                        ...form,
                        category,
                        ...(category === '代码与发布'
                          ? {
                              source: 'GitHub' as const,
                              storageBackend: 'GitHub' as const,
                              storageState: '外部托管' as const,
                              location:
                                form.source === 'GitHub' ? form.location : '',
                            }
                          : form.category === '代码与发布'
                            ? {
                                source: '本地文件' as const,
                                storageBackend,
                                storageState: '待迁移' as const,
                                location: '',
                              }
                            : {}),
                      });
                    }}
                  >
                    <SelectTrigger className="w-full" aria-label="选择资料分类">
                      <SelectValue>{form.category}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {DOCUMENT_CATEGORIES.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {usesGithubStorage ? (
                <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 text-white">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                      <GitBranch className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">代码文件保存在 GitHub</div>
                      <p className="mt-1 text-xs leading-5 text-slate-300">
                        系统不重复上传代码，只保存仓库、目录、Commit 或 Release
                        的可访问链接与版本关系。
                      </p>
                      <Label
                        htmlFor="document-github-location"
                        className="mt-3 block text-xs text-slate-200"
                      >
                        GitHub 链接
                      </Label>
                      <Input
                        id="document-github-location"
                        value={form.location}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            source: 'GitHub',
                            location: event.target.value,
                            storageBackend: 'GitHub',
                            storageState: '外部托管',
                            linkState: '待验证',
                          })
                        }
                        placeholder="https://github.com/组织/仓库/tree/分支/目录"
                        className="mt-2 border-white/20 bg-white text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isUploadingFile}
                    onClick={() =>
                      !isUploadingFile && fileInputRef.current?.click()
                    }
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'copy';
                    }}
                    onDragLeave={(event) => {
                      event.preventDefault();
                      if (
                        !event.currentTarget.contains(
                          event.relatedTarget as Node,
                        )
                      )
                        setIsDraggingFile(false);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setIsDraggingFile(false);
                      const file = event.dataTransfer.files?.[0];
                      if (file) void acceptUploadedFile(file);
                    }}
                    className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-colors ${isDraggingFile ? 'border-blue-500 bg-blue-100' : form.storageState === '已上传' ? 'border-emerald-300 bg-emerald-50' : 'border-blue-200 bg-blue-50/60 hover:border-blue-400 hover:bg-blue-50'}`}
                    aria-label="拖拽或选择项目文件上传"
                  >
                    <span
                      className={`flex size-12 items-center justify-center rounded-2xl ${form.storageState === '已上传' ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`}
                    >
                      {form.storageState === '已上传' ? (
                        <CheckCircle2 className="size-6" />
                      ) : (
                        <CloudUpload className="size-6" />
                      )}
                    </span>
                    <span className="mt-3 text-sm font-semibold text-slate-900">
                      {isUploadingFile
                        ? '正在保存文件内容…'
                        : form.storageState === '已上传'
                          ? `已接收：${form.fileName ?? form.title}`
                          : '拖拽文件到这里，或点击选择文件'}
                    </span>
                    <span className="mt-1 text-xs leading-5 text-slate-500">
                      {form.storageState === '已上传'
                        ? `${formatDocumentFileSize(form.fileSize)} · 将保存到${storageBackend}`
                        : `文件将上传到${storageBackend}，并自动关联${presetTargetLabel || documentAssociationLabel(form)}`}
                    </span>
                  </button>
                  {form.storageState === '已上传' && form.storageKey && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void previewUploadedFile()}
                      >
                        <ExternalLink className="size-3.5" /> 预览已上传文件
                      </Button>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    id="document-local-file"
                    type="file"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void acceptUploadedFile(file);
                      event.target.value = '';
                    }}
                    aria-label="从电脑选择项目资料文件"
                  />
                  <p className="text-[11px] leading-5 text-slate-500">
                    Demo
                    会把文件内容保存到当前浏览器的本地文件缓存，保存资料后可直接点击打开；正式部署时由上传接口写入所选存储。
                  </p>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  htmlFor="document-important"
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-violet-100 bg-violet-50/60 p-4"
                >
                  <Checkbox
                    id="document-important"
                    checked={form.important}
                    onCheckedChange={(checked) =>
                      setForm({ ...form, important: Boolean(checked) })
                    }
                    aria-label="设为项目重要文件"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-violet-800">
                      设为项目重要文件
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-violet-700/70">
                      自动进入重要文件视图，不会重复保存文件。
                    </span>
                  </span>
                </label>
                <label
                  htmlFor="document-formal-deliverable"
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4"
                >
                  <Checkbox
                    id="document-formal-deliverable"
                    checked={form.formalDeliverable}
                    onCheckedChange={(checked) =>
                      setForm({
                        ...form,
                        formalDeliverable: Boolean(checked),
                      })
                    }
                    aria-label="设为正式交付物"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-blue-800">
                      设为正式交付物
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-blue-700/70">
                      用于里程碑资料齐套与验收检查。
                    </span>
                  </span>
                </label>
              </div>

              {!canApprove && form.status === '已确认' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
                  执行人提交的正式资料会先进入“待确认”，由项目负责人确认后成为定稿。
                </div>
              )}

              <details
                className="rounded-xl border border-slate-200 bg-slate-50"
                open={mode === 'manual' || Boolean(document)}
              >
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-700">
                  查看或修改资料信息
                </summary>
                <div className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="document-title">资料名称</Label>
                    <Input
                      id="document-title"
                      value={form.title}
                      onChange={(event) =>
                        setForm({ ...form, title: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="document-location">
                      {usesGithubStorage ? 'GitHub 链接' : '系统文件位置'}
                    </Label>
                    <Input
                      id="document-location"
                      value={form.location}
                      disabled={!usesGithubStorage}
                      onChange={(event) =>
                        setForm({ ...form, location: event.target.value })
                      }
                      placeholder={
                        usesGithubStorage
                          ? 'https://github.com/组织/仓库/tree/分支/目录'
                          : '上传文件后由系统自动生成'
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>
                      {usesGithubStorage
                        ? '代码存储'
                        : form.storageState === '已上传'
                          ? '文件来源'
                          : '原资料来源'}
                    </Label>
                    <div className="flex min-h-9 items-center rounded-md border border-slate-200 bg-slate-100 px-3 text-sm text-slate-600">
                      {usesGithubStorage
                        ? 'GitHub'
                        : form.storageState === '已上传'
                          ? '系统直接上传'
                          : `${form.source}（仅保留历史说明，需重新上传）`}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="document-version">当前版本</Label>
                    <Input
                      id="document-version"
                      value={form.version}
                      onChange={(event) =>
                        setForm({ ...form, version: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>资料状态</Label>
                    <Select
                      value={form.status}
                      onValueChange={(value) =>
                        value &&
                        setForm({
                          ...form,
                          status: String(value) as DocumentStatus,
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{form.status}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(['草稿', '待确认', '已确认', '已作废'] as const).map(
                          (status) => (
                            <SelectItem
                              key={status}
                              value={status}
                              disabled={!canApprove && status === '已确认'}
                            >
                              {status}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>保存方式</Label>
                    <Select
                      value={form.archiveMode}
                      onValueChange={(value) =>
                        value &&
                        setForm({
                          ...form,
                          archiveMode: String(value) as DocumentArchiveMode,
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{form.archiveMode}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="仅保存链接">仅保存链接</SelectItem>
                        <SelectItem value="关键版本归档">
                          关键版本归档
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>查看范围</Label>
                    <Select
                      value={form.accessScope}
                      onValueChange={(value) =>
                        value &&
                        setForm({
                          ...form,
                          accessScope: String(value) as DocumentAccessScope,
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{form.accessScope}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {DOCUMENT_ACCESS_SCOPES.map((scope) => (
                          <SelectItem key={scope} value={scope}>
                            {scope}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>链接状态</Label>
                    <Select
                      value={form.linkState}
                      onValueChange={(value) =>
                        value &&
                        setForm({
                          ...form,
                          linkState: String(value) as DocumentLinkState,
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{form.linkState}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          [
                            '有效',
                            '待验证',
                            '待接入',
                            '无权限',
                            '链接失效',
                          ] as const
                        ).map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="document-summary">资料摘要</Label>
                    <textarea
                      id="document-summary"
                      value={form.summary}
                      onChange={(event) =>
                        setForm({ ...form, summary: event.target.value })
                      }
                      className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </details>

              <div className="space-y-2">
                <Label htmlFor="document-change-reason">
                  本次录入或修改原因
                </Label>
                <Input
                  id="document-change-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="用于完整修改记录"
                />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 rounded-b-2xl border-t border-slate-100 px-6 py-4">
          <Button
            variant="outline"
            onClick={() => handleDialogOpenChange(false)}
          >
            取消
          </Button>
          {mode === 'assistant' && !document && !parsed ? (
            <Button
              className="bg-violet-600 text-white hover:bg-violet-700"
              onClick={inferDocument}
            >
              <Sparkles className="size-4" /> 智能识别并预填
            </Button>
          ) : (
            <>
              {mode === 'assistant' && !document && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setParsed(false);
                    setError('');
                  }}
                >
                  重新识别
                </Button>
              )}
              <Button
                className="bg-blue-600 text-white hover:bg-blue-700"
                disabled={isUploadingFile}
                onClick={submit}
              >
                <FileCheck2 className="size-4" />
                {document
                  ? '保存修改并留痕'
                  : usesGithubStorage
                    ? '保存 GitHub 关联'
                    : '上传并保存'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AuditTrail({
  project,
  entries,
}: {
  project: Project;
  entries: ChangeLog[];
}) {
  return (
    <section className="panel-card overflow-hidden p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <History className="size-5 text-blue-600" />
            <h3 className="font-semibold text-slate-950">完整修改记录</h3>
            <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
              {entries.length} 条
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            {projectParty(project)} ·
            每次数据修改都保留修改前后值、操作人、时间、来源和原因
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          <ShieldCheck className="size-4" />
          只追加，不覆盖历史
        </div>
      </div>
      <div className="grid gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-3">
        {[
          ['时间口径', '北京时间'],
          ['追溯方式', '项目 → 对象 → 字段'],
          ['正式版权限', '业务用户不可删除'],
        ].map(([label, value]) => (
          <div key={label} className="bg-slate-50 px-5 py-3 sm:px-6">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mt-1 text-sm font-semibold text-slate-700">
              {value}
            </div>
          </div>
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {entries.map((entry) => (
          <article
            key={entry.id}
            className="grid gap-4 px-5 py-5 sm:px-6 lg:grid-cols-[150px_minmax(220px,1fr)_minmax(300px,1.25fr)] lg:items-start"
          >
            <div>
              <div className="text-xs font-semibold text-blue-600">
                {entry.id}
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-700">
                {entry.time}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {entry.operator} · {entry.operatorRole ?? '历史角色'}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                来源：{entry.source}
              </div>
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {entry.target}
              </div>
              <div className="mt-2 inline-flex rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                {entry.field}
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                对象：{entry.objectType ?? '历史记录'} ·{' '}
                {entry.objectId ?? entry.target.split(' · ')[0]}
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                原因：{entry.reason}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                影响：{entry.impact ?? '当前项目对应数据'}
              </p>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div>
                <div className="text-[11px] text-slate-400">修改前</div>
                <div className="mt-1 break-words text-sm font-medium text-slate-600">
                  {entry.before}
                </div>
              </div>
              <ChevronRight className="size-4 justify-self-center text-slate-300" />
              <div>
                <div className="text-[11px] text-slate-400">修改后</div>
                <div className="mt-1 break-words text-sm font-semibold text-slate-900">
                  {entry.after}
                </div>
              </div>
            </div>
          </article>
        ))}
        {!entries.length && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            该项目尚无修改记录
          </div>
        )}
      </div>
      <div className="border-t border-slate-100 bg-amber-50/70 px-6 py-3 text-xs text-amber-800">
        Demo
        会在当前设备保留你的操作记录；正式系统将由服务端保存不可篡改的审计日志。
      </div>
    </section>
  );
}

function ProjectProfileDialog({
  open,
  onOpenChange,
  project,
  businessTypes,
  fieldOptions,
  staff,
  canViewFinance,
  canEdit,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  businessTypes: BusinessType[];
  fieldOptions: FieldOption[];
  staff: StaffMember[];
  canViewFinance: boolean;
  canEdit: boolean;
  onSave: (project: Project, reason: string) => void;
}) {
  const [form, setForm] = useState<Project>({
    ...project,
    nature: projectNature(project),
    department: project.department ?? '',
    memberIds: project.memberIds ?? [],
    priorityId: project.priorityId ?? 'PRI-002',
    goalScope: project.goalScope ?? '',
    customerDetails: project.customerDetails ?? {
      opportunityId: '',
      contractId: '',
      contractNo: '',
      contractSignedAt: TODAY,
      firstPaymentAt: TODAY,
      contact: '',
      contractScope: '',
    },
    internalDetails: project.internalDetails ?? {
      initiatingDepartment: project.department ?? '',
      sponsor: project.manager,
      strategicGoal: '',
      expectedOutcome: '',
      internalApprover: project.manager,
      rationale: '',
    },
  });
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const activeStaff = staff.filter((person) => person.status === '在职');
  const priorities = fieldOptions
    .filter(
      (option) =>
        option.group === 'priority' &&
        (option.status === '启用' || option.id === form.priorityId),
    )
    .sort((a, b) => a.sort - b.sort);

  function submit() {
    if (
      !form.name.trim() ||
      !form.businessTypeId ||
      !form.manager ||
      !form.department?.trim() ||
      !form.priorityId ||
      !form.goalScope?.trim()
    ) {
      setError(
        '请补齐项目名称、业务类型、负责人、所属部门、优先级和目标范围。',
      );
      return;
    }
    if (!validDateRange(form.start, form.due)) {
      setError('计划完成日不能早于计划开始日。');
      return;
    }
    if (form.status === '已完成' && !form.actualCompletedAt) {
      setError('项目状态为已完成时，请填写实际完成日。');
      return;
    }
    if (
      projectNature(form) === '客户项目' &&
      (!form.client.trim() ||
        !form.customerDetails?.opportunityId.trim() ||
        !form.customerDetails.contractId.trim() ||
        !form.customerDetails.contractNo.trim() ||
        !form.customerDetails.contractSignedAt ||
        !form.customerDetails.firstPaymentAt ||
        !form.customerDetails.contact.trim() ||
        !form.customerDetails.contractScope.trim() ||
        form.contractAmount <= 0)
    ) {
      setError(
        '客户项目需补齐客户、商机、合同、签署日、首付款到账日、联系人、交付范围和签约合同金额。',
      );
      return;
    }
    if (
      projectNature(form) === '内部项目' &&
      (!form.internalDetails?.initiatingDepartment.trim() ||
        !form.internalDetails.sponsor ||
        !form.internalDetails.strategicGoal.trim() ||
        !form.internalDetails.expectedOutcome.trim() ||
        !form.internalDetails.internalApprover ||
        !form.internalDetails.rationale.trim() ||
        !Number.isFinite(form.internalDetails.estimatedProjectValue) ||
        (form.internalDetails.estimatedProjectValue ?? 0) <= 0)
    ) {
      setError(
        '内部项目需补齐发起部门、发起人、战略目标、预期成果、内部验收人、立项原因和大于 0 的预估项目价值。',
      );
      return;
    }
    if (!reason.trim()) {
      setError('请填写本次修改原因，以便完整留痕。');
      return;
    }
    onSave(
      {
        ...form,
        name: form.name.trim(),
        actualCompletedAt:
          form.status === '已完成' ? form.actualCompletedAt : undefined,
      },
      reason.trim(),
    );
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>项目档案 · {project.id}</DialogTitle>
            <span
              className={`rounded-md px-2 py-1 text-xs font-semibold ${projectNature(form) === '客户项目' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}
            >
              {projectNature(form)}
            </span>
          </div>
          <DialogDescription>
            {canEdit
              ? '档案修改直接生效并逐字段留痕；项目属性或业务类型调整不会重写已有里程碑快照。'
              : '当前账号以只读方式查看项目档案，不能修改任何字段。'}
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={!canEdit} className="space-y-6 px-6 py-5">
          <section className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label>项目属性</Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                {PROJECT_NATURES.map((nature) => (
                  <button
                    key={nature}
                    type="button"
                    onClick={() => setForm({ ...form, nature })}
                    className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${projectNature(form) === nature ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
                  >
                    {nature}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-name">项目名称</Label>
              <Input
                id="profile-name"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>主业务类型</Label>
              <Select
                value={form.businessTypeId}
                onValueChange={(value) =>
                  value && setForm({ ...form, businessTypeId: String(value) })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {businessTypes.find(
                      (item) => item.id === form.businessTypeId,
                    )?.name ?? '请选择业务类型'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {businessTypes
                    .filter(
                      (item) =>
                        item.status === '启用' ||
                        item.id === form.businessTypeId,
                    )
                    .sort((a, b) => a.sort - b.sort)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>项目模板快照</Label>
              <Input
                value={`${form.templateId ?? '—'} · v${form.templateVersion ?? '—'}`}
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label>项目负责人</Label>
              <Select
                value={form.manager}
                onValueChange={(value) =>
                  value &&
                  setForm({
                    ...form,
                    manager: String(value),
                    department:
                      staff.find((person) => person.name === value)
                        ?.department ?? form.department,
                  })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeStaff.map((person) => (
                    <SelectItem key={person.id} value={person.name}>
                      {person.name} · {person.department}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-department">所属部门</Label>
              <Input
                id="profile-department"
                value={form.department}
                onChange={(event) =>
                  setForm({ ...form, department: event.target.value })
                }
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>项目成员</Label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 p-3">
                {activeStaff.map((person) => {
                  const checked = form.memberIds?.includes(person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          memberIds: checked
                            ? form.memberIds?.filter((id) => id !== person.id)
                            : [...(form.memberIds ?? []), person.id],
                        })
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${checked ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}
                    >
                      {checked ? '✓ ' : ''}
                      {person.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-start">计划开始日</Label>
              <Input
                id="profile-start"
                type="date"
                value={normalizeTimelineDate(form.start)}
                onChange={(event) =>
                  setForm({ ...form, start: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-due">计划完成日</Label>
              <Input
                id="profile-due"
                type="date"
                value={normalizeTimelineDate(form.due)}
                onChange={(event) =>
                  setForm({ ...form, due: event.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>项目状态</Label>
              <Select
                value={form.status}
                onValueChange={(value) =>
                  value &&
                  setForm({ ...form, status: String(value) as ProjectStatus })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    [
                      '未开始',
                      '进行中',
                      '阻塞',
                      '已完成',
                      '已取消',
                    ] as ProjectStatus[]
                  ).map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>优先级</Label>
              <Select
                value={form.priorityId}
                onValueChange={(value) =>
                  value && setForm({ ...form, priorityId: String(value) })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {priorities.find((option) => option.id === form.priorityId)
                      ?.label ?? '请选择优先级'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {form.status === '已完成' && (
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-completed">实际完成日</Label>
                <Input
                  id="profile-completed"
                  type="date"
                  value={form.actualCompletedAt ?? ''}
                  onChange={(event) =>
                    setForm({ ...form, actualCompletedAt: event.target.value })
                  }
                />
              </div>
            )}
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="profile-goal">项目目标与范围</Label>
              <textarea
                id="profile-goal"
                value={form.goalScope}
                onChange={(event) =>
                  setForm({ ...form, goalScope: event.target.value })
                }
                className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
          </section>

          {projectNature(form) === '客户项目' ? (
            <section className="grid gap-5 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h3 className="font-semibold text-emerald-900">
                  客户项目专属信息
                </h3>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-client">客户</Label>
                <Input
                  id="profile-client"
                  value={form.client}
                  onChange={(event) =>
                    setForm({ ...form, client: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-opportunity">来源商机</Label>
                <Input
                  id="profile-opportunity"
                  value={form.customerDetails?.opportunityId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        opportunityId: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-contract-id">合同记录</Label>
                <Input
                  id="profile-contract-id"
                  value={form.customerDetails?.contractId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        contractId: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-contract-no">合同编号</Label>
                <Input
                  id="profile-contract-no"
                  value={form.customerDetails?.contractNo}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        contractNo: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-signed">合同签署日</Label>
                <Input
                  id="profile-signed"
                  type="date"
                  value={form.customerDetails?.contractSignedAt}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        contractSignedAt: event.target.value,
                      },
                    })
                  }
                />
              </div>
              {canViewFinance && (
                <div className="space-y-2">
                  <Label htmlFor="profile-first-payment">首付款到账日</Label>
                  <Input
                    id="profile-first-payment"
                    type="date"
                    value={form.customerDetails?.firstPaymentAt}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        customerDetails: {
                          ...form.customerDetails!,
                          firstPaymentAt: event.target.value,
                        },
                      })
                    }
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="profile-contact">客户项目联系人</Label>
                <Input
                  id="profile-contact"
                  value={form.customerDetails?.contact}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        contact: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-acceptance-owner">客户验收人</Label>
                <Input
                  id="profile-acceptance-owner"
                  value={form.customerDetails?.acceptanceOwner ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        acceptanceOwner: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-promised">客户承诺验收日</Label>
                <Input
                  id="profile-promised"
                  type="date"
                  value={form.customerDetails?.promisedAcceptanceDate ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        promisedAcceptanceDate: event.target.value,
                      },
                    })
                  }
                />
              </div>
              {canViewFinance && (
                <div className="space-y-2">
                  <Label htmlFor="profile-contract-amount">
                    签约合同金额（含税/{form.currency}）
                  </Label>
                  <Input
                    id="profile-contract-amount"
                    type="number"
                    min="0"
                    value={form.contractAmount}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        contractAmount: Number(event.target.value),
                      })
                    }
                  />
                </div>
              )}
              {canViewFinance && (
                <div className="space-y-2">
                  <Label htmlFor="profile-project-currency">
                    项目币种（项目内统一）
                  </Label>
                  <Input
                    id="profile-project-currency"
                    value={PROJECT_CURRENCY_LABELS[form.currency]}
                    disabled
                  />
                  <p className="text-xs leading-5 text-emerald-700/70">
                    创建后锁定；分期计划与实际到账不能单独选择其他币种。
                  </p>
                </div>
              )}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-contract-scope">合同交付范围</Label>
                <textarea
                  id="profile-contract-scope"
                  value={form.customerDetails?.contractScope}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        contractScope: event.target.value,
                      },
                    })
                  }
                  className="min-h-20 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm leading-6 outline-none"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-client-dependencies">
                  客户依赖事项
                </Label>
                <textarea
                  id="profile-client-dependencies"
                  value={form.customerDetails?.clientDependencies ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      customerDetails: {
                        ...form.customerDetails!,
                        clientDependencies: event.target.value,
                      },
                    })
                  }
                  className="min-h-20 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm leading-6 outline-none"
                />
              </div>
            </section>
          ) : (
            <section className="grid gap-5 rounded-2xl border border-violet-100 bg-violet-50/40 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h3 className="font-semibold text-violet-900">
                  内部项目专属信息
                </h3>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-estimated-project-value">
                  预估项目价值（含税/{form.currency}）
                </Label>
                <Input
                  id="profile-estimated-project-value"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.internalDetails?.estimatedProjectValue ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        estimatedProjectValue: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-internal-project-currency">
                  项目币种
                </Label>
                <Input
                  id="profile-internal-project-currency"
                  value={PROJECT_CURRENCY_LABELS[form.currency]}
                  disabled
                />
                <p className="text-xs leading-5 text-violet-700/70">
                  创建后锁定；内部项目价值不进入客户项目回款统计。
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-init-dept">发起部门</Label>
                <Input
                  id="profile-init-dept"
                  value={form.internalDetails?.initiatingDepartment}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        initiatingDepartment: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>项目发起人</Label>
                <Select
                  value={form.internalDetails?.sponsor}
                  onValueChange={(value) =>
                    value &&
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        sponsor: String(value),
                      },
                    })
                  }
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeStaff.map((person) => (
                      <SelectItem key={person.id} value={person.name}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-strategy">战略目标 / OKR</Label>
                <Input
                  id="profile-strategy"
                  value={form.internalDetails?.strategicGoal}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        strategicGoal: event.target.value,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-outcome">预期成果</Label>
                <textarea
                  id="profile-outcome"
                  value={form.internalDetails?.expectedOutcome}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        expectedOutcome: event.target.value,
                      },
                    })
                  }
                  className="min-h-20 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm leading-6 outline-none"
                />
              </div>
              <div className="space-y-2">
                <Label>内部验收人</Label>
                <Select
                  value={form.internalDetails?.internalApprover}
                  onValueChange={(value) =>
                    value &&
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        internalApprover: String(value),
                      },
                    })
                  }
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeStaff.map((person) => (
                      <SelectItem key={person.id} value={person.name}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-budget">资源 / 预算上限</Label>
                <Input
                  id="profile-budget"
                  type="number"
                  min="0"
                  value={form.internalDetails?.budgetCap ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        budgetCap: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-rationale">立项原因</Label>
                <textarea
                  id="profile-rationale"
                  value={form.internalDetails?.rationale}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        rationale: event.target.value,
                      },
                    })
                  }
                  className="min-h-20 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm leading-6 outline-none"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="profile-benefit">预期收益 / 改善指标</Label>
                <Input
                  id="profile-benefit"
                  value={form.internalDetails?.expectedBenefit ?? ''}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      internalDetails: {
                        ...form.internalDetails!,
                        expectedBenefit: event.target.value,
                      },
                    })
                  }
                />
              </div>
            </section>
          )}

          <section className="grid gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 sm:grid-cols-2">
            <div>
              创建：
              <span className="font-semibold text-slate-700">
                {project.createdBy ?? '—'} · {project.createdAt ?? '—'}
              </span>
            </div>
            <div>
              最后修改：
              <span className="font-semibold text-slate-700">
                {project.updatedBy ?? '—'} · {project.updatedAt ?? '—'}
              </span>
            </div>
          </section>
          {canEdit && (
            <div className="space-y-2">
              <Label htmlFor="profile-reason">
                本次修改原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="profile-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="例如：客户确认新的计划完成日"
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </fieldset>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {canEdit ? '取消' : '关闭'}
          </Button>
          {canEdit && (
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={submit}
            >
              保存项目档案并留痕
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProjectView({
  project,
  projects,
  initialTab,
  selectedProject,
  onSelectProject,
  tasks,
  milestones,
  changeLogs,
  receivablePlans,
  paymentRecords,
  documents,
  qualityChecks,
  standardNodes,
  canViewFinance,
  canManageReceivablePlan,
  canRecordPayment,
  canReversePayment,
  canManageProject,
  canSubmitValidation,
  canContributeDocuments,
  canViewRestrictedDocuments,
  currentUserName,
  storageBackend,
  canUpdateTask,
  projectAccessRole,
  updateTaskStatus,
  onSaveMilestone,
  onCompleteMilestone,
  onDeleteMilestone,
  onSaveTask,
  onDeleteTask,
  onSaveDocument,
  onArchiveDocument,
  onSaveQualityCheck,
  onReviewQualityCheck,
  onCreateValidationRemediation,
  onSaveReceivablePlan,
  onDeleteReceivablePlan,
  onRecordPayment,
  onReversePayment,
  onUpdateContractAmount,
  onSaveProject,
  businessTypes,
  fieldOptions,
  staff,
}: {
  project: Project;
  projects: Project[];
  initialTab: ProjectWorkspaceTab;
  selectedProject: string;
  onSelectProject: (projectId: string) => void;
  tasks: Task[];
  milestones: Milestone[];
  changeLogs: ChangeLog[];
  receivablePlans: ReceivablePlan[];
  paymentRecords: PaymentRecord[];
  documents: ProjectDocument[];
  qualityChecks: QualityCheck[];
  standardNodes: StandardNode[];
  canViewFinance: boolean;
  canManageReceivablePlan: boolean;
  canRecordPayment: boolean;
  canReversePayment: boolean;
  canManageProject: boolean;
  canSubmitValidation: boolean;
  canContributeDocuments: boolean;
  canViewRestrictedDocuments: boolean;
  currentUserName: string;
  storageBackend: SystemStorageBackend;
  canUpdateTask: (task: Task) => boolean;
  projectAccessRole?: ProjectAccessRole;
  updateTaskStatus: (id: string, status: TaskStatus, source?: string) => void;
  onSaveMilestone: (
    originalName: string | null,
    milestone: Milestone,
    reason: string,
  ) => void;
  onCompleteMilestone: (milestoneName: string) => void;
  onDeleteMilestone: (milestoneName: string) => void;
  onSaveTask: (originalId: string | null, task: Task, reason: string) => void;
  onDeleteTask: (taskId: string) => void;
  onSaveDocument: (
    originalId: string | null,
    document: ProjectDocumentDraft,
    reason: string,
  ) => void;
  onArchiveDocument: (documentId: string) => void;
  onSaveQualityCheck: (
    checkId: string,
    submission: QualityCheckSubmission,
  ) => void;
  onReviewQualityCheck: (
    checkId: string,
    reviewStatus: ValidationReviewStatus,
  ) => void;
  onCreateValidationRemediation: (checkId: string) => void;
  onSaveReceivablePlan: (
    originalId: string | null,
    plan: ReceivablePlan,
    reason: string,
  ) => void;
  onDeleteReceivablePlan: (planId: string) => void;
  onRecordPayment: (payment: PaymentRecord) => void;
  onReversePayment: (paymentId: string, reason: string) => void;
  onUpdateContractAmount: (amount: number, reason: string) => void;
  onSaveProject: (project: Project, reason: string) => void;
  businessTypes: BusinessType[];
  fieldOptions: FieldOption[];
  staff: StaffMember[];
}) {
  const baseWorkspace = getProjectWorkspace(project);
  const workspace = { ...baseWorkspace, milestones };
  const relatedTasks = tasks.filter((task) =>
    taskBelongsToProject(task, project),
  );
  const variance = project.actual - project.planned;
  const pendingAcceptances = workspace.acceptances.filter(
    (item) => item.promise !== '已完成',
  );
  const weightTotal = workspace.milestones.reduce(
    (sum, milestone) => sum + milestone.weight,
    0,
  );
  const activeMilestone =
    workspace.milestones.find((milestone) => milestone.state === '阻塞') ??
    workspace.milestones.find((milestone) => milestone.state === '进行中') ??
    workspace.milestones.find((milestone) => milestone.state === '未开始');
  const [selectedMilestoneName, setSelectedMilestoneName] = useState(
    workspace.milestones[0]?.name ?? '',
  );
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(
    null,
  );
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskDefaultMilestone, setTaskDefaultMilestone] = useState(
    workspace.milestones[0]?.name ?? '',
  );
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [deletingMilestone, setDeletingMilestone] = useState<Milestone | null>(
    null,
  );
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [documentPreset, setDocumentPreset] =
    useState<ProjectDocumentPreset | null>(null);
  const selectedMilestone =
    workspace.milestones.find(
      (milestone) => milestone.name === selectedMilestoneName,
    ) ?? workspace.milestones[0];
  const selectedDetails = selectedMilestone
    ? hydrateMilestone(selectedMilestone, project)
    : undefined;

  function openMilestoneEditor(milestone: Milestone | null) {
    setEditingMilestone(milestone);
    setMilestoneDialogOpen(true);
  }

  function openTaskEditor(task: Task | null, milestoneName?: string) {
    setEditingTask(task);
    setTaskDefaultMilestone(
      task?.milestone ??
        milestoneName ??
        activeMilestone?.name ??
        workspace.milestones[0]?.name ??
        '',
    );
    setTaskDialogOpen(true);
  }

  function openMilestoneDocumentDialog(milestone: Milestone) {
    const details = hydrateMilestone(milestone, project);
    setDocumentPreset({
      associationType: '里程碑',
      milestoneName: details.name,
      title: details.deliverable ?? `${details.name}阶段资料`,
      category:
        details.documentCategory ??
        inferDeliverableDocumentCategory(details.deliverable ?? details.name),
      important:
        details.deliverableRequirement === '必须提交' ||
        Boolean(details.clientAcceptance),
      formalDeliverable: details.deliverableRequirement !== '无需提交',
      summary: `与里程碑「${details.name}」直接关联，用于阶段评审、客户验收或交付留痕。`,
    });
  }

  function openTaskDocumentDialog(task: Task) {
    setDocumentPreset({
      associationType: '任务',
      taskId: task.id,
      milestoneName: task.milestone,
      title: task.deliverable ?? `${task.title}任务资料`,
      category:
        task.documentCategory ??
        inferDeliverableDocumentCategory(task.deliverable ?? task.title),
      important: task.deliverableRequirement === '必须提交',
      formalDeliverable: task.deliverableRequirement !== '无需提交',
      summary: `与任务「${task.id} · ${task.title}」直接关联，上传后自动归入所属里程碑「${task.milestone}」和当前项目。`,
    });
  }

  return (
    <>
      <div className="mx-auto max-w-[1500px] space-y-5">
        <section className="panel-card overflow-hidden p-0">
          <div className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <BriefcaseBusiness className="size-4 text-blue-600" />{' '}
                当前工作项目
              </div>
              <p className="mt-1 text-xs text-slate-400">
                选择项目后，下方进度、任务、里程碑与验收同步切换
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
              <Label className="shrink-0 text-sm font-semibold text-slate-600">
                切换项目
              </Label>
              <Select
                value={selectedProject}
                onValueChange={(value) =>
                  value && onSelectProject(String(value))
                }
              >
                <SelectTrigger
                  className="h-11 w-full bg-white shadow-sm sm:w-[380px]"
                  aria-label="切换工作台项目"
                >
                  <SelectValue>{projectDisplayName(project)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {projects.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {projectDisplayName(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-blue-600">
                    {project.id}
                  </span>
                  <HealthPill health={project.health} />
                  <StatusPill status={project.status} />
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-semibold ${projectNature(project) === '客户项目' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'}`}
                  >
                    {projectNature(project)}
                  </span>
                  {project.templateVersion && (
                    <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                      模板快照 v{project.templateVersion}
                    </span>
                  )}
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-semibold ${canManageProject ? 'bg-emerald-50 text-emerald-700' : projectAccessRole === '执行人' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {canManageProject
                      ? '可管理项目'
                      : projectAccessRole === '执行人'
                        ? '仅更新本人任务'
                        : '只读访问'}
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
                  {projectDisplayName(project)}
                </h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
                  <span>负责人：{project.manager}</span>
                  <span>业务：{project.type}</span>
                  <span>所属部门：{project.department ?? '—'}</span>
                  <span>计划完成：{project.due}</span>
                </div>
              </div>
              <Button variant="outline" onClick={() => setProfileOpen(true)}>
                <FileText /> 查看项目档案
              </Button>
            </div>
          </div>
          <div className="grid gap-5 px-5 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            <div>
              <div className="text-xs text-slate-400">实际进度</div>
              <div className="mt-2 text-3xl font-semibold text-slate-950">
                {project.actual}%
              </div>
              <Progress
                value={project.actual}
                className="mt-3 [&_[data-slot=progress-indicator]]:bg-blue-600"
              />
            </div>
            <div>
              <div className="text-xs text-slate-400">计划进度</div>
              <div className="mt-2 text-3xl font-semibold text-slate-950">
                {project.planned}%
              </div>
              <Progress
                value={project.planned}
                className="mt-3 [&_[data-slot=progress-indicator]]:bg-slate-400"
              />
            </div>
            <div>
              <div className="text-xs text-slate-400">进度偏差</div>
              <div
                className={`mt-2 text-3xl font-semibold ${variance < 0 ? 'text-rose-600' : 'text-emerald-600'}`}
              >
                {variance > 0 ? '+' : ''}
                {variance}%
              </div>
              <div
                className={`mt-3 text-xs ${variance < 0 ? 'text-rose-500' : 'text-emerald-600'}`}
              >
                {workspace.progressNote}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">当前里程碑</div>
              <div className="mt-2 text-lg font-semibold text-slate-950">
                {activeMilestone?.name ?? '全部完成'}
              </div>
              <div className="mt-3 text-xs text-slate-400">
                下一评审：{workspace.nextReview}
              </div>
            </div>
          </div>
        </section>

        <Tabs
          defaultValue={
            initialTab === 'finance' &&
            (!canViewFinance || projectNature(project) !== '客户项目')
              ? 'gantt'
              : initialTab
          }
          className="gap-4"
        >
          <div className="overflow-x-auto">
            <TabsList variant="line" className="h-11 min-w-max justify-start">
              <TabsTrigger value="gantt" className="px-3">
                <ChartGantt className="size-4" /> 甘特排期
              </TabsTrigger>
              <TabsTrigger value="milestones" className="px-3">
                里程碑
              </TabsTrigger>
              <TabsTrigger value="tasks" className="px-3">
                任务清单
              </TabsTrigger>
              <TabsTrigger value="dependencies" className="px-3">
                测试与验收
              </TabsTrigger>
              <TabsTrigger value="documents" className="px-3">
                <FileArchive className="size-4" /> 项目资料
              </TabsTrigger>
              {canViewFinance && projectNature(project) === '客户项目' && (
                <TabsTrigger value="finance" className="px-3">
                  <WalletCards className="size-4" /> 项目款项
                </TabsTrigger>
              )}
              <TabsTrigger value="history" className="px-3">
                <History className="size-4" /> 修改记录
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="gantt">
            <SingleProjectGantt
              project={project}
              workspace={workspace}
              tasks={relatedTasks}
              canManage={canManageProject}
              onAddMilestone={() => openMilestoneEditor(null)}
              onEditMilestone={openMilestoneEditor}
              onDeleteMilestone={setDeletingMilestone}
              onAddTask={(milestoneName) => openTaskEditor(null, milestoneName)}
              onEditTask={(task) => openTaskEditor(task)}
              onDeleteTask={setDeletingTask}
            />
          </TabsContent>
          <TabsContent value="milestones">
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {[
                ['模板生成', `已按「${project.type}」生成标准里程碑`],
                ['标准字段', '只维护成果、验收、负责人和排期'],
                ['任务承接', '具体动作与多人协作在任务清单拆解'],
              ].map(([title, detail], index) => (
                <div
                  key={title}
                  className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                    <span className="flex size-5 items-center justify-center rounded-full bg-blue-600 text-[10px] text-white">
                      {index + 1}
                    </span>
                    {title}
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-blue-700/70">
                    {detail}
                  </p>
                </div>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="panel-card p-5 sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-950">交付路线</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      阶段成果通过验收后才计为完成；点击节点查看验收口径
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${weightTotal === 100 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                    >
                      权重 {weightTotal}%
                    </span>
                    {canManageProject && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openMilestoneEditor(null)}
                      >
                        <Plus /> 添加里程碑
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  {workspace.milestones.map((milestone, index) => {
                    const details = hydrateMilestone(milestone, project);
                    const isSelected =
                      selectedMilestone?.name === milestone.name;
                    return (
                      <button
                        key={milestone.name}
                        type="button"
                        onClick={() => setSelectedMilestoneName(milestone.name)}
                        className={`group grid w-full grid-cols-[34px_minmax(0,1fr)] gap-3 rounded-xl border px-2 py-3 text-left transition sm:grid-cols-[34px_minmax(0,1fr)_120px_80px] sm:items-center ${isSelected ? 'border-blue-200 bg-blue-50/60' : 'border-transparent hover:bg-slate-50'}`}
                      >
                        <span className="relative flex size-8 items-center justify-center">
                          {index < workspace.milestones.length - 1 && (
                            <span className="absolute left-1/2 top-8 h-7 w-px -translate-x-1/2 bg-slate-200" />
                          )}
                          <span
                            className={`z-10 flex size-7 items-center justify-center rounded-full text-xs font-bold ${milestone.progress === 100 ? 'bg-emerald-500 text-white' : milestone.state === '阻塞' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600'}`}
                          >
                            {milestone.progress === 100 ? (
                              <Check className="size-3.5" />
                            ) : (
                              index + 1
                            )}
                          </span>
                        </span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-800">
                              {milestone.name}
                            </span>
                            <span className="text-xs text-slate-400">
                              {milestone.weight}%
                            </span>
                            {details.clientAcceptance && (
                              <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                客户验收
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs text-slate-400">
                            {milestone.owner} · {shortDate(milestone.start)}—
                            {shortDate(milestone.due)}
                          </span>
                        </span>
                        <span className="col-start-2 mt-2 sm:col-start-auto sm:mt-0">
                          <Progress
                            value={milestone.progress}
                            className={
                              milestone.state === '阻塞'
                                ? '[&_[data-slot=progress-indicator]]:bg-rose-500'
                                : milestone.state === '已完成'
                                  ? '[&_[data-slot=progress-indicator]]:bg-emerald-500'
                                  : '[&_[data-slot=progress-indicator]]:bg-blue-600'
                            }
                          />
                          <span className="mt-1 block text-right text-[11px] text-slate-400">
                            {milestone.progress}%
                          </span>
                        </span>
                        <span className="hidden text-right sm:block">
                          <StatusPill status={milestone.state} />
                        </span>
                      </button>
                    );
                  })}
                </div>
                {weightTotal !== 100 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
                    里程碑权重当前合计 {weightTotal}
                    %，会影响项目进度计算口径。请调整至 100%。
                  </div>
                )}
              </div>
              <aside className="space-y-4">
                {selectedDetails && (
                  <div className="panel-card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-600">
                          里程碑定义
                        </div>
                        <h3 className="mt-2 font-semibold text-slate-950">
                          {selectedDetails.name}
                        </h3>
                      </div>
                      {(canContributeDocuments || canManageProject) && (
                        <div className="flex gap-1">
                          {canContributeDocuments && selectedMilestone && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                              onClick={() =>
                                openMilestoneDocumentDialog(selectedMilestone)
                              }
                            >
                              <FileArchive className="size-3.5" /> 上传/关联资料
                            </Button>
                          )}
                          {canManageProject && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  openMilestoneEditor(selectedMilestone ?? null)
                                }
                              >
                                <Pencil className="size-3.5" /> 修改
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() =>
                                  setDeletingMilestone(
                                    selectedMilestone ?? null,
                                  )
                                }
                              >
                                <Trash2 className="size-3.5" /> 删除
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <StatusPill status={selectedDetails.state} />
                      <span className="text-xs text-slate-400">
                        状态由任务与验收结果生成
                      </span>
                    </div>
                    <div className="mt-5 space-y-4 text-sm">
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700">
                          {selectedDetails.category ?? '自定义阶段'}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-600">
                          {selectedDetails.responsibility ?? '内部'}负责
                        </span>
                        {selectedDetails.sourceNodeId && (
                          <span className="rounded-md bg-violet-50 px-2 py-1 font-semibold text-violet-700">
                            {selectedDetails.sourceNodeId} · v
                            {selectedDetails.sourceNodeVersion ?? '—'}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span>阶段交付物</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${selectedDetails.deliverableRequirement === '必须提交' ? 'bg-rose-50 text-rose-700' : selectedDetails.deliverableRequirement === '无需提交' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}
                          >
                            {selectedDetails.deliverableRequirement}
                          </span>
                          {selectedDetails.documentCategory && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                              {selectedDetails.documentCategory}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 leading-6 text-slate-700">
                          {selectedDetails.deliverable ??
                            '本阶段无需提交文件，完成评审即可'}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">验收标准</div>
                        <p className="mt-1.5 leading-6 text-slate-700">
                          {selectedDetails.acceptanceCriteria}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                        <div>
                          <div className="text-xs text-slate-400">验收人</div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.approver}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">客户验收</div>
                          <div
                            className={`mt-1 font-semibold ${selectedDetails.clientAcceptance ? 'text-violet-700' : 'text-slate-700'}`}
                          >
                            {selectedDetails.clientAcceptance
                              ? '需要'
                              : '不需要'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">验收方式</div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.acceptanceMethod ?? '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">
                            客户承诺验收日
                          </div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.promisedAcceptanceDate
                              ? shortDate(
                                  selectedDetails.promisedAcceptanceDate,
                                )
                              : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">
                            前置里程碑
                          </div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.dependency}
                          </div>
                        </div>
                        <div className="col-span-2">
                          <div className="text-xs text-slate-400">后置影响</div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.postImpact ?? '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">
                            实际完成日
                          </div>
                          <div className="mt-1 font-semibold text-slate-700">
                            {selectedDetails.actualCompletedAt
                              ? shortDate(selectedDetails.actualCompletedAt)
                              : '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                    {canManageProject &&
                      selectedDetails.state !== '已完成' &&
                      selectedDetails.state !== '已取消' && (
                        <Button
                          className="mt-5 w-full bg-blue-600 text-white hover:bg-blue-700"
                          onClick={() =>
                            onCompleteMilestone(selectedDetails.name)
                          }
                        >
                          <CheckCircle2 />{' '}
                          {selectedDetails.clientAcceptance
                            ? '确认客户验收通过'
                            : '确认阶段评审通过'}
                        </Button>
                      )}
                    <p className="mt-3 text-xs leading-5 text-slate-400">
                      确认后自动写入“已完成”和实际完成日；具体执行动作仍在任务清单维护。
                    </p>
                  </div>
                )}
                <div className="panel-card p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <ShieldCheck className="size-4 text-emerald-600" />{' '}
                    状态计算规则
                  </div>
                  <div className="mt-4 space-y-2 text-xs leading-5 text-slate-500">
                    <p>
                      <span className="font-semibold text-slate-700">
                        未开始 / 进行中：
                      </span>
                      跟随节点下任务的启动情况。
                    </p>
                    <p>
                      <span className="font-semibold text-rose-600">
                        阻塞：
                      </span>
                      任一关键任务阻塞时自动显示。
                    </p>
                    <p>
                      <span className="font-semibold text-emerald-700">
                        已完成：
                      </span>
                      任务完成且阶段评审或客户验收通过。
                    </p>
                  </div>
                </div>
                <div
                  className={`panel-card border-l-4 p-5 ${workspace.blocker.critical ? 'border-l-rose-500' : 'border-l-emerald-500'}`}
                >
                  <div
                    className={`flex items-center gap-2 text-sm font-semibold ${workspace.blocker.critical ? 'text-rose-700' : 'text-emerald-700'}`}
                  >
                    {workspace.blocker.critical ? (
                      <AlertTriangle className="size-4" />
                    ) : (
                      <CheckCircle2 className="size-4" />
                    )}{' '}
                    {workspace.blocker.critical ? '当前关键关注' : '当前状态'}
                  </div>
                  <h4 className="mt-4 font-semibold text-slate-900">
                    {workspace.blocker.title}
                  </h4>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {workspace.blocker.description} {workspace.blocker.duration}
                    。
                  </p>
                  <div className="mt-4 flex items-center justify-between text-xs">
                    <span className="text-slate-400">当前责任方</span>
                    <span
                      className={`font-semibold ${workspace.blocker.critical ? 'text-rose-600' : 'text-slate-700'}`}
                    >
                      {workspace.blocker.responsibility}
                    </span>
                  </div>
                </div>
                <div className="panel-card p-5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {projectNature(project) === '客户项目'
                      ? '客户验收队列'
                      : '内部评审队列'}
                  </h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">待评审 / 验收</span>
                      <span className="font-semibold">
                        {pendingAcceptances.length}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">最近承诺日</span>
                      <span className="font-semibold">
                        {pendingAcceptances[0]?.promise.replace('承诺 ', '') ??
                          '已完成'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">内部资源占用</span>
                      <span className="font-semibold text-emerald-600">
                        0 人日
                      </span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </TabsContent>
          <TabsContent value="tasks">
            <TaskTable
              tasks={relatedTasks}
              fieldOptions={fieldOptions}
              updateTaskStatus={updateTaskStatus}
              canUpdateTask={canUpdateTask}
              onAddTask={
                canManageProject ? () => openTaskEditor(null) : undefined
              }
              onEditTask={canManageProject ? openTaskEditor : undefined}
              onDeleteTask={canManageProject ? setDeletingTask : undefined}
              onOpenDocuments={
                canContributeDocuments ? openTaskDocumentDialog : undefined
              }
            />
          </TabsContent>
          <TabsContent value="dependencies">
            <DependenciesPanel
              project={project}
              dependencies={workspace.dependencies}
              acceptances={workspace.acceptances}
              qualityChecks={qualityChecks}
              canSubmitValidation={canSubmitValidation}
              canManage={canManageProject}
              onSaveQualityCheck={onSaveQualityCheck}
              onReviewQualityCheck={onReviewQualityCheck}
              onCreateRemediation={onCreateValidationRemediation}
            />
          </TabsContent>
          <TabsContent value="documents">
            <ProjectDocumentsPanel
              project={project}
              documents={documents}
              milestones={workspace.milestones}
              tasks={relatedTasks}
              canContribute={canContributeDocuments}
              canManage={canManageProject}
              canViewFinance={canViewFinance}
              canViewRestricted={canViewRestrictedDocuments}
              currentUserName={currentUserName}
              storageBackend={storageBackend}
              onSave={onSaveDocument}
              onArchive={onArchiveDocument}
            />
          </TabsContent>
          {canViewFinance && projectNature(project) === '客户项目' && (
            <TabsContent value="finance">
              <ProjectFinancePanel
                project={project}
                milestones={workspace.milestones}
                plans={receivablePlans}
                payments={paymentRecords}
                canManagePlan={canManageReceivablePlan}
                canRecordPayment={canRecordPayment}
                canReversePayment={canReversePayment}
                onSavePlan={onSaveReceivablePlan}
                onDeletePlan={onDeleteReceivablePlan}
                onRecordPayment={onRecordPayment}
                onReversePayment={onReversePayment}
                onUpdateContractAmount={onUpdateContractAmount}
              />
            </TabsContent>
          )}
          <TabsContent value="history">
            <AuditTrail
              project={project}
              entries={changeLogs.filter(
                (entry) => entry.projectId === project.id,
              )}
            />
          </TabsContent>
        </Tabs>
      </div>
      {canManageProject && milestoneDialogOpen && (
        <MilestoneDialog
          open={milestoneDialogOpen}
          onOpenChange={setMilestoneDialogOpen}
          project={project}
          milestones={workspace.milestones}
          milestone={editingMilestone}
          standardNodes={standardNodes}
          milestoneCategories={fieldOptions.filter(
            (option) => option.group === 'milestone_category',
          )}
          acceptanceMethods={fieldOptions.filter(
            (option) => option.group === 'acceptance_method',
          )}
          onSave={(originalName, milestone, reason) => {
            onSaveMilestone(originalName, milestone, reason);
            setSelectedMilestoneName(milestone.name);
          }}
        />
      )}
      {profileOpen && (
        <ProjectProfileDialog
          open={profileOpen}
          onOpenChange={setProfileOpen}
          project={project}
          businessTypes={businessTypes}
          fieldOptions={fieldOptions}
          staff={staff}
          canViewFinance={canViewFinance}
          canEdit={canManageProject}
          onSave={onSaveProject}
        />
      )}
      {canManageProject && taskDialogOpen && (
        <TaskDialog
          open={taskDialogOpen}
          onOpenChange={setTaskDialogOpen}
          project={project}
          milestones={workspace.milestones}
          task={editingTask}
          projectTasks={relatedTasks}
          fieldOptions={fieldOptions}
          defaultMilestone={taskDefaultMilestone}
          onSave={onSaveTask}
        />
      )}
      {canContributeDocuments && documentPreset && (
        <ProjectDocumentDialog
          open={Boolean(documentPreset)}
          onOpenChange={(open) => !open && setDocumentPreset(null)}
          mode="manual"
          document={null}
          initialValues={documentPreset}
          project={project}
          milestones={workspace.milestones}
          tasks={relatedTasks}
          canApprove={canManageProject}
          currentUserName={currentUserName}
          storageBackend={storageBackend}
          onSave={onSaveDocument}
        />
      )}
      <AlertDialog
        open={Boolean(deletingMilestone)}
        onOpenChange={(open) => !open && setDeletingMilestone(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除里程碑“{deletingMilestone?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              该里程碑及其下{' '}
              {
                relatedTasks.filter(
                  (task) => task.milestone === deletingMilestone?.name,
                ).length
              }{' '}
              个任务将从里程碑列表、任务清单和甘特图中移除，历史修改记录仍会保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deletingMilestone)
                  onDeleteMilestone(deletingMilestone.name);
                setDeletingMilestone(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => !open && setDeletingTask(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除任务“{deletingTask?.title}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              该任务会从任务清单和单项目甘特图移除，但删除前的内容仍可在修改记录中追溯。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deletingTask) onDeleteTask(deletingTask.id);
                setDeletingTask(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ProjectFinancePanel({
  project,
  milestones,
  plans,
  payments,
  canManagePlan,
  canRecordPayment,
  canReversePayment,
  onSavePlan,
  onDeletePlan,
  onRecordPayment,
  onReversePayment,
  onUpdateContractAmount,
}: {
  project: Project;
  milestones: Milestone[];
  plans: ReceivablePlan[];
  payments: PaymentRecord[];
  canManagePlan: boolean;
  canRecordPayment: boolean;
  canReversePayment: boolean;
  onSavePlan: (
    originalId: string | null,
    plan: ReceivablePlan,
    reason: string,
  ) => void;
  onDeletePlan: (planId: string) => void;
  onRecordPayment: (payment: PaymentRecord) => void;
  onReversePayment: (paymentId: string, reason: string) => void;
  onUpdateContractAmount: (amount: number, reason: string) => void;
}) {
  const [editingPlan, setEditingPlan] = useState<ReceivablePlan | null>(null);
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<ReceivablePlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<ReceivablePlan | null>(null);
  const [reversingPayment, setReversingPayment] =
    useState<PaymentRecord | null>(null);
  const [contractDialogOpen, setContractDialogOpen] = useState(false);
  const summary = financeSummary(project, plans, payments);
  const sortedPlans = [...plans].sort(
    (a, b) => timelineMs(a.expectedDate) - timelineMs(b.expectedDate),
  );
  const sortedPayments = [...payments].sort(
    (a, b) => timelineMs(b.receivedAt) - timelineMs(a.receivedAt),
  );
  const { end: monthEnd } = monthBounds();

  function openPlan(plan: ReceivablePlan | null) {
    setEditingPlan(plan);
    setPlanDialogOpen(true);
  }

  return (
    <div className="space-y-5">
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-r from-emerald-50/80 via-white to-blue-50/70 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <WalletCards className="size-5 text-emerald-700" />
              <h3 className="font-semibold text-slate-950">项目款项</h3>
              <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-emerald-700 shadow-sm">
                经营管理口径
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              维护含税合同额、分期应收与已确认实际到账；预计金额由系统计算，不需要重复录入。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManagePlan && (
              <Button
                variant="outline"
                onClick={() => setContractDialogOpen(true)}
              >
                <Pencil /> 调整合同额
              </Button>
            )}
            {canManagePlan && (
              <Button
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => openPlan(null)}
              >
                <Plus /> 新增分期
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-px border-b border-slate-100 bg-slate-100 sm:grid-cols-3">
          <div className="bg-slate-50/80 px-5 py-3 text-xs">
            <span className="text-slate-400">合同额口径</span>
            <strong className="ml-2 text-slate-700">
              {FINANCE_POLICY.contractAmountBasis}
            </strong>
          </div>
          <div className="bg-slate-50/80 px-5 py-3 text-xs">
            <span className="text-slate-400">已收款口径</span>
            <strong className="ml-2 text-slate-700">
              {FINANCE_POLICY.collectionRecognition}
            </strong>
          </div>
          <div className="bg-slate-50/80 px-5 py-3 text-xs">
            <span className="text-slate-400">项目币种</span>
            <strong className="ml-2 text-slate-700">
              {PROJECT_CURRENCY_LABELS[project.currency]} · 项目内统一
            </strong>
          </div>
        </div>
        <div className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-white p-5">
            <div className="text-xs text-slate-400">签约合同金额（含税）</div>
            <div className="mt-2 text-2xl font-semibold text-slate-950">
              {formatMoney(project.contractAmount, project.currency)}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              分期计划合计{' '}
              {formatMoney(summary.scheduledAmount, project.currency)}
            </div>
          </div>
          <div className="bg-white p-5">
            <div className="text-xs text-slate-400">
              累计实际收款（已确认到账）
            </div>
            <div className="mt-2 text-2xl font-semibold text-emerald-700">
              {formatMoney(summary.collected, project.currency)}
            </div>
            <Progress
              value={summary.collectionProgress}
              className="mt-3 h-1.5 [&_[data-slot=progress-indicator]]:bg-emerald-500"
            />
            <div className="mt-1.5 text-xs text-slate-400">
              回款率 {summary.collectionProgress}% · 待收{' '}
              {formatMoney(summary.outstanding, project.currency)}
            </div>
          </div>
          <div className="bg-white p-5">
            <div className="text-xs text-slate-400">本月底前预计待收</div>
            <div className="mt-2 text-2xl font-semibold text-blue-700">
              {formatMoney(summary.dueByMonthEnd, project.currency)}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              截止 {shortDate(monthEnd)}，已扣除确认到账
            </div>
          </div>
          <div className="bg-white p-5">
            <div className="text-xs text-slate-400">逾期未收</div>
            <div
              className={`mt-2 text-2xl font-semibold ${summary.overdueAmount ? 'text-rose-600' : 'text-slate-400'}`}
            >
              {formatMoney(summary.overdueAmount, project.currency)}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              {summary.overdueCount
                ? `${summary.overdueCount} 期超过合同应收日`
                : '暂无逾期分期'}
            </div>
          </div>
        </div>
      </section>

      {summary.scheduledAmount !== project.contractAmount && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            分期计划合计{' '}
            {formatMoney(summary.scheduledAmount, project.currency)}
            ，与签约合同金额相差{' '}
            {formatMoney(
              Math.abs(project.contractAmount - summary.scheduledAmount),
              project.currency,
            )}
            。请补齐或调整分期，避免回款预测遗漏。
          </span>
        </div>
      )}

      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="font-semibold text-slate-950">分期收款计划</h3>
            <p className="mt-1 text-xs text-slate-400">
              合同应收日保留约定基线；预计收款日用于动态预测，可随沟通结果调整并留痕
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
            {plans.length} 期
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1060px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">分期 / 触发条件</TableHead>
                <TableHead>计划金额</TableHead>
                <TableHead>已收 / 待收</TableHead>
                <TableHead>合同应收日</TableHead>
                <TableHead>预计收款日</TableHead>
                <TableHead>负责人</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="pr-5 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedPlans.map((plan) => {
                const received = confirmedAmountForPlan(plan.id, payments);
                const remaining = Math.max(
                  0,
                  subtractMoney(plan.plannedAmount, received),
                );
                const hasRecords = payments.some(
                  (payment) => payment.receivableId === plan.id,
                );
                const overdue =
                  remaining > 0 &&
                  timelineMs(plan.contractDueDate) < timelineMs(TODAY);
                return (
                  <TableRow key={plan.id}>
                    <TableCell className="py-4 pl-6">
                      <div className="font-semibold text-slate-900">
                        {plan.name}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {plan.trigger}
                      </div>
                      {plan.note && (
                        <div className="mt-1 text-xs text-slate-500">
                          备注：{plan.note}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-semibold text-slate-800">
                      {formatMoney(plan.plannedAmount, project.currency)}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-emerald-700">
                        {formatMoney(received, project.currency)}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        待收 {formatMoney(remaining, project.currency)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          overdue
                            ? 'font-semibold text-rose-600'
                            : 'text-slate-700'
                        }
                      >
                        {shortDate(plan.contractDueDate)}
                      </span>
                      {overdue && (
                        <div className="mt-1 text-[11px] text-rose-500">
                          已超过约定日
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-semibold text-blue-700">
                      {shortDate(plan.expectedDate)}
                    </TableCell>
                    <TableCell>{plan.owner}</TableCell>
                    <TableCell>
                      <ReceivableStatusPill
                        status={receivableStatus(plan, payments)}
                      />
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        {canRecordPayment && remaining > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-emerald-700"
                            onClick={() => setPaymentPlan(plan)}
                          >
                            <Banknote /> 确认实际到账
                          </Button>
                        )}
                        {canManagePlan && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openPlan(plan)}
                            aria-label={`修改${plan.name}`}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canManagePlan && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={hasRecords}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeletingPlan(plan)}
                            title={
                              hasRecords
                                ? '已有收款或冲销记录，不能删除'
                                : '删除收款计划'
                            }
                            aria-label={`删除${plan.name}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!plans.length && (
          <div className="px-6 py-14 text-center">
            <WalletCards className="mx-auto size-8 text-slate-300" />
            <div className="mt-3 text-sm font-semibold text-slate-600">
              尚未建立分期收款计划
            </div>
            <p className="mt-1 text-xs text-slate-400">
              按合同付款节点新增分期后，系统会自动计算本月与累计待收。
            </p>
            {canManagePlan && (
              <Button
                className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => openPlan(null)}
              >
                <Plus /> 新增第一期
              </Button>
            )}
          </div>
        )}
      </section>

      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="font-semibold text-slate-950">实际收款记录</h3>
            <p className="mt-1 text-xs text-slate-400">
              仅记录已核对凭证的实际到账；销售跟进或预计付款不计入已收款
            </p>
          </div>
          <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
            本月已收{' '}
            {formatMoney(summary.currentMonthCollected, project.currency)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">到账日 / 记录号</TableHead>
                <TableHead>对应分期</TableHead>
                <TableHead>到账金额</TableHead>
                <TableHead>方式 / 凭证号</TableHead>
                <TableHead>确认人</TableHead>
                <TableHead>确认状态</TableHead>
                <TableHead className="pr-5 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedPayments.map((payment) => {
                const plan = plans.find(
                  (item) => item.id === payment.receivableId,
                );
                return (
                  <TableRow
                    key={payment.id}
                    className={payment.status === '已冲销' ? 'opacity-60' : ''}
                  >
                    <TableCell className="py-4 pl-6">
                      <div className="font-semibold text-slate-800">
                        {shortDate(payment.receivedAt)}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {payment.id}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-700">
                        {plan?.name ?? '原分期已移除'}
                      </div>
                      {payment.note && (
                        <div className="mt-1 text-xs text-slate-400">
                          {payment.note}
                        </div>
                      )}
                    </TableCell>
                    <TableCell
                      className={`font-semibold ${payment.status === '已冲销' ? 'text-slate-400 line-through' : 'text-emerald-700'}`}
                    >
                      {formatMoney(payment.amount, project.currency)}
                    </TableCell>
                    <TableCell>
                      <div className="text-slate-700">{payment.method}</div>
                      <div className="mt-1 text-xs text-slate-400">
                        {payment.referenceNo || '未填写凭证号'}
                      </div>
                    </TableCell>
                    <TableCell>{payment.recordedBy}</TableCell>
                    <TableCell>
                      {payment.status === '已确认' ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                          到账已确认
                        </span>
                      ) : (
                        <>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500">
                            已冲销
                          </span>
                          <div className="mt-1 text-[11px] text-slate-400">
                            {payment.reverseReason}
                          </div>
                        </>
                      )}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      {canReversePayment && payment.status === '已确认' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-rose-600"
                          onClick={() => setReversingPayment(payment)}
                        >
                          冲销
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {!payments.length && (
          <div className="px-6 py-12 text-center text-sm text-slate-400">
            尚无确认到账记录，请从对应分期点击“确认实际到账”。
          </div>
        )}
        <div className="border-t border-slate-100 bg-blue-50/60 px-6 py-3 text-xs leading-5 text-blue-700">
          确认实际到账后，累计已收、本月已收、本月底前预计待收和逾期金额立即联动；销售登记、付款承诺和未到账金额均不计入“已收款”。
        </div>
      </section>

      {planDialogOpen && (
        <ReceivablePlanDialog
          open={planDialogOpen}
          onOpenChange={setPlanDialogOpen}
          project={project}
          milestones={milestones}
          plan={editingPlan}
          receivedAmount={
            editingPlan ? confirmedAmountForPlan(editingPlan.id, payments) : 0
          }
          onSave={onSavePlan}
        />
      )}
      {paymentPlan && (
        <PaymentDialog
          open={Boolean(paymentPlan)}
          onOpenChange={(open) => !open && setPaymentPlan(null)}
          project={project}
          plan={paymentPlan}
          remaining={Math.max(
            0,
            subtractMoney(
              paymentPlan.plannedAmount,
              confirmedAmountForPlan(paymentPlan.id, payments),
            ),
          )}
          onSave={onRecordPayment}
        />
      )}
      {contractDialogOpen && (
        <ContractAmountDialog
          open={contractDialogOpen}
          onOpenChange={setContractDialogOpen}
          project={project}
          minimumAmount={Math.max(summary.scheduledAmount, summary.collected)}
          onSave={onUpdateContractAmount}
        />
      )}
      {reversingPayment && (
        <ReversePaymentDialog
          open={Boolean(reversingPayment)}
          onOpenChange={(open) => !open && setReversingPayment(null)}
          project={project}
          payment={reversingPayment}
          onConfirm={onReversePayment}
        />
      )}
      <AlertDialog
        open={Boolean(deletingPlan)}
        onOpenChange={(open) => !open && setDeletingPlan(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除收款计划“{deletingPlan?.name}”？
            </AlertDialogTitle>
            <AlertDialogDescription>
              该分期会从活动收款计划移除并重算月末预测，删除前内容仍会进入项目修改记录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deletingPlan) onDeletePlan(deletingPlan.id);
                setDeletingPlan(null);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ReceivablePlanDialog({
  open,
  onOpenChange,
  project,
  milestones,
  plan,
  receivedAmount,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  milestones: Milestone[];
  plan: ReceivablePlan | null;
  receivedAmount: number;
  onSave: (
    originalId: string | null,
    plan: ReceivablePlan,
    reason: string,
  ) => void;
}) {
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name:
      plan?.name ??
      `第 ${milestones.length ? Math.min(milestones.length, 2) : 1} 期款`,
    trigger: plan?.trigger ?? milestones[0]?.name ?? '合同签署与项目启动',
    plannedAmount: plan ? String(plan.plannedAmount) : '',
    contractDueDate: plan?.contractDueDate ?? TODAY,
    expectedDate: plan?.expectedDate ?? TODAY,
    owner: plan?.owner ?? project.manager,
    note: plan?.note ?? '',
    reason: '',
  });
  const triggerOptions = Array.from(
    new Set(
      [
        plan?.trigger,
        '合同签署与项目启动',
        ...milestones.map((milestone) => milestone.name),
        '项目终验与交接',
      ].filter((value): value is string => Boolean(value)),
    ),
  );
  const ownerOptions = Array.from(
    new Set([project.manager, '林哲', '周恺', '陈楠', '许晴']),
  );

  function submit() {
    const amount = Number(form.plannedAmount);
    if (
      !form.name.trim() ||
      !form.trigger.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError('请填写分期名称、触发条件和大于 0 的计划金额。');
      return;
    }
    if (
      !validMoney(amount) ||
      !isValidDate(form.contractDueDate) ||
      !isValidDate(form.expectedDate) ||
      !form.owner.trim()
    ) {
      setError('请填写有效日期、负责人和最多两位小数的金额。');
      return;
    }
    if (amount < receivedAmount) {
      setError(
        `计划金额不能低于本期已确认收款 ${formatMoney(receivedAmount, project.currency)}。`,
      );
      return;
    }
    if (
      timelineMs(form.expectedDate) < timelineMs(form.contractDueDate) &&
      !form.reason.trim()
    ) {
      setError('预计收款日早于合同应收日时，请填写调整原因。');
      return;
    }
    if (!form.reason.trim()) {
      setError('请填写本次新增或调整原因，以便完整留痕。');
      return;
    }
    onSave(
      plan?.id ?? null,
      {
        id: plan?.id ?? '',
        projectId: project.id,
        name: form.name.trim(),
        trigger: form.trigger,
        plannedAmount: amount,
        contractDueDate: form.contractDueDate,
        expectedDate: form.expectedDate,
        owner: form.owner,
        note: form.note.trim(),
      },
      form.reason.trim(),
    );
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>
            {plan ? '调整分期收款计划' : '新增分期收款计划'}
          </DialogTitle>
          <DialogDescription>
            合同应收日保留原约定，预计收款日反映当前判断；金额统一使用
            {PROJECT_CURRENCY_LABELS[project.currency]}
            ，保存后自动重算月末待收。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="receivable-name">分期名称</Label>
            <Input
              id="receivable-name"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="例如：中期交付款"
            />
          </div>
          <div className="space-y-2">
            <Label>收款触发条件</Label>
            <Select
              value={form.trigger}
              onValueChange={(value) =>
                value && setForm({ ...form, trigger: String(value) })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {triggerOptions.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="receivable-amount">
              计划金额（{project.currency}）
            </Label>
            <Input
              id="receivable-amount"
              type="number"
              min={receivedAmount}
              step="0.01"
              value={form.plannedAmount}
              onChange={(event) =>
                setForm({ ...form, plannedAmount: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>跟进负责人</Label>
            <Select
              value={form.owner}
              onValueChange={(value) =>
                value && setForm({ ...form, owner: String(value) })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ownerOptions.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="contract-due">合同应收日</Label>
            <Input
              id="contract-due"
              type="date"
              value={form.contractDueDate}
              onChange={(event) =>
                setForm({ ...form, contractDueDate: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="expected-date">预计收款日</Label>
            <Input
              id="expected-date"
              type="date"
              value={form.expectedDate}
              onChange={(event) =>
                setForm({ ...form, expectedDate: event.target.value })
              }
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="receivable-note">备注（选填）</Label>
            <Input
              id="receivable-note"
              value={form.note}
              onChange={(event) =>
                setForm({ ...form, note: event.target.value })
              }
              placeholder="例如：客户计划分两次支付"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="receivable-reason">新增 / 调整原因</Label>
            <Input
              id="receivable-reason"
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              placeholder="必填，用于项目修改记录"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={submit}
          >
            保存收款计划
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({
  open,
  onOpenChange,
  project,
  plan,
  remaining,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  plan: ReceivablePlan;
  remaining: number;
  onSave: (payment: PaymentRecord) => void;
}) {
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    amount: String(remaining),
    receivedAt: TODAY,
    method: '对公转账' as PaymentRecord['method'],
    referenceNo: '',
    note: '',
  });
  const [arrivalConfirmed, setArrivalConfirmed] = useState(false);
  function submit() {
    const amount = Number(form.amount);
    if (!validMoney(amount) || amount > remaining) {
      setError(
        `到账金额应大于 0 且不能超过剩余 ${formatMoney(remaining, project.currency)}。`,
      );
      return;
    }
    if (!form.referenceNo.trim()) {
      setError('请填写银行流水号或收款凭证号。');
      return;
    }
    if (!isValidDate(form.receivedAt) || form.receivedAt > TODAY) {
      setError('实际到账日不能晚于今天。');
      return;
    }
    if (!arrivalConfirmed) {
      setError('请先确认款项已经实际到账并完成凭证核对。');
      return;
    }
    onSave({
      id: '',
      projectId: project.id,
      receivableId: plan.id,
      amount,
      receivedAt: form.receivedAt,
      method: form.method,
      referenceNo: form.referenceNo.trim(),
      note: form.note.trim(),
      recordedBy: '',
      status: '已确认',
    });
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>确认实际到账</DialogTitle>
          <DialogDescription>
            {project.client} · {plan.name}，本期剩余{' '}
            {formatMoney(remaining, project.currency)}
            。销售登记或客户付款承诺不会计入已收款。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="payment-amount">
              到账金额（{project.currency}）
            </Label>
            <Input
              id="payment-amount"
              type="number"
              min="0"
              max={remaining}
              step="0.01"
              value={form.amount}
              onChange={(event) =>
                setForm({ ...form, amount: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-date">实际到账日</Label>
            <Input
              id="payment-date"
              type="date"
              value={form.receivedAt}
              onChange={(event) =>
                setForm({ ...form, receivedAt: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>收款方式</Label>
            <Select
              value={form.method}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  method: String(value) as PaymentRecord['method'],
                })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {['对公转账', '微信支付', '支付宝', '其他'].map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment-reference">流水 / 凭证号</Label>
            <Input
              id="payment-reference"
              value={form.referenceNo}
              onChange={(event) =>
                setForm({ ...form, referenceNo: event.target.value })
              }
              placeholder="必填"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="payment-note">到账说明（选填）</Label>
            <Input
              id="payment-note"
              value={form.note}
              onChange={(event) =>
                setForm({ ...form, note: event.target.value })
              }
              placeholder="例如：中期款首笔"
            />
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:col-span-2">
            <Checkbox
              id="payment-arrival-confirmed"
              aria-label="确认款项已经实际到账并核对凭证"
              checked={arrivalConfirmed}
              onCheckedChange={(checked) =>
                setArrivalConfirmed(checked === true)
              }
            />
            <Label
              htmlFor="payment-arrival-confirmed"
              className="cursor-pointer text-sm leading-5 text-emerald-900"
            >
              我已核对公司收款账户的实际到账与凭证；提交后该金额将立即计入“已收款”。
            </Label>
          </div>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={submit}
          >
            <CheckCircle2 /> 确认到账并计入已收款
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ContractAmountDialog({
  open,
  onOpenChange,
  project,
  minimumAmount,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  minimumAmount: number;
  onSave: (amount: number, reason: string) => void;
}) {
  const [amount, setAmount] = useState(String(project.contractAmount));
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  function submit() {
    const next = Number(amount);
    if (!validMoney(next) || next < minimumAmount) {
      setError(
        `合同金额不能低于已排计划或已收金额 ${formatMoney(minimumAmount, project.currency)}。`,
      );
      return;
    }
    if (!reason.trim()) {
      setError('请填写调整原因，以便完整留痕。');
      return;
    }
    onSave(next, reason.trim());
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>调整签约合同金额</DialogTitle>
          <DialogDescription>
            用于补充协议或合同金额调整；金额按含税口径，币种固定为
            {PROJECT_CURRENCY_LABELS[project.currency]}，修改记录可追溯。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 px-6 py-5">
          <div className="space-y-2">
            <Label htmlFor="contract-total">
              签约合同金额（含税/{project.currency}）
            </Label>
            <Input
              id="contract-total"
              type="number"
              min={minimumAmount}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contract-reason">调整原因</Label>
            <Input
              id="contract-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="例如：补充协议增加服务范围"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-blue-600 text-white hover:bg-blue-700"
            onClick={submit}
          >
            保存并留痕
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReversePaymentDialog({
  open,
  onOpenChange,
  project,
  payment,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  payment: PaymentRecord;
  onConfirm: (paymentId: string, reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  function submit() {
    if (!reason.trim()) {
      setError('请填写冲销原因。');
      return;
    }
    onConfirm(payment.id, reason.trim());
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle>冲销收款记录</DialogTitle>
          <DialogDescription>
            {payment.id} · {formatMoney(payment.amount, project.currency)}
            。冲销后原记录仍保留，并自动回算待收金额。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 px-6 py-5">
          <Label htmlFor="reverse-reason">冲销原因</Label>
          <Input
            id="reverse-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="例如：银行退回或录入分期错误"
          />
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-rose-600 text-white hover:bg-rose-700"
            onClick={submit}
          >
            确认冲销
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type MilestoneFormState = {
  name: string;
  category: string;
  owner: string;
  start: string;
  due: string;
  weight: number;
  deliverable: string;
  deliverableRequirement: DeliverableRequirement;
  documentCategory: DocumentCategory;
  acceptanceCriteria: string;
  approver: string;
  clientAcceptance: boolean;
  responsibility: NodeResponsibility;
  acceptanceMethod: string;
  promisedAcceptanceDate: string;
  dependency: string;
  postImpact: string;
  reason: string;
};

function MilestoneDialog({
  open,
  onOpenChange,
  project,
  milestones,
  milestone,
  standardNodes,
  milestoneCategories,
  acceptanceMethods,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  milestones: Milestone[];
  milestone: Milestone | null;
  standardNodes: StandardNode[];
  milestoneCategories: FieldOption[];
  acceptanceMethods: FieldOption[];
  onSave: (
    originalName: string | null,
    milestone: Milestone,
    reason: string,
  ) => void;
}) {
  const templateNames = Array.from(
    new Set([
      ...(standardNodes.length
        ? standardNodes.map((node) => node.name)
        : getMilestoneTemplateNames(project).filter(
            (name) => name !== '自定义里程碑',
          )),
      '自定义里程碑',
    ]),
  );
  const details = milestone ? hydrateMilestone(milestone, project) : undefined;
  const defaultName = templateNames[0] ?? '自定义里程碑';
  const inferred = inferMilestoneMeta(defaultName);
  const [selectedTemplate, setSelectedTemplate] = useState(
    details && templateNames.includes(details.name)
      ? details.name
      : details
        ? '自定义里程碑'
        : defaultName,
  );
  const [error, setError] = useState('');
  const [form, setForm] = useState<MilestoneFormState>(
    details
      ? {
          name: details.name,
          category: details.category ?? '自定义阶段',
          owner: details.owner,
          start: normalizeTimelineDate(details.start),
          due: normalizeTimelineDate(details.due),
          weight: details.weight,
          deliverable: details.deliverable ?? '',
          deliverableRequirement:
            details.deliverableRequirement ??
            (details.deliverable ? '建议提交' : '无需提交'),
          documentCategory:
            details.documentCategory ??
            inferDeliverableDocumentCategory(details.name),
          acceptanceCriteria: details.acceptanceCriteria ?? '',
          approver: details.approver ?? project.manager,
          clientAcceptance: Boolean(details.clientAcceptance),
          responsibility: details.responsibility ?? '内部',
          acceptanceMethod:
            details.acceptanceMethod ??
            (details.clientAcceptance ? '客户书面确认' : '内部评审'),
          promisedAcceptanceDate: details.promisedAcceptanceDate ?? '',
          dependency: details.dependency ?? '无',
          postImpact: details.postImpact ?? '',
          reason: '',
        }
      : {
          name: defaultName,
          category:
            standardNodes.find((node) => node.name === defaultName)?.category ??
            '自定义阶段',
          owner: project.manager,
          start: TODAY,
          due: addDays(TODAY, 7),
          weight: 10,
          deliverable: inferred.deliverable,
          deliverableRequirement: '必须提交',
          documentCategory: inferDeliverableDocumentCategory(defaultName),
          acceptanceCriteria: inferred.acceptanceCriteria,
          approver:
            projectNature(project) === '客户项目' && inferred.clientAcceptance
              ? (project.customerDetails?.acceptanceOwner ?? '客户联系人')
              : (project.internalDetails?.internalApprover ?? project.manager),
          clientAcceptance:
            projectNature(project) === '客户项目' && inferred.clientAcceptance,
          responsibility: '内部',
          acceptanceMethod:
            projectNature(project) === '客户项目' && inferred.clientAcceptance
              ? '客户书面确认'
              : '内部评审',
          promisedAcceptanceDate: '',
          dependency: milestones.at(-1)?.name ?? '无',
          postImpact: '启动下一阶段任务',
          reason: '按项目实际范围补充阶段节点',
        },
  );

  const ownerOptions = Array.from(
    new Set([project.manager, '林哲', '周恺', '陈楠', '许晴', '韩墨']),
  );
  const approverOptions = Array.from(
    new Set([
      project.manager,
      '客户联系人',
      'PMO',
      '林哲',
      '周恺',
      '陈楠',
      '许晴',
    ]),
  );
  const dependencyOptions = milestones
    .filter((item) => item.name !== milestone?.name)
    .map((item) => item.name);
  const availableCategories = milestoneCategories
    .filter(
      (option) =>
        option.businessTypeIds.includes(project.businessTypeId ?? '') &&
        (option.status === '启用' || option.label === form.category),
    )
    .sort((a, b) => a.sort - b.sort);
  const availableAcceptanceMethods = acceptanceMethods
    .filter(
      (option) =>
        (option.status === '启用' || option.label === form.acceptanceMethod) &&
        (projectNature(project) === '客户项目' || option.id !== 'ACC-002'),
    )
    .sort((a, b) => a.sort - b.sort);
  const otherWeight = milestones
    .filter((item) => item.name !== milestone?.name)
    .reduce((sum, item) => sum + item.weight, 0);
  const projectedWeight = otherWeight + form.weight;

  function applyTemplate(value: string) {
    setSelectedTemplate(value);
    if (value === '自定义里程碑') return;
    const node = standardNodes.find((item) => item.name === value);
    const inferred = node ?? inferMilestoneMeta(value);
    setForm((current) => ({
      ...current,
      name: value,
      category: node?.category ?? '自定义阶段',
      deliverable: inferred.deliverable,
      deliverableRequirement: inferred.deliverable ? '必须提交' : '无需提交',
      documentCategory: inferDeliverableDocumentCategory(value),
      acceptanceCriteria: inferred.acceptanceCriteria,
      clientAcceptance:
        projectNature(project) === '客户项目' && inferred.clientAcceptance,
      responsibility: node?.responsibility ?? '内部',
      acceptanceMethod:
        'acceptanceMethodId' in inferred &&
        inferred.acceptanceMethodId === 'ACC-003'
          ? '测试通过'
          : projectNature(project) === '客户项目' && inferred.clientAcceptance
            ? '客户书面确认'
            : '内部评审',
      approver:
        projectNature(project) === '客户项目' && inferred.clientAcceptance
          ? (project.customerDetails?.acceptanceOwner ?? '客户联系人')
          : (project.internalDetails?.internalApprover ?? project.manager),
      due: node
        ? addDays(current.start, Math.max(0, node.defaultDays - 1))
        : current.due,
    }));
  }

  function submit() {
    const name = form.name.trim();
    if (
      !name ||
      !form.category ||
      !form.acceptanceMethod ||
      (form.deliverableRequirement !== '无需提交' &&
        !form.deliverable.trim()) ||
      !form.acceptanceCriteria.trim()
    ) {
      setError('请补齐里程碑名称、分类、验收方式、交付物要求和验收标准。');
      return;
    }
    if (
      milestones.some(
        (item) => item.name === name && item.name !== milestone?.name,
      )
    ) {
      setError('该项目已存在同名里程碑，请修改名称。');
      return;
    }
    if (!validDateRange(form.start, form.due)) {
      setError('计划完成日不能早于计划开始日。');
      return;
    }
    if (!Number.isFinite(form.weight) || form.weight < 1 || form.weight > 100) {
      setError('里程碑权重需为 1—100 之间的数字。');
      return;
    }
    if (!form.reason.trim()) {
      setError('请填写本次新增或调整原因，以便完整留痕。');
      return;
    }
    onSave(
      milestone?.name ?? null,
      {
        ...milestone,
        name,
        owner: form.owner,
        start: form.start,
        due: form.due,
        progress: milestone?.progress ?? 0,
        state: milestone?.state ?? '未开始',
        weight: form.weight,
        category: form.category.trim(),
        deliverable:
          form.deliverableRequirement === '无需提交'
            ? undefined
            : form.deliverable.trim(),
        deliverableRequirement: form.deliverableRequirement,
        documentCategory:
          form.deliverableRequirement === '无需提交'
            ? undefined
            : form.documentCategory,
        acceptanceCriteria: form.acceptanceCriteria.trim(),
        approver: form.approver,
        clientAcceptance: form.clientAcceptance,
        responsibility: form.responsibility,
        acceptanceMethod: form.acceptanceMethod,
        promisedAcceptanceDate:
          form.clientAcceptance && form.promisedAcceptanceDate
            ? form.promisedAcceptanceDate
            : undefined,
        dependency: form.dependency,
        postImpact: form.postImpact.trim() || undefined,
        sourceNodeId:
          milestone?.sourceNodeId ??
          standardNodes.find((node) => node.name === selectedTemplate)?.id,
        sourceNodeVersion:
          milestone?.sourceNodeVersion ??
          standardNodes.find((node) => node.name === selectedTemplate)?.version,
      },
      form.reason.trim(),
    );
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle className="text-xl font-semibold">
            {milestone ? '调整里程碑' : '添加里程碑'}
          </DialogTitle>
          <DialogDescription>
            先选择标准里程碑，再按项目实际情况调整；执行步骤请继续拆到任务清单。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>标准里程碑</Label>
            <Select
              value={selectedTemplate}
              onValueChange={(value) => value && applyTemplate(String(value))}
            >
              <SelectTrigger className="h-10 w-full bg-slate-50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templateNames.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                    {standardNodes.find((node) => node.name === name)
                      ? ` · ${standardNodes.find((node) => node.name === name)?.defaultDays} 天`
                      : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-400">
              只显示本项目模板关联的标准里程碑；选中后自动带出交付物、验收标准和默认周期，仍可按当前项目调整。
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="milestone-name">里程碑名称</Label>
            <Input
              id="milestone-name"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>里程碑分类</Label>
            <Select
              value={form.category}
              onValueChange={(value) =>
                value && setForm({ ...form, category: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {!availableCategories.some(
                  (option) => option.label === form.category,
                ) &&
                  form.category && (
                    <SelectItem value={form.category}>
                      {form.category} · 历史快照
                    </SelectItem>
                  )}
                {availableCategories.map((option) => (
                  <SelectItem key={option.id} value={option.label}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>负责人</Label>
            <Select
              value={form.owner}
              onValueChange={(value) =>
                value && setForm({ ...form, owner: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ownerOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>默认责任方</Label>
            <Select
              value={form.responsibility}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  responsibility: String(value) as NodeResponsibility,
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="内部">内部</SelectItem>
                {projectNature(project) === '客户项目' && (
                  <SelectItem value="客户">客户</SelectItem>
                )}
                {projectNature(project) === '客户项目' && (
                  <SelectItem value="双方">双方</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="milestone-start">计划开始日</Label>
            <Input
              id="milestone-start"
              type="date"
              value={form.start}
              onChange={(event) =>
                setForm({ ...form, start: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="milestone-due">计划完成日</Label>
            <Input
              id="milestone-due"
              type="date"
              value={form.due}
              onChange={(event) =>
                setForm({ ...form, due: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>交付物 / 文件要求</Label>
            <Select
              value={form.deliverableRequirement}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  deliverableRequirement: String(
                    value,
                  ) as DeliverableRequirement,
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="必须提交">必须提交</SelectItem>
                <SelectItem value="建议提交">建议提交</SelectItem>
                <SelectItem value="无需提交">无需提交</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.deliverableRequirement !== '无需提交' && (
            <div className="space-y-2">
              <Label>资料分类</Label>
              <Select
                value={form.documentCategory}
                onValueChange={(value) =>
                  value &&
                  setForm({
                    ...form,
                    documentCategory: String(value) as DocumentCategory,
                  })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {form.deliverableRequirement !== '无需提交' ? (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="milestone-deliverable">
                阶段交付物 / 文件名称
              </Label>
              <textarea
                id="milestone-deliverable"
                value={form.deliverable}
                onChange={(event) =>
                  setForm({ ...form, deliverable: event.target.value })
                }
                placeholder="例如：需求确认单、正式方案和客户确认记录"
                className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500 sm:col-span-1">
              本里程碑无需提交文件，但仍需按验收标准完成阶段评审。
            </div>
          )}
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="milestone-criteria">验收标准</Label>
            <textarea
              id="milestone-criteria"
              value={form.acceptanceCriteria}
              onChange={(event) =>
                setForm({ ...form, acceptanceCriteria: event.target.value })
              }
              className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          <div className="space-y-2">
            <Label>验收人</Label>
            <Select
              value={form.approver}
              onValueChange={(value) =>
                value && setForm({ ...form, approver: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {approverOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>验收方式</Label>
            <Select
              value={form.acceptanceMethod}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  acceptanceMethod: String(value),
                  clientAcceptance: value === '客户书面确认',
                  approver:
                    value === '客户书面确认'
                      ? (project.customerDetails?.acceptanceOwner ??
                        '客户联系人')
                      : (project.internalDetails?.internalApprover ??
                        project.manager),
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {!availableAcceptanceMethods.some(
                  (option) => option.label === form.acceptanceMethod,
                ) &&
                  form.acceptanceMethod && (
                    <SelectItem value={form.acceptanceMethod}>
                      {form.acceptanceMethod} · 历史快照
                    </SelectItem>
                  )}
                {availableAcceptanceMethods.map((option) => (
                  <SelectItem key={option.id} value={option.label}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.clientAcceptance && (
            <div className="space-y-2">
              <Label htmlFor="milestone-promised-date">
                客户承诺验收日（可选）
              </Label>
              <Input
                id="milestone-promised-date"
                type="date"
                value={form.promisedAcceptanceDate}
                onChange={(event) =>
                  setForm({
                    ...form,
                    promisedAcceptanceDate: event.target.value,
                  })
                }
              />
            </div>
          )}
          <div className="space-y-2">
            <Label>前置里程碑</Label>
            <Select
              value={form.dependency}
              onValueChange={(value) =>
                value && setForm({ ...form, dependency: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="无">无</SelectItem>
                {dependencyOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="milestone-weight">里程碑权重（%）</Label>
            <Input
              id="milestone-weight"
              type="number"
              min="1"
              max="100"
              value={form.weight}
              onChange={(event) =>
                setForm({ ...form, weight: Number(event.target.value) })
              }
            />
            <p
              className={`text-xs ${projectedWeight === 100 ? 'text-emerald-600' : 'text-amber-600'}`}
            >
              保存后项目权重合计：{projectedWeight}%
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="milestone-post-impact">后置影响（可选）</Label>
            <Input
              id="milestone-post-impact"
              value={form.postImpact}
              onChange={(event) =>
                setForm({ ...form, postImpact: event.target.value })
              }
              placeholder="例如：通过后启动正式上线"
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400">里程碑状态</div>
                <div className="mt-1.5">
                  <StatusPill status={milestone?.state ?? '未开始'} />
                </div>
              </div>
              <ShieldCheck className="size-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              状态不提供手动选择：由任务启动、关键阻塞及阶段验收结果自动计算。
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              来源标准里程碑：
              {milestone?.sourceNodeId ??
                standardNodes.find((node) => node.name === selectedTemplate)
                  ?.id ??
                '自定义'}{' '}
              · v
              {milestone?.sourceNodeVersion ??
                standardNodes.find((node) => node.name === selectedTemplate)
                  ?.version ??
                '—'}
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="milestone-reason">
              本次新增 / 调整原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              id="milestone-reason"
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              placeholder="例如：客户增加了独立站视觉评审节点"
              className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-blue-600 text-white hover:bg-blue-700"
            onClick={submit}
          >
            保存并记录修改
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type TaskFormState = {
  title: string;
  deliverable: string;
  deliverableRequirement: DeliverableRequirement;
  documentCategory: DocumentCategory;
  milestone: string;
  owner: string;
  collaborators: string;
  start: string;
  end: string;
  actualCompletedAt: string;
  effort: number;
  responsibility: '内部' | '客户';
  status: TaskStatus;
  blockerReason: string;
  blockerCategoryId: string;
  dependency: string;
  dependencyTypeId: string;
  parentTaskId: string;
  note: string;
  reason: string;
};

function TaskDialog({
  open,
  onOpenChange,
  project,
  milestones,
  task,
  projectTasks,
  fieldOptions,
  defaultMilestone,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  milestones: Milestone[];
  task: Task | null;
  projectTasks: Task[];
  fieldOptions: FieldOption[];
  defaultMilestone: string;
  onSave: (originalId: string | null, task: Task, reason: string) => void;
}) {
  const owners = Array.from(
    new Set([project.manager, '林哲', '周恺', '陈楠', '许晴', '韩墨']),
  );
  const firstMilestone = milestones.some(
    (item) => item.name === defaultMilestone,
  )
    ? defaultMilestone
    : (milestones[0]?.name ?? '');
  const [error, setError] = useState('');
  const [form, setForm] = useState<TaskFormState>(
    task
      ? {
          title: task.title,
          deliverable: task.deliverable ?? '',
          deliverableRequirement:
            task.deliverableRequirement ??
            (task.deliverable ? '建议提交' : '无需提交'),
          documentCategory:
            task.documentCategory ??
            inferDeliverableDocumentCategory(task.title),
          milestone: task.milestone,
          owner: task.owner,
          collaborators: task.collaborators?.join('、') ?? '',
          start: normalizeTimelineDate(task.start),
          end: normalizeTimelineDate(task.end),
          actualCompletedAt: task.actualCompletedAt ?? '',
          effort: task.effort,
          responsibility: task.responsibility,
          status: task.status,
          blockerReason:
            task.blockerReason ??
            (task.status === '阻塞' ? (task.note ?? '') : ''),
          blockerCategoryId: task.blockerCategoryId ?? 'BLK-001',
          dependency: task.dependency ?? '',
          dependencyTypeId:
            task.dependencyTypeId ?? (task.dependency ? 'DEP-001' : ''),
          parentTaskId: task.parentTaskId ?? '',
          note: task.note ?? '',
          reason: '',
        }
      : {
          title: '',
          deliverable: '',
          deliverableRequirement: '必须提交',
          documentCategory: '过程材料',
          milestone: firstMilestone,
          owner: project.manager,
          collaborators: '',
          start: TODAY,
          end: addDays(TODAY, 2),
          actualCompletedAt: '',
          effort: 1,
          responsibility: '内部',
          status: '未开始',
          blockerReason: '',
          blockerCategoryId: 'BLK-001',
          dependency: '',
          dependencyTypeId: 'DEP-001',
          parentTaskId: '',
          note: '',
          reason: '按里程碑交付要求新增执行任务',
        },
  );
  const blockerCategories = fieldOptions
    .filter(
      (option) =>
        option.group === 'blocker_category' &&
        (option.status === '启用' || option.id === form.blockerCategoryId),
    )
    .sort((a, b) => a.sort - b.sort);
  const dependencyTypes = fieldOptions
    .filter(
      (option) =>
        option.group === 'dependency_type' &&
        (option.status === '启用' || option.id === form.dependencyTypeId),
    )
    .sort((a, b) => a.sort - b.sort);

  function submit() {
    if (!form.title.trim()) {
      setError('请填写任务名称。');
      return;
    }
    if (
      form.deliverableRequirement !== '无需提交' &&
      !form.deliverable.trim()
    ) {
      setError('该任务需要提交资料，请填写交付物或文件名称。');
      return;
    }
    if (
      !form.milestone ||
      !milestones.some((item) => item.name === form.milestone)
    ) {
      setError('请选择任务所属的里程碑。');
      return;
    }
    if (!validDateRange(form.start, form.end)) {
      setError('计划完成日不能早于计划开始日。');
      return;
    }
    if (!Number.isFinite(form.effort) || form.effort < 0 || form.effort > 99) {
      setError('净投入需为 0—99 之间的数字。');
      return;
    }
    if (
      form.status === '已完成' &&
      (!isValidDate(form.actualCompletedAt) || form.actualCompletedAt > TODAY)
    ) {
      setError('任务已完成时，请填写不晚于今天的有效实际完成日。');
      return;
    }
    if (
      form.status === '阻塞' &&
      (!form.blockerCategoryId || !form.blockerReason.trim())
    ) {
      setError('任务阻塞时，请选择阻塞分类并填写具体阻塞原因。');
      return;
    }
    if (form.dependency.trim() && !form.dependencyTypeId) {
      setError('填写依赖事项时，请同时选择依赖类型。');
      return;
    }
    if (!form.reason.trim()) {
      setError('请填写本次新增或调整原因，以便完整留痕。');
      return;
    }
    onSave(
      task?.id ?? null,
      {
        id: task?.id ?? '',
        title: form.title.trim(),
        deliverable:
          form.deliverableRequirement === '无需提交'
            ? undefined
            : form.deliverable.trim(),
        deliverableRequirement: form.deliverableRequirement,
        documentCategory:
          form.deliverableRequirement === '无需提交'
            ? undefined
            : form.documentCategory,
        projectId: project.id,
        project: project.client,
        milestone: form.milestone,
        owner: form.owner,
        collaborators: form.collaborators
          .split(/[,，、\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        start: form.start,
        end: form.end,
        due: shortDate(form.end),
        effort: form.effort,
        responsibility: form.responsibility,
        status: form.status,
        actualCompletedAt:
          form.status === '已完成' ? form.actualCompletedAt : undefined,
        blockerReason:
          form.status === '阻塞' ? form.blockerReason.trim() : undefined,
        blockerCategoryId:
          form.status === '阻塞' ? form.blockerCategoryId : undefined,
        dependency: form.dependency.trim() || undefined,
        dependencyTypeId: form.dependency.trim()
          ? form.dependencyTypeId
          : undefined,
        parentTaskId: form.parentTaskId || undefined,
        updatedBy: form.owner,
        updatedAt: formatBeijingTime(),
        note: form.note.trim() || undefined,
      },
      form.reason.trim(),
    );
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
          <DialogTitle className="text-xl font-semibold">
            {task ? '修改任务' : '新增任务'}
          </DialogTitle>
          <DialogDescription>
            {task
              ? `${task.id} · 修改后同步任务清单与甘特图。`
              : '选择所属里程碑后，任务会直接显示在该里程碑下方。'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 px-6 py-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="task-title">任务名称</Label>
            <Input
              id="task-title"
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              placeholder="明确到可交付的一项工作"
            />
          </div>
          <div className="space-y-2">
            <Label>交付物 / 文件要求</Label>
            <Select
              value={form.deliverableRequirement}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  deliverableRequirement: String(
                    value,
                  ) as DeliverableRequirement,
                })
              }
            >
              <SelectTrigger className="h-10 w-full bg-slate-50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="必须提交">
                  必须提交 · 完成任务前应补齐
                </SelectItem>
                <SelectItem value="建议提交">
                  建议提交 · 可说明原因后完成
                </SelectItem>
                <SelectItem value="无需提交">
                  无需提交 · 只需更新任务状态
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.deliverableRequirement !== '无需提交' && (
            <div className="space-y-2">
              <Label>资料分类</Label>
              <Select
                value={form.documentCategory}
                onValueChange={(value) =>
                  value &&
                  setForm({
                    ...form,
                    documentCategory: String(value) as DocumentCategory,
                  })
                }
              >
                <SelectTrigger className="h-10 w-full bg-slate-50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {form.deliverableRequirement !== '无需提交' && (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="task-deliverable">
                交付物 / 文件名称 <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="task-deliverable"
                value={form.deliverable}
                onChange={(event) =>
                  setForm({ ...form, deliverable: event.target.value })
                }
                placeholder="例如：已通过的回归测试记录，或可访问的 GitHub / 飞书文档链接"
              />
              <p className="text-xs leading-5 text-slate-400">
                这里配置提交要求，不直接保存真实文件；执行时可上传文件，或关联飞书、GitHub、公司服务器链接。
              </p>
            </div>
          )}
          {form.deliverableRequirement === '无需提交' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500 sm:col-span-1">
              本任务完成时只需更新状态与实际完成日，不要求额外上传文件。
            </div>
          )}
          <div className="space-y-2 sm:col-span-2">
            <Label>所属里程碑</Label>
            <Select
              value={form.milestone}
              onValueChange={(value) =>
                value && setForm({ ...form, milestone: String(value) })
              }
            >
              <SelectTrigger className="h-10 w-full bg-slate-50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {milestones.map((item) => (
                  <SelectItem key={item.name} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>上级任务（可选）</Label>
            <Select
              value={form.parentTaskId || '__none__'}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  parentTaskId: value === '__none__' ? '' : String(value),
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>
                  {form.parentTaskId
                    ? `${form.parentTaskId} · ${projectTasks.find((item) => item.id === form.parentTaskId)?.title ?? '历史任务'}`
                    : '无 · 作为普通任务'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">无 · 作为普通任务</SelectItem>
                {projectTasks
                  .filter((item) => item.id !== task?.id && !item.parentTaskId)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.id} · {item.title}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-400">
              只在复杂任务或多人协作时设置子任务。
            </p>
          </div>
          <div className="space-y-2">
            <Label>负责人</Label>
            <Select
              value={form.owner}
              onValueChange={(value) =>
                value && setForm({ ...form, owner: String(value) })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {owners.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-collaborators">协作人员（可选）</Label>
            <Input
              id="task-collaborators"
              value={form.collaborators}
              onChange={(event) =>
                setForm({ ...form, collaborators: event.target.value })
              }
              placeholder="多人用逗号分隔"
            />
          </div>
          <div className="space-y-2">
            <Label>责任方</Label>
            <Select
              value={form.responsibility}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  responsibility: String(value) as '内部' | '客户',
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="内部">内部</SelectItem>
                {projectNature(project) === '客户项目' && (
                  <SelectItem value="客户">客户</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-start">计划开始日</Label>
            <Input
              id="task-start"
              type="date"
              value={form.start}
              onChange={(event) =>
                setForm({ ...form, start: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-end">计划完成日</Label>
            <Input
              id="task-end"
              type="date"
              value={form.end}
              onChange={(event) =>
                setForm({ ...form, end: event.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-effort">净投入（人日）</Label>
            <Input
              id="task-effort"
              type="number"
              min="0"
              max="99"
              step="0.5"
              value={form.effort}
              onChange={(event) =>
                setForm({ ...form, effort: Number(event.target.value) })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>任务状态</Label>
            <Select
              value={form.status}
              onValueChange={(value) =>
                value &&
                setForm({ ...form, status: String(value) as TaskStatus })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="未开始">未开始</SelectItem>
                <SelectItem value="进行中">进行中</SelectItem>
                <SelectItem value="阻塞">阻塞</SelectItem>
                <SelectItem value="已完成">已完成</SelectItem>
                <SelectItem value="已取消">已取消</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.status === '已完成' && (
            <div className="space-y-2">
              <Label htmlFor="task-actual-completed">实际完成日</Label>
              <Input
                id="task-actual-completed"
                type="date"
                value={form.actualCompletedAt}
                onChange={(event) =>
                  setForm({ ...form, actualCompletedAt: event.target.value })
                }
              />
            </div>
          )}
          {form.status === '阻塞' && (
            <div className="space-y-2">
              <Label>阻塞分类</Label>
              <Select
                value={form.blockerCategoryId}
                onValueChange={(value) =>
                  value &&
                  setForm({ ...form, blockerCategoryId: String(value) })
                }
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {blockerCategories.find(
                      (option) => option.id === form.blockerCategoryId,
                    )?.label ?? '请选择阻塞分类'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {blockerCategories.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {form.status === '阻塞' && (
            <div className="space-y-2">
              <Label htmlFor="task-blocker-reason">阻塞原因</Label>
              <textarea
                id="task-blocker-reason"
                value={form.blockerReason}
                onChange={(event) =>
                  setForm({ ...form, blockerReason: event.target.value })
                }
                placeholder="说明具体卡点、当前责任方与需要的协助"
                className="min-h-20 w-full rounded-xl border border-rose-200 bg-rose-50/30 px-3 py-2 text-sm leading-6 outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-100"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label>依赖类型（有依赖时必选）</Label>
            <Select
              value={form.dependencyTypeId || '__none__'}
              onValueChange={(value) =>
                value &&
                setForm({
                  ...form,
                  dependencyTypeId: value === '__none__' ? '' : String(value),
                })
              }
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue>
                  {form.dependencyTypeId
                    ? (dependencyTypes.find(
                        (option) => option.id === form.dependencyTypeId,
                      )?.label ?? '历史依赖类型')
                    : '无'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">无</SelectItem>
                {dependencyTypes.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="task-dependency">依赖事项（可选）</Label>
            <Input
              id="task-dependency"
              value={form.dependency}
              onChange={(event) =>
                setForm({ ...form, dependency: event.target.value })
              }
              placeholder="例如：需客户先提供账号授权"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="task-note">备注（可选）</Label>
            <textarea
              id="task-note"
              value={form.note}
              onChange={(event) =>
                setForm({ ...form, note: event.target.value })
              }
              placeholder="补充执行口径或说明"
              className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="task-reason">
              本次新增 / 调整原因 <span className="text-rose-500">*</span>
            </Label>
            <textarea
              id="task-reason"
              value={form.reason}
              onChange={(event) =>
                setForm({ ...form, reason: event.target.value })
              }
              placeholder="例如：补充移动端表单回归测试"
              className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2">
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            className="bg-blue-600 text-white hover:bg-blue-700"
            onClick={submit}
          >
            保存并同步甘特图
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TaskTable({
  tasks,
  fieldOptions = [],
  updateTaskStatus,
  canUpdateTask = () => true,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onOpenDocuments,
}: {
  tasks: Task[];
  fieldOptions?: FieldOption[];
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  canUpdateTask?: (task: Task) => boolean;
  onAddTask?: () => void;
  onEditTask?: (task: Task) => void;
  onDeleteTask?: (task: Task) => void;
  onOpenDocuments?: (task: Task) => void;
}) {
  const manageable = Boolean(
    onAddTask || onEditTask || onDeleteTask || onOpenDocuments,
  );
  const parentTasks = tasks.filter((task) => !task.parentTaskId);
  const orderedTasks = [
    ...parentTasks.flatMap((parent) => [
      parent,
      ...tasks.filter((task) => task.parentTaskId === parent.id),
    ]),
    ...tasks.filter(
      (task) =>
        task.parentTaskId &&
        !tasks.some((parent) => parent.id === task.parentTaskId),
    ),
  ];
  return (
    <div className="panel-card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h3 className="font-semibold text-slate-950">任务清单</h3>
          <p className="mt-1 text-xs text-slate-400">
            {tasks.length} 项任务 · 日期和所属里程碑变化会立即同步甘特图
          </p>
        </div>
        {onAddTask && (
          <Button
            size="sm"
            className="bg-blue-600 text-white hover:bg-blue-700"
            onClick={onAddTask}
          >
            <Plus /> 新增任务
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <Table className={manageable ? 'min-w-[1050px]' : undefined}>
          <TableHeader>
            <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
              <TableHead className="pl-6">任务 / 里程碑</TableHead>
              <TableHead>负责 / 协作</TableHead>
              <TableHead>计划 / 完成</TableHead>
              <TableHead>净投入</TableHead>
              <TableHead>责任方</TableHead>
              <TableHead>状态</TableHead>
              {manageable && (
                <TableHead className="pr-6 text-right">操作</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {orderedTasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell className="py-4 pl-6">
                  <div
                    className={`font-semibold text-slate-800 ${task.parentTaskId ? 'pl-5' : ''}`}
                  >
                    {task.parentTaskId && (
                      <span className="mr-2 rounded bg-violet-50 px-1.5 py-0.5 text-[10px] text-violet-700">
                        子任务
                      </span>
                    )}
                    {task.title}
                  </div>
                  <div
                    className={`mt-1 text-xs text-slate-400 ${task.parentTaskId ? 'pl-5' : ''}`}
                  >
                    {task.id} · {task.milestone}
                  </div>
                  <div
                    className={`mt-2 max-w-lg text-xs leading-5 text-slate-600 ${task.parentTaskId ? 'pl-5' : ''}`}
                  >
                    <span
                      className={`mr-2 inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${task.deliverableRequirement === '必须提交' ? 'bg-rose-50 text-rose-700' : task.deliverableRequirement === '无需提交' ? 'bg-slate-100 text-slate-500' : 'bg-amber-50 text-amber-700'}`}
                    >
                      {task.deliverableRequirement ??
                        (task.deliverable ? '建议提交' : '无需提交')}
                    </span>
                    {task.deliverable ?? '本任务无需提交交付文件'}
                    {task.documentCategory && (
                      <span className="ml-2 text-slate-400">
                        · {task.documentCategory}
                      </span>
                    )}
                  </div>
                  {(task.blockerReason ||
                    (task.status === '阻塞' && task.note)) && (
                    <div
                      className={`mt-2 max-w-lg whitespace-normal rounded-lg bg-rose-50 px-2.5 py-2 text-xs text-rose-600 ${task.parentTaskId ? 'ml-5' : ''}`}
                    >
                      阻塞
                      {task.blockerCategoryId
                        ? ` · ${fieldOptions.find((item) => item.id === task.blockerCategoryId)?.label ?? task.blockerCategoryId}`
                        : ''}
                      ：{task.blockerReason ?? task.note}
                    </div>
                  )}
                  {task.dependency && (
                    <div
                      className={`mt-1 text-[11px] text-amber-600 ${task.parentTaskId ? 'pl-5' : ''}`}
                    >
                      依赖
                      {task.dependencyTypeId
                        ? ` · ${fieldOptions.find((item) => item.id === task.dependencyTypeId)?.label ?? task.dependencyTypeId}`
                        : ''}
                      ：{task.dependency}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="font-medium text-slate-700">{task.owner}</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {task.collaborators?.length
                      ? `协作：${task.collaborators.join('、')}`
                      : '无协作人'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {task.updatedBy ?? task.owner} · {task.updatedAt ?? '—'}
                  </div>
                </TableCell>
                <TableCell
                  className={
                    task.due.includes('逾期')
                      ? 'font-semibold text-rose-600'
                      : ''
                  }
                >
                  <div>{task.due}</div>
                  <div className="mt-1 text-[11px] font-normal text-slate-400">
                    实际：
                    {task.actualCompletedAt
                      ? shortDate(task.actualCompletedAt)
                      : '—'}
                  </div>
                </TableCell>
                <TableCell>{task.effort} 人日</TableCell>
                <TableCell>
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-semibold ${task.responsibility === '客户' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {task.responsibility}
                  </span>
                </TableCell>
                <TableCell>
                  {canUpdateTask(task) ? (
                    <Select
                      value={task.status}
                      onValueChange={(value) =>
                        value &&
                        updateTaskStatus(task.id, String(value) as TaskStatus)
                      }
                    >
                      <SelectTrigger
                        className="h-8 min-w-24 bg-white"
                        aria-label={`更新${task.title}状态`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="未开始">未开始</SelectItem>
                        <SelectItem value="进行中">进行中</SelectItem>
                        <SelectItem value="阻塞">阻塞</SelectItem>
                        <SelectItem value="已完成">已完成</SelectItem>
                        <SelectItem value="已取消">已取消</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <StatusPill status={task.status} />
                  )}
                </TableCell>
                {manageable && (
                  <TableCell className="pr-6">
                    <div className="flex justify-end gap-1">
                      {onOpenDocuments && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                          onClick={() => onOpenDocuments(task)}
                          aria-label={`为${task.title}上传或关联资料`}
                          title="上传本地文件，或关联飞书、GitHub、服务器资料"
                        >
                          <FileArchive className="size-3.5" /> 提交资料
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onEditTask?.(task)}
                        aria-label={`修改${task.title}`}
                        title="修改任务"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => onDeleteTask?.(task)}
                        aria-label={`删除${task.title}`}
                        title="删除任务"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {tasks.length === 0 && (
        <div className="border-t border-slate-100 px-6 py-12 text-center text-sm text-slate-400">
          当前可见范围暂无任务
        </div>
      )}
    </div>
  );
}

function DependenciesPanel({
  project,
  dependencies,
  acceptances,
  qualityChecks,
  canSubmitValidation,
  canManage,
  onSaveQualityCheck,
  onReviewQualityCheck,
  onCreateRemediation,
}: {
  project: Project;
  dependencies: ProjectWorkspace['dependencies'];
  acceptances: ProjectWorkspace['acceptances'];
  qualityChecks: QualityCheck[];
  canSubmitValidation: boolean;
  canManage: boolean;
  onSaveQualityCheck: (
    checkId: string,
    submission: QualityCheckSubmission,
  ) => void;
  onReviewQualityCheck: (
    checkId: string,
    reviewStatus: ValidationReviewStatus,
  ) => void;
  onCreateRemediation: (checkId: string) => void;
}) {
  const [filter, setFilter] = useState<'全部' | '需关注' | '待复核'>('全部');
  const completedChecks = qualityChecks.filter(
    (check) => check.result !== '待验证',
  );
  const abnormalChecks = qualityChecks.filter((check) =>
    ['警告', '不通过', '无法检测'].includes(check.result),
  );
  const pendingReview = qualityChecks.filter(
    (check) => check.reviewStatus === '待复核' && check.result !== '待验证',
  );
  const pendingChecks = qualityChecks.filter(
    (check) => check.result === '待验证',
  );
  const [editingCheck, setEditingCheck] = useState<QualityCheck | null>(null);
  const [submissionResult, setSubmissionResult] =
    useState<QualityCheckSubmission['result']>('通过');
  const [submissionDetail, setSubmissionDetail] = useState('');
  const [evidenceType, setEvidenceType] =
    useState<ValidationEvidenceType>('截图');
  const [evidenceValue, setEvidenceValue] = useState('');
  const [evidenceStorageKey, setEvidenceStorageKey] = useState<string>();
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const readyForAcceptance =
    qualityChecks.length > 0 &&
    qualityChecks.every(
      (check) =>
        !['待验证', '不通过', '无法检测'].includes(check.result) &&
        ['已确认通过', '有条件通过'].includes(check.reviewStatus),
    );
  const visibleChecks = qualityChecks.filter((check) => {
    if (filter === '需关注')
      return ['警告', '不通过', '无法检测'].includes(check.result);
    if (filter === '待复核')
      return check.reviewStatus === '待复核' || check.result === '待验证';
    return true;
  });

  function openSubmission(check: QualityCheck) {
    setEditingCheck(check);
    setSubmissionResult(check.result === '待验证' ? '通过' : check.result);
    setSubmissionDetail(check.result === '待验证' ? '' : check.actualValue);
    setEvidenceStorageKey(check.evidenceStorageKey);
    setEvidenceType(check.evidenceType ?? '截图');
    setEvidenceValue(
      check.result === '待验证' || check.evidence === '尚未上传人工检测资料'
        ? ''
        : check.evidence,
    );
    setSubmissionError('');
  }

  function saveSubmission() {
    if (!editingCheck || uploadingEvidence) return;
    if (
      (evidenceType === '截图' || evidenceType === '文件') &&
      !evidenceStorageKey
    ) {
      setSubmissionError('请重新上传证据文件，文件保存成功后才能提交。');
      return;
    }
    if (evidenceType === '链接' && !isSafeWebUrl(evidenceValue)) {
      setSubmissionError('请输入有效的 HTTP/HTTPS 证据链接。');
      return;
    }
    if (!submissionDetail.trim()) {
      setSubmissionError('请填写人工检测结果说明。');
      return;
    }
    if (!evidenceValue.trim()) {
      setSubmissionError(
        evidenceType === '链接'
          ? '请填写检测证据链接。'
          : evidenceType === '文字记录'
            ? '请填写检测过程或证据说明。'
            : `请选择需要上传的${evidenceType}。`,
      );
      return;
    }
    onSaveQualityCheck(editingCheck.id, {
      result: submissionResult,
      actualValue: submissionDetail.trim(),
      evidenceType,
      evidence: evidenceValue.trim(),
      evidenceStorageKey,
    });
    setEditingCheck(null);
  }

  return (
    <div className="space-y-4">
      <section className="panel-card overflow-hidden p-0">
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <FileCheck2 className="size-5 text-blue-600" />
                <h3 className="font-semibold text-slate-950">交付验证</h3>
                <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                  {project.type}固定模板
                </span>
              </div>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                执行人按固定标准完成人工检测并提交结果，可上传截图、文件、链接或文字记录；项目负责人保留最终复核与放行权。
              </p>
            </div>
          </div>
        </div>
        <div className="grid gap-px bg-slate-100 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: '已人工检测',
              value: `${completedChecks.length} / ${qualityChecks.length}`,
              detail: '已填写结果并提交证据',
              tone: 'text-blue-700',
            },
            {
              label: '需要处理',
              value: String(abnormalChecks.length),
              detail: '警告、不通过或无法检测',
              tone:
                abnormalChecks.length > 0
                  ? 'text-rose-600'
                  : 'text-emerald-600',
            },
            {
              label: '待处理 / 复核',
              value: String(pendingReview.length + pendingChecks.length),
              detail: '待检测或待负责人确认',
              tone: 'text-amber-600',
            },
            {
              label: '提交验收条件',
              value: readyForAcceptance ? '可以提交' : '暂不可提交',
              detail: readyForAcceptance
                ? '固定检查已通过并确认'
                : '人工结果与证据尚未齐备',
              tone: readyForAcceptance ? 'text-emerald-600' : 'text-slate-700',
            },
          ].map((item) => (
            <div key={item.label} className="bg-white px-5 py-4 sm:px-6">
              <div className="text-xs text-slate-400">{item.label}</div>
              <div className={`mt-1 text-xl font-semibold ${item.tone}`}>
                {item.value}
              </div>
              <div className="mt-1 text-xs text-slate-400">{item.detail}</div>
            </div>
          ))}
        </div>
        <div className="px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['全部', qualityChecks.length],
                  ['需关注', abnormalChecks.length],
                  ['待复核', pendingReview.length + pendingChecks.length],
                ] as const
              ).map(([label, count]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setFilter(label)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${filter === label ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {label} {count}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-400">
              异常项可生成整改任务；整改完成后重新人工检测并上传新证据
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {visibleChecks.map((check) => (
              <article
                key={check.id}
                className="rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ValidationResultPill result={check.result} />
                      <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                        人工检查
                      </span>
                      {check.critical && (
                        <span className="rounded-md bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700">
                          关键项
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                        {check.category}
                      </span>
                    </div>
                    <h4 className="mt-3 font-semibold text-slate-900">
                      {check.name}
                    </h4>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      标准：{check.standard}
                    </p>
                    <div
                      className={`mt-3 rounded-xl px-3 py-2 text-sm leading-6 ${check.result === '不通过' ? 'bg-rose-50 text-rose-700' : check.result === '警告' ? 'bg-amber-50 text-amber-800' : check.result === '无法检测' ? 'bg-violet-50 text-violet-700' : 'bg-slate-50 text-slate-600'}`}
                    >
                      人工检测结果：{check.actualValue}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                      <span>关联：{check.milestoneName ?? '项目级检查'}</span>
                      <span>负责人：{check.owner}</span>
                      <span>
                        证据：
                        {check.evidenceType ? `${check.evidenceType} · ` : ''}
                        {check.evidence}
                        {check.evidenceStorageKey && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              try {
                                if (
                                  !(await openCachedFileByKey(
                                    check.evidenceStorageKey!,
                                  ))
                                )
                                  setSubmissionError(
                                    '本地证据文件缺失，请重新上传。',
                                  );
                              } catch {
                                setSubmissionError('证据文件读取失败。');
                              }
                            }}
                          >
                            查看证据
                          </Button>
                        )}
                        {check.evidenceType === '链接' &&
                          isSafeWebUrl(check.evidence) && (
                            <a
                              href={check.evidence}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              打开证据链接
                            </a>
                          )}
                      </span>
                      {check.checkedAt && (
                        <span>
                          {check.checkedBy} · {check.checkedAt}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 xl:items-end">
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${check.reviewStatus === '已确认通过' ? 'bg-emerald-50 text-emerald-700' : check.reviewStatus === '有条件通过' ? 'bg-amber-50 text-amber-700' : check.reviewStatus === '需整改' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}
                    >
                      人工结论：{check.reviewStatus}
                    </span>
                    {check.reviewedBy && (
                      <span className="text-xs text-slate-400">
                        {check.reviewedBy} · {check.reviewedAt}
                      </span>
                    )}
                    {canManage && (
                      <div className="flex flex-wrap gap-2 xl:justify-end">
                        {check.result === '通过' &&
                          check.reviewStatus === '待复核' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                onReviewQualityCheck(check.id, '已确认通过')
                              }
                            >
                              <Check className="size-3.5" /> 确认通过
                            </Button>
                          )}
                        {check.result === '警告' &&
                          check.reviewStatus === '待复核' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                onReviewQualityCheck(check.id, '有条件通过')
                              }
                            >
                              有条件通过
                            </Button>
                          )}
                        {['警告', '不通过', '无法检测'].includes(
                          check.result,
                        ) &&
                          (check.remediationTaskId ? (
                            <span className="rounded-md bg-blue-50 px-2 py-1.5 text-xs font-semibold text-blue-700">
                              已关联 {check.remediationTaskId}
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              className="bg-rose-600 text-white hover:bg-rose-700"
                              onClick={() => onCreateRemediation(check.id)}
                            >
                              <Plus className="size-3.5" /> 生成整改任务
                            </Button>
                          ))}
                      </div>
                    )}
                    {canSubmitValidation && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openSubmission(check)}
                      >
                        <FileCheck2 className="size-3.5" />{' '}
                        {check.result === '待验证'
                          ? '录入检测结果'
                          : '修改检测结果'}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
            {!visibleChecks.length && (
              <div className="rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center text-sm text-slate-400">
                当前筛选下没有检查项
              </div>
            )}
          </div>
          <div className="mt-4 flex gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-5 text-blue-800">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            本模块只记录人工检测结果和证据，不会自动修改原任务、里程碑或客户验收状态；截图和文件保存在当前浏览器文件库，刷新后可查看；跨设备共享仍需接入正式文件存储。
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="panel-card p-5">
          <div className="flex items-center gap-2">
            <Link2 className="size-4 text-blue-600" />
            <h3 className="font-semibold text-slate-900">关键依赖</h3>
          </div>
          <div className="mt-5 space-y-3">
            {dependencies.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-slate-100 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-slate-800">
                    {item.name}
                  </span>
                  <StatusPill status={item.status} />
                </div>
                <div className="mt-2 text-xs text-slate-400">
                  {item.dependency}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="panel-card p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <h3 className="font-semibold text-slate-900">
              {projectNature(project) === '客户项目'
                ? '客户验收队列'
                : '内部评审队列'}
            </h3>
          </div>
          <div className="mt-5 space-y-3">
            {acceptances.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-slate-100 p-4"
              >
                <div className="font-semibold text-slate-800">{item.name}</div>
                <div className="mt-2 flex justify-between gap-3 text-xs text-slate-400">
                  <span>{item.submitted}</span>
                  <span>{item.promise}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Dialog
        open={Boolean(editingCheck)}
        onOpenChange={(open) => !open && setEditingCheck(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>录入人工检测结果</DialogTitle>
            <DialogDescription>
              {editingCheck?.name} · 检测人填写实际结果，并至少提交一种证据。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
              <div className="text-xs font-semibold text-blue-700">
                检查标准
              </div>
              <p className="mt-1 text-sm leading-6 text-blue-900">
                {editingCheck?.standard}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="manual-validation-result">检测结论</Label>
                <Select
                  value={submissionResult}
                  onValueChange={(value) =>
                    value &&
                    setSubmissionResult(
                      String(value) as QualityCheckSubmission['result'],
                    )
                  }
                >
                  <SelectTrigger id="manual-validation-result">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['通过', '警告', '不通过', '无法检测'] as const).map(
                      (result) => (
                        <SelectItem key={result} value={result}>
                          {result}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="manual-validation-evidence-type">
                  证据方式
                </Label>
                <Select
                  value={evidenceType}
                  onValueChange={(value) => {
                    if (!value) return;
                    setEvidenceType(String(value) as ValidationEvidenceType);
                    setEvidenceValue('');
                    setEvidenceStorageKey(undefined);
                  }}
                >
                  <SelectTrigger id="manual-validation-evidence-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['截图', '文件', '链接', '文字记录'] as const).map(
                      (type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-validation-detail">
                实际检测结果 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="manual-validation-detail"
                value={submissionDetail}
                onChange={(event) => setSubmissionDetail(event.target.value)}
                placeholder="填写检查过程、实际表现、异常位置和必要说明"
                className="min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="manual-validation-evidence">
                {evidenceType === '截图' || evidenceType === '文件'
                  ? `上传${evidenceType}`
                  : evidenceType === '链接'
                    ? '证据链接'
                    : '证据说明'}{' '}
                <span className="text-rose-500">*</span>
              </Label>
              {evidenceType === '截图' || evidenceType === '文件' ? (
                <>
                  <Input
                    id="manual-validation-evidence"
                    type="file"
                    accept={evidenceType === '截图' ? 'image/*' : undefined}
                    disabled={uploadingEvidence}
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (file.size > 100 * 1024 * 1024) {
                        setSubmissionError('证据文件不得超过 100 MB。');
                        return;
                      }
                      setUploadingEvidence(true);
                      setSubmissionError('');
                      const key = `evidence-${crypto.randomUUID()}`;
                      try {
                        await cacheDemoProjectFile(key, file);
                        setEvidenceValue(file.name);
                        setEvidenceStorageKey(key);
                      } catch {
                        setSubmissionError(
                          '证据保存失败，请检查浏览器存储空间并重试。',
                        );
                      } finally {
                        setUploadingEvidence(false);
                      }
                    }}
                  />
                  <p className="text-xs leading-5 text-slate-400">
                    {uploadingEvidence
                      ? '正在保存证据文件…'
                      : '文件保存在当前浏览器，刷新后可查看。'}
                  </p>
                  {evidenceValue && (
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      已选择：{evidenceValue}
                    </div>
                  )}
                </>
              ) : evidenceType === '链接' ? (
                <Input
                  id="manual-validation-evidence"
                  value={evidenceValue}
                  onChange={(event) => setEvidenceValue(event.target.value)}
                  placeholder="粘贴飞书、GitHub、服务器或其他检测报告链接"
                />
              ) : (
                <textarea
                  id="manual-validation-evidence"
                  value={evidenceValue}
                  onChange={(event) => setEvidenceValue(event.target.value)}
                  placeholder="记录复现步骤、检测环境、关键数据或其他可核对信息"
                  className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                />
              )}
            </div>
            {submissionError && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {submissionError}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setEditingCheck(null)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={uploadingEvidence}
              onClick={saveSubmission}
            >
              保存人工检测结果
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TasksView({
  tasks: allTasks,
  fieldOptions,
  updateTaskStatus,
  canUpdateTask,
  currentUserName,
  onOpenDocuments,
}: {
  tasks: Task[];
  fieldOptions: FieldOption[];
  updateTaskStatus: (id: string, status: TaskStatus) => void;
  canUpdateTask: (task: Task) => boolean;
  currentUserName: string;
  onOpenDocuments: (task: Task) => void;
}) {
  const [scope, setScope] = useState('我的任务');
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [milestoneFilter, setMilestoneFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [status, setStatus] = useState('');
  const tasks = allTasks.filter(
    (task) =>
      (scope === '全部授权任务' || task.owner === currentUserName) &&
      (!query ||
        `${task.id}${task.title}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (!projectFilter || task.project === projectFilter) &&
      (!ownerFilter || task.owner === ownerFilter) &&
      (!milestoneFilter || task.milestone === milestoneFilter) &&
      (!status || task.status === status),
  );
  const actionable = tasks.filter(
    (task) => task.status !== '已完成' && task.status !== '已取消',
  );
  const blocked = actionable.filter((task) => task.status === '阻塞');
  const waitingClient = actionable.filter(
    (task) => task.responsibility === '客户',
  );
  const focusTask = [...actionable].sort(
    (a, b) => timelineMs(a.end) - timelineMs(b.end),
  )[0];
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section
        className="panel-card flex flex-wrap gap-3 p-4"
        aria-label="任务筛选"
      >
        <label>
          任务范围
          <select
            aria-label="任务范围"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          >
            {['我的任务', '全部授权任务'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <Input
          aria-label="任务关键词"
          placeholder="搜索任务编号或名称"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-60"
        />
        <label>
          项目
          <select
            aria-label="任务项目"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
          >
            <option value="">全部项目</option>
            {[...new Set(allTasks.map((task) => task.project))].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          里程碑
          <select
            aria-label="任务里程碑"
            value={milestoneFilter}
            onChange={(event) => setMilestoneFilter(event.target.value)}
          >
            <option value="">全部里程碑</option>
            {[...new Set(allTasks.map((task) => task.milestone))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <label>
          负责人
          <select
            aria-label="任务负责人"
            value={ownerFilter}
            onChange={(event) => setOwnerFilter(event.target.value)}
          >
            <option value="">全部负责人</option>
            {[...new Set(allTasks.map((task) => task.owner))].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          状态
          <select
            aria-label="任务状态"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">全部状态</option>
            {['未开始', '进行中', '阻塞', '已完成', '已取消'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        <div className="panel-card flex items-center gap-4 p-5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ListChecks className="size-5" />
          </div>
          <div>
            <div className="text-2xl font-semibold text-slate-950">
              {actionable.length}
            </div>
            <div className="text-sm text-slate-500">本周待办</div>
          </div>
        </div>
        <div className="panel-card flex items-center gap-4 p-5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="size-5" />
          </div>
          <div>
            <div className="text-2xl font-semibold text-slate-950">
              {blocked.length}
            </div>
            <div className="text-sm text-slate-500">需要跟进</div>
          </div>
        </div>
        <div className="panel-card flex items-center gap-4 p-5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Clock className="size-5" />
          </div>
          <div>
            <div className="text-2xl font-semibold text-slate-950">
              {waitingClient.length}
            </div>
            <div className="text-sm text-slate-500">等待客户</div>
          </div>
        </div>
      </section>
      <section className="panel-card border-l-4 border-l-blue-600 p-5">
        {focusTask ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
                {currentUserName} · 当前焦点
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-950">
                {focusTask.title}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {focusTask.project} · {focusTask.milestone} · 计划完成{' '}
                {shortDate(focusTask.end)}
              </p>
            </div>
            {canUpdateTask(focusTask) && (
              <div className="flex flex-wrap gap-2">
                {focusTask.deliverableRequirement !== '无需提交' && (
                  <Button
                    variant="outline"
                    onClick={() => onOpenDocuments(focusTask)}
                  >
                    <FileArchive /> 提交资料
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => updateTaskStatus(focusTask.id, '阻塞')}
                >
                  我卡住了
                </Button>
                <Button
                  className="bg-blue-600 text-white"
                  onClick={() => updateTaskStatus(focusTask.id, '已完成')}
                >
                  <Check /> 标记完成
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="py-3 text-center">
            <CheckCircle2 className="mx-auto size-8 text-emerald-500" />
            <h2 className="mt-3 font-semibold text-slate-900">
              {currentUserName}当前没有待处理任务
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              这里只显示本人在已授权项目中的任务。
            </p>
          </div>
        )}
      </section>
      <TaskTable
        tasks={tasks}
        fieldOptions={fieldOptions}
        updateTaskStatus={updateTaskStatus}
        canUpdateTask={canUpdateTask}
        onOpenDocuments={onOpenDocuments}
      />
    </div>
  );
}

function ResourcesView() {
  const people = [
    {
      name: '周恺',
      role: '独立站开发',
      capacity: 4,
      load: 5.2,
      projects: 3,
      waiting: 1,
      color: 'bg-rose-500',
    },
    {
      name: '韩墨',
      role: '广告优化',
      capacity: 4,
      load: 4.6,
      projects: 3,
      waiting: 1,
      color: 'bg-rose-500',
    },
    {
      name: '陈楠',
      role: 'AI工作流',
      capacity: 4,
      load: 3.5,
      projects: 2,
      waiting: 2,
      color: 'bg-blue-600',
    },
    {
      name: '许晴',
      role: '策略与内容',
      capacity: 4,
      load: 2.8,
      projects: 2,
      waiting: 0,
      color: 'bg-emerald-500',
    },
    {
      name: '林哲',
      role: '项目负责人',
      capacity: 3,
      load: 2.4,
      projects: 3,
      waiting: 3,
      color: 'bg-blue-600',
    },
  ];
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard
          icon={Users}
          label="团队平均负载"
          value="92%"
          detail="按本周净投入人日计算"
          tone="blue"
        />
        <MetricCard
          icon={AlertTriangle}
          label="超负载人员"
          value="2"
          detail="周恺 130% · 韩墨 115%"
          tone="red"
        />
        <MetricCard
          icon={Clock}
          label="等待客户事项"
          value="7"
          detail="不计入内部资源占用"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-slate-950">本周资源负载</h2>
          <p className="mt-1 text-xs text-slate-400">
            默认每人可用 4 人日，预留 1 天用于会议与临时支持
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {people.map((person) => {
            const percent = Math.round((person.load / person.capacity) * 100);
            return (
              <div
                key={person.name}
                className="grid gap-4 px-5 py-5 sm:px-6 lg:grid-cols-[180px_minmax(240px,1fr)_110px_110px] lg:items-center"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
                    {person.name[0]}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-800">
                      {person.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {person.role}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex justify-between text-xs">
                    <span className="text-slate-400">
                      {person.load} / {person.capacity} 人日
                    </span>
                    <span
                      className={`font-semibold ${percent > 100 ? 'text-rose-600' : 'text-slate-600'}`}
                    >
                      {percent}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${person.color}`}
                      style={{ width: `${Math.min(percent, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-500">
                  <span className="font-semibold text-slate-800">
                    {person.projects}
                  </span>{' '}
                  个项目
                </div>
                <div className="text-sm text-slate-500">
                  <span className="font-semibold text-violet-700">
                    {person.waiting}
                  </span>{' '}
                  项待客户
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="panel-card p-5">
          <h3 className="font-semibold text-slate-900">冲突建议</h3>
          <div className="mt-4 rounded-xl bg-rose-50 p-4">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
              <div>
                <div className="text-sm font-semibold text-rose-800">
                  周恺在 09/12—09/14 存在交付冲突
                </div>
                <p className="mt-1 text-sm leading-6 text-rose-700/70">
                  晨辉照明终验与华东精密表单联调重叠，建议将后者分配 1
                  人日给陈楠。
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="panel-card p-5">
          <h3 className="font-semibold text-slate-900">计算口径</h3>
          <p className="mt-4 text-sm leading-7 text-slate-500">
            负载只计算净投入人日。任务提交客户后转为“客户责任方”，等待期间不占内部资源；客户超过承诺反馈日后计为阻塞风险。
          </p>
        </div>
      </section>
    </div>
  );
}

function AutomationView({
  delayMode,
  setDelayMode,
  onAction,
  onDelay,
  onCheckIn,
  updateTaskStatus,
}: {
  delayMode: boolean;
  setDelayMode: (value: boolean) => void;
  onAction: (message: string) => void;
  onDelay: (id: string, newEnd: string) => void;
  onCheckIn: () => void;
  updateTaskStatus: (id: string, status: TaskStatus, source?: string) => void;
}) {
  const [delayDate, setDelayDate] = useState(addDays(TODAY, 3));
  const weeklyReport =
    '上周完成 11 项；延期 2 项；阻塞 2 项。本周重点：华东精密首轮广告上线、晨辉照明移动端终验、金沃自动化用户验收测试。';
  const cards = [
    {
      time: '周五 16:00',
      title: '进度确认',
      detail: '仅催 3 名未更新人员',
      Icon: MessageSquare,
      tone: 'bg-blue-50 text-blue-600',
    },
    {
      time: '周一 09:00',
      title: '自动周报',
      detail: '发送至 5 个项目群',
      Icon: FileText,
      tone: 'bg-violet-50 text-violet-600',
    },
    {
      time: '实时监控',
      title: '风险升级',
      detail: '2 个阻塞正在计时',
      Icon: Zap,
      tone: 'bg-rose-50 text-rose-600',
    },
  ];
  return (
    <div className="mx-auto max-w-[1380px] space-y-5">
      <p role="note" className="rounded-xl bg-amber-50 p-4 text-sm">
        本地自动化演示：任务操作会保存；周报、消息卡片和资源建议使用演示数据，尚未接入真实发送、调度或风险升级服务。
      </p>
      <section className="grid gap-4 md:grid-cols-3">
        {cards.map(({ time, title, detail, Icon, tone }) => (
          <div key={title} className="panel-card p-5">
            <div className="flex items-start justify-between">
              <div
                className={`flex size-10 items-center justify-center rounded-xl ${tone}`}
              >
                <Icon className="size-4" />
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {time}
              </span>
            </div>
            <h3 className="mt-5 font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-400">{detail}</p>
          </div>
        ))}
      </section>
      <section className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
        <div className="rounded-[22px] bg-[#e9edf4] p-3 sm:p-5">
          <div className="mx-auto max-w-sm rounded-2xl bg-white shadow-[0_18px_60px_rgb(15_23_42/12%)]">
            <div className="flex items-center gap-3 border-b border-slate-100 p-4">
              <div className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Bot className="size-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  项目进度助手
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-600">
                  <span className="size-1.5 rounded-full bg-emerald-500" />{' '}
                  自动消息
                </div>
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-400">
                周五 16:00 · 北京时间
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-950">
                韩墨，请确认本周任务进度
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                华东精密装备｜确认首批核心关键词
                <br />
                计划完成：今天 18:00
              </p>
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>当前状态</span>
                  <StatusPill status="进行中" />
                </div>
                <div className="mt-3 flex justify-between">
                  <span>净投入</span>
                  <span className="font-semibold text-slate-700">1 人日</span>
                </div>
              </div>
              {delayMode && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <Label
                    htmlFor="delay-date"
                    className="text-xs text-amber-800"
                  >
                    新的计划完成日
                  </Label>
                  <Input
                    id="delay-date"
                    type="date"
                    value={delayDate}
                    onChange={(event) => setDelayDate(event.target.value)}
                    className="mt-2 bg-white"
                  />
                  <Button
                    size="sm"
                    className="mt-2 w-full bg-amber-500 text-white hover:bg-amber-600"
                    onClick={() => onDelay('T-128', delayDate)}
                  >
                    确认延期
                  </Button>
                </div>
              )}
              {!delayMode && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={onCheckIn}>
                    按计划进行
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      updateTaskStatus('T-128', '已完成', '机器人卡片');
                    }}
                  >
                    已完成
                  </Button>
                  <Button
                    variant="outline"
                    className="text-amber-700"
                    onClick={() => setDelayMode(true)}
                  >
                    延期到
                  </Button>
                  <Button
                    variant="outline"
                    className="text-rose-700"
                    onClick={() => {
                      updateTaskStatus('T-128', '阻塞', '机器人卡片');
                    }}
                  >
                    我卡住了
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="panel-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-600">
                自动生成 · 周报预览
              </div>
              <h2 className="mt-2 text-xl font-semibold text-slate-950">
                项目组合周报｜09/07—09/13
              </h2>
            </div>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(weeklyReport);
                  onAction('周报摘要已复制。');
                } catch {
                  onAction('复制失败，请允许剪贴板访问后重试。');
                }
              }}
            >
              复制摘要
            </Button>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ['11', '上周完成', 'text-emerald-600'],
              ['2', '延期事项', 'text-amber-600'],
              ['2', '当前阻塞', 'text-rose-600'],
            ].map(([value, label, tone]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-4">
                <div className={`text-2xl font-semibold ${tone}`}>{value}</div>
                <div className="mt-1 text-xs text-slate-500">{label}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                上周关键完成
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-500">
                <li className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  晨辉照明完成桌面端终验，实际进度提升至 76%
                </li>
                <li className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  金沃自动化完成线索路由联调，进入用户验收
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">需要关注</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-500">
                <li className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-500" />
                  华东精密认证资料阻塞 3 天，已影响 2 项后续任务
                </li>
                <li className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  周恺下周资源负载 130%，建议调整任务分配
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                本周关键节点
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  '09/11 素材评审',
                  '09/12 广告上线',
                  '09/13 用户验收',
                  '09/14 移动端终验',
                ].map((item) => (
                  <span
                    key={item}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <Button
            className="mt-7 h-10 w-full bg-blue-600 text-white hover:bg-blue-700"
            onClick={() =>
              onAction('模拟发送成功：周报已推送至项目群和管理层。')
            }
          >
            <Send /> 模拟发送周报
          </Button>
        </div>
      </section>
    </div>
  );
}

function RolePill({
  role,
  roles,
}: {
  role: SystemRoleKey;
  roles: RoleTemplate[];
}) {
  const tones: Record<BuiltInSystemRoleKey, string> = {
    super_admin: 'bg-slate-900 text-white',
    pmo: 'bg-violet-50 text-violet-700 ring-violet-200',
    project_owner: 'bg-blue-50 text-blue-700 ring-blue-200',
    executor: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
    management: 'bg-amber-50 text-amber-700 ring-amber-200',
    readonly: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  return (
    <span
      className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tones[role as BuiltInSystemRoleKey] ?? 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200'}`}
    >
      {roles.find((item) => item.key === role)?.label ?? role}
    </span>
  );
}

function IdentityFlow() {
  const steps = [
    { title: '飞书通讯录', detail: '人员主数据与在职状态', icon: Users },
    { title: '内部统一账号', detail: '一个员工一个身份', icon: UserRoundCog },
    {
      title: '系统 + 项目权限',
      detail: '角色模板叠加项目范围',
      icon: ShieldCheck,
    },
    { title: '企业微信', detail: '提醒、卡片与可选登录', icon: MessageSquare },
  ];
  return (
    <section className="command-strip overflow-hidden rounded-2xl bg-[#0d1c37] px-5 py-5 text-white shadow-[0_16px_40px_rgb(15_23_42/12%)] sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
            身份与权限链路
          </div>
          <h2 className="mt-2 text-lg font-semibold">
            飞书管人员，系统管权限，企业微信管触达
          </h2>
        </div>
        <span className="rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
          主数据源唯一
        </span>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-4">
        {steps.map(({ title, detail, icon: Icon }, index) => (
          <div
            key={title}
            className="relative rounded-xl border border-white/10 bg-white/[0.06] p-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-white/10 text-cyan-300">
                <Icon className="size-4" />
              </span>
              <div>
                <div className="text-sm font-semibold">{title}</div>
                <div className="mt-1 text-xs leading-5 text-blue-100/55">
                  {detail}
                </div>
              </div>
            </div>
            {index < steps.length - 1 && (
              <ChevronRight className="absolute -right-[20px] top-1/2 z-10 hidden size-4 -translate-y-1/2 text-cyan-300 md:block" />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function ActivePermissionSummary({
  user,
  role,
  permissions,
  override,
  accessibleProjectCount,
  totalProjectCount,
}: {
  user: StaffMember | undefined;
  role: RoleTemplate | undefined;
  permissions: PermissionKey[];
  override: UserPermissionOverride | undefined;
  accessibleProjectCount: number;
  totalProjectCount: number;
}) {
  const moduleLabels = [
    permissions.includes('view_project_finance') ? '财务可见' : '',
    permissions.includes('view_resources') ? '资源负载' : '',
    permissions.includes('manage_automation') ? '自动汇报' : '',
    permissions.includes('view_project_config') ? '项目配置' : '',
    permissions.includes('manage_accounts') ? '权限管理' : '',
  ].filter(Boolean);
  return (
    <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-blue-50 px-4 py-4 shadow-[0_8px_24px_rgb(15_23_42/4%)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
          <ShieldCheck className="size-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
            当前权限上下文 · Demo 模拟
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 sm:text-base">
            <span>{user?.name ?? '未识别账号'}</span>
            <span className="rounded-md bg-white px-2 py-1 text-xs text-violet-700 ring-1 ring-violet-100">
              {role?.label ?? '未分配角色'}
            </span>
            {override && (
              <span className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-700 ring-1 ring-amber-100">
                个人例外 +{override.grants.length} / -{override.revokes.length}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            项目范围 {accessibleProjectCount}/{totalProjectCount}；
            {moduleLabels.length
              ? `可用受控模块：${moduleLabels.join('、')}`
              : '无额外受控模块'}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-blue-100 px-3 py-1.5 text-blue-800">
          角色模板
        </span>
        <span className="rounded-full bg-violet-100 px-3 py-1.5 text-violet-800">
          个人例外
        </span>
        <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">
          项目授权
        </span>
      </div>
    </section>
  );
}

function PermissionPolicyBanner() {
  return (
    <section className="mb-5 flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-blue-50 px-4 py-4 shadow-[0_8px_24px_rgb(15_23_42/4%)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-[0_8px_18px_rgb(5_150_105/20%)]">
          <Zap className="size-4" />
        </span>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
            当前权限变更规则
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 sm:text-base">
            全部属于普通变更，保存后立即生效
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            不进入审批队列；系统校验操作者权限范围，并自动生成不可删除的变更记录。
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">
          无需审批
        </span>
        <span className="rounded-full bg-blue-100 px-3 py-1.5 text-blue-800">
          范围校验
        </span>
        <span className="rounded-full bg-violet-100 px-3 py-1.5 text-violet-800">
          完整留痕
        </span>
      </div>
    </section>
  );
}

function PeopleView({
  staff,
  roles,
  projectAccess,
  permissionOverrides,
  query,
  setQuery,
  syncing,
  onSync,
  onUpdateRole,
  onUpdateOverride,
}: {
  staff: StaffMember[];
  roles: RoleTemplate[];
  projectAccess: ProjectAccess[];
  permissionOverrides: UserPermissionOverride[];
  query: string;
  setQuery: (value: string) => void;
  syncing: boolean;
  onSync: () => void;
  onUpdateRole: (personId: string, role: SystemRoleKey, reason: string) => void;
  onUpdateOverride: (
    personId: string,
    grants: PermissionKey[],
    revokes: PermissionKey[],
    reason: string,
  ) => void;
}) {
  const departments = Array.from(
    new Set(staff.map((person) => person.department)),
  );
  const [department, setDepartment] = useState('全部部门');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [nextRole, setNextRole] = useState<SystemRoleKey>('executor');
  const [reason, setReason] = useState('根据当前岗位职责调整系统权限');
  const [error, setError] = useState('');
  const [overrideEditing, setOverrideEditing] = useState<StaffMember | null>(
    null,
  );
  const [draftGrants, setDraftGrants] = useState<PermissionKey[]>([]);
  const [draftRevokes, setDraftRevokes] = useState<PermissionKey[]>([]);
  const [overrideReason, setOverrideReason] = useState(
    '根据个人职责补充或收紧模块权限',
  );
  const [overrideError, setOverrideError] = useState('');
  const permissionKeys = Object.keys(permissionLabels) as PermissionKey[];
  const filtered = staff.filter((person) => {
    const normalized = query.trim().toLowerCase();
    const matchesQuery =
      !normalized ||
      `${person.name}${person.department}${person.title}${person.email}`
        .toLowerCase()
        .includes(normalized);
    return (
      matchesQuery &&
      (department === '全部部门' || person.department === department) &&
      (statusFilter === '全部状态' || person.status === statusFilter)
    );
  });
  const boundCount = staff.filter((person) => person.wecomId).length;
  const privilegedCount = staff.filter(
    (person) => person.role === 'super_admin' || person.role === 'pmo',
  ).length;

  function openEditor(person: StaffMember) {
    setEditing(person);
    setNextRole(person.role);
    setReason('根据当前岗位职责调整系统权限');
    setError('');
  }

  function saveRole() {
    if (!editing) return;
    if (!reason.trim()) {
      setError('请填写调整原因，权限变化必须完整留痕。');
      return;
    }
    if (
      editing.role === 'super_admin' &&
      nextRole !== 'super_admin' &&
      staff.filter((person) => person.role === 'super_admin').length === 1
    ) {
      setError('必须至少保留一名超级管理员，请先指定另一名超级管理员。');
      return;
    }
    onUpdateRole(editing.id, nextRole, reason.trim());
    setEditing(null);
  }

  function openOverrideEditor(person: StaffMember) {
    const current = permissionOverrides.find(
      (item) => item.personId === person.id,
    );
    setOverrideEditing(person);
    setDraftGrants([...(current?.grants ?? [])]);
    setDraftRevokes([...(current?.revokes ?? [])]);
    setOverrideReason('根据个人职责补充或收紧模块权限');
    setOverrideError('');
  }

  function permissionMode(key: PermissionKey) {
    if (draftGrants.includes(key)) return 'grant';
    if (draftRevokes.includes(key)) return 'revoke';
    return 'inherit';
  }

  function setPermissionMode(
    key: PermissionKey,
    mode: 'inherit' | 'grant' | 'revoke',
  ) {
    setDraftGrants((items) =>
      mode === 'grant'
        ? Array.from(new Set([...items, key]))
        : items.filter((item) => item !== key),
    );
    setDraftRevokes((items) =>
      mode === 'revoke'
        ? Array.from(new Set([...items, key]))
        : items.filter((item) => item !== key),
    );
  }

  function saveOverride() {
    if (!overrideEditing) return;
    if (!overrideReason.trim()) {
      setOverrideError('请填写调整原因，个人例外权限必须完整留痕。');
      return;
    }
    onUpdateOverride(
      overrideEditing.id,
      draftGrants,
      draftRevokes,
      overrideReason.trim(),
    );
    setOverrideEditing(null);
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <IdentityFlow />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Users}
          label="在职成员"
          value={String(
            staff.filter((person) => person.status === '在职').length,
          )}
          detail="人员资料来自飞书"
          tone="blue"
        />
        <MetricCard
          icon={ShieldCheck}
          label="高权限账号"
          value={String(privilegedCount)}
          detail="超级管理员 + PMO"
          tone="amber"
        />
        <MetricCard
          icon={Link2}
          label="已绑定企业微信"
          value={`${boundCount}/${staff.length}`}
          detail="用于消息卡片与备用登录"
          tone="green"
        />
        <MetricCard
          icon={UserRoundCog}
          label="个人例外账号"
          value={String(permissionOverrides.length)}
          detail="在角色模板上额外允许或明确禁止"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">员工账号</h2>
            <p className="mt-1 text-xs text-slate-400">
              姓名、部门和在职状态由飞书只读同步；这里仅调整项目系统权限。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索人员"
                className="h-9 pl-9 sm:w-56"
              />
            </div>
            <Select
              value={department}
              onValueChange={(value) => value && setDepartment(String(value))}
            >
              <SelectTrigger className="h-9 w-[150px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部部门">全部部门</SelectItem>
                {departments.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => value && setStatusFilter(String(value))}
            >
              <SelectTrigger className="h-9 w-[120px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="在职">在职</SelectItem>
                <SelectItem value="已停用">已停用</SelectItem>
              </SelectContent>
            </Select>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={onSync}
              disabled={syncing}
            >
              <RefreshCw className={syncing ? 'animate-spin' : ''} />
              {syncing ? '同步中' : '同步飞书'}
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1080px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">员工</TableHead>
                <TableHead>部门 / 职位</TableHead>
                <TableHead>身份主源</TableHead>
                <TableHead>系统角色</TableHead>
                <TableHead>个人例外</TableHead>
                <TableHead>参与项目</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>最后同步</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((person) => {
                const projectCount = new Set(
                  projectAccess
                    .filter((item) => item.personId === person.id)
                    .map((item) => item.projectId),
                ).size;
                return (
                  <TableRow key={person.id} className="align-middle">
                    <TableCell className="py-4 pl-6">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-cyan-100 text-sm font-semibold text-blue-700">
                          {person.name.slice(0, 1)}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {person.name}
                          </div>
                          <div className="mt-1 text-xs text-slate-400">
                            {person.id} · {person.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium text-slate-700">
                        {person.department}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {person.title}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700">
                        <span className="size-2 rounded-full bg-blue-500" />
                        飞书
                      </div>
                      <div className="mt-1.5 text-[12px] text-slate-400">
                        {person.feishuId}
                      </div>
                    </TableCell>
                    <TableCell>
                      <RolePill role={person.role} roles={roles} />
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const personal = permissionOverrides.find(
                          (item) => item.personId === person.id,
                        );
                        return personal ? (
                          <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
                            {personal.grants.length > 0 && (
                              <span className="rounded bg-emerald-50 px-2 py-1 text-emerald-700">
                                +{personal.grants.length} 允许
                              </span>
                            )}
                            {personal.revokes.length > 0 && (
                              <span className="rounded bg-rose-50 px-2 py-1 text-rose-700">
                                -{personal.revokes.length} 禁止
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            完全继承角色
                          </span>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {projectCount}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">
                        个项目
                      </span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${person.status === '在职' ? 'text-emerald-700' : 'text-slate-400'}`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${person.status === '在职' ? 'bg-emerald-500' : 'bg-slate-300'}`}
                        />
                        {person.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {person.lastSync}
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditor(person)}
                        >
                          <Pencil /> 角色
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={person.role === 'super_admin'}
                          onClick={() => openOverrideEditor(person)}
                          title={
                            person.role === 'super_admin'
                              ? '超级管理员不接受个人例外'
                              : '设置个人例外权限'
                          }
                        >
                          <UserRoundCog /> 个人例外
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {filtered.length === 0 && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合条件的员工
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>调整系统角色</DialogTitle>
            <DialogDescription>
              {editing?.name} · 人员资料仍由飞书维护，本次只改变系统操作边界。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="space-y-2">
              <Label>系统角色</Label>
              <Select
                value={nextRole}
                onValueChange={(value) =>
                  value && setNextRole(String(value) as SystemRoleKey)
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.key} value={role.key}>
                      {role.label} · {role.scope}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
              <div className="text-sm font-semibold text-blue-900">
                {roles.find((role) => role.key === nextRole)?.label}
              </div>
              <p className="mt-1 text-xs leading-5 text-blue-700/70">
                {roles.find((role) => role.key === nextRole)?.description}
              </p>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800">
              <Zap className="mt-0.5 size-4 shrink-0" />
              <div>
                <span className="font-semibold">普通变更 · 直接生效</span>
                <p className="mt-1 text-xs leading-5 text-emerald-700/75">
                  保存后将从“
                  {roles.find((role) => role.key === editing?.role)?.label}
                  ”立即变更为“
                  {roles.find((role) => role.key === nextRole)?.label}
                  ”，无需审批。
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="role-change-reason">
                调整原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="role-change-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={saveRole}
            >
              保存并立即生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(overrideEditing)}
        onOpenChange={(open) => !open && setOverrideEditing(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>设置个人例外权限</DialogTitle>
            <DialogDescription>
              {overrideEditing?.name} · 先继承“
              {roles.find((role) => role.key === overrideEditing?.role)?.label}
              ”角色模板，再应用个人额外允许或明确禁止。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {permissionKeys.map((key) => {
                const roleAllows = Boolean(
                  roles
                    .find((role) => role.key === overrideEditing?.role)
                    ?.permissions.includes(key),
                );
                const mode = permissionMode(key);
                return (
                  <div
                    key={key}
                    className={`rounded-xl border p-4 ${mode === 'grant' ? 'border-emerald-200 bg-emerald-50/60' : mode === 'revoke' ? 'border-rose-200 bg-rose-50/60' : 'border-slate-200 bg-white'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">
                          {permissionLabels[key]}
                        </div>
                        <div className="mt-1 text-xs leading-5 text-slate-400">
                          角色默认：{roleAllows ? '允许' : '不允许'}
                        </div>
                      </div>
                      <Select
                        value={mode}
                        onValueChange={(value) =>
                          value &&
                          setPermissionMode(
                            key,
                            String(value) as 'inherit' | 'grant' | 'revoke',
                          )
                        }
                      >
                        <SelectTrigger
                          className="h-8 w-[138px] bg-white text-xs"
                          aria-label={`${permissionLabels[key]}个人例外`}
                        >
                          <SelectValue>
                            {mode === 'grant'
                              ? '额外允许'
                              : mode === 'revoke'
                                ? '明确禁止'
                                : '继承角色'}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="inherit">继承角色</SelectItem>
                          <SelectItem value="grant">额外允许</SelectItem>
                          <SelectItem value="revoke">明确禁止</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      {permissionDescription(key)}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-5 text-blue-700">
              “明确禁止”优先级最高；例如禁止“查看项目款项”时，调整分期、登记到账和冲销也会同步禁止。
            </div>
            <div className="space-y-2">
              <Label htmlFor="personal-permission-reason">
                调整原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="personal-permission-reason"
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {overrideError && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {overrideError}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setOverrideEditing(null)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={saveOverride}
            >
              保存并立即生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RolesView({
  roles,
  staff,
  onSave,
  onCreate,
  onDelete,
}: {
  roles: RoleTemplate[];
  staff: StaffMember[];
  onSave: (
    role: SystemRoleKey,
    permissions: PermissionKey[],
    reason: string,
  ) => void;
  onCreate: (
    role: Pick<RoleTemplate, 'label' | 'description' | 'scope' | 'permissions'>,
    reason: string,
  ) => void;
  onDelete: (role: SystemRoleKey, reason: string) => void;
}) {
  const permissionKeys = Object.keys(permissionLabels) as PermissionKey[];
  const [editing, setEditing] = useState<RoleTemplate | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<PermissionKey[]>([]);
  const [reason, setReason] = useState('根据岗位职责优化角色权限边界');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createLabel, setCreateLabel] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createScope, setCreateScope] = useState('参与的项目');
  const [createPermissions, setCreatePermissions] = useState<PermissionKey[]>(
    [],
  );
  const [createReason, setCreateReason] = useState('根据岗位职责新增角色');
  const [createError, setCreateError] = useState('');
  const [deleting, setDeleting] = useState<RoleTemplate | null>(null);
  const [deleteReason, setDeleteReason] = useState('角色不再使用');
  const [deleteError, setDeleteError] = useState('');

  function openEditor(role: RoleTemplate) {
    setEditing(role);
    setDraftPermissions([...role.permissions]);
    setReason('根据岗位职责优化角色权限边界');
    setError('');
  }

  function togglePermission(key: PermissionKey, checked: boolean) {
    setDraftPermissions((items) =>
      checked
        ? Array.from(new Set([...items, key]))
        : items.filter((item) => item !== key),
    );
  }

  function save() {
    if (!editing) return;
    if (!reason.trim()) {
      setError('请填写修改原因。');
      return;
    }
    onSave(editing.key, draftPermissions, reason.trim());
    setEditing(null);
  }

  function openCreate() {
    setCreateLabel('');
    setCreateDescription('');
    setCreateScope('参与的项目');
    setCreatePermissions([]);
    setCreateReason('根据岗位职责新增角色');
    setCreateError('');
    setCreating(true);
  }

  function toggleCreatePermission(key: PermissionKey, checked: boolean) {
    setCreatePermissions((items) =>
      checked
        ? Array.from(new Set([...items, key]))
        : items.filter((item) => item !== key),
    );
  }

  function create() {
    if (!createLabel.trim()) {
      setCreateError('请填写角色名称。');
      return;
    }
    if (
      roles.some(
        (role) =>
          role.label.trim().toLocaleLowerCase() ===
          createLabel.trim().toLocaleLowerCase(),
      )
    ) {
      setCreateError('角色名称已存在，请更换名称。');
      return;
    }
    if (!createScope.trim()) {
      setCreateError('请填写数据范围。');
      return;
    }
    if (!createDescription.trim()) {
      setCreateError('请填写角色说明。');
      return;
    }
    if (!createReason.trim()) {
      setCreateError('请填写新增原因。');
      return;
    }
    onCreate(
      {
        label: createLabel.trim(),
        description: createDescription.trim(),
        scope: createScope.trim(),
        permissions: createPermissions,
      },
      createReason.trim(),
    );
    setCreating(false);
  }

  function openDelete(role: RoleTemplate) {
    setDeleting(role);
    setDeleteReason('角色不再使用');
    setDeleteError('');
  }

  function remove() {
    if (!deleting) return;
    if (!deleteReason.trim()) {
      setDeleteError('请填写删除原因。');
      return;
    }
    onDelete(deleting.key, deleteReason.trim());
    setDeleting(null);
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
        <div className="panel-card p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-600">
                权限计算方式
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-950">
                系统角色决定上限，项目角色决定具体范围
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                例如“项目负责人”只能管理自己负责的项目；即使在项目中是负责人，也不能进入人员与权限模块。
              </p>
            </div>
          </div>
        </div>
        <div className="panel-card p-5 sm:p-6">
          <div className="text-sm font-semibold text-slate-900">
            权限分配原则
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-2xl font-semibold text-slate-950">
                {roles.length}
              </div>
              <div className="mt-1 text-xs text-slate-400">标准角色</div>
            </div>
            <div className="rounded-xl bg-blue-50 p-3">
              <div className="text-2xl font-semibold text-blue-700">
                {staff.length}
              </div>
              <div className="mt-1 text-xs text-blue-600/65">已分配人员</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3">
              <div className="text-2xl font-semibold text-emerald-700">0</div>
              <div className="mt-1 text-xs text-emerald-600/65">越权冲突</div>
            </div>
          </div>
        </div>
      </section>
      <section className="panel-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
              <Settings2 className="size-4 text-violet-600" />
              项目配置权限
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              权限只在“人员与权限”中统一授予；项目配置页面不再维护另一套授权规则。
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <div className="text-sm font-semibold text-slate-700">无权限</div>
              <div className="mt-1 text-xs text-slate-400">菜单不可见</div>
            </div>
            <div className="rounded-xl bg-blue-50 px-4 py-3">
              <div className="text-sm font-semibold text-blue-700">只读</div>
              <div className="mt-1 text-xs text-blue-600/70">
                可查看，不可修改
              </div>
            </div>
            <div className="rounded-xl bg-violet-50 px-4 py-3">
              <div className="text-sm font-semibold text-violet-700">
                配置管理员
              </div>
              <div className="mt-1 text-xs text-violet-600/70">
                修改直接生效并留痕
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-950">角色权限矩阵</h2>
            <p className="mt-1 text-xs text-slate-400">
              角色模板统一定义默认权限；个人模块例外在“人员列表”中设置，项目数据范围在“项目授权”中设置。
            </p>
          </div>
          <Button
            className="shrink-0 bg-blue-600 text-white hover:bg-blue-700"
            onClick={openCreate}
          >
            <Plus /> 新增角色
          </Button>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1280px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">角色</TableHead>
                <TableHead>数据范围</TableHead>
                {permissionKeys.map((key) => (
                  <TableHead key={key} className="text-center text-xs">
                    {permissionLabels[key]}
                  </TableHead>
                ))}
                <TableHead>人员</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((role) => {
                const count = staff.filter(
                  (person) => person.role === role.key,
                ).length;
                const builtIn = isBuiltInSystemRole(role.key);
                const deleteHint = builtIn
                  ? '系统内置角色不可删除'
                  : count > 0
                    ? `仍有 ${count} 人使用，请先调整人员角色`
                    : '删除这个自定义角色';
                return (
                  <TableRow key={role.key}>
                    <TableCell className="py-5 pl-6">
                      <RolePill role={role.key} roles={roles} />
                      <p className="mt-2 max-w-56 text-xs leading-5 text-slate-400">
                        {role.description}
                      </p>
                    </TableCell>
                    <TableCell>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                        {role.scope}
                      </span>
                    </TableCell>
                    {permissionKeys.map((key) => (
                      <TableCell key={key} className="text-center">
                        {role.permissions.includes(key) ? (
                          <span className="mx-auto flex size-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <Check className="size-4" />
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </TableCell>
                    ))}
                    <TableCell>
                      <span className="font-semibold text-slate-800">
                        {count}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">人</span>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={role.locked}
                          onClick={() => openEditor(role)}
                        >
                          {role.locked ? <ShieldCheck /> : <Pencil />}
                          {role.locked ? '安全锁定' : '编辑模板'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={builtIn || count > 0}
                          title={deleteHint}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:text-slate-300"
                          onClick={() => openDelete(role)}
                        >
                          <Trash2 /> 删除
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-0 sm:max-w-3xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>新增角色</DialogTitle>
            <DialogDescription>
              创建可复用的角色模板，保存后即可在“人员列表”中分配给员工。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-role-name">
                  角色名称 <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="new-role-name"
                  value={createLabel}
                  onChange={(event) => setCreateLabel(event.target.value)}
                  placeholder="例如：财务负责人"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-role-scope">
                  数据范围 <span className="text-rose-500">*</span>
                </Label>
                <Select
                  value={createScope}
                  onValueChange={(value) => value && setCreateScope(value)}
                >
                  <SelectTrigger id="new-role-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      '全部项目',
                      '全部项目只读',
                      '负责的项目',
                      '参与的项目',
                      '被授权项目只读',
                    ].map((scope) => (
                      <SelectItem key={scope} value={scope}>
                        {scope}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-role-description">
                角色说明 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="new-role-description"
                value={createDescription}
                onChange={(event) => setCreateDescription(event.target.value)}
                placeholder="说明该角色负责什么、适合分配给哪些人员"
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            <div>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    默认权限
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    未勾选“查看全部项目”时，具体可见项目由“项目授权”决定。
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-blue-600">
                  已选 {createPermissions.length} 项
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {permissionKeys.map((key) => {
                  const checked = createPermissions.includes(key);
                  return (
                    <div
                      key={key}
                      className={`flex items-start gap-3 rounded-xl border p-4 transition ${checked ? 'border-blue-200 bg-blue-50/70' : 'border-slate-200 bg-white'}`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          toggleCreatePermission(key, Boolean(value))
                        }
                        aria-label={permissionLabels[key]}
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">
                          {permissionLabels[key]}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-slate-400">
                          {permissionDescription(key)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-role-reason">
                新增原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="new-role-reason"
                value={createReason}
                onChange={(event) => setCreateReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {createError && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {createError}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setCreating(false)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={create}
            >
              新增角色并立即生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>删除“{deleting?.label}”角色</DialogTitle>
            <DialogDescription>
              删除后不能再分配该角色；已有权限变更记录会继续保留。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6 py-5">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p className="leading-6">
                只有未分配人员的自定义角色可以删除；系统内置角色始终保留。
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="delete-role-reason">
                删除原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="delete-role-reason"
                value={deleteReason}
                onChange={(event) => setDeleteReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {deleteError && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {deleteError}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={remove}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-0 sm:max-w-xl">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>编辑“{editing?.label}”权限模板</DialogTitle>
            <DialogDescription>
              保存后，使用该角色的{' '}
              {staff.filter((person) => person.role === editing?.key).length}{' '}
              名员工立即按新模板生效。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {permissionKeys.map((key) => {
                const checked = draftPermissions.includes(key);
                return (
                  <div
                    key={key}
                    className={`flex items-start gap-3 rounded-xl border p-4 transition ${checked ? 'border-blue-200 bg-blue-50/70' : 'border-slate-200 bg-white'}`}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(value) =>
                        togglePermission(key, Boolean(value))
                      }
                      aria-label={permissionLabels[key]}
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-800">
                        {permissionLabels[key]}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-400">
                        {permissionDescription(key)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800">
              <Zap className="mt-0.5 size-4 shrink-0" />
              <div>
                <span className="font-semibold">普通变更 · 直接生效</span>
                <p className="mt-1 text-xs leading-5 text-emerald-700/75">
                  保存后，当前使用该角色的{' '}
                  {
                    staff.filter((person) => person.role === editing?.key)
                      .length
                  }{' '}
                  名员工将立即按新模板获得有效权限。
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="role-template-reason">
                修改原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="role-template-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={save}
            >
              保存模板并立即生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectAccessView({
  projects,
  staff,
  access,
  onChange,
}: {
  projects: Project[];
  staff: StaffMember[];
  access: ProjectAccess[];
  onChange: (
    projectId: string,
    personId: string,
    role: ProjectAccessRole | null,
    reason: string,
  ) => void;
}) {
  const [projectQuery, setProjectQuery] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id ?? '',
  );
  const selectedProject =
    projects.find((project) => project.id === selectedProjectId) ?? projects[0];
  const members = access.filter(
    (item) => item.projectId === selectedProject?.id,
  );
  const filteredProjects = projects.filter((project) =>
    `${project.id} ${project.client} ${project.name}`
      .toLowerCase()
      .includes(projectQuery.trim().toLowerCase()),
  );
  const filteredMembers = members.filter((member) => {
    const person = staff.find((item) => item.id === member.personId);
    return `${person?.name ?? ''} ${person?.department ?? ''} ${member.role}`
      .toLowerCase()
      .includes(memberQuery.trim().toLowerCase());
  });
  const availablePeople = staff.filter(
    (person) =>
      person.status === '在职' &&
      !members.some((item) => item.personId === person.id),
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState('');
  const [editingRole, setEditingRole] = useState<ProjectAccessRole>('执行人');
  const [reason, setReason] = useState('根据项目分工调整成员权限');
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<ProjectAccess | null>(null);
  const editingExisting = members.find(
    (item) => item.personId === editingPersonId,
  );
  const roleDetail: Record<ProjectAccessRole, string> = {
    项目负责人: '可管理本项目里程碑、任务、依赖、排期与成员',
    执行人: '可查看项目并更新本人任务状态、阻塞和实际完成日',
    只读成员: '只能查看本项目信息，不可修改任何数据',
  };

  function openAdd() {
    setEditingPersonId(availablePeople[0]?.id ?? '');
    setEditingRole('执行人');
    setReason('加入项目执行团队');
    setError('');
    setEditorOpen(true);
  }

  function openEdit(item: ProjectAccess) {
    setEditingPersonId(item.personId);
    setEditingRole(item.role);
    setReason('根据项目分工调整成员权限');
    setError('');
    setEditorOpen(true);
  }

  function save() {
    if (!selectedProject || !editingPersonId) {
      setError('请选择项目成员。');
      return;
    }
    if (!reason.trim()) {
      setError('请填写授权原因。');
      return;
    }
    onChange(selectedProject.id, editingPersonId, editingRole, reason.trim());
    setEditorOpen(false);
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <section className="panel-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <KeyRound className="size-5" />
            </span>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
                项目级数据范围
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-950">
                同一个人可以在不同项目担任不同角色
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                项目授权只影响所选项目，不会把成员提升为系统管理员。
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center lg:w-[360px]">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xl font-semibold text-slate-950">
                {members.length}
              </div>
              <div className="mt-1 text-xs text-slate-400">项目成员</div>
            </div>
            <div className="rounded-xl bg-blue-50 p-3">
              <div className="text-xl font-semibold text-blue-700">
                {members.filter((item) => item.role === '项目负责人').length}
              </div>
              <div className="mt-1 text-xs text-blue-500">负责人</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3">
              <div className="text-xl font-semibold text-emerald-700">
                {members.filter((item) => item.role === '执行人').length}
              </div>
              <div className="mt-1 text-xs text-emerald-500">执行人</div>
            </div>
          </div>
        </div>
      </section>
      <section className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="panel-card overflow-hidden p-0">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="font-semibold text-slate-950">选择项目</h3>
            <p className="mt-1 text-xs text-slate-400">
              {filteredProjects.length} / {projects.length} 个在管项目
            </p>
            <Input
              className="mt-3"
              aria-label="搜索授权项目"
              placeholder="搜索项目名称、客户或编号"
              value={projectQuery}
              onChange={(event) => setProjectQuery(event.target.value)}
            />
          </div>
          <div className="space-y-2 p-3">
            {filteredProjects.map((project) => {
              const count = access.filter(
                (item) => item.projectId === project.id,
              ).length;
              const active = selectedProject?.id === project.id;
              return (
                <button
                  key={project.id}
                  onClick={() => setSelectedProjectId(project.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${active ? 'border-blue-200 bg-blue-50 shadow-sm' : 'border-transparent bg-white hover:border-slate-200 hover:bg-slate-50'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div
                        className={`text-sm font-semibold ${active ? 'text-blue-900' : 'text-slate-800'}`}
                      >
                        {project.client}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        {project.name}
                      </div>
                    </div>
                    <ChevronRight
                      className={`mt-0.5 size-4 ${active ? 'text-blue-600' : 'text-slate-300'}`}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-400">{project.id}</span>
                    <span
                      className={
                        active
                          ? 'font-semibold text-blue-700'
                          : 'text-slate-500'
                      }
                    >
                      {count} 名成员
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="panel-card overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-950">
                  {selectedProject?.client}
                </h3>
                <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500">
                  {selectedProject?.id}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {selectedProject?.name} · 项目负责人只能管理本项目成员
              </p>
            </div>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={openAdd}
              disabled={!availablePeople.length}
            >
              <Plus /> 添加成员
            </Button>
          </div>
          <div className="px-5 py-3 sm:px-6">
            <Input
              aria-label="搜索授权人员"
              placeholder="搜索姓名、部门或项目角色"
              value={memberQuery}
              onChange={(event) => setMemberQuery(event.target.value)}
            />
          </div>
          <div className="overflow-x-auto">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                  <TableHead className="pl-6">成员</TableHead>
                  <TableHead>系统角色</TableHead>
                  <TableHead>项目角色</TableHead>
                  <TableHead>本项目权限</TableHead>
                  <TableHead className="pr-6 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((item) => {
                  const person = staff.find(
                    (candidate) => candidate.id === item.personId,
                  );
                  if (!person) return null;
                  return (
                    <TableRow key={item.personId}>
                      <TableCell className="py-4 pl-6">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
                            {person.name[0]}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {person.name}
                            </div>
                            <div className="mt-1 text-xs text-slate-400">
                              {person.department}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-slate-500">
                          {person.title}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold ${item.role === '项目负责人' ? 'bg-blue-50 text-blue-700' : item.role === '执行人' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                        >
                          {item.role}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-500">
                          {roleDetail[item.role]}
                        </span>
                      </TableCell>
                      <TableCell className="pr-6">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEdit(item)}
                            aria-label={`修改${person.name}的项目权限`}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setRemoving(item)}
                            aria-label={`移除${person.name}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {filteredMembers.length === 0 && (
            <div className="px-6 py-14 text-center text-sm text-slate-400">
              {members.length ? '没有符合条件的授权成员' : '该项目尚未授权成员'}
            </div>
          )}
          <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 text-xs leading-5 text-slate-500">
            <span className="font-semibold text-slate-700">系统级只读：</span>
            超级管理员、PMO
            与管理层无需出现在项目成员中，也可按各自系统角色查看项目。
          </div>
        </div>
      </section>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="rounded-2xl p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-slate-100 px-6 pb-5 pt-6">
            <DialogTitle>
              {editingExisting ? '调整项目权限' : '添加项目成员'}
            </DialogTitle>
            <DialogDescription>
              {selectedProject?.client} ·
              本次授权不会改变员工的系统角色，保存后直接生效。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 px-6 py-5">
            <div className="space-y-2">
              <Label>员工</Label>
              <Select
                value={editingPersonId}
                disabled={Boolean(editingExisting)}
                onValueChange={(value) =>
                  value && setEditingPersonId(String(value))
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue placeholder="选择员工" />
                </SelectTrigger>
                <SelectContent>
                  {(editingExisting
                    ? staff.filter((person) => person.id === editingPersonId)
                    : availablePeople
                  ).map((person) => (
                    <SelectItem key={person.id} value={person.id}>
                      {person.name} · {person.department}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>项目角色</Label>
              <Select
                value={editingRole}
                onValueChange={(value) =>
                  value && setEditingRole(String(value) as ProjectAccessRole)
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="项目负责人">项目负责人</SelectItem>
                  <SelectItem value="执行人">执行人</SelectItem>
                  <SelectItem value="只读成员">只读成员</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm leading-6 text-blue-800">
              {roleDetail[editingRole]}
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800">
              <Zap className="mt-0.5 size-4 shrink-0" />
              <div>
                <span className="font-semibold">普通变更 · 直接生效</span>
                <p className="mt-1 text-xs leading-5 text-emerald-700/75">
                  保存后该成员会立即获得本项目的“{editingRole}
                  ”权限，并自动写入变更记录。
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-access-reason">
                授权原因 <span className="text-rose-500">*</span>
              </Label>
              <textarea
                id="project-access-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="min-h-20 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </div>
            {error && (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 rounded-b-2xl px-6 py-4">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              取消
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={save}
            >
              保存并立即生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>移除项目成员？</AlertDialogTitle>
            <AlertDialogDescription>
              确认后，
              {
                staff.find((person) => person.id === removing?.personId)?.name
              }{' '}
              将立即失去“{selectedProject?.client}
              ”项目访问权限；历史操作记录会继续保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (selectedProject && removing)
                  onChange(
                    selectedProject.id,
                    removing.personId,
                    null,
                    '项目成员退出当前交付范围',
                  );
                setRemoving(null);
              }}
            >
              确认移除并生效
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BindingsView({
  staff,
  onChange,
}: {
  staff: StaffMember[];
  onChange: (
    personId: string,
    action: 'bind' | 'toggle-login' | 'unbind',
  ) => void;
}) {
  const [query, setQuery] = useState('');
  const [bindingFilter, setBindingFilter] = useState('全部状态');
  const [unbinding, setUnbinding] = useState<StaffMember | null>(null);
  const bound = staff.filter((person) => person.wecomId);
  const optionalLogins = bound.filter((person) => person.optionalWecomLogin);
  const filtered = staff.filter((person) => {
    const normalized = query.trim().toLowerCase();
    const matchesQuery =
      !normalized ||
      `${person.name}${person.department}${person.feishuId}${person.wecomId ?? ''}`
        .toLowerCase()
        .includes(normalized);
    const matchesStatus =
      bindingFilter === '全部状态' ||
      (bindingFilter === '已绑定' ? Boolean(person.wecomId) : !person.wecomId);
    return matchesQuery && matchesStatus;
  });

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <IdentityFlow />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Users}
          label="飞书主身份"
          value={`${staff.length}/${staff.length}`}
          detail="全部员工统一从飞书识别"
          tone="blue"
        />
        <MetricCard
          icon={Link2}
          label="企业微信已绑定"
          value={`${bound.length}/${staff.length}`}
          detail="用于接收提醒与操作卡片"
          tone="green"
        />
        <MetricCard
          icon={LogIn}
          label="企业微信可登录"
          value={String(optionalLogins.length)}
          detail="作为飞书之外的备用入口"
          tone="amber"
        />
        <MetricCard
          icon={KeyRound}
          label="本地密码账号"
          value="0"
          detail="系统不维护独立密码"
          tone="green"
        />
      </section>
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="panel-card border-t-4 border-t-blue-500 p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900">飞书</div>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              主身份源
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            负责员工登录、姓名、部门、职位与在职状态。同步字段在本系统内只读。
          </p>
        </div>
        <div className="panel-card border-t-4 border-t-cyan-500 p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900">
              内部统一账号
            </div>
            <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-700">
              身份映射
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            以内部员工编号关联两个平台 ID，避免同一个人生成重复账号。
          </p>
        </div>
        <div className="panel-card border-t-4 border-t-emerald-500 p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900">企业微信</div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              辅助入口
            </span>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            默认接收提醒与消息卡片；管理员可为指定人员开启备用登录。
          </p>
        </div>
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">跨平台账号映射</h2>
            <p className="mt-1 text-xs text-slate-400">
              企业微信只能绑定到已有的飞书主账号，不能单独创建员工。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索员工或平台 ID"
                className="h-9 pl-9 sm:w-60"
              />
            </div>
            <Select
              value={bindingFilter}
              onValueChange={(value) =>
                value && setBindingFilter(String(value))
              }
            >
              <SelectTrigger className="h-9 w-[130px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部状态">全部状态</SelectItem>
                <SelectItem value="已绑定">已绑定</SelectItem>
                <SelectItem value="未绑定">未绑定</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1060px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">员工</TableHead>
                <TableHead>飞书账号</TableHead>
                <TableHead>企业微信账号</TableHead>
                <TableHead>提醒卡片</TableHead>
                <TableHead>可选登录</TableHead>
                <TableHead>账号状态</TableHead>
                <TableHead className="pr-6 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((person) => (
                <TableRow key={person.id}>
                  <TableCell className="py-4 pl-6">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
                        {person.name[0]}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">
                          {person.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {person.id} · {person.department}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
                      <span className="size-2 rounded-full bg-blue-500" />
                      已关联
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {person.feishuId}
                    </div>
                  </TableCell>
                  <TableCell>
                    {person.wecomId ? (
                      <>
                        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                          <span className="size-2 rounded-full bg-emerald-500" />
                          已绑定
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {person.wecomId}
                        </div>
                      </>
                    ) : (
                      <span className="text-sm text-slate-400">尚未绑定</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {person.wecomId ? (
                      <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                        可接收
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">仅飞书提醒</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {person.optionalWecomLogin ? (
                      <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                        已开启
                      </span>
                    ) : (
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500">
                        未开启
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      统一账号正常
                    </span>
                  </TableCell>
                  <TableCell className="pr-6">
                    <div className="flex justify-end gap-2">
                      {person.wecomId ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onChange(person.id, 'toggle-login')}
                          >
                            <LogIn />
                            {person.optionalWecomLogin
                              ? '关闭登录'
                              : '开启登录'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setUnbinding(person)}
                          >
                            解除
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-blue-600 text-white hover:bg-blue-700"
                          onClick={() => onChange(person.id, 'bind')}
                        >
                          <Link2 />
                          绑定企业微信
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {filtered.length === 0 && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            没有符合条件的账号
          </div>
        )}
      </section>
      <AlertDialog
        open={Boolean(unbinding)}
        onOpenChange={(open) => !open && setUnbinding(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>解除企业微信账号绑定？</AlertDialogTitle>
            <AlertDialogDescription>
              确认后立即生效：{unbinding?.name}{' '}
              将无法通过企业微信登录或接收该渠道的项目卡片，但飞书登录和历史操作不受影响。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (unbinding) onChange(unbinding.id, 'unbind');
                setUnbinding(null);
              }}
            >
              确认解除并生效
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PermissionAuditView({
  audits,
  onExport,
}: {
  audits: PermissionAudit[];
  onExport: (rows: PermissionAudit[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [source, setSource] = useState('全部来源');
  const [scope, setScope] = useState('全部范围');
  const filtered = audits.filter((audit) => {
    const date = /^\d{4}-/.test(audit.time)
      ? audit.time.slice(0, 10)
      : `${TODAY.slice(0, 4)}-${audit.time.slice(0, 5).replace('/', '-')}`;
    if ((fromDate && date < fromDate) || (toDate && date > toDate))
      return false;
    const normalized = query.trim().toLowerCase();
    const matchesQuery =
      !normalized ||
      `${audit.time}${audit.operatorRole}${audit.before}${audit.after}${audit.target}${audit.operator}${audit.action}${audit.reason}`
        .toLowerCase()
        .includes(normalized);
    const matchesSource = source === '全部来源' || audit.source === source;
    const matchesScope =
      scope === '全部范围' ||
      (scope === '系统与账号'
        ? !audit.scope.startsWith('PRJ-')
        : audit.scope.startsWith('PRJ-'));
    return matchesQuery && matchesSource && matchesScope;
  });
  const sourceTone: Record<PermissionAudit['source'], string> = {
    人员与权限: 'bg-violet-50 text-violet-700',
    飞书同步: 'bg-blue-50 text-blue-700',
    账号绑定: 'bg-emerald-50 text-emerald-700',
  };
  const roleChanges = audits.filter((audit) =>
    /角色|成员/.test(audit.action),
  ).length;
  const bindingChanges = audits.filter(
    (audit) => audit.source === '账号绑定',
  ).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <div className="flex flex-wrap gap-3">
        <label htmlFor="audit-from-date">
          开始日期
          <Input
            id="audit-from-date"
            aria-label="审计开始日期"
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </label>
        <label htmlFor="audit-to-date">
          结束日期
          <Input
            id="audit-to-date"
            aria-label="审计结束日期"
            type="date"
            value={toDate}
            min={fromDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </label>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={History}
          label="权限变更总数"
          value={String(audits.length)}
          detail="新增记录实时排在最前"
          tone="blue"
        />
        <MetricCard
          icon={ShieldCheck}
          label="角色与成员变更"
          value={String(roleChanges)}
          detail="角色模板 + 个人例外 + 项目授权"
          tone="amber"
        />
        <MetricCard
          icon={Link2}
          label="账号绑定变更"
          value={String(bindingChanges)}
          detail="绑定、解绑与备用登录"
          tone="green"
        />
        <MetricCard
          icon={Zap}
          label="生效方式"
          value="直接"
          detail="全部普通变更即时生效"
          tone="green"
        />
      </section>
      <section className="panel-card overflow-hidden p-0">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <History className="size-5 text-violet-600" />
              <h2 className="font-semibold text-slate-950">权限变更记录</h2>
              <span className="rounded-md bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
                不可删除
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              记录操作人、修改前后、数据范围、原因与生效结果；员工停用后历史仍保留。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索对象、操作人或原因"
                className="h-9 pl-9 sm:w-64"
              />
            </div>
            <Select
              value={source}
              onValueChange={(value) => value && setSource(String(value))}
            >
              <SelectTrigger className="h-9 w-[135px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部来源">全部来源</SelectItem>
                <SelectItem value="人员与权限">人员与权限</SelectItem>
                <SelectItem value="飞书同步">飞书同步</SelectItem>
                <SelectItem value="账号绑定">账号绑定</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={scope}
              onValueChange={(value) => value && setScope(String(value))}
            >
              <SelectTrigger className="h-9 w-[135px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部范围">全部范围</SelectItem>
                <SelectItem value="系统与账号">系统与账号</SelectItem>
                <SelectItem value="项目授权">项目授权</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => onExport(filtered)}>
              <Copy /> 导出记录
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[1340px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                <TableHead className="pl-6">时间 / 编号</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead>对象</TableHead>
                <TableHead>变更动作</TableHead>
                <TableHead>修改前</TableHead>
                <TableHead>修改后</TableHead>
                <TableHead>范围</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>生效结果</TableHead>
                <TableHead className="pr-6">原因</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((audit) => (
                <TableRow key={audit.id} className="align-top">
                  <TableCell className="py-4 pl-6">
                    <div className="text-sm font-semibold tabular-nums text-slate-700">
                      {audit.time}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {audit.id}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-slate-700">
                    {audit.operator}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-48 text-sm font-semibold text-slate-900">
                      {audit.target}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                      {audit.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-52 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.before}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-52 whitespace-normal text-xs font-semibold leading-5 text-slate-800">
                      {audit.after}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-semibold text-slate-600">
                      {audit.scope}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${sourceTone[audit.source]}`}
                    >
                      {audit.source}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" />
                      已生效
                    </span>
                  </TableCell>
                  <TableCell className="pr-6">
                    <div className="max-w-64 whitespace-normal text-xs leading-5 text-slate-500">
                      {audit.reason}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {filtered.length === 0 && (
          <div className="px-6 py-14 text-center text-sm text-slate-400">
            当前筛选条件下没有变更记录
          </div>
        )}
        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 text-xs leading-5 text-slate-500">
          <span className="font-semibold text-slate-700">生效与留痕规则：</span>
          所有权限修改均为普通变更并直接生效；记录只追加、不覆盖，解除账号绑定或员工离职后仍以内部员工编号保留操作者关联。
        </div>
      </section>
    </div>
  );
}
