import Form from 'next/form';
import Link from 'next/link';
import { RequestForm } from '@/components/request-form';
import { StatusBadge } from '@/components/status-badge';
import { purchaseRequests } from '@/db/schema';
import { brl, STATUS_LABELS } from '@/lib/format';
import { listCostCenters } from '@/services/cost-centers';
import { listRequests } from '@/services/requests';

export const dynamic = 'force-dynamic';

const statuses = purchaseRequests.status.enumValues;

export default async function RequestsPage({ searchParams }: PageProps<'/requests'>) {
  const query = await searchParams;
  const centers = listCostCenters().map(({ id, name }) => ({ id, name }));
  // Filtro vazio ou desconhecido na URL é ignorado.
  const status = statuses.find((value) => value === query.status);
  const costCenterId = centers.find(({ id }) => id === query.costCenterId)?.id;
  const requests = listRequests({ status, costCenterId });
  const centerNames = new Map(centers.map(({ id, name }) => [id, name]));

  return (
    <>
      <h1 className='page-title'>Solicitações</h1>
      <RequestForm centers={centers} />
      <Form key={`${status}-${costCenterId}`} action='/requests' className='flex flex-wrap items-end gap-3 pt-4'>
        <label className='label'>
          Status
          <select name='status' defaultValue={status ?? ''} className='field'>
            <option value=''>Todos</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className='label'>
          Centro de custo
          <select name='costCenterId' defaultValue={costCenterId ?? ''} className='field'>
            <option value=''>Todos</option>
            {centers.map((center) => (
              <option key={center.id} value={center.id}>
                {center.name}
              </option>
            ))}
          </select>
        </label>
        <button className='button'>Filtrar</button>
      </Form>
      {requests.length === 0 ? (
        <p className='panel px-4 py-10 text-center text-sm text-muted'>Nenhuma solicitação encontrada.</p>
      ) : (
        <div className='panel overflow-x-auto'>
          <table className='table'>
            <thead>
              <tr>
                <th>Título</th>
                <th>Solicitante</th>
                <th>Centro de custo</th>
                <th>Status</th>
                <th className='number'>Total</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id}>
                  <td>
                    <Link className='link' href={`/requests/${request.id}`}>
                      {request.title}
                    </Link>
                  </td>
                  <td>{request.requesterName}</td>
                  <td>{centerNames.get(request.costCenterId)}</td>
                  <td>
                    <StatusBadge status={request.status} />
                  </td>
                  <td className='number'>{brl(request.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
