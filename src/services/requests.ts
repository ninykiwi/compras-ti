import type { purchaseRequests, requestItems } from '@/db/schema';

export type CurrentUser = { name: string; role: 'REQUESTER' | 'MANAGER' | 'DIRECTOR' };
export type PurchaseRequest = typeof purchaseRequests.$inferSelect;
export type RequestWithItems = PurchaseRequest & { items: (typeof requestItems.$inferSelect)[] };
export type CreateRequestInput = {
  costCenterId: string;
  title: string;
  items: { description: string; quantity: number; unitPriceCents: number }[];
};
export type RequestFilters = { status?: PurchaseRequest['status']; costCenterId?: string };

// Só as assinaturas, para os testes compilarem. A implementação vem no próximo passo.
const notImplemented = (name: string) => (): never => {
  throw new Error(`not implemented: ${name}`);
};

export const createRequest: (user: CurrentUser, input: CreateRequestInput) => RequestWithItems =
  notImplemented('createRequest');
export const getRequest: (id: string) => RequestWithItems = notImplemented('getRequest');
export const listRequests: (filters?: RequestFilters) => PurchaseRequest[] = notImplemented('listRequests');
export const submitRequest: (id: string, user: CurrentUser) => PurchaseRequest = notImplemented('submitRequest');
export const approveRequest: (id: string, user: CurrentUser) => PurchaseRequest = notImplemented('approveRequest');
export const rejectRequest: (id: string, user: CurrentUser, reason: string) => PurchaseRequest =
  notImplemented('rejectRequest');
export const cancelRequest: (id: string, user: CurrentUser) => PurchaseRequest = notImplemented('cancelRequest');
export const purchaseRequest: (id: string, user: CurrentUser) => PurchaseRequest = notImplemented('purchaseRequest');
