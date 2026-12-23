import Link from 'next/link';

export default function RequestNotFound() {
  return (
    <>
      <h1 className='page-title'>Solicitação não encontrada</h1>
      <Link className='link text-sm' href='/requests'>
        Ver todas as solicitações
      </Link>
    </>
  );
}
