import { readUser } from './current-user';

// userName: quem fez a chamada. O seletor pode ter mudado quando o erro aparece.
export type ApiError = { status?: number; code: string; message: string; userName: string };
export type ApiResult<T> = { data: T; error?: undefined } | { data?: undefined; error: ApiError };

// POST na API como o usuário escolhido no seletor. Nunca lança: o erro volta para ser mostrado na tela.
export async function post<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
  const user = readUser();
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-user-name': user.name, 'x-user-role': user.role },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = await response.json();
    return response.ok ? { data: result.data } : { error: { ...result.error, status: response.status, userName: user.name } };
  } catch {
    const message = 'Não foi possível falar com o servidor. Tente novamente.';
    return { error: { code: 'NETWORK_ERROR', message, userName: user.name } };
  }
}
