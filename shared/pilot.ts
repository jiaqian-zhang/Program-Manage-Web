import { z } from 'zod';

const text = z.string().trim().min(1).max(500);
const note = z.string().max(10000).default('');
const date = z.iso.date();
export const money = z
  .string()
  .regex(/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/, '金额必须是最多两位小数的非负数');
export const status = z.enum(['未开始', '进行中', '阻塞', '已完成', '已取消']);
export const permissions = [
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
  'manage_accounts',
] as const;
export const permission = z.enum(permissions);
export const projectSchema = z
  .strictObject({
    name: text,
    client: z.string().max(500).default(''),
    nature: z.enum(['客户项目', '内部项目']),
    businessType: text,
    managerId: text,
    start: date,
    due: date,
    status: status.default('未开始'),
    contractAmount: money.default('0'),
    currency: z.enum(['CNY', 'USD']),
    goalScope: note,
    contractSignedAt: z.union([date, z.literal('')]).default(''),
    firstPaymentAt: z.union([date, z.literal('')]).default(''),
    templateId: z.string().max(100).default(''),
    templateVersion: z.number().int().nonnegative().default(0),
    actual: z.number().min(0).max(100).default(0),
    planned: z.number().min(0).max(100).default(0),
    health: z.enum(['正常', '预警', '严重']).default('正常'),
  })
  .superRefine((v, ctx) => {
    if (v.due < v.start)
      ctx.addIssue({
        code: 'custom',
        path: ['due'],
        message: '结束日期不能早于开始日期',
      });
    if (v.nature === '客户项目' && (!v.contractSignedAt || !v.firstPaymentAt))
      ctx.addIssue({
        code: 'custom',
        path: ['contractSignedAt'],
        message: '客户项目须合同签署并首付款到账后准入',
      });
  });
export const milestoneSchema = z
  .strictObject({
    name: text,
    ownerId: text,
    start: date,
    due: date,
    baselineDue: date,
    weight: z.number().min(0).max(100),
    state: status,
    deliverable: note,
    acceptanceCriteria: note,
    approverId: text,
    clientAcceptance: z.boolean().default(false),
    dependencyId: z.string().default(''),
    progress: z.number().min(0).max(100).default(0),
    acceptanceMethod: note,
    promisedAcceptanceDate: z.union([date, z.literal('')]).default(''),
    postImpact: note,
  })
  .refine((v) => v.due >= v.start, {
    path: ['due'],
    message: '结束日期不能早于开始日期',
  });
export const taskSchema = z
  .strictObject({
    title: text,
    milestoneId: text,
    ownerId: text,
    collaboratorIds: z.array(text).max(100).default([]),
    start: date,
    due: date,
    effort: z.number().min(0).max(100000),
    status,
    responsibility: z.enum(['内部', '客户']),
    note,
    deliverable: note,
    parentTaskId: z.string().default(''),
    dependencyId: z.string().default(''),
    blockerReason: note,
    blockerCategory: z.string().max(100).default(''),
    deliverableRequirement: z
      .enum(['必须提交', '建议提交', '无需提交'])
      .default('建议提交'),
  })
  .superRefine((v, ctx) => {
    if (v.due < v.start)
      ctx.addIssue({
        code: 'custom',
        path: ['due'],
        message: '结束日期不能早于开始日期',
      });
    if (
      v.status === '阻塞' &&
      (!v.blockerReason.trim() || !v.blockerCategory.trim())
    )
      ctx.addIssue({
        code: 'custom',
        path: ['blockerReason'],
        message: '阻塞须填写分类与原因',
      });
  });
export const qualitySchema = z.strictObject({
  name: text,
  standard: text,
  ownerId: text,
  taskId: z.string().default(''),
  result: z.enum(['待验证', '通过', '警告', '不通过', '无法检测']),
  actualValue: note,
  evidenceType: z.enum(['文字记录', '文件', '截图', '链接']),
  evidence: note,
  fileId: z.string().default(''),
  reviewStatus: z
    .enum(['待复核', '已确认通过', '有条件通过', '需整改'])
    .default('待复核'),
  remediationTaskId: z.string().default(''),
});
export const documentSchema = z
  .strictObject({
    title: text,
    category: text,
    associationType: z.enum(['项目', '里程碑', '任务']),
    associationId: z.string().default(''),
    fileId: z.string().default(''),
    githubUrl: z.string().max(2000).default(''),
    sourceNote: note,
    accessScope: z.enum(['项目成员', '项目负责人', '管理层', '财务可见']),
    important: z.boolean().default(false),
    formalDeliverable: z.boolean().default(false),
    status: z.enum(['草稿', '待确认', '已确认', '已作废']),
  })
  .superRefine((v, ctx) => {
    if (Boolean(v.fileId) === Boolean(v.githubUrl))
      ctx.addIssue({
        code: 'custom',
        path: ['fileId'],
        message: '请上传文件或填写 GitHub 代码链接（二选一）',
      });
    if (v.githubUrl) {
      try {
        const u = new URL(v.githubUrl);
        if (
          u.protocol !== 'https:' ||
          u.hostname !== 'github.com' ||
          u.username ||
          u.password ||
          u.port
        )
          throw Error();
      } catch {
        ctx.addIssue({
          code: 'custom',
          path: ['githubUrl'],
          message: '代码链接必须是 https://github.com 地址',
        });
      }
    }
  });
export const receivableSchema = z
  .strictObject({
    name: text,
    trigger: z.string().max(500).default(''),
    plannedAmount: money,
    due: date,
    expectedDate: z.union([date, z.literal('')]).default(''),
    adjustmentReason: z.string().max(2000).default(''),
    ownerId: text,
    note,
  })
  .superRefine((v, ctx) => {
    if (v.expectedDate && v.expectedDate < v.due && !v.adjustmentReason.trim())
      ctx.addIssue({
        code: 'custom',
        path: ['adjustmentReason'],
        message: '预计收款日早于合同应收日时，请填写调整原因',
      });
  });
