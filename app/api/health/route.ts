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
      fetchedAt: snapshot.meta.fetchedAt,
      source: snapshot.meta.source,
      schedule: 'weekly-mon-09:00-KST',
      note: '저장된 스냅샷 상태 (GenRank API 실시간 상태 아님 · 주간 수집 스크립트 전용)',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
