import { STATUS_LABELS } from '@/lib/format';
import type { PurchaseRequest } from '@/services/requests';

const COLORS: Record<PurchaseRequest['status'], string> = {
  DRAFT: 'bg-muted/10 text-muted',
  PENDING: 'bg-warning/10 text-warning',
  APPROVED: 'bg-success/10 text-success',
  REJECTED: 'bg-danger/10 text-danger',
  CANCELLED: 'bg-muted/10 text-muted',
  PURCHASED: 'bg-info/10 text-info',
};

export function StatusBadge({ status }: { status: PurchaseRequest['status'] }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${COLORS[status]}`}>
      <span aria-hidden className='size-1.5 rounded-full bg-current' />
      {STATUS_LABELS[status]}
    </span>
  );
}
