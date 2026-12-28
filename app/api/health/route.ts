import { NextResponse } from 'next/server';
import { getAllItems, getCategories, getSnapshot } from '@/lib/data';

export const dynamic = 'force-static';

export function GET() {
  const snapshot = getSnapshot();
  return NextResponse.json(
    {
      ok: true,
      service: 'beyond-the-wall',
      week: snapshot.meta.weekLabel,
      weekStart: snapshot.meta.weekStart,
      methodologyVersion: snapshot.meta.methodologyVersion,
      categories: getCategories().length,
      items: getAllItems().length,
      generatedAt: snapshot.meta.generatedAt,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
