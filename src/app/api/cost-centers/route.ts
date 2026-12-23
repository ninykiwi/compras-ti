import { ok, route } from '@/lib/http';
import { listCostCenters } from '@/services/cost-centers';

export const GET = route(() => ok(listCostCenters()));
