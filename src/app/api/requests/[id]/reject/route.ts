import { z } from 'zod';
import { currentUser, ok, parseBody, route, type IdContext } from '@/lib/http';
import { rejectRequest } from '@/services/requests';

const rejectSchema = z.object({ reason: z.string().trim().min(1) });

export const POST = route(async (request: Request, { params }: IdContext) => {
  const { id } = await params;
  const user = currentUser(request);
  const { reason } = await parseBody(request, rejectSchema);
  return ok(rejectRequest(id, user, reason));
});