export const configurationSchema = z.strictObject({
  name: text,
  code: z.string().trim().max(50).default(''),
  category: z.enum(['业务类型', '字段选项', '标准节点', '项目模板']),
  enabled: z.boolean(),
  sort: z.number().int().min(0).max(100000).default(0),
  group: z.string().trim().max(100).default(''),
  applicableTo: z.enum(['全部', '客户项目', '内部项目']).default('全部'),
  businessType: z.string().max(500).default(''),
  note,
  duration: z.number().int().min(0).max(3650).default(0),
  deliverable: note,
  acceptanceCriteria: note,
  responsibility: z.enum(['内部', '客户']).default('内部'),
  skippable: z.boolean().default(false),
  nodes: z
    .array(
      z.strictObject({
        name: text,
        category: z.string().max(100).default(''),
        weight: z.number().min(0).max(100),
        duration: z.number().int().min(1).max(3650),
        required: z.boolean().default(true),
        skippable: z.boolean().default(false),
        responsibility: z.enum(['内部', '客户']).default('内部'),
        deliverable: note,
        acceptanceCriteria: note,
        documentCategory: z.string().max(100).default(''),
        sourceId: z.string().max(100).default(''),
      }),
    )
    .max(100)
    .default([]),
  checks: z
    .array(z.strictObject({ name: text, standard: text }))
    .max(100)
    .default([]),
});
export const optionGroups = {
  blocker_category: '阻塞分类',
  acceptance_method: '验收方式',
  document_category: '资料分类',
  milestone_category: '里程碑分类',
} as const;
export const schemas = {
  projects: projectSchema,
  milestones: milestoneSchema,
  tasks: taskSchema,
  quality: qualitySchema,
  documents: documentSchema,
  receivables: receivableSchema,
  configuration: configurationSchema,
};
export type Kind = keyof typeof schemas;
export type Entity = {
  id: string;
  kind: Kind;
  projectId: string | null;
  version: number;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  canEdit?: boolean;
  canDelete?: boolean;
  projectName?: string;
  documentCount?: number;
};
export type Identity = {
  id: string;
  name: string;
  approvalStatus: string;
  localDisabled: boolean;
  providerStatus: string;
  permissions: string[];
  provider: 'feishu' | 'local';
  mustChangePassword: boolean;
};
export const loginName = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(
    /^[A-Za-z0-9._@-]+$/,
    '登录名只能包含字母、数字、点、下划线、@ 和短横线',
  );
export const password = z
  .string()
  .min(10, '密码至少 10 位')
  .max(200)
  .refine(
    (v) => /[A-Za-z]/.test(v) && /\d/.test(v),
    '密码需同时包含字母和数字',
  );
export const localLoginSchema = z.strictObject({
  login: loginName,
  password: z.string().min(1).max(200),
});
export const passwordChangeSchema = z.strictObject({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});
export const createSchema = z.strictObject({
  projectId: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
});
export const reason = z.string().trim().max(2000).default('');
export const updateSchema = z.strictObject({
  version: z.number().int().positive(),
  data: z.record(z.string(), z.unknown()),
  reason,
});
export const deleteSchema = z.strictObject({
  version: z.number().int().positive(),
  reason,
});
export const listSchema = z.object({
  cursor: z.string().max(100).default(''),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  projectId: z.string().optional(),
  q: z.string().max(200).default(''),
  nature: z.string().default(''),
  businessType: z.string().default(''),
  ownerId: z.string().default(''),
  health: z.string().default(''),
  statuses: z.string().max(100).default(''),
  milestoneId: z.string().default(''),
  mine: z.string().max(1).default(''),
  category: z.string().max(100).default(''),
  associationId: z.string().default(''),
  enabled: z.string().max(5).default(''),
  group: z.string().max(100).default(''),
  important: z.string().max(5).default(''),
  formal: z.string().max(5).default(''),
});
export const peopleQuerySchema = z.object({
  cursor: z.string().max(100).default(''),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  q: z.string().max(200).default(''),
  department: z.string().max(200).default(''),
  role: z.string().max(100).default(''),
  status: z.enum(['', 'pending', 'active', 'disabled']).default(''),
});
export const personProfileSchema = z.strictObject({
  department: z.string().trim().max(200).default(''),
  title: z.string().trim().max(200).default(''),
  email: z.union([z.email(), z.literal('')]).default(''),
  wecomId: z.string().trim().max(200).default(''),
});
export const auditQuerySchema = z.object({
  cursor: z.string().max(100).default(''),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  projectId: z.string().optional(),
  category: z.string().max(20).default(''),
  action: z.string().max(100).default(''),
  objectId: z.string().max(200).default(''),
  actorId: z.string().max(200).default(''),
  from: z.union([date, z.literal('')]).default(''),
  to: z.union([date, z.literal('')]).default(''),
});
export const paymentSchema = z.strictObject({
  projectId: z.string(),
  receivableId: z.string(),
  amount: money,
  receivedAt: date,
  method: z.enum(['银行转账', '支票', '现金', '其他']).default('银行转账'),
  referenceNo: z.string().trim().min(1).max(500),
  confirmed: z.literal(true, {
    error: '请先确认款项已实际到账并核对凭证',
  }),
});
export type AuditRow = {
  id: string;
  action: string;
  category: string;
  object_id: string;
  project_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  reason: string;
  source: string;
  created_at: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
};
export type ProjectFilters = Pick<
  z.infer<typeof listSchema>,
  'q' | 'nature' | 'businessType' | 'ownerId' | 'health' | 'statuses'
>;
