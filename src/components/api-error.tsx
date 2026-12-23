import type { ApiError } from '@/lib/api';

export function ApiErrorMessage({ error }: { error?: ApiError }) {
  if (!error) return null;
  return (
    <div role='alert' className='rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm'>
      <p className='font-medium text-danger'>{error.message}</p>
      <p className='mt-1 font-mono text-xs text-muted'>
        {[error.status, error.code].filter(Boolean).join(' ')} · como {error.userName}
      </p>
    </div>
  );
}
