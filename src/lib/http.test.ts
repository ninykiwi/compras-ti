import { expect, it, vi } from 'vitest';
import { POST } from '@/app/api/requests/route';
import { errors } from './errors';
import { route } from './http';

it('AppError vira o status e o corpo dele', async () => {
  const response = await route(() => {
    throw errors.insufficientBudget();
  })();
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({
    error: { code: 'INSUFFICIENT_BUDGET', message: 'Saldo insuficiente no centro de custo.' },
  });
});

it('qualquer outro erro vira um 500 genérico, sem detalhes nem stack', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const response = await route(() => {
    throw new Error('SQLITE_ERROR: segredo');
  })();
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente.' },
  });
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

it('entrada inválida vira 400: sem usuário, JSON quebrado, sem itens, quantidade zero e centavos decimais', async () => {
  const user = { 'x-user-name': 'Ana', 'x-user-role': 'REQUESTER' };
  const item = { description: 'Mouse', quantity: 1, unitPriceCents: 100 };
  const body = (items: unknown[]) => JSON.stringify({ costCenterId: crypto.randomUUID(), title: 'Mouse', items });
  const cases: [Record<string, string>, string][] = [
    [{}, body([item])],
    [user, '{'],
    [user, body([])],
    [user, body([{ ...item, quantity: 0 }])],
    [user, body([{ ...item, unitPriceCents: 10.5 }])],
  ];
  for (const [headers, content] of cases) {
    const response = await POST(new Request('http://localhost/api/requests', { method: 'POST', headers, body: content }));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  }
});
