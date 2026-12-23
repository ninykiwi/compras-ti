import { brl } from '@/lib/format';
import { listCostCenters } from '@/services/cost-centers';

export const dynamic = 'force-dynamic'; // lê o banco a cada requisição

// Quanto do orçamento já saiu do disponível. Os valores exatos estão nas colunas ao lado.
function UsageBar({ budget, spent, reserved }: { budget: number; spent: number; reserved: number }) {
  const percent = (cents: number) => (budget > 0 ? (cents / budget) * 100 : 0);
  return (
    <div className='flex items-center gap-3'>
      <div aria-hidden className='flex h-2 w-28 shrink-0 overflow-hidden rounded-full bg-line'>
        <div className='bg-accent' style={{ width: `${percent(spent)}%` }} />
        <div className='bg-reserved' style={{ width: `${percent(reserved)}%` }} />
      </div>
      <span className='text-muted tabular-nums'>
        {percent(spent + reserved).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
      </span>
    </div>
  );
}

const Swatch = ({ color }: { color: string }) => (
  <span aria-hidden className={`mr-2 inline-block size-2 rounded-full ${color}`} />
);

export default function Home() {
  const centers = listCostCenters();
  return (
    <>
      <h1 className='page-title'>Orçamento por centro de custo</h1>
      <div className='panel overflow-x-auto'>
        <table className='table'>
          <thead>
            <tr>
              <th>Centro de custo</th>
              <th>Em uso</th>
              <th className='number'>Total</th>
              <th className='number'><Swatch color='bg-reserved' />Reservado</th>
              <th className='number'><Swatch color='bg-accent' />Gasto</th>
              <th className='number'>Disponível</th>
            </tr>
          </thead>
          <tbody>
            {centers.map((center) => (
              <tr key={center.id}>
                <td className='font-medium whitespace-nowrap'>{center.name}</td>
                <td>
                  <UsageBar budget={center.budgetCents} spent={center.spentCents} reserved={center.reservedCents} />
                </td>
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
