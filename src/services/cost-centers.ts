import { db } from '@/db/client';
import { costCenters } from '@/db/schema';

export function listCostCenters() {
  return db.select().from(costCenters).all();
}