export const STATE_KEY = 'delivery-command-demo-v10';

/** Reject malformed collections before any React state is changed. Never repair
 * by writing bundled data over an unreadable user snapshot. Missing fields in
 * older versions are migrated by the existing adapter in Home. */
export function parseStoredState(raw: string): Record<string, unknown> {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('本地数据格式不是对象');
  const state = value as Record<string, unknown>;
  const fields: Record<string, string[]> = {
    automationRuns: ['id', 'time', 'kind', 'status', 'recipients', 'detail'],
    projects: [
      'id',
      'name',
      'client',
      'manager',
      'type',
      'start',
      'due',
      'status',
    ],
    tasks: [
      'id',
      'title',
      'project',
      'owner',
      'milestone',
      'start',
      'end',
      'status',
    ],
    staff: ['id', 'name', 'department', 'title', 'email', 'role', 'status'],
    roles: ['key', 'label', 'scope'],
    projectAccess: ['projectId', 'personId', 'role'],
    permissionOverrides: ['personId'],
    receivablePlans: [
      'id',
      'projectId',
      'name',
      'contractDueDate',
      'expectedDate',
    ],
    paymentRecords: ['id', 'projectId', 'receivableId', 'status', 'receivedAt'],
    projectDocuments: [
      'id',
      'title',
      'category',
      'status',
      'location',
      'version',
      'summary',
    ],
    qualityChecks: ['id', 'projectId', 'name', 'result'],
    projectTemplates: ['id', 'name', 'status'],
    standardNodes: ['id', 'name', 'category', 'status'],
    businessTypes: ['id', 'name', 'code', 'status'],
    fieldOptions: ['id', 'label', 'group', 'status'],
    changeLogs: ['id', 'time', 'before', 'after'],
    configAudits: ['id', 'time', 'action', 'before', 'after'],
    permissionAudits: ['id', 'time', 'action', 'before', 'after'],
  };
  for (const [key, required] of Object.entries(fields)) {
    if (state[key] === undefined) continue;
    if (!Array.isArray(state[key])) throw new Error(`${key} 不是列表`);
    for (const row of state[key]) {
      if (
        !row ||
        typeof row !== 'object' ||
        required.some((field) => typeof row[field] !== 'string')
      )
        throw new Error(`${key} 包含无效记录`);
      for (const field of [
        'contractAmount',
        'plannedAmount',
        'amount',
        'effort',
        'actual',
        'planned',
        'progress',
        'weight',
        'fileSize',
        'sort',
        'defaultDays',
        'attempt',
      ]) {
        if (
          field in row &&
          (typeof row[field] !== 'number' ||
            !Number.isFinite(row[field]) ||
            row[field] < 0)
        )
          throw new Error(`${key}.${field} 不是有效的非负数`);
      }
      for (const field of [
        'permissions',
        'grants',
        'revokes',
        'nodes',
        'businessTypeIds',
        'memberIds',
        'collaborators',
      ]) {
        if (field in row && !Array.isArray(row[field]))
          throw new Error(`${key}.${field} 不是列表`);
      }
      if (key === 'roles' && !Array.isArray(row.permissions))
        throw new Error('角色权限缺失');
      if (
        key === 'projectTemplates' &&
        (!Array.isArray(row.nodes) ||
          row.nodes.some(
            (node: unknown) =>
              !node || typeof node !== 'object' || !('nodeId' in node),
          ))
      )
        throw new Error('模板里程碑无效');
    }
  }
  if (state.milestonePlans !== undefined) {
    if (
      !state.milestonePlans ||
      typeof state.milestonePlans !== 'object' ||
      Array.isArray(state.milestonePlans)
    )
      throw new Error('里程碑数据无效');
    for (const milestones of Object.values(state.milestonePlans)) {
      if (
        !Array.isArray(milestones) ||
        milestones.some((item) => !item || typeof item.name !== 'string')
      )
        throw new Error('里程碑列表无效');
    }
  }
  return state;
}
