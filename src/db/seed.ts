import { db } from './client';
import { approvalRules, budgetEntries, costCenters, purchaseRequests, requestItems } from './schema';

// Recria os dados iniciais do zero: apaga tudo, filhos antes dos pais (foreign keys).
db.transaction(
  (tx) => {
    tx.delete(budgetEntries).run();
    tx.delete(requestItems).run();
    tx.delete(purchaseRequests).run();
    tx.delete(approvalRules).run();
    tx.delete(costCenters).run();

    tx.insert(costCenters)
      .values([
        { name: 'Suporte de TI', budgetCents: 5_000_000 },
        { name: 'Infraestrutura', budgetCents: 12_000_000 },
        { name: 'Desenvolvimento', budgetCents: 8_000_000 },
      ])
      .run();

    tx.insert(approvalRules)
      .values([
        { minCents: 0, maxCents: 200_000, requiredRole: 'MANAGER' },
        { minCents: 200_001, maxCents: null, requiredRole: 'DIRECTOR' },
      ])
      .run();
  },
  { behavior: 'immediate' },
);

console.log('seed ok');
