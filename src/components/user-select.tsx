'use client';

import { useSyncExternalStore } from 'react';
import { readUser, saveUser, serialize, subscribeUser, USERS } from '@/lib/current-user';
import { ROLE_LABELS } from '@/lib/format';

export function UserSelect() {
  // No servidor não há localStorage: a primeira renderização sai vazia e o React troca após hidratar.
  const current = useSyncExternalStore(
    subscribeUser,
    () => serialize(readUser()),
    () => '',
  );
  return (
    <label className='flex items-center gap-2 text-sm whitespace-nowrap text-muted'>
      Usuário atual
      <select className='field text-foreground' value={current} disabled={!current} onChange={(e) => saveUser(e.target.value)}>
        {!current && <option value=''>Carregando…</option>}
        {USERS.map((user) => (
          <option key={user.name} value={serialize(user)}>
            {user.name} · {ROLE_LABELS[user.role]}
          </option>
        ))}
      </select>
    </label>
  );
}
