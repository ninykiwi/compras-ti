import { brl } from '@/lib/format';
import { listCostCenters } from '@/services/cost-centers';

export const dynamic = 'force-dynamic'; // lê o banco a cada requisição

export default function Home() {
  const centers = listCostCenters();
  return (
    <>
      <h1 className='text-2xl font-semibold'>Orçamento por centro de custo</h1>
      <div className='overflow-x-auto'>
        <table className='table'>
          <thead>
            <tr>
              <th>Centro de custo</th>
              <th className='number'>Total</th>
              <th className='number'>Reservado</th>
              <th className='number'>Gasto</th>
              <th className='number'>Disponível</th>
            </tr>
          </thead>
          <tbody>
            {centers.map((center) => (
              <tr key={center.id}>
                <td>{center.name}</td>
                <td className='number'>{brl(center.budgetCents)}</td>
                <td className='number'>{brl(center.reservedCents)}</td>
                <td className='number'>{brl(center.spentCents)}</td>
                <td className='number font-semibold'>{brl(center.availableCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
