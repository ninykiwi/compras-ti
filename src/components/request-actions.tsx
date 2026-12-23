'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { post, type ApiError } from '@/lib/api';
import type { PurchaseRequest } from '@/services/requests';
import { ApiErrorMessage } from './api-error';

type Action = 'submit' | 'approve' | 'reject' | 'cancel' | 'purchase';

// As ações dependem só do status. Quem pode executá-las é decidido pela API, e a recusa aparece na tela.
export function RequestActions({ id, status }: { id: string; status: PurchaseRequest['status'] }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();

  async function run(action: Action, body?: unknown) {
    setBusy(true);
    const result = await post(`/api/requests/${id}/${action}`, body);
    setBusy(false);
    setError(result.error);
    router.refresh(); // também após erro: o status pode ter mudado em outra aba
  }

  return (
    <section className='panel space-y-4 p-4 empty:hidden sm:p-6'>
      {status === 'DRAFT' && (
        <button className='button-primary' disabled={busy} onClick={() => run('submit')}>
          Enviar para aprovação
        </button>
      )}
      {status === 'PENDING' && (
        <div className='flex flex-wrap items-end gap-3'>
          <button className='button-primary' disabled={busy} onClick={() => run('approve')}>
            Aprovar
          </button>
          <label className='label w-full sm:ml-auto sm:w-72'>
            Motivo da rejeição
            <input className='field' value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <button className='button-danger' disabled={busy} onClick={() => run('reject', { reason })}>
            Rejeitar
          </button>
        </div>
      )}
      {status === 'APPROVED' && (
        <div className='flex flex-wrap gap-3'>
          <button className='button-primary' disabled={busy} onClick={() => run('purchase')}>
            Marcar como comprada
          </button>
          <button className='button-danger' disabled={busy} onClick={() => run('cancel')}>
            Cancelar solicitação
          </button>
        </div>
      )}
      <ApiErrorMessage error={error} />
    </section>
  );
}
