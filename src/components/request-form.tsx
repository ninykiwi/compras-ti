'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type SubmitEvent } from 'react';
import { post, type ApiError } from '@/lib/api';
import { parseCents } from '@/lib/format';
import type { RequestWithItems } from '@/services/requests';
import { ApiErrorMessage } from './api-error';

// Contador, e não crypto.randomUUID(): no navegador ela só existe em HTTPS ou localhost.
let nextKey = 0;
const newItem = () => ({ key: nextKey++, description: '', quantity: '1', price: '' });

// Sem validação aqui: a API valida, e o erro dela aparece na tela.
export function RequestForm({ centers }: { centers: { id: string; name: string }[] }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [costCenterId, setCostCenterId] = useState('');
  const [items, setItems] = useState(() => [newItem()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [created, setCreated] = useState<RequestWithItems>();

  const change = (key: number, changes: Partial<(typeof items)[number]>) =>
    setItems(items.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await post<RequestWithItems>('/api/requests', {
      title,
      costCenterId,
      items: items.map(({ description, quantity, price }) => ({
        description,
        quantity: Number(quantity),
        unitPriceCents: parseCents(price),
      })),
    });
    setBusy(false);
    setError(result.error);
    setCreated(result.data);
    if (result.error) return;
    setTitle('');
    setCostCenterId('');
    setItems([newItem()]);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className='panel space-y-5 p-4 sm:p-6'>
      <h2 className='text-lg font-semibold tracking-tight'>Nova solicitação</h2>
      <div className='grid gap-4 sm:grid-cols-2'>
        <label className='label'>
          Título
          <input className='field' value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className='label'>
          Centro de custo
          <select className='field' value={costCenterId} onChange={(e) => setCostCenterId(e.target.value)}>
            <option value=''>Selecione</option>
            {centers.map((center) => (
              <option key={center.id} value={center.id}>
                {center.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {items.map((item) => (
        <fieldset key={item.key} className='grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_6rem_9rem_auto]'>
          <label className='label col-span-2 sm:col-span-1'>
            Item
            <input
              className='field'
              value={item.description}
              onChange={(e) => change(item.key, { description: e.target.value })}
            />
          </label>
          <label className='label'>
            Quantidade
            <input
              className='field'
              type='number'
              value={item.quantity}
              onChange={(e) => change(item.key, { quantity: e.target.value })}
            />
          </label>
          <label className='label'>
            Preço unitário (R$)
            <input
              className='field'
              inputMode='decimal'
              placeholder='1.500,00'
              value={item.price}
              onChange={(e) => change(item.key, { price: e.target.value })}
            />
          </label>
          <button
            type='button'
            className='button col-span-2 sm:col-span-1'
            disabled={items.length === 1}
            onClick={() => setItems(items.filter(({ key }) => key !== item.key))}
          >
            Remover
          </button>
        </fieldset>
      ))}
      <div className='flex flex-wrap gap-3 border-t border-line pt-5'>
        <button type='button' className='button' onClick={() => setItems([...items, newItem()])}>
          Adicionar item
        </button>
        <button className='button-primary' disabled={busy}>
          {busy ? 'Criando…' : 'Criar solicitação'}
        </button>
      </div>
      <ApiErrorMessage error={error} />
      {created && (
        <p role='status' className='rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm'>
          Solicitação criada como rascunho.{' '}
          <Link className='link' href={`/requests/${created.id}`}>
            Abrir {created.title}
          </Link>
        </p>
      )}
    </form>
  );
}
