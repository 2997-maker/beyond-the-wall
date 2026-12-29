import type { Metadata } from 'next';
import { MeterApp } from '@/components/MeterApp';
import { getCategories, getSnapshot, parseLabState } from '@/lib/data';
import { getSiteUrl, SITE_NAME } from '@/lib/site';

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: '밤 11시 벽 너머 dB 계측기',
  description:
    'AI가 1위로 추천한 가전을 내 벽(석고보드 10 cm · ALC 12 cm · 철근콘크리트 20 cm) 너머로 통과시켜 밤 11시 dB(A)와 야간 기준 40 dB(A) 초과 여부를 재는 계측기. 벽 두께를 바꾸고 원본↔벽 통과 소리를 들어 보세요.',
  alternates: { canonical: '/meter' },
  openGraph: {
    title: '밤 11시 벽 너머 dB 계측기 · 옆집 벽 너머',
    description:
      'AI 추천 가전 5개 카테고리 상위 50개를 내 벽 너머로 통과시켜 밤 11시 dB(A)를 계산하는 계측기. 벽 두께 슬라이더와 원본↔벽 통과 소리.',
    url: '/meter',
    images: [{ url: '/api/og?page=meter', width: 1200, height: 630, alt: '옆집 벽 너머 — 밤 11시 벽 너머 dB 계측기' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '밤 11시 벽 너머 dB 계측기 · 옆집 벽 너머',
    description: 'AI 추천 가전을 내 벽 너머로 통과시켜 밤 11시 dB(A)를 재는 계측기.',
    images: ['/api/og?page=meter'],
  },
};

function firstValue(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function MeterPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const initial = parseLabState(sp);
  const hasExplicitWall = firstValue(sp.w) !== undefined || firstValue(sp.t) !== undefined;
  const categories = getCategories();
  const meta = getSnapshot().meta;
  const base = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${base}/meter#page`,
        url: `${base}/meter`,
        name: '밤 11시 벽 너머 dB 계측기',
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
        about: { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '계측기', item: `${base}/meter` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MeterApp
        initial={initial}
        categories={categories}
        weekLabel={meta.weekLabel}
        weekStart={meta.weekStart}
        hasExplicitWall={hasExplicitWall}
      />
    </>
  );
}
