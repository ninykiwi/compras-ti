import { NextResponse } from 'next/server';
import { listCostCenters } from '@/services/cost-centers';

export function GET() {
  return NextResponse.json({ data: listCostCenters() });
}