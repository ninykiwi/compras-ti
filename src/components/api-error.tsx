import type { ApiError } from '@/lib/api';

export function ApiErrorMessage({ error }: { error?: ApiError }) {
  if (!error) return null;
  return (
    <div role='alert' className='rounded border border-red-600/40 bg-red-600/10 p-3 text-sm'>
      <p className='font-medium'>{error.message}</p>
      <p className='mt-1 font-mono text-xs opacity-70'>
        {[error.status, error.code].filter(Boolean).join(' ')} · como {error.userName}
      </p>
    </div>
  );
}
