import { scalar } from '../../lib/pilot-value';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { api, queryClient, ApiError } from '../../lib/pilot-api';
import type { Entity, Kind } from '../../shared/pilot';
export type FieldSchema = {
  type?: string;
  title?: string;
  default?: unknown;
  enum?: string[];
  properties?: Record<string, FieldSchema>;
  items?: FieldSchema;
  anyOf?: FieldSchema[];
  format?: string;
  minimum?: number;
  maximum?: number;
};
export const labels: Record<string, string> = {
  name: '名称',
  title: '标题',
  client: '客户',
  nature: '项目性质',
  businessType: '业务类型',
  managerId: '负责人',
  start: '开始日期',
  due: '结束／到期日期',
  status: '状态',
  contractAmount: '合同金额',
  currency: '币种',
  goalScope: '目标与范围',
  contractSignedAt: '合同签署日',
  firstPaymentAt: '首付款到账日',
  templateId: '项目模板',
  templateVersion: '模板版本',
  ownerId: '执行人',
  approverId: '验收人',
  baselineDue: '原计划到期日',
  weight: '权重（%）',
  state: '状态',
  deliverable: '交付要求',
  acceptanceCriteria: '验收标准',
  clientAcceptance: '客户验收',
  dependencyId: '前置依赖',
  milestoneId: '里程碑',
  collaboratorIds: '协作者',
  effort: '净投入（天）',
  responsibility: '责任方',
  note: '备注',
  parentTaskId: '父任务',
  blockerReason: '阻塞原因',
  blockerCategory: '阻塞分类',
  standard: '检查标准',
  taskId: '关联任务',
  result: '检测结果',
  actualValue: '实际值',
  evidenceType: '证据类型',
  evidence: '证据说明',
  fileId: '文件',
  reviewStatus: '复核结论',
  remediationTaskId: '整改任务',
  category: '分类',
  associationType: '关联层级',
  associationId: '关联对象',
  githubUrl: 'GitHub 代码链接',
  sourceNote: '来源说明',
  accessScope: '可见范围',
  important: '重要资料',
  formalDeliverable: '正式交付物',
  plannedAmount: '计划金额',
  enabled: '启用',
  nodes: '模板节点',
  duration: '周期（天）',
  actual: '实际进度（%）',
  planned: '计划进度（%）',
  health: '健康度',
  progress: '阶段进度（%）',
  acceptanceMethod: '验收方式',
  promisedAcceptanceDate: '客户承诺验收日',
  postImpact: '后置影响',
  deliverableRequirement: '资料提交要求',
  trigger: '收款触发条件',
  expectedDate: '预计收款日',
  adjustmentReason: '预计日调整原因',
  code: '业务编码',
  sort: '排序',
  group: '字段选项组',
  applicableTo: '适用项目属性',
  checks: '交付验证检查项',
  required: '必选',
  skippable: '可跳过',
  sourceDocumentId: '来源资料',
  sourceProjectId: '来源项目',
  snapshotVersion: '固定源版本',
  transferredAt: '移交时间',
  method: '到账方式',
  documentCategory: '资料分类',
  sourceId: '来源标准里程碑',
  department: '部门',
  wecomId: '企业微信 ID',
  email: '邮箱',
};
const nodeFields = [
  'name',
  'category',
  'duration',
  'weight',
  'required',
  'skippable',
  'responsibility',
  'deliverable',
  'acceptanceCriteria',
  'documentCategory',
] as const;
const node_label = (n: Entity) =>
  `${scalar(n.data.name)}${n.data.group ? `（${scalar(n.data.group)}）` : ''}`;
