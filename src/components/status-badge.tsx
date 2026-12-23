import { STATUS_LABELS } from '@/lib/format';
import type { PurchaseRequest } from '@/services/requests';

const COLORS: Record<PurchaseRequest['status'], string> = {
  DRAFT: 'bg-foreground/10',
  PENDING: 'bg-amber-500/20',
  APPROVED: 'bg-green-600/20',
  REJECTED: 'bg-red-600/20',
  CANCELLED: 'bg-foreground/10',
  PURCHASED: 'bg-blue-600/20',
};

export function StatusBadge({ status }: { status: PurchaseRequest['status'] }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${COLORS[status]}`}>{STATUS_LABELS[status]}</span>;
}
