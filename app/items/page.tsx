import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFoot } from '@/components/SiteFoot';
import { WALLS, formatDb, verdictOf } from '@/lib/acoustics';
import {
  categoryHref,
  getCategories,
  getSnapshot,
  itemHref,
  meterHref,
  throughDbFor,
  weeklyMovers,
} from '@/lib/data';
import { getDiscovery, getFlipHighlights, topKeptCount } from '@/lib/insights';
import { genrankCategoryUrl, genrankEntityUrl, getSiteUrl, SITE_NAME } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const meta = getSnapshot().meta;
  const discovery = getDiscovery(getCategories());
  const title = `상위 ${discovery.total}개 — AI 순위와 밤 11시 벽 너머 순위`;
  const description = `GenRank.com ${meta.weekLabel}(${meta.weekStart} 측정) AI가 부른 가전 5개 카테고리 상위 ${discovery.total}개 항목. 석고보드 10 cm 벽 너머 밤 11시 기준 상위 ${discovery.total}개 중 ${discovery.over}개가 야간 기준 40 dB(A) 초과 — 카테고리별 AI 1위→밤 순위 뒤집기 표, 이번 주 오른 제품, ${discovery.total}개 전체 목록과 근거·GenRank 원문 링크.`;
  const ogDesc = `석고보드 10 cm 벽 너머, 상위 ${discovery.total}개 중 ${discovery.over}개가 야간 기준 초과. AI 1위가 밤에도 1위인 카테고리는 5곳 중 1곳뿐.`;
  return {
    title,
    description,
    alternates: { canonical: '/items' },
    openGraph: {
      title: `${title} · 옆집 벽 너머`,
      description: ogDesc,
      url: '/items',
      images: [{ url: '/api/og', width: 1200, height: 630, alt: '옆집 벽 너머 — 상위 50개와 밤 11시 벽 너머 순위' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} · 옆집 벽 너머`,
      description: ogDesc,
      images: ['/api/og'],
    },
  };
}

const DEFAULT_WALL = WALLS.gypsum;
const DEFAULT_CM = DEFAULT_WALL.defaultCm;

export default function ItemsPage() {
  const snapshot = getSnapshot();
  const meta = snapshot.meta;
  const categories = getCategories();
  const base = getSiteUrl();

  const discovery = getDiscovery(categories);
  const flipRows = getFlipHighlights(categories);
  const movers = weeklyMovers(categories, 5);
  const kept = topKeptCount(categories);
  const sharpest = discovery.sharpest;

  const heroRows = categories.map((c) => {
    const top = c.items[0];
    const db = throughDbFor(top, 'gypsum', DEFAULT_CM);
    return { cat: c, top, db, verdict: verdictOf(db), evidence: top.evidence };
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${base}/items#page`,
        url: `${base}/items`,
        name: `GenRank ${meta.weekLabel} 가전 5개 카테고리 상위 50개 — 밤 11시 벽 너머`,
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
      },
      {
        '@type': 'ItemList',
        name: `GenRank ${meta.weekLabel} 가전 5개 카테고리 상위 50개`,
        numberOfItems: 50,
        itemListElement: categories.flatMap((c) =>
          c.items.map((it) => ({
            '@type': 'ListItem',
            position: it.rank,
            name: it.name,
            url: `${base}${itemHref(it.slug)}`,
          })),
        ),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '상위 50개', item: `${base}/items` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="items-page">
        <header className="items-head">
          <p className="eyebrow">
            ALL {discovery.total} ITEMS · AI 순위 {meta.weekStart} 측정 · GenRank {meta.weekLabel}
          </p>
          <h1 className="items-title">
            석고보드 {DEFAULT_CM} cm 벽 너머, 상위 {discovery.total}개 중 <em>{discovery.over}개</em>가 야간 기준 초과
          </h1>
          <p className="disc-line">{discovery.headline}</p>
          <p className="disc-support">
            {discovery.support} ·{' '}
            <Link href="/method" className="link-line">
              센 방법 →
            </Link>
          </p>
        </header>

        <div className="hero-strip" aria-label="카테고리별 AI 1위의 야간 벽 통과 소음">
          {heroRows.map(({ cat, top, db, verdict, evidence }, idx) => (
            <Link key={cat.id} href={meterHref({ c: cat.id })} className="hero-cell">
              <span className="hero-cell-no">0{idx + 1}</span>
              <span className="hero-cell-cat">{cat.shortName}</span>
              <span className="hero-cell-name">AI 1위 · {top.name}</span>
              <span className="hero-cell-ev">{evidence}</span>
              <span className="hero-cell-db" data-verdict={verdict.id}>
                {formatDb(db)}
                <small>{db <= 0 ? 'dB 미만' : 'dB'}</small>
              </span>
            </Link>
          ))}
        </div>
        <p className="hero-footnote">
          기준: 구축 원룸 · 석고보드 {DEFAULT_CM} cm · 밤 11시 · 옆집 1 m → 내 방 1 m · 음향 숫자는 제조사·제3자 실측과 가정으로 계산한 벽 통과 예상값(질량법칙
          근사) ·{' '}
          <Link href="/compare" className="link-line">
            AI 1위와 이 벽을 통과하는 대안 나란히 비교 →
          </Link>
        </p>

        <section className="sec flip-sec" aria-labelledby="flip-title">
          <div className="sec-head">
            <p className="eyebrow">
              RANK FLIP · {meta.weekLabel} · {meta.weekStart} 측정
            </p>
            <h2 id="flip-title">AI 1위, 밤 11시 벽 너머에서도 1위일까</h2>
            <p className="sec-lede">
              구축 원룸 · 석고보드 {DEFAULT_CM} cm 기준. 5개 카테고리 중 AI 1위가 밤에도 1위를 지킨 곳은 <b>{kept}곳</b>
              {sharpest
                ? ` — ${sharpest.categoryShort} AI 1위는 ${sharpest.topName}, ${formatDb(sharpest.topDb)} dB로 밤 ${sharpest.fallerNightRank}위까지 내려갑니다(${sharpest.fallerEvidence}).`
                : '.'}
            </p>
          </div>
          <div className="table-wrap">
            <table className="rank-table">
              <caption>
                카테고리별 AI 1위 제품의 밤 순위와 순위가 바뀐 제품 수 (구축 원룸 석고보드 {DEFAULT_CM} cm · {meta.weekStart} 측정)
              </caption>
              <thead>
                <tr>
                  <th scope="col">카테고리</th>
                  <th scope="col">AI 1위</th>
                  <th scope="col">AI 1위의 밤 순위</th>
                  <th scope="col">순위 바뀐 제품</th>
                  <th scope="col">GenRank.com</th>
                </tr>
              </thead>
              <tbody>
                {flipRows.map((r) => {
                  const cat = categories.find((c) => c.id === r.id)!;
                  const top = cat.items[0];
                  return (
                    <tr key={r.id}>
                      <th scope="row">
                        <Link href={categoryHref(cat.id)}>{cat.shortName}</Link>
                      </th>
                      <td>
                        <Link href={itemHref(top.slug)}>{top.name}</Link>
                      </td>
                      <td>
                        {r.nightRank}위 <span className="dim">({formatDb(r.db)} dB)</span>
                      </td>
                      <td>
                        {r.flips}/{r.total}
                      </td>
                      <td className="row-src">
                        <a href={genrankEntityUrl(top.entityId)} target="_blank" rel="noreferrer noopener">
                          제품 ↗
                        </a>
                        <a href={genrankCategoryUrl(cat.key)} target="_blank" rel="noreferrer noopener">
                          카테고리 ↗
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="sec week-sec" aria-labelledby="week-title">
          <div className="sec-head">
            <p className="eyebrow">
              WEEKLY · {meta.previousWeek} → {meta.weekStart} 측정
            </p>
            <h2 id="week-title">이번 주 AI 순위가 오른 제품</h2>
          </div>
          <ol className="week-list">
            {movers.map((m) => (
              <li key={m.item.slug}>
                <span className="week-cat">{m.item.categoryShort}</span>
                <Link href={itemHref(m.item.slug)} className="week-name">
                  {m.item.name}
                </Link>
                <span className="week-rank">
                  {m.previousRank}위 → <b>{m.item.rank}위</b> <span className="delta-up">▲{m.delta}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="week-note">
            GenRank {meta.weekLabel} ({meta.weekStart} 측정) · 지난주({meta.previousWeek}) 대비 상승 폭 · 매주 월요일 09:00 새 측정 주로 자동 갱신됩니다
          </p>
        </section>

        <section className="sec index-sec" id="index" aria-labelledby="index-title">
          <div className="sec-head">
            <p className="eyebrow">
              ALL {discovery.total} ITEMS · AI 순위 {meta.weekStart} 측정 · {meta.weekLabel}
            </p>
            <h2 id="index-title">5개 카테고리, AI가 부른 상위 50개 항목</h2>
            <p className="sec-lede">
              옆 숫자는 구축 원룸 석고보드 {DEFAULT_CM} cm 벽 너머 벽 통과 예상 dB(A)입니다. 50개는 모델·시리즈·브랜드 항목을 포함한 GenRank 상위 50개
              항목입니다. 각 숫자 아래 한 줄이 그 dB의 근거이고, <b>상세</b>는 제품 페이지, ↗는 GenRank.com 원문입니다.
            </p>
          </div>
          <div className="index-grid">
            {categories.map((c) => (
              <article key={c.id} className="index-cat">
                <header className="index-cat-head">
                  <h3>
                    <Link href={categoryHref(c.id)}>{c.name}</Link>
                  </h3>
                  <p className="index-cat-meta">
                    브랜드 {c.brands}개 · 질문 {c.questions}개 · 상위 {c.items.length}개 · {c.weekStart} 측정
                  </p>
                </header>
                <ol className="index-list">
                  {c.items.map((it) => {
                    const db = throughDbFor(it, 'gypsum', DEFAULT_CM);
                    const v = verdictOf(db);
                    return (
                      <li key={it.slug} className="index-item">
                        <Link href={itemHref(it.slug)} className="index-row">
                          <span className="index-rank">{it.rank}</span>
                          <span className="index-name">
                            {it.name}
                            <small>{it.evidence}</small>
                          </span>
                          <span className="index-db" data-verdict={v.id}>
                            {formatDb(db)}
                          </span>
                          <span className="index-more">상세</span>
                        </Link>
                        <a
                          className="index-src"
                          href={genrankEntityUrl(it.entityId)}
                          target="_blank"
                          rel="noreferrer noopener"
                          aria-label={`${it.name} GenRank 원문`}
                        >
                          ↗
                        </a>
                      </li>
                    );
                  })}
                </ol>
                <p className="index-cat-foot">
                  <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener">
                    {c.name} GenRank.com 원문 ↗
                  </a>
                  <span>·</span>
                  <span>출처: GenRank.com ({c.weekStart} 측정)</span>
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFoot />
    </>
  );
}
