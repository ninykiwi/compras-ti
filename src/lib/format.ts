import type { CurrentUser, PurchaseRequest } from '@/services/requests';

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// "1.500,00", "1500,5" ou "1500.50" viram centavos sem passar por float. Texto inválido vira null, e a API recusa.
export function parseCents(text: string): number | null {
  const value = text.trim();
  const normalized = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value) ? value.replaceAll('.', '') : value;
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(normalized);
  return match ? Number(match[1] + (match[2] ?? '').padEnd(2, '0')) : null;
}

export const ROLE_LABELS: Record<CurrentUser['role'], string> = {
  REQUESTER: 'Solicitante',
  MANAGER: 'Gerente',
  DIRECTOR: 'Diretor(a)',
};

export const STATUS_LABELS: Record<PurchaseRequest['status'], string> = {
  DRAFT: 'Rascunho',
  PENDING: 'Pendente',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
  CANCELLED: 'Cancelada',
  PURCHASED: 'Comprada',
};
