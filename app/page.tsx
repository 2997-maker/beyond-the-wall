import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KnockGate } from '@/components/KnockGate';
import { getCategories, getSnapshot, legacyMeterPath } from '@/lib/data';
import { getDiscovery } from '@/lib/insights';
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from '@/lib/site';

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

/** 홈 푸터 한 줄 링크 — 카테고리 5개는 짧은 이름으로 */
const FOOT_CATEGORIES: { id: string; label: string }[] = [
  { id: 'coffee', label: '커피머신' },
  { id: 'speakers', label: '스피커' },
  { id: 'vacuums', label: '청소기' },
  { id: 'air', label: '공기청정' },
  { id: 'major', label: '대형 가전' },
];

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  // 옛 공유 링크(/?c=…&i=…&w=…&t=…)는 계측기 화면(/meter)으로 그대로 잇는다
  const legacy = legacyMeterPath(sp);
  if (legacy) redirect(legacy);

  const snapshot = getSnapshot();
  const meta = snapshot.meta;
  const categories = getCategories();
  const discovery = getDiscovery(categories);
  const base = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: base,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: 'ko-KR',
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${base}/#app`,
        name: SITE_NAME,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        description: SITE_TAGLINE,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com' },
      },
      {
        '@type': 'ItemList',
        name: `GenRank ${meta.weekLabel} 가전 5개 카테고리 상위 50개`,
        numberOfItems: 50,
        itemListElement: categories.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          url: `${base}/category/${c.id}`,
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="gate">
        <header className="gate-head">
          <p className="eyebrow">
            GenRank {meta.weekLabel} · AI 순위 {meta.weekStart} 측정
          </p>
          <h1 className="gate-title">
            AI가 1위로 부른 가전, <em>밤 11시 벽 너머</em>에선 몇 dB?
          </h1>
        </header>

        <KnockGate />

        <footer className="gate-foot">
          <p className="gate-finding">
            <Link href="/items">
              석고보드 10 cm 기준, 상위 {discovery.total}개 중 <b>{discovery.over}개</b>가 야간 기준 초과 →
            </Link>
          </p>
          <nav className="gate-links" aria-label="둘러보기">
            <Link href="/meter">측정기</Link>
            <Link href="/items">상위 50</Link>
            {FOOT_CATEGORIES.map((c) => (
              <Link key={c.id} href={`/category/${c.id}`}>
                {c.label}
              </Link>
            ))}
            <Link href="/method">계산 방법</Link>
            <a href="https://www.genrank.com" target="_blank" rel="noreferrer noopener">
              GenRank.com
            </a>
          </nav>
          <p className="gate-attr">
            벽 통과 dB는 질량법칙 근사 추정치 · 출처: GenRank.com ({meta.weekLabel}, {meta.weekStart} 측정)
          </p>
        </footer>
      </main>
    </>
  );
}