const hiddenFields = [
  'templateVersion',
  'sourceDocumentId',
  'sourceProjectId',
  'snapshotVersion',
  'transferredAt',
];
type Option = { id: string; name: string };
export function Upload({
  projectId,
  onValue,
  label = '使用此文件',
}: {
  projectId: string;
  onValue: (id: string) => void;
  label?: string;
}) {
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const send = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (file.size > 100 * 1024 ** 2) {
      setError('单文件不能超过 100 MB');
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const r = await api<{ id: string }>(`/projects/${projectId}/files`, {
        method: 'POST',
        body,
      });
      setId(r.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const state = useQuery({
    queryKey: ['upload', id],
    queryFn: () =>
      api<{ state: string; error?: string; name: string }>(`/files/${id}`),
    enabled: !!id,
    refetchInterval: 2000,
  });
  return (
    <div className="space-y-2">
      <div
        className={`rounded border border-dashed p-3 text-sm ${dragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300'}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void send(e.dataTransfer.files?.[0]);
        }}
      >
        <p className="mb-2 text-slate-500">
          将文件拖到此处，或选择文件上传（单文件 ≤ 100 MB，先隔离扫描）
        </p>
        <input
          aria-label="上传文件"
          type="file"
          disabled={busy}
          onChange={(e) => void send(e.target.files?.[0])}
        />
      </div>
      {busy && <output>正在上传…</output>}
      {id && (
        <output>
          {state.data?.state === 'available'
            ? '扫描通过，可关联'
            : (state.data?.error ?? '文件正在隔离扫描，尚不可交付')}
        </output>
      )}
      {state.data?.state === 'available' && (
        <Button type="button" variant="outline" onClick={() => onValue(id)}>
          {label}
        </Button>
      )}
      {state.data?.state === 'scan_failed' && (
        <Button
          type="button"
          onClick={async () => {
            try {
              await api(`/files/${id}/retry`, { method: 'POST' });
              await state.refetch();
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          重试扫描
        </Button>
      )}
      {(error || state.error) && (
        <p role="alert">{error || state.error?.message}</p>
      )}
    </div>
  );
}
const datalistFor: Record<string, string> = {
  blockerCategory: 'blocker_category',
  acceptanceMethod: 'acceptance_method',
  category: 'document_category',
};
const configFieldOwner: Record<string, string[]> = {
  checks: ['业务类型'],
  code: ['业务类型', '字段选项', '标准节点'],
  group: ['字段选项'],
  businessType: ['项目模板', '字段选项'],
  applicableTo: ['项目模板', '标准节点', '字段选项'],
  nodes: ['项目模板'],
  duration: ['标准节点'],
  deliverable: ['标准节点'],
  acceptanceCriteria: ['标准节点'],
  responsibility: ['标准节点'],
  skippable: ['标准节点'],
};
export function EntityEditor({
  kind,
  entity,
  schema,
  projectId,
  onClose,
  canFinance,
  initial,
}: {
  kind: Kind;
  entity: Entity | null;
  schema: FieldSchema;
  projectId: string;
  onClose: () => void;
  canFinance: boolean;
  initial?: Record<string, unknown>;
}) {
  const properties = schema.properties ?? {};
  const [data, setData] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      Object.entries(properties).map(([key, field]) => [
        key,
        entity?.data[key] ??
          initial?.[key] ??
          field.default ??
          (field.type === 'boolean'
            ? false
            : field.type === 'number' || field.type === 'integer'
              ? 0
              : field.type === 'array'
                ? []
                : (field.enum?.[0] ?? '')),
      ]),
    ),
  );
  const users = useQuery({
    queryKey: ['people-options'],
    queryFn: () => api<{ items: Option[] }>('/people/options'),
  });
  const templates = useQuery({
    queryKey: ['editor-templates'],
    enabled: kind === 'projects',
    queryFn: () => api<{ items: Entity[] }>('/records/configuration?limit=200'),
  });
  const catalog = useQuery({
    queryKey: ['field-options'],
    queryFn: () =>
      api<{
        businessTypes: { name: string; code: string }[];
        options: Record<string, string[]>;
      }>('/options'),
  });
  const standardNodes = useQuery({
    queryKey: ['standard-nodes'],
    enabled: kind === 'configuration',
    queryFn: () =>
      api<{ items: Entity[] }>(
        '/records/configuration?category=标准节点&enabled=true&limit=200',
      ),
  });
  const moveNode = (index: number, delta: number) => {
    const nodes = [...(data.nodes as unknown[])];
    const target = index + delta;
    if (target < 0 || target >= nodes.length) return;
    [nodes[index], nodes[target]] = [nodes[target], nodes[index]];
    setData((old) => ({ ...old, nodes }));
  };
  const related = useQuery({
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
  const [reason, setReason] = useState('');
  const mutation = useMutation({
    mutationFn: () => {
      const submitted = { ...data };
      if (!canFinance) delete submitted.contractAmount;
      for (const key of hiddenFields) delete submitted[key];
      return api(`/records/${kind}${entity ? `/${entity.id}` : ''}`, {
        method: entity ? 'PUT' : 'POST',
        body: JSON.stringify(
          entity
            ? { version: entity.version, data: submitted, reason }
            : { projectId: projectId || undefined, data: submitted },
        ),
      });
    },
    onSuccess: () => {
      // Close first: a late close after refetch would dismiss an editor the user has since reopened.
      onClose();
      void queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== 'session',
      });
    },
  });
  const change = (key: string, value: unknown) =>
    setData((old) => ({ ...old, [key]: value }));
  const visible = (key: string) =>
    kind !== 'configuration' ||
    !configFieldOwner[key] ||
    configFieldOwner[key].includes(scalar(data.category));
  const fields =
    mutation.error instanceof ApiError ? mutation.error.fields : {};
  return (
    <section
      className="panel-card p-6 space-y-5 border border-indigo-100/80 shadow-md bg-white rounded-2xl"
      aria-label={entity ? '编辑记录' : '新建记录'}
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-lg font-bold tracking-tight text-slate-900">
          {entity ? '编辑记录' : '新建记录'}
        </h2>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <fieldset
          disabled={mutation.isPending}
          className="grid gap-4 md:grid-cols-2"
        >
          {Object.entries(properties)
            .filter(
              ([key]) =>
                !hiddenFields.includes(key) &&
                (canFinance || key !== 'contractAmount') &&
                visible(key),
            )
            .map(([key, field]) => {
              const label = labels[key] ?? key;
              let options: Option[] | undefined;
              if (['managerId', 'ownerId', 'approverId'].includes(key))
                options = users.data?.items ?? [];
              if (key === 'templateId')
                options = (templates.data?.items ?? [])
                  .filter(
                    (t) => t.data.category === '项目模板' && t.data.enabled,
                  )
                  .map((t) => ({ id: t.id, name: scalar(t.data.name) }));
              if (
                [
                  'milestoneId',
                  'taskId',
                  'parentTaskId',
                  'remediationTaskId',
                  'dependencyId',
                  'associationId',
                ].includes(key)
              ) {
                const source =
                  key === 'milestoneId' ||
                  (key === 'dependencyId' && kind === 'milestones') ||
                  (key === 'associationId' && data.associationType === '里程碑')
                    ? 'milestones'
                    : 'tasks';
                options = (related.data?.[source] ?? [])
                  .filter((v) => v.id !== entity?.id)
                  .map((v) => ({
                    id: v.id,
                    name: scalar(v.data.name ?? v.data.title),
                  }));
              }
              return (
                <div key={key} className="space-y-1">
                  <label
                    className="block text-xs font-semibold text-slate-700 tracking-wide mb-1"
                    htmlFor={`edit-${key}`}
                  >
                    {label}
                  </label>
                  {key === 'fileId' ? (
                    <>
                      <Input
                        id={`edit-${key}`}
                        value={scalar(data[key] ?? '')}
                        readOnly
                        placeholder="上传并扫描通过后关联"
                      />
                      {projectId && (
                        <Upload
                          projectId={projectId}
                          onValue={(v) => change(key, v)}
                        />
                      )}
                    </>
                  ) : key === 'checks' ? (
                    <div className="space-y-2">
                      {(data.checks as Array<Record<string, unknown>>).map(
                        (check, index) => (
                          <div className="rounded border p-2" key={index}>
                            {(['name', 'standard'] as const).map((f) => (
                              <label
                                className="block"
                                key={f}
                                htmlFor={`check-${index}-${f}`}
                              >
                                {f === 'name' ? '检查项名称' : '检查标准'}
                                <Input
                                  id={`check-${index}-${f}`}
                                  value={scalar(check[f] ?? '')}
                                  onChange={(e) => {
                                    const checks = [
                                      ...(data.checks as Array<
                                        Record<string, unknown>
                                      >),
                                    ];
                                    checks[index] = {
                                      ...check,
                                      [f]: e.target.value,
                                    };
                                    change('checks', checks);
                                  }}
                                />
                              </label>
                            ))}
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() =>
                                change(
                                  'checks',
                                  (data.checks as unknown[]).filter(
                                    (_, i) => i !== index,
                                  ),
                                )
                              }
                            >
                              移除检查项
                            </Button>
                          </div>
                        ),
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          change('checks', [
                            ...(data.checks as unknown[]),
                            { name: '', standard: '' },
                          ])
                        }
                      >
                        添加检查项
                      </Button>
                    </div>
                  ) : key === 'nodes' ? (
                    <div className="space-y-2">
                      {(data.nodes as Array<Record<string, unknown>>).map(
                        (node, index) => (
                          <div className="rounded border p-2" key={index}>
                            {nodeFields.map((f) => {
                              const update = (value: unknown) => {
                                const nodes = [
                                  ...(data.nodes as Array<
                                    Record<string, unknown>
                                  >),
                                ];
                                nodes[index] = { ...node, [f]: value };
                                change('nodes', nodes);
                              };
                              const id = `node-${index}-${f}`;
                              if (f === 'required' || f === 'skippable')
                                return (
                                  <label className="mr-3 inline-block" key={f}>
                                    <input
                                      type="checkbox"
                                      checked={Boolean(
                                        node[f] ?? f === 'required',
                                      )}
                                      onChange={(e) => update(e.target.checked)}
                                    />{' '}
                                    {labels[f]}
                                  </label>
                                );
                              if (f === 'responsibility')
                                return (
                                  <label className="block" key={f} htmlFor={id}>
                                    {labels[f]}
                                    <select
                                      id={id}
                                      className="block h-10 w-full rounded border bg-white px-2"
                                      value={scalar(node[f] ?? '内部')}
                                      onChange={(e) => update(e.target.value)}
                                    >
                                      <option>内部</option>
                                      <option>客户</option>
                                    </select>
                                  </label>
                                );
                              return (
                                <label className="block" key={f} htmlFor={id}>
                                  {labels[f]}
                                  <Input
                                    id={id}
                                    value={scalar(node[f] ?? '')}
                                    type={
                                      f === 'duration' || f === 'weight'
                                        ? 'number'
                                        : 'text'
                                    }
                                    onChange={(e) =>
                                      update(
                                        f === 'duration' || f === 'weight'
                                          ? Number(e.target.value)
                                          : e.target.value,
                                      )
                                    }
                                  />
                                </label>
                              );
                            })}
                            {node.sourceId ? (
                              <p className="text-xs text-slate-500">
                                来自标准里程碑，停用/删除该标准里程碑时受此引用约束
                              </p>
                            ) : null}
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`上移第 ${index + 1} 个节点`}
                                disabled={index === 0}
                                onClick={() => moveNode(index, -1)}
                              >
                                上移
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`下移第 ${index + 1} 个节点`}
                                disabled={
                                  index === (data.nodes as unknown[]).length - 1
                                }
                                onClick={() => moveNode(index, 1)}
                              >
                                下移
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  change(
                                    'nodes',
                                    (data.nodes as unknown[]).filter(
                                      (_, i) => i !== index,
                                    ),
                                  )
                                }
                              >
                                移除节点
                              </Button>
                            </div>
                          </div>
                        ),
                      )}
                      <div className="flex flex-wrap items-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            change('nodes', [
                              ...(data.nodes as unknown[]),
                              {
                                name: '',
                                category: '',
                                duration: 1,
                                weight: 0,
                                required: true,
                                skippable: false,
                                responsibility: '内部',
                                deliverable: '',
                                acceptanceCriteria: '',
                                documentCategory: '',
                                sourceId: '',
                              },
                            ])
                          }
                        >
                          添加节点
                        </Button>
                        <label className="text-sm" htmlFor="standard-node-pick">
                          从标准里程碑添加{' '}
                          <select
                            id="standard-node-pick"
                            className="h-10 rounded border bg-white px-2"
                            value=""
                            onChange={(e) => {
                              const node = standardNodes.data?.items.find(
                                (n) => n.id === e.target.value,
                              );
                              if (!node) return;
                              change('nodes', [
                                ...(data.nodes as unknown[]),
                                {
                                  name: scalar(node.data.name),
                                  category: scalar(node.data.group),
                                  duration: Number(node.data.duration) || 1,
                                  weight: 0,
                                  required: true,
                                  skippable: Boolean(node.data.skippable),
                                  responsibility: scalar(
                                    node.data.responsibility ?? '内部',
                                  ),
                                  deliverable: scalar(node.data.deliverable),
                                  acceptanceCriteria: scalar(
                                    node.data.acceptanceCriteria,
                                  ),
                                  documentCategory: '',
                                  sourceId: node.id,
                                },
                              ]);
                            }}
                          >
                            <option value="">请选择</option>
                            {standardNodes.data?.items.map((n) => (
                              <option key={n.id} value={n.id}>
                                {scalar(node_label(n))}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  ) : field.type === 'array' ? (
                    <select
                      id={`edit-${key}`}
                      multiple
                      className="min-h-24 w-full rounded border p-2"
                      value={data[key] as string[]}
                      onChange={(e) =>
                        change(
                          key,
                          Array.from(e.target.selectedOptions).map(
                            (o) => o.value,
                          ),
                        )
                      }
                    >
                      {users.data?.items.map((o) => (
                        <option value={o.id} key={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : options || field.enum ? (
                    <select
                      id={`edit-${key}`}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-2xs"
                      value={scalar(data[key])}
                      onChange={(e) => change(key, e.target.value)}
                    >
                      {!field.enum && <option value="">请选择</option>}
                      {(
                        options ?? field.enum!.map((v) => ({ id: v, name: v }))
                      ).map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'boolean' ? (
                    <input
                      id={`edit-${key}`}
                      type="checkbox"
                      checked={Boolean(data[key])}
                      onChange={(e) => change(key, e.target.checked)}
                    />
                  ) : [
                      'note',
                      'goalScope',
                      'deliverable',
                      'acceptanceCriteria',
                      'actualValue',
                      'evidence',
                      'sourceNote',
                      'blockerReason',
                      'standard',
                    ].includes(key) ? (
                    <Textarea
                      id={`edit-${key}`}
                      value={scalar(data[key])}
                      onChange={(e) => change(key, e.target.value)}
                    />
                  ) : (
                    <>
                      <Input
                        id={`edit-${key}`}
                        list={
                          key === 'businessType' ||
                          (datalistFor[key] &&
                            (key !== 'category' || kind === 'documents'))
                            ? `list-${key}`
                            : undefined
                        }
                        type={
                          field.format === 'date' ||
                          field.anyOf?.some((f) => f.format === 'date')
                            ? 'date'
                            : field.type === 'number' ||
                                field.type === 'integer'
                              ? 'number'
                              : 'text'
                        }
                        step="any"
                        value={scalar(data[key])}
                        onChange={(e) =>
                          change(
                            key,
                            field.type === 'number' || field.type === 'integer'
                              ? Number(e.target.value)
                              : e.target.value,
                          )
                        }
                      />
                      {key === 'businessType' && (
                        <datalist id="list-businessType">
                          {catalog.data?.businessTypes.map((t) => (
                            <option key={t.name} value={t.name}>
                              {t.code ? `${t.code} · ${t.name}` : t.name}
                            </option>
                          ))}
                        </datalist>
                      )}
                      {datalistFor[key] &&
                        (key !== 'category' || kind === 'documents') && (
                          <datalist id={`list-${key}`}>
                            {catalog.data?.options[datalistFor[key]]?.map(
                              (v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ),
                            )}
                          </datalist>
                        )}
                    </>
                  )}
                  {fields[key] && (
                    <p role="alert" className="text-sm text-red-700">
                      {fields[key].join('；')}
                    </p>
                  )}
                </div>
              );
            })}
        </fieldset>
        {entity && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700" htmlFor="edit-reason">
              修改原因（写入修改记录；调整合同金额时必填）
            </label>
            <Input
              id="edit-reason"
              placeholder="请输入本次修改的业务原因（选填/调额必填）"
              className="bg-white rounded-lg h-9.5 text-xs"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}
        {mutation.error && (
          <p role="alert" className="text-red-700">
            {mutation.error.message}。输入已保留。
          </p>
        )}
        <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
          <Button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-xl h-9.5 px-5 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-xs"
          >
            {mutation.isPending ? '保存中…' : '保存'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-xl h-9.5 px-4 text-xs font-medium border-slate-200 hover:bg-slate-50"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            取消
          </Button>
        </div>
      </form>
    </section>
  );
}
