import { z } from 'zod';
import { purchaseRequests } from '@/db/schema';
import { currentUser, ok, parse, parseBody, route } from '@/lib/http';
import { createRequest, listRequests } from '@/services/requests';

const createSchema = z.object({
  costCenterId: z.uuid(),
  title: z.string().trim().min(1),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1),
        quantity: z.int().positive(),
        unitPriceCents: z.int().positive(),
      }),
    )
    .min(1)
    // Acima disso a soma perde precisão e deixa de ser um inteiro exato.
    .refine(
      (items) => Number.isSafeInteger(items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0)),
      'O valor total é alto demais.',
    ),
});

const filtersSchema = z.object({
  status: z.enum(purchaseRequests.status.enumValues).optional(),
  costCenterId: z.uuid().optional(),
});

export const GET = route((request: Request) => {
  const filters = parse(filtersSchema, Object.fromEntries(new URL(request.url).searchParams));
  return ok(listRequests(filters));
});

export const POST = route(async (request: Request) => {
  const user = currentUser(request);
  const input = await parseBody(request, createSchema);
  return ok(createRequest(user, input), 201);
});
