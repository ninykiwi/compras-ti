import Link from 'next/link';

export default function RequestNotFound() {
  return (
    <>
      <h1 className='text-2xl font-semibold'>Solicitação não encontrada</h1>
      <Link className='text-sm underline' href='/requests'>
        Ver todas as solicitações
      </Link>
    </>
  );
}
