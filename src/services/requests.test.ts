import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/client';
import { approvalRules, budgetEntries, costCenters, purchaseRequests, requestItems } from '@/db/schema';
import { errors, type AppError } from '@/lib/errors';
import {
  approveRequest,
  cancelRequest,
  createRequest,
  getRequest,
  listRequests,
  purchaseRequest,
  rejectRequest,
  submitRequest,
  type CurrentUser,
  type PurchaseRequest,
} from './requests';

const ana: CurrentUser = { name: 'Ana', role: 'REQUESTER' };
const caio: CurrentUser = { name: 'Caio', role: 'REQUESTER' };
const bia: CurrentUser = { name: 'Bia', role: 'MANAGER' };
const duda: CurrentUser = { name: 'Duda', role: 'MANAGER' };
const davi: CurrentUser = { name: 'Davi', role: 'DIRECTOR' };

const BUDGET = 100_000;
let costCenterId: string;
let otherCostCenterId: string;

// O cenário é gravado direto no banco: cada teste só depende da função que ele testa.
function addRequest(values: Partial<typeof purchaseRequests.$inferInsert> = {}) {
  const status = values.status ?? 'PENDING';
  const decided = status !== 'DRAFT' && status !== 'PENDING';
  const request = db
    .insert(purchaseRequests)
    .values({
      costCenterId,
      requesterName: ana.name,
      title: 'Notebook',
      totalCents: 10_000,
      status,
      requiredRole: status === 'DRAFT' ? null : 'MANAGER',
      submittedAt: status === 'DRAFT' ? null : new Date(),
      decidedBy: decided ? bia.name : null,
      decidedAt: decided ? new Date() : null,
      ...values,
    })
    .returning()
    .get();

  const types = {
    DRAFT: [],
    PENDING: [],
    REJECTED: [],
    APPROVED: ['RESERVE'],
    CANCELLED: ['RESERVE', 'RELEASE'],
    PURCHASED: ['RESERVE', 'SPEND'],
  } as const;
  for (const type of types[status]) {
    db.insert(budgetEntries)
      .values({
        costCenterId: request.costCenterId,
        requestId: request.id,
        type,
        amountCents: request.totalCents,
        createdBy: bia.name,
      })
      .run();
  }
  return request;
}

const getRow = (id: string) => db.select().from(purchaseRequests).where(eq(purchaseRequests.id, id)).get();

const statusOf = (id: string) => getRow(id)?.status;

const entriesOf = (id: string) =>
  db
    .select({
      type: budgetEntries.type,
      amountCents: budgetEntries.amountCents,
      costCenterId: budgetEntries.costCenterId,
      createdBy: budgetEntries.createdBy,
    })
    .from(budgetEntries)
    .where(eq(budgetEntries.requestId, id))
    .all();

const typesOf = (id: string) => entriesOf(id).map((entry) => entry.type).sort();

function balanceOf(id: string) {
  const center = db.select().from(costCenters).where(eq(costCenters.id, id)).get()!;
  const sum = { RESERVE: 0, RELEASE: 0, SPEND: 0 };
  for (const entry of db.select().from(budgetEntries).where(eq(budgetEntries.costCenterId, id)).all()) {
    sum[entry.type] += entry.amountCents;
  }
  return {
    available: center.budgetCents - sum.RESERVE + sum.RELEASE,
    reserved: sum.RESERVE - sum.RELEASE - sum.SPEND,
  };
}

// Compara status e código, para nenhum outro erro (nem o "not implemented") passar por engano.
function expectError(action: () => unknown, expected: AppError, label?: string) {
  let outcome = 'nenhum erro';
  try {
    action();
  } catch (e) {
    const error = e as Error & Partial<AppError>;
    outcome = error.status ? `${error.status} ${error.code}` : error.message;
  }
  expect(outcome, label).toBe(`${expected.status} ${expected.code}`);
}

afterEach(() => {
  db.run(sql`DROP TRIGGER IF EXISTS forced_failure`);
});

beforeEach(() => {
  db.delete(budgetEntries).run();
  db.delete(requestItems).run();
  db.delete(purchaseRequests).run();
  db.delete(approvalRules).run();
  db.delete(costCenters).run();
  const addCenter = (name: string) =>
    db.insert(costCenters).values({ name, budgetCents: BUDGET }).returning().get().id;
  costCenterId = addCenter('TI');
  otherCostCenterId = addCenter('Infra');
  db.insert(approvalRules)
    .values([
      { minCents: 0, maxCents: 200_000, requiredRole: 'MANAGER' },
      { minCents: 200_001, maxCents: null, requiredRole: 'DIRECTOR' },
    ])
    .run();
});

