import { z } from 'zod';
import { transaction, audit, type DB } from './db.ts';
import type { Config } from './config.ts';
const providerState = z.object({
  is_frozen: z.boolean().optional(),
  is_resigned: z.boolean().optional(),
  is_exited: z.boolean().optional(),
  is_activated: z.boolean().optional(),
});
const eventSchema = z.object({
  event_id: z.string().min(1),
  create_time: z.coerce.number().int().nonnegative(),
  tenant_key: z.string(),
  app_id: z.string(),
  event_type: z.enum(['contact.user.deleted_v3', 'contact.user.updated_v3']),
  object: z.object({
    open_id: z.string().min(1),
    status: providerState.optional(),
  }),
});
export function statusFrom(value: unknown) {
  const s = providerState.parse(value);
  if (s.is_resigned || s.is_exited) return 'deleted';
  if (s.is_frozen || s.is_activated === false) return 'frozen';
  if (
    s.is_frozen === false &&
    s.is_resigned === false &&
    s.is_activated === true
  )
    return 'active';
  throw Error('飞书人员状态字段不完整');
}
export async function enqueueIdentityEvent(
  pool: DB,
  cfg: Config,
  input: unknown,
) {
  const event = eventSchema.parse(input);
  if (
    event.tenant_key !== cfg.FEISHU_TENANT_KEY ||
    event.app_id !== cfg.FEISHU_APP_ID
  )
    throw Error('事件身份与配置不一致');
  // Persist only the fields needed for revocation, not full directory PII or verification tokens.
  await pool.query(
    'INSERT INTO identity_events(id,payload) VALUES($1,$2) ON CONFLICT(id) DO NOTHING',
    [event.event_id, JSON.stringify(event)],
  );
}
export async function processIdentityEvent(pool: DB) {
  return transaction(pool, async (c) => {
    const r = await c.query(
      "SELECT * FROM identity_events WHERE state='pending' ORDER BY received_at FOR UPDATE SKIP LOCKED LIMIT 1",
    );
    if (!r.rowCount) return false;
    const e = eventSchema.parse(r.rows[0].payload);
    const p = (
      await c.query(
        'SELECT * FROM people WHERE tenant_key=$1 AND app_id=$2 AND open_id=$3 FOR UPDATE',
        [e.tenant_key, e.app_id, e.object.open_id],
      )
    ).rows[0];
    if (p && Number(p.provider_event_at) <= e.create_time) {
      let next: string | undefined;
      if (e.event_type === 'contact.user.deleted_v3') next = 'deleted';
      else if (e.object.status) {
        try {
          next = statusFrom(e.object.status);
        } catch {
          await c.query(
            "UPDATE people SET provider_error='事件未包含完整人员状态，请复核' WHERE id=$1",
            [p.id],
          );
        }
      }
      // At identical provider timestamps a restrictive event wins over activation.
      if (
        next &&
        !(
          next === 'active' &&
          Number(p.provider_event_at) === e.create_time &&
          p.provider_status !== 'active'
        )
      ) {
        await c.query(
          'UPDATE people SET provider_status=$1,provider_event_at=$2,provider_checked_at=now(),provider_error=NULL,version=version+1 WHERE id=$3',
          [next, e.create_time, p.id],
        );
        if (next !== 'active')
          await c.query('DELETE FROM sessions WHERE person_id=$1', [p.id]);
        await audit(
          c,
          null,
          'provider_status',
          p.id,
          null,
          { status: p.provider_status },
          { status: next, eventId: e.event_id },
        );
      }
    }
    await c.query(
      "UPDATE identity_events SET state='processed',processed_at=now(),attempts=attempts+1 WHERE id=$1",
      [e.event_id],
    );
    return true;
  });
}
export async function reconcilePeople(pool: DB, cfg: Config) {
  const response = await fetch(
    'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: cfg.FEISHU_APP_ID,
        app_secret: cfg.FEISHU_APP_SECRET,
      }),
      signal: AbortSignal.timeout(10000),
    },
  );
  const token = z
    .object({ code: z.literal(0), tenant_access_token: z.string().min(1) })
    .parse(await response.json());
  const people = (
    await pool.query(
      "SELECT id,open_id,version FROM people WHERE approval_status='approved' AND tenant_key=$1 AND app_id=$2",
      [cfg.FEISHU_TENANT_KEY, cfg.FEISHU_APP_ID],
    )
  ).rows;
  let failures = 0;
  for (const person of people) {
    try {
      const r = await fetch(
        `https://open.feishu.cn/open-apis/contact/v3/users/${encodeURIComponent(person.open_id)}?user_id_type=open_id`,
        {
          headers: { Authorization: `Bearer ${token.tenant_access_token}` },
          signal: AbortSignal.timeout(10000),
        },
      );
      const info = z
        .object({
          code: z.literal(0),
          data: z.object({ user: z.object({ status: providerState }) }),
        })
        .parse(await r.json());
      const state = statusFrom(info.data.user.status);
      await transaction(pool, async (c) => {
        const updated = await c.query(
          'UPDATE people SET provider_status=$1,provider_checked_at=now(),provider_error=NULL,version=version+1 WHERE id=$2 AND version=$3 RETURNING id',
          [state, person.id, person.version],
        );
        if (updated.rowCount) {
          if (state !== 'active')
            await c.query('DELETE FROM sessions WHERE person_id=$1', [
              person.id,
            ]);
          await audit(c, null, 'provider_reconcile', person.id, null, null, {
            status: state,
          });
        }
      });
    } catch {
      failures++;
      await pool.query(
        "UPDATE people SET provider_error='状态复核失败：请检查权限、数据范围或服务可用性' WHERE id=$1",
        [person.id],
      );
    }
  }
  if (failures) throw Error(`人员状态复核失败：${failures} 个账号`);
}
