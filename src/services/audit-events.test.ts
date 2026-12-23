import { eq, sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '@/db/client';
import { approvalRules, auditEvents, budgetEntries, costCenters, purchaseRequests } from '@/db/schema';
import {
  approveRequest,
  cancelRequest,
  createRequest,
  purchaseRequest,
  rejectRequest,
  submitRequest,
  type CurrentUser,
} from './requests';

const ana: CurrentUser = { name: 'Ana', role: 'REQUESTER' };
const bia: CurrentUser = { name: 'Bia', role: 'MANAGER' };
let costCenterId: string;

beforeAll(() => {
  costCenterId = db.insert(costCenters).values({ name: 'TI', budgetCents: 100_000 }).returning().get().id;
  db.insert(approvalRules).values({ minCents: 0, requiredRole: 'MANAGER' }).run();
});

const create = () =>
  createRequest(ana, { costCenterId, title: 'Mouse', items: [{ description: 'Mouse', quantity: 1, unitPriceCents: 1_000 }] }).id;

const eventsOf = (id: string) =>
  db
    .select({ type: auditEvents.type, actor: auditEvents.actor, payload: auditEvents.payload })
    .from(auditEvents)
    .where(eq(auditEvents.requestId, id))
    .orderBy(sql`rowid`)
    .all();

it('cada transição grava um evento com tipo, autor e payload', () => {
  const [purchased, cancelled, rejected] = [create(), create(), create()];
  for (const id of [purchased, cancelled, rejected]) submitRequest(id, ana);
  approveRequest(purchased, bia);
  approveRequest(purchased, bia); // repetição: não gera evento
  purchaseRequest(purchased, bia);
  approveRequest(cancelled, bia);
  cancelRequest(cancelled, ana);
  rejectRequest(rejected, bia, 'Fora do plano');

  const start = [
    { type: 'CREATED', actor: 'Ana', payload: { from: null, to: 'DRAFT', costCenterId, totalCents: 1_000 } },
    { type: 'SUBMITTED', actor: 'Ana', payload: { from: 'DRAFT', to: 'PENDING', requiredRole: 'MANAGER', totalCents: 1_000 } },
  ];
  const approved = { type: 'APPROVED', actor: 'Bia', payload: { from: 'PENDING', to: 'APPROVED', reservedCents: 1_000 } };
  expect(eventsOf(purchased)).toEqual([
    ...start,
    approved,
    { type: 'PURCHASED', actor: 'Bia', payload: { from: 'APPROVED', to: 'PURCHASED', spentCents: 1_000 } },
  ]);
  expect(eventsOf(cancelled)).toEqual([
    ...start,
    approved,
    { type: 'CANCELLED', actor: 'Ana', payload: { from: 'APPROVED', to: 'CANCELLED', releasedCents: 1_000 } },
  ]);
  expect(eventsOf(rejected)).toEqual([
    ...start,
    { type: 'REJECTED', actor: 'Bia', payload: { from: 'PENDING', to: 'REJECTED', reason: 'Fora do plano' } },
  ]);
});

it('se o evento não puder ser gravado, a transição inteira é desfeita', () => {
  const id = create();
  submitRequest(id, ana);
  const snapshot = () => ({
    requests: db.select().from(purchaseRequests).all(),
    entries: db.select().from(budgetEntries).all(),
  });
  const before = snapshot();
  db.run(
    sql`CREATE TEMP TRIGGER forced_failure BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'forced failure'); END`,
  );
  expect(() => approveRequest(id, bia)).toThrow(/forced failure/);
  expect(create).toThrow(/forced failure/);
  expect(snapshot()).toEqual(before);
});
