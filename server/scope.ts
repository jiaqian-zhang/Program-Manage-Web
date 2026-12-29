import type { ProjectFilters } from '../shared/pilot.ts';
export function projectFilters(
  q: ProjectFilters,
  params: unknown[],
  alias = 'r',
) {
  const clauses: string[] = [];
  for (const [field, value] of [
    ['nature', q.nature],
    ['businessType', q.businessType],
    ['managerId', q.ownerId],
    ['health', q.health],
  ])
    if (value) {
      params.push(value);
      clauses.push(`${alias}.data->>'${field}'=$${params.length}`);
    }
  if (q.statuses) {
    params.push(q.statuses.split(','));
    clauses.push(`${alias}.data->>'status'=ANY($${params.length}::text[])`);
  }
  return clauses.length ? ` AND ${clauses.join(' AND ')}` : '';
}
