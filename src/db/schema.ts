import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const costCenters = sqliteTable('cost_centers', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull().unique(),
  budgetCents: integer('budget_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});