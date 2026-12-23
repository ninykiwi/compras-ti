import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const costCenters = sqliteTable(
  'cost_centers',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    name: text('name').notNull().unique(),
    budgetCents: integer('budget_cents').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [check('cost_centers_budget_cents_check', sql`${t.budgetCents} >= 0`)],
);

// Faixas de valor que definem quem aprova. maxCents nulo = sem limite.
export const approvalRules = sqliteTable(
  'approval_rules',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    minCents: integer('min_cents').notNull().unique(),
    maxCents: integer('max_cents'),
    requiredRole: text('required_role', { enum: ['MANAGER', 'DIRECTOR'] }).notNull(),
  },
  (t) => [
    check('approval_rules_min_cents_check', sql`${t.minCents} >= 0`),
    check('approval_rules_max_cents_check', sql`${t.maxCents} IS NULL OR ${t.maxCents} >= ${t.minCents}`),
    check('approval_rules_required_role_check', sql`${t.requiredRole} IN ('MANAGER', 'DIRECTOR')`),
  ],
);

export const purchaseRequests = sqliteTable(
  'purchase_requests',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    costCenterId: text('cost_center_id')
      .notNull()
      .references(() => costCenters.id),
    requesterName: text('requester_name').notNull(),
    title: text('title').notNull(),
    status: text('status', {
      enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'],
    })
      .notNull()
      .default('DRAFT'),
    totalCents: integer('total_cents').notNull(),
    // Copiado de approval_rules no envio para aprovação.
    requiredRole: text('required_role', { enum: ['MANAGER', 'DIRECTOR'] }),
    submittedAt: integer('submitted_at', { mode: 'timestamp_ms' }),
    decidedBy: text('decided_by'),
    decidedAt: integer('decided_at', { mode: 'timestamp_ms' }),
    rejectionReason: text('rejection_reason'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index('purchase_requests_status_cost_center_idx').on(t.status, t.costCenterId),
    check(
      'purchase_requests_status_check',
      sql`${t.status} IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED')`,
    ),
    check('purchase_requests_total_cents_check', sql`${t.totalCents} > 0`),
    // Com valor nulo o IN resulta em NULL, e o CHECK aceita.
    check('purchase_requests_required_role_check', sql`${t.requiredRole} IN ('MANAGER', 'DIRECTOR')`),
  ],
);

export const requestItems = sqliteTable(
  'request_items',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    requestId: text('request_id')
      .notNull()
      .references(() => purchaseRequests.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
  },
  (t) => [
    index('request_items_request_id_idx').on(t.requestId),
    check('request_items_quantity_check', sql`${t.quantity} > 0`),
    check('request_items_unit_price_cents_check', sql`${t.unitPriceCents} > 0`),
  ],
);

// Somente inserção. O saldo é sempre calculado daqui, nunca armazenado:
// reservado = RESERVE - RELEASE - SPEND; gasto = SPEND; disponível = budget_cents - reservado - gasto.
export const budgetEntries = sqliteTable(
  'budget_entries',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    costCenterId: text('cost_center_id')
      .notNull()
      .references(() => costCenters.id),
    requestId: text('request_id')
      .notNull()
      .references(() => purchaseRequests.id),
    type: text('type', { enum: ['RESERVE', 'RELEASE', 'SPEND'] }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index('budget_entries_cost_center_id_idx').on(t.costCenterId),
    uniqueIndex('budget_entries_request_type_unique').on(t.requestId, t.type),
    // Uma reserva termina de um jeito só: liberada OU gasta.
    uniqueIndex('budget_entries_request_settlement_unique')
      .on(t.requestId)
      .where(sql`${t.type} IN ('RELEASE', 'SPEND')`),
    check('budget_entries_type_check', sql`${t.type} IN ('RESERVE', 'RELEASE', 'SPEND')`),
    check('budget_entries_amount_cents_check', sql`${t.amountCents} > 0`),
  ],
);

// Histórico somente de inserção: um evento por transição, gravado na mesma transação dela.
export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    requestId: text('request_id')
      .notNull()
      .references(() => purchaseRequests.id, { onDelete: 'cascade' }),
    type: text('type', {
      enum: ['CREATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'],
    }).notNull(),
    actor: text('actor').notNull(),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [
    index('audit_events_request_id_idx').on(t.requestId),
    check(
      'audit_events_type_check',
      sql`${t.type} IN ('CREATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED')`,
    ),
  ],
);
