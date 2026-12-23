import { expect, it, vi } from 'vitest';
import { db } from './client';
import { costCenters, purchaseRequests } from './schema';

it('o seed se recusa a apagar solicitações existentes', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  await import('./seed');
  const center = db.select().from(costCenters).all()[0];
  db.insert(purchaseRequests)
    .values({ costCenterId: center.id, requesterName: 'Ana', title: 'Notebook', totalCents: 1_000 })
    .run();

  vi.resetModules(); // o seed roda ao ser importado
  await expect(import('./seed')).rejects.toThrow('--force');
  expect(db.select().from(purchaseRequests).all()).toHaveLength(1);
  expect(db.select().from(costCenters).all()).toHaveLength(3);
});
