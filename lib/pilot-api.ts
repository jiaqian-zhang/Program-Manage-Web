import { QueryClient } from '@tanstack/react-query';
export class ApiError extends Error {
  status: number;
  fields: Record<string, string[]>;
  constructor(
    status: number,
    message: string,
    fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: true,
      refetchInterval: 15000,
      staleTime: 5000,
    },
    mutations: { retry: false },
  },
});
let csrf = '';
export function setCsrf(value: string) {
  csrf = value;
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  if (options.method && options.method !== 'GET')
    headers.set('X-CSRF-Token', csrf);
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...options,
      headers,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, '网络连接失败，输入已保留，请重试');
  }
  const data = await response
    .json()
    .catch(() => ({ message: '服务返回异常，请重试' }));
  if (!response.ok) {
    // A failed sign-in attempt is not a lost session; leave cached queries alone.
    if (response.status === 401 && path !== '/auth/login') {
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== 'session',
      });
    }
    if (
      (response.status === 401 || response.status === 403) &&
      path !== '/auth/session' &&
      path !== '/auth/login'
    ) {
      void queryClient.invalidateQueries({ queryKey: ['session'] });
    }
    throw new ApiError(
      response.status,
      data.message ?? '操作失败',
      data.fieldErrors,
    );
  }
  return data;
}
