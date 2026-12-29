import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFoot } from '@/components/SiteFoot';
import { WeeklyWatch } from '@/components/WeeklyWatch';
import { NIGHT_AIR_LEQ_DB, WALLS } from '@/lib/acoustics';
import { getCategories, getSnapshot } from '@/lib/data';
import { getMeasuredDiscovery } from '@/lib/insights';
import { genrankCategoryUrl, getSiteUrl, SITE_NAME } from '@/lib/site';
import { nextWeekInfo } from '@/lib/weekly';

export async function generateMetadata(): Promise<Metadata> {
  const meta = getSnapshot().meta;
  const discovery = getMeasuredDiscovery(getCategories());
  const next = nextWeekInfo(meta.weekStart);
  const title = '내 벽 · 주간 변화 — 내 벽 기준 초과/통과를 매주 비교';
  const description = `내 벽(석고보드 10 cm·ALC 12 cm·RC 20 cm)과 관심 가전 카테고리를 저장해 두고, GenRank.com ${meta.weekLabel}(${meta.weekStart} 측정) 대비 다음 측정 주(${next.nextWeekLabel} · ${next.nextWeekStart} 측정)의 야간 ${NIGHT_AIR_LEQ_DB} dB(A) 초과/통과 변화를 확인합니다. 이번 주 소음원 dB 확인 ${discovery.measuredTotal}개 중 벽 통과 예상 초과 ${discovery.measuredOver}개 · 주간 리마인드 .ics 다운로드.`;
  const og = '/api/og?page=watch';
  return {
    title,
    description,
    alternates: { canonical: '/watch' },
    openGraph: {
      title,
      description,
      url: '/watch',
      images: [{ url: og, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default function WatchPage() {
  const snapshot = getSnapshot();
  const meta = snapshot.meta;
  const categories = getCategories();
  const base = getSiteUrl();
  const discovery = getMeasuredDiscovery(categories);
  const next = nextWeekInfo(meta.weekStart);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${base}/watch#page`,
        url: `${base}/watch`,
        name: '내 벽 · 주간 변화 — 옆집 벽 너머',
        description:
          '내 벽과 관심 카테고리를 저장하고 GenRank.com 새 측정 주가 반영될 때 지난주 대비 야간 40 dB(A) 초과/통과 변화를 확인한다.',
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '내 벽 · 주간 변화', item: `${base}/watch` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: '주간 변화는 어떻게 계산되나요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `이 기기(localStorage)에 저장된 지난 측정 주 스냅샷과 현재 사이트의 GenRank.com 스냅샷(${meta.weekLabel}, ${meta.weekStart} 측정)을 같은 내 벽 조건으로 다시 계산해 비교합니다. 저장된 지난 스냅샷이 없으면 비교할 데이터가 없다고 표시하며 과거 수치를 지어내지 않습니다.`,
            },
          },
          {
            '@type': 'Question',
            name: '다음 측정 주는 언제인가요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${next.nextWeekLabel}(${next.nextWeekStart} 측정)이며, GitHub Actions가 ${next.refreshLabel}에 GenRank.com API v2 스냅샷을 다시 받아 PR을 열고 검토 후 병합하면 반영됩니다. 주간 리마인드 .ics 파일로 캘린더에 넣을 수 있습니다.`,
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="item-page watch-page">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">내 벽 · 주간 변화</span>
        </nav>
        <header className="item-head">
          <p className="eyebrow">
            MY WALL · WEEKLY · AI 순위 {meta.weekStart} 측정 · GenRank {meta.weekLabel}
          </p>
          <h1>
            내 벽 · <em>주간 변화</em>
          </h1>
          <p className="item-sub">
            <span>
              내 벽 저장 <b>석고보드 {WALLS.gypsum.defaultCm} cm · ALC {WALLS.alc.defaultCm} cm · RC {WALLS.rc.defaultCm} cm</b>
            </span>
            <span>
              이번 주 <b>{meta.weekLabel} ({meta.weekStart} 측정)</b>
            </span>
            <span>
              다음 측정 주 <b>{next.nextWeekLabel} ({next.nextWeekStart} 측정)</b>
            </span>
            <span>
              소음원 dB 확인 · 벽 통과 예상 초과 <b>{discovery.measuredOver}/{discovery.measuredTotal}</b>
            </span>
          </p>
          <p className="item-links">
            <Link href="/" className="link-line">
              ← 두드림 진단
            </Link>
            <Link href="/meter" className="link-line">
              계측기
            </Link>
            <Link href="/compare" className="link-line">
              대안 비교
            </Link>
            <Link href="/method" className="link-line">
              계산 방법
            </Link>
          </p>
        </header>

        {/* JS를 꺼도 읽히는 SSR 요약 — 이번 주 실측 사실과 다음 측정 주 안내 */}
        <section className="item-panel watch-ssr" aria-labelledby="watch-ssr-title">
          <h2 id="watch-ssr-title">이번 주 요약 — {meta.weekLabel} ({meta.weekStart} 측정)</h2>
          <p className="item-p">{discovery.headline}</p>
          <p className="spec-foot">{discovery.support}</p>
          <p className="item-p">
            이 화면은 <b>내 벽 저장</b>(<code>btw.wall.v1</code>) · <b>관심 카테고리 체크</b> · <b>주간 변화 확인</b> · <b>주간 리마인드 .ics</b>를
            제공합니다. 이번 주 스냅샷을 이 기기에 저장해 두면, 다음 측정 주({next.nextWeekLabel} · {next.nextWeekStart} 측정, 수집 예약{' '}
            {next.refreshLabel} → PR 검토 후 병합·반영)가 반영됐을 때 직전 주면 지난주 대비, 건너뛰었으면 마지막 저장 주 대비 초과/통과 변화를 보여줍니다.
          </p>
          <ul className="watch-ssr-cats">
            {discovery.byCategory.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.id}`}>{c.shortName}</Link> — 소음원 dB 확인 <b>{c.measuredOver}/{c.measured}</b>
                {c.measured === 0 ? ' (제조사 dB 미공개 · 전부 추정)' : ''} · 벽 통과 예상 초과(추정 포함) {c.over}/{c.total} ·{' '}
                <a href={genrankCategoryUrl(categories.find((x) => x.id === c.id)!.key)} target="_blank" rel="noreferrer noopener">
                  GenRank.com 원문 ↗
                </a>
              </li>
            ))}
          </ul>
        </section>

        <WeeklyWatch
          categories={categories}
          weekStart={meta.weekStart}
          weekLabel={meta.weekLabel}
          siteUrl={base}
          measuredLine={discovery.headline}
        />
      </main>
      <SiteFoot />
    </>
  );
}
