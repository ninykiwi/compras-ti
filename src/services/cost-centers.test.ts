import { expect, it, vi } from 'vitest';
import { db } from '@/db/client';
import { budgetEntries, costCenters, purchaseRequests } from '@/db/schema';
import { listCostCenters } from './cost-centers';

it('calcula o saldo de todos os centros de custo em uma única consulta', () => {
  const addCenter = (name: string) =>
    db.insert(costCenters).values({ name, budgetCents: 100_000 }).returning().get().id;
  const addEntries = (costCenterId: string, amountCents: number, types: ('RESERVE' | 'RELEASE' | 'SPEND')[]) => {
    const request = db
      .insert(purchaseRequests)
      .values({ costCenterId, requesterName: 'Ana', title: 'Notebook', totalCents: amountCents })
      .returning()
      .get();
    for (const type of types) {
      db.insert(budgetEntries)
        .values({ costCenterId, requestId: request.id, type, amountCents, createdBy: 'Bia' })
        .run();
    }
  };
  const ti = addCenter('TI');
  const infra = addCenter('Infra');
  addCenter('Vazio');
  addEntries(ti, 30_000, ['RESERVE']);
  addEntries(ti, 20_000, ['RESERVE', 'RELEASE']);
  addEntries(ti, 10_000, ['RESERVE', 'SPEND']);
  addEntries(infra, 5_000, ['RESERVE']);

  const prepare = vi.spyOn(db.$client, 'prepare');
  const centers = listCostCenters();
  expect(prepare).toHaveBeenCalledTimes(1);
  prepare.mockRestore();

  expect(centers).toEqual([
    expect.objectContaining({ name: 'Infra', budgetCents: 100_000, reservedCents: 5_000, spentCents: 0, availableCents: 95_000 }),
    expect.objectContaining({ name: 'TI', budgetCents: 100_000, reservedCents: 30_000, spentCents: 10_000, availableCents: 60_000 }),
    expect.objectContaining({ name: 'Vazio', budgetCents: 100_000, reservedCents: 0, spentCents: 0, availableCents: 100_000 }),
  ]);
  for (const c of centers) expect(c.availableCents, c.name).toBe(c.budgetCents - c.reservedCents - c.spentCents);
});
