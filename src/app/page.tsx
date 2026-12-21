import { listCostCenters } from '@/services/cost-centers';

export const dynamic = 'force-dynamic'; // lê o banco a cada requisição

const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function Home() {
  const centers = listCostCenters();
  return (
    <main className='mx-auto max-w-3xl p-8'>
      <h1 className='text-2xl font-semibold'>Compras de TI</h1>
      <ul className='mt-6 space-y-2'>
        {centers.map((c) => (
          <li key={c.id} className='flex justify-between rounded border p-3'>
            <span>{c.name}</span>
            <span>{brl(c.budgetCents)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}