'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type SubmitEvent } from 'react';
import { post, type ApiError } from '@/lib/api';
import { parseCents } from '@/lib/format';
import type { RequestWithItems } from '@/services/requests';
import { ApiErrorMessage } from './api-error';

const newItem = () => ({ key: crypto.randomUUID(), description: '', quantity: '1', price: '' });

// Sem validação aqui: a API valida, e o erro dela aparece na tela.
export function RequestForm({ centers }: { centers: { id: string; name: string }[] }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [costCenterId, setCostCenterId] = useState('');
  const [items, setItems] = useState([{ ...newItem(), key: 'first' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [created, setCreated] = useState<RequestWithItems>();

  const change = (key: string, changes: Partial<(typeof items)[number]>) =>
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
    <form onSubmit={submit} noValidate className='space-y-4 rounded border border-foreground/15 p-4'>
      <h2 className='font-semibold'>Nova solicitação</h2>
      <div className='grid gap-4 sm:grid-cols-2'>
        <label className='grid gap-1 text-sm'>
          Título
          <input className='field' value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className='grid gap-1 text-sm'>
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
        <fieldset key={item.key} className='grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_6rem_9rem_auto]'>
          <label className='col-span-2 grid gap-1 text-sm sm:col-span-1'>
            Item
            <input
              className='field'
              value={item.description}
              onChange={(e) => change(item.key, { description: e.target.value })}
            />
          </label>
          <label className='grid gap-1 text-sm'>
            Quantidade
            <input
              className='field'
              type='number'
              value={item.quantity}
              onChange={(e) => change(item.key, { quantity: e.target.value })}
            />
          </label>
          <label className='grid gap-1 text-sm'>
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
            className='button'
            disabled={items.length === 1}
            onClick={() => setItems(items.filter(({ key }) => key !== item.key))}
          >
            Remover
          </button>
        </fieldset>
      ))}
      <div className='flex gap-2'>
        <button type='button' className='button' onClick={() => setItems([...items, newItem()])}>
          Adicionar item
        </button>
        <button className='button-primary' disabled={busy}>
          {busy ? 'Criando…' : 'Criar solicitação'}
        </button>
      </div>
      <ApiErrorMessage error={error} />
      {created && (
        <p role='status' className='text-sm'>
          Solicitação criada como rascunho.{' '}
          <Link className='underline' href={`/requests/${created.id}`}>
            Abrir {created.title}
          </Link>
        </p>
      )}
    </form>
  );
}
