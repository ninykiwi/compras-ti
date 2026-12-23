import { and, desc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { db } from '@/db/client';
import { approvalRules, auditEvents, budgetEntries, costCenters, purchaseRequests, requestItems } from '@/db/schema';
import { errors } from '@/lib/errors';
import { selectBalances } from './cost-centers';

export type CurrentUser = { name: string; role: 'REQUESTER' | 'MANAGER' | 'DIRECTOR' };
export type PurchaseRequest = typeof purchaseRequests.$inferSelect;
export type RequestWithItems = PurchaseRequest & { items: (typeof requestItems.$inferSelect)[] };
export type CreateRequestInput = {
  costCenterId: string;
  title: string;
  items: { description: string; quantity: number; unitPriceCents: number }[];
};
export type RequestFilters = { status?: PurchaseRequest['status']; costCenterId?: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Status = PurchaseRequest['status'];

// 'immediate' trava a escrita antes da primeira leitura: status e saldo lidos dentro não ficam velhos.
const write = <T>(action: (tx: Tx) => T): T => db.transaction(action, { behavior: 'immediate' });

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function findRequest(conn: Pick<typeof db, 'select'>, id: string): PurchaseRequest {
  const request = conn.select().from(purchaseRequests).where(eq(purchaseRequests.id, id)).get();
  if (!request) throw errors.requestNotFound();
  return request;
}

function assertRequester(request: PurchaseRequest, user: CurrentUser) {
  if (!sameName(request.requesterName, user.name)) throw errors.notRequester();
}

// requiredRole foi copiado de approval_rules no envio. Um DRAFT ainda não tem: cai na checagem de status.
function assertRole(request: PurchaseRequest, user: CurrentUser) {
  if (request.requiredRole && request.requiredRole !== user.role) throw errors.roleNotAllowed();
}

function assertNotOwn(request: PurchaseRequest, user: CurrentUser) {
  if (sameName(request.requesterName, user.name)) throw errors.selfApproval();
}

function assertStatus(request: PurchaseRequest, expected: Status) {
  if (request.status !== expected) throw errors.invalidState();
}

// Muda o status e grava o evento de auditoria, sempre na transação de quem chama.
function transition(
  tx: Tx,
  request: PurchaseRequest,
  type: Exclude<typeof auditEvents.$inferInsert.type, 'CREATED'>,
  user: CurrentUser,
  changes: Partial<typeof purchaseRequests.$inferInsert> & { status: Status },
  details: Record<string, unknown>,
): PurchaseRequest {
  const updated = tx
    .update(purchaseRequests)
    .set(changes)
    .where(and(eq(purchaseRequests.id, request.id), eq(purchaseRequests.status, request.status)))
    .returning()
    .get();
  if (!updated) throw errors.invalidState();
  tx.insert(auditEvents)
    .values({
      requestId: request.id,
      type,
      actor: user.name,
      payload: { from: request.status, to: changes.status, ...details },
    })
    .run();
  return updated;
}

function addEntry(tx: Tx, request: PurchaseRequest, type: 'RESERVE' | 'RELEASE' | 'SPEND', user: CurrentUser) {
  tx.insert(budgetEntries)
    .values({
      costCenterId: request.costCenterId,
      requestId: request.id,
      type,
      amountCents: request.totalCents,
      createdBy: user.name,
    })
    .run();
}

export function createRequest(user: CurrentUser, input: CreateRequestInput): RequestWithItems {
  return write((tx) => {
    const { costCenterId, title } = input;
    const center = tx.select({ id: costCenters.id }).from(costCenters).where(eq(costCenters.id, costCenterId)).get();
    if (!center) throw errors.costCenterNotFound();
    const totalCents = input.items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
    const request = tx
      .insert(purchaseRequests)
      .values({ costCenterId, title, totalCents, requesterName: user.name })
      .returning()
      .get();
    const items = tx
      .insert(requestItems)
      .values(
        input.items.map(({ description, quantity, unitPriceCents }) => ({
          requestId: request.id,
          description,
          quantity,
          unitPriceCents,
        })),
      )
      .returning()
      .all();
    tx.insert(auditEvents)
      .values({
        requestId: request.id,
        type: 'CREATED',
        actor: user.name,
        payload: { from: null, to: 'DRAFT', costCenterId, totalCents },
      })
      .run();
    return { ...request, items };
  });
}

export function getRequest(id: string): RequestWithItems {
  const request = findRequest(db, id);
  return { ...request, items: db.select().from(requestItems).where(eq(requestItems.requestId, id)).all() };
}

export function listRequests({ status, costCenterId }: RequestFilters = {}): PurchaseRequest[] {
  return db
    .select()
    .from(purchaseRequests)
    .where(
      and(
        status ? eq(purchaseRequests.status, status) : undefined,
        costCenterId ? eq(purchaseRequests.costCenterId, costCenterId) : undefined,
      ),
    )
    .orderBy(desc(purchaseRequests.createdAt))
    .all();
}

export function submitRequest(id: string, user: CurrentUser): PurchaseRequest {
  return write((tx) => {
    const request = findRequest(tx, id);
    assertRequester(request, user);
    assertStatus(request, 'DRAFT');
    const { totalCents } = request;
    const rule = tx
      .select({ requiredRole: approvalRules.requiredRole })
      .from(approvalRules)
      .where(
        and(
          lte(approvalRules.minCents, totalCents),
          or(isNull(approvalRules.maxCents), gte(approvalRules.maxCents, totalCents)),
        ),
      )
      .orderBy(desc(approvalRules.minCents))
      .get();
    if (!rule) throw errors.noApprovalRule();
    const { requiredRole } = rule;
    return transition(
      tx,
      request,
      'SUBMITTED',
      user,
      { status: 'PENDING', requiredRole, submittedAt: new Date() },
      { requiredRole, totalCents },
    );
  });
}

export function approveRequest(id: string, user: CurrentUser): PurchaseRequest {
  return write((tx) => {
    const request = findRequest(tx, id);
    assertRole(request, user);
    assertNotOwn(request, user);
    // Repetição de quem já aprovou: devolve como está, sem nova reserva nem evento.
    if (request.status === 'APPROVED' && request.decidedBy && sameName(request.decidedBy, user.name)) return request;
    assertStatus(request, 'PENDING');
    const balance = selectBalances(tx).where(eq(costCenters.id, request.costCenterId)).get();
    if (!balance || balance.availableCents < request.totalCents) throw errors.insufficientBudget();
    const updated = transition(
      tx,
      request,
      'APPROVED',
      user,
      { status: 'APPROVED', decidedBy: user.name, decidedAt: new Date() },
      { reservedCents: request.totalCents },
    );
    addEntry(tx, request, 'RESERVE', user);
    return updated;
  });
}

export function rejectRequest(id: string, user: CurrentUser, reason: string): PurchaseRequest {
  return write((tx) => {
    const request = findRequest(tx, id);
    assertRole(request, user);
    assertNotOwn(request, user);
    assertStatus(request, 'PENDING');
    return transition(
      tx,
      request,
      'REJECTED',
      user,
      { status: 'REJECTED', decidedBy: user.name, decidedAt: new Date(), rejectionReason: reason },
      { reason },
    );
  });
}

export function cancelRequest(id: string, user: CurrentUser): PurchaseRequest {
  return write((tx) => {
    const request = findRequest(tx, id);
    assertRequester(request, user);
    assertStatus(request, 'APPROVED');
    const updated = transition(tx, request, 'CANCELLED', user, { status: 'CANCELLED' }, { releasedCents: request.totalCents });
    addEntry(tx, request, 'RELEASE', user);
    return updated;
  });
}

export function purchaseRequest(id: string, user: CurrentUser): PurchaseRequest {
  return write((tx) => {
    const request = findRequest(tx, id);
    assertRole(request, user);
    assertStatus(request, 'APPROVED');
    const updated = transition(tx, request, 'PURCHASED', user, { status: 'PURCHASED' }, { spentCents: request.totalCents });
    addEntry(tx, request, 'SPEND', user);
    return updated;
  });
}
