import {
  pgTable,
  text,
  jsonb,
  integer,
  timestamp,
  numeric,
} from 'drizzle-orm/pg-core';
export const records = pgTable('records', {
  id: text().primaryKey(),
  kind: text().notNull(),
  projectId: text('project_id'),
  data: jsonb().notNull(),
  version: integer().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  amount: numeric({ precision: 18, scale: 2 }),
});
// Migrations are explicit reviewed SQL. This mapping is read-only: do not run schema push.
