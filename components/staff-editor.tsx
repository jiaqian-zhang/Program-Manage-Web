import { useState } from 'react';
import type { RoleTemplate, StaffMember } from '@/lib/access';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

export function StaffEditor({
  staff,
  roles,
  onSave,
}: {
  staff: StaffMember[];
  roles: RoleTemplate[];
  onSave: (person: StaffMember, reason: string) => string | undefined;
}) {
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState<StaffMember | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  function open(person?: StaffMember) {
    setDraft(
      person
        ? { ...person }
        : {
            id: `USR-${crypto.randomUUID()}`,
            name: '',
            department: '',
            title: '',
            email: '',
            feishuId: '',
            optionalWecomLogin: false,
            role: 'executor',
            status: '在职',
            lastSync: '本地创建',
          },
    );
    setReason('');
    setError('');
  }
  return (
    <section className="panel-card mb-5 flex flex-wrap items-center gap-3 p-4">
      <Button onClick={() => open()}>新增人员</Button>
      <label>
        选择人员{' '}
        <select
          aria-label="编辑人员"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">请选择</option>
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name} · {person.status}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="outline"
        disabled={!selected}
        onClick={() => open(staff.find((person) => person.id === selected))}
      >
        编辑人员资料
      </Button>
      <Dialog
        open={!!draft}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {staff.some((person) => person.id === draft?.id)
                ? '编辑人员'
                : '新增人员'}
            </DialogTitle>
            <DialogDescription>
              本地人员目录。所有变更写入权限审计；停用后立即失去访问权限。
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const failure = onSave(draft, reason);
                if (failure) setError(failure);
                else setDraft(null);
              }}
              className="space-y-4"
            >
              {(
                [
                  'name',
                  'department',
                  'title',
                  'email',
                  'feishuId',
                  'wecomId',
                ] as const
              ).map((key, index) => (
                <label
                  key={key}
                  htmlFor={`staff-${key}`}
                  className="block text-sm"
                >
                  {
                    [
                      '姓名',
                      '部门',
                      '岗位',
                      '邮箱',
                      '飞书ID（选填）',
                      '企微ID（选填）',
                    ][index]
                  }
                  <Input
                    id={`staff-${key}`}
                    required={!['feishuId', 'wecomId'].includes(key)}
                    value={draft[key] ?? ''}
                    type={key === 'email' ? 'email' : 'text'}
                    onChange={(event) =>
                      setDraft({ ...draft, [key]: event.target.value })
                    }
                  />
                </label>
              ))}
              <label className="block text-sm">
                系统角色{' '}
                <select
                  aria-label="人员系统角色"
                  value={draft.role}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      role: event.target.value as StaffMember['role'],
                    })
                  }
                >
                  {roles.map((role) => (
                    <option key={role.key} value={role.key}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                人员状态{' '}
                <select
                  aria-label="人员状态"
                  value={draft.status}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      status: event.target.value as StaffMember['status'],
                    })
                  }
                >
                  <option>在职</option>
                  <option>已停用</option>
                </select>
              </label>
              <label htmlFor="staff-reason" className="block text-sm">
                变更原因
                <Input
                  id="staff-reason"
                  required
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDraft(null)}
                >
                  取消
                </Button>
                <Button type="submit">保存人员</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
