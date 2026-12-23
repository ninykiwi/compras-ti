import { eq, getTableColumns, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { budgetEntries, costCenters } from '@/db/schema';

const { type, amountCents } = budgetEntries;
const reservedCents = sql<number>`coalesce(sum(case ${type} when 'RESERVE' then ${amountCents} else -${amountCents} end), 0)`;
const spentCents = sql<number>`coalesce(sum(case ${type} when 'SPEND' then ${amountCents} end), 0)`;

// Única definição do saldo. Recebe a conexão para também ser lida dentro de uma transação.
export function selectBalances(conn: Pick<typeof db, 'select'>) {
  return conn
    .select({
      ...getTableColumns(costCenters),
      reservedCents,
      spentCents,
      availableCents: sql<number>`${costCenters.budgetCents} - ${reservedCents} - ${spentCents}`,
    })
    .from(costCenters)
    .leftJoin(budgetEntries, eq(budgetEntries.costCenterId, costCenters.id))
    .groupBy(costCenters.id);
}

export function listCostCenters() {
  return selectBalances(db).orderBy(costCenters.name).all();
}
