import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './client';
import { approvalRules, budgetEntries, costCenters, purchaseRequests, requestItems } from './schema';

let costCenterId: string;
let requestId: string;

const addRequest = (values: Partial<typeof purchaseRequests.$inferInsert> = {}) =>
  db
    .insert(purchaseRequests)
    .values({ costCenterId, requesterName: 'Ana', title: 'Notebook', totalCents: 1000, ...values })
    .returning()
    .get();

const addItem = (values: Partial<typeof requestItems.$inferInsert> = {}) =>
  db
    .insert(requestItems)
    .values({ requestId, description: 'Mouse', quantity: 1, unitPriceCents: 1000, ...values })
    .run();

const addEntry = (values: Partial<typeof budgetEntries.$inferInsert> = {}) =>
  db
    .insert(budgetEntries)
    .values({ costCenterId, requestId, type: 'RESERVE', amountCents: 1000, createdBy: 'Bia', ...values })
    .run();

beforeEach(() => {
  db.delete(budgetEntries).run();
  db.delete(purchaseRequests).run();
  db.delete(approvalRules).run();
  db.delete(costCenters).run();
  costCenterId = db.insert(costCenters).values({ name: 'TI', budgetCents: 0 }).returning().get().id;
  requestId = addRequest().id;
});

describe('cost_centers e approval_rules', () => {
  it('recusa orçamento negativo e nome repetido', () => {
    expect(() => db.insert(costCenters).values({ name: 'X', budgetCents: -1 }).run()).toThrow(/CHECK/);
    expect(() => db.insert(costCenters).values({ name: 'TI', budgetCents: 1 }).run()).toThrow(/UNIQUE/);
  });

  it('valida a faixa de valores e o papel', () => {
    const add = (values: typeof approvalRules.$inferInsert) => db.insert(approvalRules).values(values).run();
    add({ minCents: 0, maxCents: 200_000, requiredRole: 'MANAGER' });
    add({ minCents: 200_001, requiredRole: 'DIRECTOR' });
    expect(() => add({ minCents: 0, requiredRole: 'MANAGER' })).toThrow(/UNIQUE/);
    expect(() => add({ minCents: -1, requiredRole: 'MANAGER' })).toThrow(/CHECK/);
    expect(() => add({ minCents: 10, maxCents: 9, requiredRole: 'MANAGER' })).toThrow(/CHECK/);
    expect(() => add({ minCents: 10, requiredRole: 'REQUESTER' as 'MANAGER' })).toThrow(/CHECK/);
  });
});

describe('purchase_requests e request_items', () => {
  it('nasce como DRAFT e aceita só os status previstos', () => {
    expect(addRequest().status).toBe('DRAFT');
    for (const status of ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'] as const) {
      expect(addRequest({ status }).status).toBe(status);
    }
    expect(() => addRequest({ status: 'OTHER' as 'DRAFT' })).toThrow(/CHECK/);
  });

  it('recusa total zero, papel inválido e centro de custo inexistente', () => {
    expect(() => addRequest({ totalCents: 0 })).toThrow(/CHECK/);
    expect(() => addRequest({ requiredRole: 'REQUESTER' as 'MANAGER' })).toThrow(/CHECK/);
    expect(() => addRequest({ costCenterId: 'nope' })).toThrow(/FOREIGN KEY/);
  });

  it('valida os itens e os apaga junto com a solicitação', () => {
    addItem();
    expect(() => addItem({ quantity: 0 })).toThrow(/CHECK/);
    expect(() => addItem({ unitPriceCents: 0 })).toThrow(/CHECK/);
    expect(() => addItem({ requestId: 'nope' })).toThrow(/FOREIGN KEY/);
    db.delete(purchaseRequests).where(eq(purchaseRequests.id, requestId)).run();
    expect(db.select().from(requestItems).all()).toHaveLength(0);
  });
});

describe('budget_entries', () => {
  it('recusa valor zero, tipo inválido e referências inexistentes', () => {
    expect(() => addEntry({ amountCents: 0 })).toThrow(/CHECK/);
    expect(() => addEntry({ type: 'OTHER' as 'RESERVE' })).toThrow(/CHECK/);
    expect(() => addEntry({ costCenterId: 'nope' })).toThrow(/FOREIGN KEY/);
    expect(() => addEntry({ requestId: 'nope' })).toThrow(/FOREIGN KEY/);
  });

  it('recusa a segunda reserva da mesma solicitação', () => {
    addEntry();
    expect(() => addEntry()).toThrow(/UNIQUE/);
  });

  it.each([
    ['RELEASE', 'SPEND'],
    ['SPEND', 'RELEASE'],
  ] as const)('depois de %s, recusa %s na mesma solicitação', (first, second) => {
    addEntry();
    addEntry({ type: first });
    expect(() => addEntry({ type: second })).toThrow(/UNIQUE/);
    // Outra solicitação não é afetada.
    addEntry({ type: second, requestId: addRequest().id });
  });

  it('impede apagar uma solicitação que tem lançamentos', () => {
    addEntry();
    expect(() => db.delete(purchaseRequests).where(eq(purchaseRequests.id, requestId)).run()).toThrow(/FOREIGN KEY/);
  });
});
