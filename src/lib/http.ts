import { z } from 'zod';
import type { CurrentUser } from '@/services/requests';
import { AppError, errors } from './errors';

z.config(z.locales.pt());

export type IdContext = { params: Promise<{ id: string }> };

const userSchema = z.object({
  'x-user-name': z.string().trim().min(1),
  'x-user-role': z.enum(['REQUESTER', 'MANAGER', 'DIRECTOR']),
});

export const ok = (data: unknown, status = 200) => Response.json({ data }, { status });

// AppError vira o status dele. Qualquer outro erro vai só para o log e vira um 500 genérico.
export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const { code, message, status } = error;
    return Response.json({ error: { code, message } }, { status });
  }
  console.error(error);
  return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente.' } }, { status: 500 });
}

export function route<Args extends unknown[]>(handler: (...args: Args) => Response | Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw errors.validation(
    result.error.issues.map(({ path, message }) => (path.length ? `${path.join('.')}: ${message}` : message)).join('; '),
  );
}

export async function parseBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const body = await request.json().catch(() => {
    throw errors.validation('O corpo precisa ser um JSON válido.');
  });
  return parse(schema, body);
}

export function currentUser(request: Request): CurrentUser {
  const user = parse(userSchema, {
    'x-user-name': request.headers.get('x-user-name') ?? undefined,
    'x-user-role': request.headers.get('x-user-role') ?? undefined,
  });
  return { name: user['x-user-name'], role: user['x-user-role'] };
}
