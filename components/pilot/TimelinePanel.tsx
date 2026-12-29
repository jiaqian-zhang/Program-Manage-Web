import { MovableModule } from '../movable-module';
import { lazy, Suspense, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api, queryClient } from '../../lib/pilot-api';
import { scalar } from '../../lib/pilot-value';
import {
  projectSchema,
  milestoneSchema,
  taskSchema,
  type Entity,
  type Kind,
} from '../../shared/pilot';
import type {
  Project,
  Task,
  Milestone,
  ProjectWorkspace,
} from '../../app/page';
import { EntityEditor, type FieldSchema } from './EntityEditor';
import { Button } from '../ui/button';

// The API stores server-derived fields (template snapshot, completion and review
// stamps, transfer origin). The shared schemas are strict because they validate
// input, so strip those keys before parsing records we received back.
const serverManagedKeys = [
  'templateSnapshot',
  'actualCompletedAt',
  'checkedBy',
  'checkedAt',
  'reviewedBy',
  'reviewedAt',
  'sourceDocumentId',
  'sourceProjectId',
  'snapshotVersion',
  'transferredAt',
] as const;
function clientFields(data: Record<string, unknown>) {
  const copy = { ...data };
  for (const key of serverManagedKeys) delete copy[key];
  return copy;
}
const Gantt = lazy(() =>
  import('../../app/page').then((m) => ({ default: m.SingleProjectGantt })),
);
export function TimelinePanel({
  project,
  schemas,
  canManage,
  canFinance,
}: {
  project: Entity;
  schemas: Record<Kind, FieldSchema>;
  canManage: boolean;
  canFinance: boolean;
}) {
  const [cursor, setCursor] = useState(''),
    [editor, setEditor] = useState<{
      kind: 'tasks' | 'milestones';
      entity: Entity | null;
    } | null>(null);
  const [deleting, setDeleting] = useState<Entity | null>(null);
  const remove = useMutation({
    mutationFn: () =>
      api(`/records/${deleting!.kind}/${deleting!.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ version: deleting!.version }),
      }),
    onSuccess: async () => {
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
  const q = useQuery({
    queryKey: ['timeline', project.id, cursor],
    queryFn: async () => {
      const [milestones, tasks, people] = await Promise.all([
        api<{ items: Entity[]; nextCursor: string | null }>(
          `/records/milestones?projectId=${project.id}&limit=200`,
        ),
        api<{ items: Entity[]; nextCursor: string | null }>(
          `/records/tasks?projectId=${project.id}&limit=200&cursor=${cursor}`,
        ),
        api<{ items: { id: string; name: string }[] }>('/people/options'),
      ]);
      return {
        milestones,
        tasks,
        names: new Map(people.items.map((p) => [p.id, p.name])),
      };
    },
  });
  if (q.isPending) return <output>正在加载甘特图…</output>;
  if (q.error) return <p role="alert">{q.error.message}</p>;
  const p = projectSchema.parse(clientFields(project.data)),
    source = q.data!;
  const model: Project = {
    id: project.id,
    ...p,
    type: p.businessType,
    manager: source.names.get(p.managerId) ?? '未分配',
    next: '',
    blocked: 0,
    overdue: 0,
    contractAmount: Number(p.contractAmount),
  };
  const milestones: Milestone[] = source.milestones.items.map((e) => {
    const m = milestoneSchema.parse(clientFields(e.data));
    return {
      ...m,
      id: e.id,
      owner: source.names.get(m.ownerId) ?? '未分配',
      approver: source.names.get(m.approverId) ?? '未分配',
      dependency: source.milestones.items.find((v) => v.id === m.dependencyId)
        ?.data.name as string | undefined,
    };
  });
  const tasks: Task[] = source.tasks.items.map((e) => {
    const t = taskSchema.parse(clientFields(e.data));
    return {
      ...t,
      id: e.id,
      project: model.name,
      projectId: project.id,
      milestone: scalar(
        source.milestones.items.find((m) => m.id === t.milestoneId)?.data.name,
      ),
      owner: source.names.get(t.ownerId) ?? '未分配',
      end: t.due,
      collaborators: t.collaboratorIds.map(
        (id) => source.names.get(id) ?? '未分配',
      ),
    };
  });
  const workspace: ProjectWorkspace = {
    currentMilestone: '',
    nextReview: '',
    progressNote: '',
    blocker: {
      title: '',
      description: '',
      duration: '',
      responsibility: '',
      critical: false,
    },
    milestones,
    dependencies: [],
    acceptances: [],
  };
  const weight = milestones.reduce((total, m) => total + m.weight, 0);
  return (
    <MovableModule layoutId="timeline" moduleTitle="项目甘特与交付路线" className="space-y-4">
      <h2 className="text-xl font-semibold">项目甘特与交付路线</h2>
      {weight !== 100 && (
        <p role="alert">里程碑权重合计 {weight}%，请调整至 100%。</p>
      )}
      {editor && (
        <EntityEditor
          key={editor.entity?.id ?? editor.kind}
          kind={editor.kind}
          entity={editor.entity}
          schema={schemas[editor.kind]}
          projectId={project.id}
          onClose={() => setEditor(null)}
          canFinance={canFinance}
        />
      )}
      <Suspense fallback={<output>正在加载时间线…</output>}>
        <Gantt
          project={model}
          workspace={workspace}
          tasks={tasks}
          today={new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Shanghai',
          }).format(new Date())}
          canManage={canManage}
          onAddMilestone={() => setEditor({ kind: 'milestones', entity: null })}
          onEditMilestone={(m) =>
            setEditor({
              kind: 'milestones',
              entity: source.milestones.items.find((e) => e.id === m.id)!,
            })
          }
          onDeleteMilestone={(m) =>
            setDeleting(source.milestones.items.find((e) => e.id === m.id)!)
          }
          onAddTask={() => setEditor({ kind: 'tasks', entity: null })}
          onEditTask={(t) =>
            setEditor({
              kind: 'tasks',
              entity: source.tasks.items.find((e) => e.id === t.id)!,
            })
          }
          onDeleteTask={(t) =>
            setDeleting(source.tasks.items.find((e) => e.id === t.id)!)
          }
        />
      </Suspense>
      {deleting && (
        <div
          role="alertdialog"
          aria-label="确认删除"
          className="space-y-3 rounded border p-4"
        >
          <p>
            确认删除此{deleting.kind === 'tasks' ? '任务' : '里程碑及其任务'}
            ？资料将按关联规则上移，历史记录保留。
          </p>
          <Button disabled={remove.isPending} onClick={() => remove.mutate()}>
            确认删除
          </Button>{' '}
          <Button variant="outline" onClick={() => setDeleting(null)}>
            取消
          </Button>
          {remove.error && <p role="alert">{remove.error.message}</p>}
        </div>
      )}
      {source.tasks.nextCursor && (
        <Button
          variant="outline"
          onClick={() => setCursor(source.tasks.nextCursor!)}
        >
          下一批任务（每批 200 条）
        </Button>
      )}
      {cursor && (
        <Button variant="outline" onClick={() => setCursor('')}>
          返回首批任务
        </Button>
      )}
    </MovableModule>
  );
}
