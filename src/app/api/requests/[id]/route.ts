import { ok, route, type IdContext } from '@/lib/http';
import { getRequest } from '@/services/requests';

export const GET = route(async (_request: Request, { params }: IdContext) => {
  const { id } = await params;
  return ok(getRequest(id));
});
