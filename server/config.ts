import { z } from 'zod';
export function configuration(env: NodeJS.ProcessEnv = process.env) {
  const parsed = z
    .object({
      DATABASE_URL: z.string().min(1),
      APP_ORIGIN: z.url(),
      PORT: z.coerce.number().default(3001),
      FEISHU_APP_ID: z.string().default(''),
      FEISHU_APP_SECRET: z.string().default(''),
      FEISHU_TENANT_KEY: z.string().default(''),
      LOCAL_LOGIN_ENABLED: z.enum(['true', 'false', '']).default(''),
      FILE_ROOT: z.string().default('./work/files'),
      FILE_QUOTA_BYTES: z.coerce
        .number()
        .positive()
        .default(100 * 1024 ** 3),
      MIN_FREE_DISK_RATIO: z.coerce.number().min(0.01).max(0.9).default(0.2),
      CLAMAV_HOST: z.string().default('127.0.0.1'),
      CLAMAV_PORT: z.coerce.number().default(3310),
      NODE_ENV: z
        .enum(['development', 'test', 'production'])
        .default('development'),
    })
    .parse(env);
  if (
    parsed.NODE_ENV === 'production' &&
    !parsed.APP_ORIGIN.startsWith('https://')
  )
    throw Error('生产环境必须使用 HTTPS');
  if (new URL(parsed.APP_ORIGIN).origin !== parsed.APP_ORIGIN)
    throw Error('APP_ORIGIN 必须是无路径的 origin');
  return parsed;
}
export type Config = ReturnType<typeof configuration>;
