import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { WALLS, formatDb, verdictOf } from '@/lib/acoustics';
import { CATEGORY_IDS, flipCount, getCategories, getCategory, getSnapshot, itemHref, meterHref, nightOrder, questionHref, throughDbFor } from '@/lib/data';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, getSiteUrl, SITE_NAME } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORY_IDS.map((id) => ({ id }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const cat = getCategory(id);
  if (!cat) return {};
  const top = cat.items[0];
  const topDb = throughDbFor(top, 'gypsum', 10);
  const meta = getSnapshot().meta;
  const title = `${cat.name} — GenRank ${meta.weekLabel} AI 상위 10개, 밤 11시 벽 너머 ${formatDb(topDb)} dB(A)`;
  const description = `GenRank ${meta.weekLabel}(${meta.weekStart} 측정) ${cat.name} 카테고리 ${cat.brands}개 브랜드 중 AI가 가장 많이 부른 상위 10개. AI 1위 ${top.name} — 구축 원룸 석고보드 10 cm 벽 너머 ${formatDb(topDb)} dB(A). 제품별 공식 스펙과 벽별 통과 dB 비교.`;
  const canonical = `/category/${cat.id}`;
  const og = `/api/og?c=${cat.id}&i=1&w=gypsum&t=10`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, images: [{ url: og, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { id } = await params;
  const cat = getCategory(id);
  if (!cat) notFound();
  const base = getSiteUrl();
  const gypsum = WALLS.gypsum;
  const alc = WALLS.alc;
  const rc = WALLS.rc;
  const order = nightOrder(cat, 'gypsum', gypsum.defaultCm);
  const flips = flipCount(cat, 'gypsum', gypsum.defaultCm);
  const meta = getSnapshot().meta;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: `GenRank ${meta.weekLabel} ${cat.name} 상위 10개`,
        numberOfItems: cat.items.length,
        itemListElement: cat.items.map((it) => ({
          '@type': 'ListItem',
          position: it.rank,
          name: it.name,
          url: `${base}${itemHref(it.slug)}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: cat.name, item: `${base}/category/${cat.id}` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="item-page">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{cat.name}</span>
        </nav>

        <header className="item-head">
          <p className="eyebrow">
            GenRank {meta.weekLabel} · {meta.weekStart} 측정 · {cat.nameEn}
          </p>
          <h1>{cat.name}</h1>
          <p className="item-sub">
            <span>
              브랜드 <b>{cat.brands}</b>개
            </span>
            <span>
              질문 <b>{cat.questions}</b>개
            </span>
            <span>
              측정 주 <b>{cat.weekStart}</b>
            </span>
            <span>
              방법론 <b>{meta.methodologyVersion}</b>
            </span>
          </p>
          <p className="cat-desc">{cat.description}</p>
          <p className="item-links">
            <Link href={meterHref({ c: cat.id })} className="link-line">
              이 카테고리로 측정기 열기 →
            </Link>
            <a href={genrankCategoryUrl(cat.key)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank.com 원문 ↗
            </a>
          </p>
        </header>

        <section className="item-panel" aria-labelledby="cat-rank-title">
          <h2 id="cat-rank-title">AI 상위 10개와 야간 벽 너머 dB</h2>
          <p className="item-p">
            {cat.scenario}. 표는 기본 두께 기준 · AI 순위와 밤 11시 {gypsum.short} {gypsum.defaultCm} cm 순위가 다른 제품이 <b>{flips}/10</b>개.
          </p>
          <p className="spec-foot">
            기준 벽: {gypsum.name} {gypsum.short} {gypsum.defaultCm} cm · {alc.name} {alc.short} {alc.defaultCm} cm · {rc.name} {rc.short} {rc.defaultCm} cm
          </p>
          <div className="table-wrap">
            <table className="rank-table rank-table--wide">
              <thead>
                <tr>
                  <th scope="col">AI</th>
                  <th scope="col">제품</th>
                  <th scope="col">점수</th>
                  <th scope="col">언급</th>
                  <th scope="col">
                    석고 {gypsum.defaultCm} cm
                  </th>
                  <th scope="col">
                    ALC {alc.defaultCm} cm
                  </th>
                  <th scope="col">
                    RC {rc.defaultCm} cm
                  </th>
                  <th scope="col">밤 순위</th>
                  <th scope="col">GenRank.com</th>
                </tr>
              </thead>
              <tbody>
                {cat.items.map((it) => {
                  const g = throughDbFor(it, 'gypsum', gypsum.defaultCm);
                  const a = throughDbFor(it, 'alc', alc.defaultCm);
                  const r = throughDbFor(it, 'rc', rc.defaultCm);
                  const row = order.find((x) => x.item.slug === it.slug);
                  return (
                    <tr key={it.slug}>
                      <td>{it.rank}</td>
                      <th scope="row">
                        <Link href={itemHref(it.slug)}>{it.name}</Link>
                        <small className="row-kind">{it.spec.kind}</small>
                        <small className="row-evidence">{it.evidence}</small>
                      </th>
                      <td>{it.score.toFixed(1)}</td>
                      <td>
                        {it.mentions}/{it.trials}
                      </td>
                      <td>
                        <b>{formatDb(g)}</b>{' '}
                        <span className={`vdot vdot--${verdictOf(g).id}`} aria-hidden="true" />
                      </td>
                      <td>{formatDb(a)}</td>
                      <td>{formatDb(r)}</td>
                      <td>
                        {row?.nightRank}
                        {row && row.delta !== 0 && (
                          <span className={row.delta > 0 ? 'delta-up' : 'delta-down'}>
                            {row.delta > 0 ? ` ▲${row.delta}` : ` ▼${-row.delta}`}
                          </span>
                        )}
                      </td>
                      <td>
                        <a href={genrankEntityUrl(it.entityId)} target="_blank" rel="noreferrer noopener" aria-label={`${it.name} GenRank 원문`}>
                          원문 ↗
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="spec-foot">
            출처: GenRank.com ({meta.weekLabel}, {meta.weekStart} 측정, 방법론 {meta.methodologyVersion}) · 벽 통과 dB는 질량법칙 근사 추정치이며 실제 현장 측정값이 아닙니다.
          </p>
        </section>

        <section className="item-panel" aria-labelledby="cat-q-title">
          <h2 id="cat-q-title">이 카테고리에서 AI에게 실제로 묻는 질문</h2>
          <ul className="q-list">
            {cat.topQuestions.map((q) => (
              <li key={q.slug}>
                <Link href={questionHref(q.slug)}>{q.text}</Link>{' '}
                <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noreferrer noopener">
                  GenRank ↗
                </a>
              </li>
            ))}
          </ul>
        </section>

        <nav className="cat-nav" aria-label="다른 카테고리">
          {getCategories()
            .filter((c) => c.id !== cat.id)
            .map((c) => (
              <Link key={c.id} href={`/category/${c.id}`} className="cat-nav-link">
                {c.shortName} →
              </Link>
            ))}
        </nav>
      </main>

      <footer className="site-foot">
        <div className="site-foot-in">
          <p className="foot-attr">
            랭킹·점수·언급 데이터: <b>출처: GenRank.com</b> ({meta.weekLabel}, {meta.weekStart} 측정)
          </p>
          <p className="foot-note">벽 통과 dB는 질량법칙 기반 근사 추정치이며 실제 현장 측정값이 아닙니다.</p>
        </div>
      </footer>
    </>
  );
}