describe('criar e enviar', () => {
  const input = () => ({
    costCenterId,
    title: 'Periféricos',
    items: [
      { description: 'Mouse', quantity: 3, unitPriceCents: 1_999 },
      { description: 'Teclado', quantity: 2, unitPriceCents: 10_050 },
    ],
  });

  it('cria um DRAFT com itens e total calculado', () => {
    const created = createRequest(ana, input());
    expect(created).toMatchObject({ costCenterId, requesterName: 'Ana', status: 'DRAFT', totalCents: 26_097 });
    const saved = getRequest(created.id);
    expect(saved).toMatchObject({ title: 'Periféricos', status: 'DRAFT', totalCents: 26_097 });
    expect(saved.items).toHaveLength(2);
    expect(saved.items).toEqual(expect.arrayContaining(input().items.map((item) => expect.objectContaining(item))));
  });

  it('não cria em centro de custo inexistente', () => {
    expectError(() => createRequest(ana, { ...input(), costCenterId: 'nope' }), errors.costCenterNotFound());
    expect(db.select().from(purchaseRequests).all()).toEqual([]);
  });

  it.each([
    [200_000, 'MANAGER'],
    [200_001, 'DIRECTOR'],
  ] as const)('enviar %i centavos exige %s', (totalCents, requiredRole) => {
    const { id } = addRequest({ status: 'DRAFT', totalCents });
    expect(submitRequest(id, ana)).toMatchObject({ status: 'PENDING', requiredRole });
    expect(getRow(id)).toMatchObject({ status: 'PENDING', requiredRole });
  });

  it('mudar a tabela de regras muda quem aprova o próximo envio', () => {
    db.update(approvalRules).set({ maxCents: 5_000 }).where(eq(approvalRules.requiredRole, 'MANAGER')).run();
    db.update(approvalRules).set({ minCents: 5_001 }).where(eq(approvalRules.requiredRole, 'DIRECTOR')).run();
    const { id } = addRequest({ status: 'DRAFT', totalCents: 10_000 });
    expect(submitRequest(id, ana).requiredRole).toBe('DIRECTOR');
  });

  it('não envia se nenhuma regra cobre o valor', () => {
    db.delete(approvalRules).run();
    const { id } = addRequest({ status: 'DRAFT' });
    expectError(() => submitRequest(id, ana), errors.noApprovalRule());
    expect(statusOf(id)).toBe('DRAFT');
  });
});

describe('aprovar e rejeitar', () => {
  it('aprovar cria uma RESERVE com o valor total', () => {
    const { id } = addRequest({ totalCents: 30_000 });
    expect(approveRequest(id, bia)).toMatchObject({ status: 'APPROVED', decidedBy: 'Bia' });
    expect(statusOf(id)).toBe('APPROVED');
    expect(entriesOf(id)).toEqual([{ type: 'RESERVE', amountCents: 30_000, costCenterId, createdBy: 'Bia' }]);
    expect(balanceOf(costCenterId)).toEqual({ available: 70_000, reserved: 30_000 });
  });

  it('aprova quando o total é igual ao saldo disponível', () => {
    // Cancelada devolve o saldo, comprada não, e a de outro centro de custo não conta.
    addRequest({ status: 'CANCELLED', totalCents: 50_000 });
    addRequest({ status: 'PURCHASED', totalCents: 60_000 });
    addRequest({ status: 'APPROVED', totalCents: BUDGET, costCenterId: otherCostCenterId });
    const { id } = addRequest({ totalCents: 40_000 });
    expect(approveRequest(id, bia).status).toBe('APPROVED');
  });

  it('de duas que só cabem separadas, recusa a segunda por um centavo e não grava nada', () => {
    addRequest({ status: 'PURCHASED', totalCents: 20_000 });
    const first = addRequest({ totalCents: 40_000 });
    const second = addRequest({ totalCents: 40_001 });
    approveRequest(first.id, bia);
    expectError(() => approveRequest(second.id, bia), errors.insufficientBudget());
    expect(getRow(second.id)).toEqual(second);
    expect(entriesOf(second.id)).toEqual([]);
  });

  it('repetir a aprovação não cria outra RESERVE', () => {
    const { id } = addRequest({ totalCents: BUDGET });
    approveRequest(id, bia);
    expect(approveRequest(id, bia)).toMatchObject({ id, status: 'APPROVED' });
    expect(typesOf(id)).toEqual(['RESERVE']);
  });

  it('rejeitar grava o motivo e não mexe no orçamento', () => {
    const { id } = addRequest();
    rejectRequest(id, bia, 'Fora do plano');
    expect(getRow(id)).toMatchObject({ status: 'REJECTED', rejectionReason: 'Fora do plano', decidedBy: 'Bia' });
    expect(entriesOf(id)).toEqual([]);
  });
});

describe('cancelar e comprar', () => {
  it('cancelar libera o valor total', () => {
    const { id } = addRequest({ status: 'APPROVED', totalCents: 30_000 });
    expect(cancelRequest(id, ana).status).toBe('CANCELLED');
    expect(statusOf(id)).toBe('CANCELLED');
    expect(typesOf(id)).toEqual(['RELEASE', 'RESERVE']);
    expect(balanceOf(costCenterId)).toEqual({ available: BUDGET, reserved: 0 });
  });

  it('comprar gasta o valor total e não muda o disponível', () => {
    const { id } = addRequest({ status: 'APPROVED', totalCents: 30_000 });
    expect(purchaseRequest(id, bia).status).toBe('PURCHASED');
    expect(statusOf(id)).toBe('PURCHASED');
    expect(typesOf(id)).toEqual(['RESERVE', 'SPEND']);
    expect(balanceOf(costCenterId)).toEqual({ available: 70_000, reserved: 0 });
  });
});

