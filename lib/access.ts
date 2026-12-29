export type BuiltInSystemRoleKey =
  | 'super_admin'
  | 'pmo'
  | 'project_owner'
  | 'executor'
  | 'management'
  | 'readonly';

export type SystemRoleKey = BuiltInSystemRoleKey | `custom_${string}`;

export type StaffStatus = '在职' | '已停用';

export type PermissionKey =
  | 'view_all_projects'
  | 'create_project'
  | 'edit_project'
  | 'assign_members'
  | 'view_resources'
  | 'manage_automation'
  | 'view_project_finance'
  | 'manage_receivable_plan'
  | 'record_payment'
  | 'reverse_payment'
  | 'view_project_config'
  | 'manage_project_config'
  | 'manage_accounts';

export type ProjectAccessRole = '项目负责人' | '执行人' | '只读成员';

export type StaffMember = {
  id: string;
  name: string;
  department: string;
  title: string;
  email: string;
  feishuId: string;
  wecomId?: string;
  optionalWecomLogin: boolean;
  role: SystemRoleKey;
  status: StaffStatus;
  lastSync: string;
};

export type RoleTemplate = {
  key: SystemRoleKey;
  label: string;
  description: string;
  scope: string;
  permissions: PermissionKey[];
  locked?: boolean;
};

export type ProjectAccess = {
  projectId: string;
  personId: string;
  role: ProjectAccessRole;
};

export type UserPermissionOverride = {
  personId: string;
  grants: PermissionKey[];
  revokes: PermissionKey[];
  updatedBy: string;
  updatedAt: string;
};

export function expandPermissionDependencies(permissions: PermissionKey[]) {
  const expanded = new Set(permissions);
  if (expanded.has('manage_project_config'))
    expanded.add('view_project_config');
  if (
    expanded.has('manage_receivable_plan') ||
    expanded.has('record_payment') ||
    expanded.has('reverse_payment')
  )
    expanded.add('view_project_finance');
  return [...expanded];
}

export function effectivePermissionsFor(
  person: StaffMember | undefined,
  roles: RoleTemplate[],
  overrides: UserPermissionOverride[],
) {
  if (!person || person.status !== '在职') return [] as PermissionKey[];
  const role = roles.find((item) => item.key === person.role);
  const override = overrides.find((item) => item.personId === person.id);
  const effective = new Set(
    expandPermissionDependencies([
      ...(role?.permissions ?? []),
      ...(override?.grants ?? []),
    ]),
  );
  (override?.revokes ?? []).forEach((permission) =>
    effective.delete(permission),
  );
  if (!effective.has('view_project_config'))
    effective.delete('manage_project_config');
  if (!effective.has('view_project_finance')) {
    effective.delete('manage_receivable_plan');
    effective.delete('record_payment');
    effective.delete('reverse_payment');
  }
  return [...effective];
}

export function canReadDocument(
  document: { projectId?: string; accessScope: string },
  person: StaffMember | undefined,
  permissions: PermissionKey[],
  access: ProjectAccess[],
) {
  if (!person || person.status !== '在职') return false;
  const global = permissions.includes('view_all_projects');
  const membership = access.find(
    (item) =>
      item.personId === person.id && item.projectId === document.projectId,
  );
  if (document.projectId ? !global && !membership : !global) return false;
  switch (document.accessScope) {
    case '项目成员':
      return true;
    case '项目负责人':
      return global || membership?.role === '项目负责人';
    case '管理层':
      return global;
    case '财务可见':
      return permissions.includes('view_project_finance');
    default:
      return false;
  }
}
