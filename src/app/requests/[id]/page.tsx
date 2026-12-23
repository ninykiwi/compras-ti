import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RequestActions } from '@/components/request-actions';
import { StatusBadge } from '@/components/status-badge';
import { AppError } from '@/lib/errors';
import { brl, ROLE_LABELS } from '@/lib/format';
import { listCostCenters } from '@/services/cost-centers';
import { getRequest } from '@/services/requests';

export const dynamic = 'force-dynamic';

function findOr404(id: string) {
  try {
    return getRequest(id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}

export default async function RequestPage({ params }: PageProps<'/requests/[id]'>) {
  const { id } = await params;
  const request = findOr404(id);
  const center = listCostCenters().find((c) => c.id === request.costCenterId);
  const details = [
    ['Solicitante', request.requesterName],
    ['Centro de custo', center?.name],
    ['Disponível no centro', center && brl(center.availableCents)],
    ['Criada em', request.createdAt.toLocaleString('pt-BR')],
    ['Aprovação exigida', request.requiredRole && ROLE_LABELS[request.requiredRole]],
    ['Decidida por', request.decidedBy],
    ['Motivo da rejeição', request.rejectionReason],
  ].filter(([, value]) => value);

  return (
    <>
      <Link className='link block w-fit text-sm' href='/requests'>
        Ver todas as solicitações
      </Link>
      <div className='flex flex-wrap items-center gap-3'>
        <h1 className='page-title min-w-0 break-words'>{request.title}</h1>
        <StatusBadge status={request.status} />
      </div>
      <dl className='panel grid gap-x-6 gap-y-5 p-4 text-sm sm:grid-cols-3 sm:p-6'>
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className='text-muted'>{label}</dt>
            <dd className='mt-1 font-medium break-words'>{value}</dd>
          </div>
        ))}
      </dl>
      <div className='panel overflow-x-auto'>
        <table className='table'>
          <thead>
            <tr>
              <th>Item</th>
              <th className='number'>Quantidade</th>
              <th className='number'>Preço unitário</th>
              <th className='number'>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {request.items.map((item) => (
              <tr key={item.id}>
                <td>{item.description}</td>
                <td className='number'>{item.quantity}</td>
                <td className='number'>{brl(item.unitPriceCents)}</td>
                <td className='number'>{brl(item.quantity * item.unitPriceCents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className='font-semibold'>
              <td colSpan={3}>Total</td>
              <td className='number'>{brl(request.totalCents)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <RequestActions id={request.id} status={request.status} />
    </>
  );
}
