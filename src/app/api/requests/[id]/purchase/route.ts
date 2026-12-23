import { currentUser, ok, route, type IdContext } from '@/lib/http';
import { purchaseRequest } from '@/services/requests';

export const POST = route(async (request: Request, { params }: IdContext) => {
  const { id } = await params;
  return ok(purchaseRequest(id, currentUser(request)));
});