// Cada erro comum a várias ações é testado uma vez só, passando por todas elas.
describe('regras comuns', () => {
  const actions = {
    submit: submitRequest,
    approve: approveRequest,
    reject: (id: string, user: CurrentUser) => rejectRequest(id, user, 'Motivo'),
    cancel: cancelRequest,
    purchase: purchaseRequest,
  };
  type Action = keyof typeof actions;

  it('só o solicitante envia e cancela', () => {
    for (const [action, status] of [['submit', 'DRAFT'], ['cancel', 'APPROVED']] as const) {
      const { id } = addRequest({ status });
      expectError(() => actions[action](id, caio), errors.notRequester(), action);
      expect(statusOf(id)).toBe(status);
    }
  });

  it('só o papel exato da faixa aprova, rejeita e compra', () => {
    for (const [action, status] of [['approve', 'PENDING'], ['reject', 'PENDING'], ['purchase', 'APPROVED']] as const) {
      for (const [requiredRole, user] of [['MANAGER', davi], ['DIRECTOR', bia]] as const) {
        const { id } = addRequest({ status, requiredRole });
        expectError(() => actions[action](id, user), errors.roleNotAllowed(), `${action}: ${user.role}`);
        expect(statusOf(id)).toBe(status);
      }
    }
  });

  it('ninguém decide a própria solicitação, nem mudando maiúsculas ou espaços', () => {
    for (const action of ['approve', 'reject'] as const) {
      const { id } = addRequest({ requesterName: 'Bia' });
      expectError(() => actions[action](id, { name: ' bIA ', role: 'MANAGER' }), errors.selfApproval(), action);
      expect(statusOf(id)).toBe('PENDING');
    }
  });

  it('transição inválida é recusada e não muda nada', () => {
    const invalid: Record<Action, PurchaseRequest['status'][]> = {
      submit: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'],
      approve: ['DRAFT', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'],
      reject: ['DRAFT', 'APPROVED', 'REJECTED', 'CANCELLED', 'PURCHASED'],
      cancel: ['DRAFT', 'PENDING', 'REJECTED', 'CANCELLED', 'PURCHASED'],
      purchase: ['DRAFT', 'PENDING', 'REJECTED', 'CANCELLED', 'PURCHASED'],
    };
    for (const action of Object.keys(invalid) as Action[]) {
      // Duda não aprovou nenhuma delas: em APPROVED, não é a repetição permitida.
      const user = action === 'submit' || action === 'cancel' ? ana : duda;
      for (const status of invalid[action]) {
        const request = addRequest({ status });
        const entries = entriesOf(request.id);
        expectError(() => actions[action](request.id, user), errors.invalidState(), `${action} em ${status}`);
        expect(getRow(request.id)).toEqual(request);
        expect(entriesOf(request.id)).toEqual(entries);
      }
    }
  });

  it('solicitação inexistente não é encontrada por nenhuma ação', () => {
    for (const [name, action] of Object.entries({ get: getRequest, ...actions })) {
      expectError(() => action('nope', bia), errors.requestNotFound(), name);
    }
  });

  it('se o lançamento no orçamento falhar, o status não muda', () => {
    const cases = [
      ['approve', 'PENDING', bia],
      ['cancel', 'APPROVED', ana],
      ['purchase', 'APPROVED', bia],
    ] as const;
    const requests = cases.map(([, status]) => addRequest({ status }));
    db.run(
      sql`CREATE TEMP TRIGGER forced_failure BEFORE INSERT ON budget_entries BEGIN SELECT RAISE(ABORT, 'forced failure'); END`,
    );
    cases.forEach(([action, status, user], i) => {
      expect(() => actions[action](requests[i].id, user), action).toThrow(/forced failure/);
      expect(statusOf(requests[i].id)).toBe(status);
    });
  });
});

describe('listar', () => {
  it('filtra por status e centro de custo, sozinhos e juntos', () => {
    const draft = addRequest({ status: 'DRAFT' }).id;
    const pending = addRequest().id;
    const other = addRequest({ costCenterId: otherCostCenterId }).id;
    const idsOf = (filters?: Parameters<typeof listRequests>[0]) => listRequests(filters).map((r) => r.id).sort();
    expect(idsOf()).toEqual([draft, pending, other].sort());
    expect(idsOf({ status: 'PENDING' })).toEqual([pending, other].sort());
    expect(idsOf({ costCenterId })).toEqual([draft, pending].sort());
    expect(idsOf({ status: 'PENDING', costCenterId })).toEqual([pending]);
  });
});
