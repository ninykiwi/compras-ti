import type { CurrentUser } from '@/services/requests';

// Usuários de demonstração. Há dois gerentes para testar a autoaprovação: um cria e o outro aprova.
export const USERS: CurrentUser[] = [
  { name: 'Ana', role: 'REQUESTER' },
  { name: 'Bia', role: 'MANAGER' },
  { name: 'Davi', role: 'MANAGER' },
  { name: 'Carla', role: 'DIRECTOR' },
];

const KEY = 'compras-ti:user';
const CHANGED = 'compras-ti:user-changed';

export const serialize = ({ name, role }: CurrentUser) => JSON.stringify({ name, role });

// Só no navegador. Um valor desconhecido no localStorage volta para o primeiro usuário.
export function readUser(): CurrentUser {
  const saved = localStorage.getItem(KEY);
  return USERS.find((user) => serialize(user) === saved) ?? USERS[0];
}

export function saveUser(serialized: string) {
  localStorage.setItem(KEY, serialized);
  window.dispatchEvent(new Event(CHANGED));
}

// 'storage' avisa as outras abas; CHANGED avisa a própria.
export function subscribeUser(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}
