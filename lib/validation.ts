/** Calendar dates are business dates, independent of the browser's timezone. */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

export function validDateRange(start: string, end: string): boolean {
  return isValidDate(start) && isValidDate(end) && start <= end;
}

export function isSafeWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function isGithubUrl(value: string): boolean {
  if (!isSafeWebUrl(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    url.hostname === 'github.com' &&
    url.pathname.split('/').filter(Boolean).length >= 2
  );
}

/** Allocate from the greatest used suffix, not the number of remaining records. */
export function nextSequenceId(
  prefix: string,
  ids: string[],
  width = 3,
): string {
  const max = ids.reduce((value, id) => {
    if (!id.startsWith(`${prefix}-`)) return value;
    const suffix = id.slice(prefix.length + 1);
    return /^\d+$/.test(suffix) ? Math.max(value, Number(suffix)) : value;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(width, '0')}`;
}
