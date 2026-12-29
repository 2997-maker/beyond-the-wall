import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BASIS_LABEL, NIGHT_AIR_LEQ_DB, WALLS, formatDb, verdictOf } from '@/lib/acoustics';
import { getBrands, getBrand, brandHref } from '@/lib/brands';
import { categoryHref, getCategories, getSnapshot, itemHref, meterHref } from '@/lib/data';
import { genrankCategoryUrl, genrankEntityUrl, getSiteUrl, SITE_NAME } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return getBrands().map((b) => ({ slug: b.id }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const brand = getBrand(slug);
  if (!brand) return {};
  const meta = getSnapshot().meta;
  const title = `${brand.name} — GenRank ${meta.weekLabel} 상위 50개 중 ${brand.items.length}개, 밤 11시 벽 너머`;
  const description = `${brand.name}${brand.nameEn ? ` (${brand.nameEn})` : ''} 제품이 GenRank.com ${meta.weekLabel}(${meta.weekStart} 측정) 가전 5개 카테고리 상위 50개 항목에 ${brand.items.length}개 올랐습니다. 소음원 dB 확인 ${brand.measured}개 · 석고보드 10 cm 벽 통과 예상 초과 ${brand.over}개 · 제품별 근거 배지와 GenRank.com 원문 링크.`;
  const canonical = brandHref(brand.id);
  const og = `/api/og?page=brand&b=${encodeURIComponent(brand.id)}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, images: [{ url: og, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function BrandPage({ params }: PageProps) {
  const { slug } = await params;
  const brand = getBrand(slug);
  if (!brand) notFound();
  const meta = getSnapshot().meta;
  const categories = getCategories();
  const base = getSiteUrl();
  const gypsum = WALLS.gypsum;
  const cats = brand.categoryIds.map((id) => categories.find((c) => c.id === id)!).filter(Boolean);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${base}${brandHref(brand.id)}#page`,
        url: `${base}${brandHref(brand.id)}`,
        name: `${brand.name} — GenRank ${meta.weekLabel} 상위 50개 항목`,
        description: `${brand.name} 항목 ${brand.items.length}개의 석고보드 10 cm 벽 통과 예상 dB(A)와 소음원 dB 근거. 출처: GenRank.com (${meta.weekStart} 측정).`,
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com' },
      },
      {
        '@type': 'ItemList',
        name: `${brand.name} — GenRank ${meta.weekLabel} 상위 50개 중 ${brand.items.length}개`,
        numberOfItems: brand.items.length,
        itemListElement: brand.items.map((x, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: x.item.name,
          url: `${base}${itemHref(x.item.slug)}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '브랜드', item: `${base}/items` },
          { '@type': 'ListItem', position: 3, name: brand.name, item: `${base}${brandHref(brand.id)}` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="item-page brand-page">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <Link href="/items">상위 50개</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">브랜드 {brand.name}</span>
        </nav>

        <header className="item-head">
          <p className="eyebrow">
            BRAND · AI 순위 {meta.weekStart} 측정 · GenRank {meta.weekLabel} · 상위 50개 중 {brand.items.length}개
          </p>
          <h1>
            <em>{brand.name}</em>
            {brand.nameEn ? <span className="brand-en"> {brand.nameEn}</span> : null}
          </h1>
          <p className="item-sub">
            <span>
              GenRank.com {meta.weekLabel} ({meta.weekStart} 측정) 상위 50개 항목 중 <b>{brand.items.length}개</b>
            </span>
            <span>
              소음원 dB 확인 <b>{brand.measured}</b> · 추정 <b>{brand.estimate}</b>
            </span>
            <span>
              석고보드 {gypsum.defaultCm} cm 벽 통과 예상 초과 <b>{brand.over}</b>/{brand.items.length}
            </span>
            {brand.quietest && (
              <span>
                가장 조용한 항목(소음원 dB 확인) <b>{brand.quietest.item.name}</b> {formatDb(brand.quietest.db)} dB(A) · {BASIS_LABEL[brand.quietest.item.spec.basis]}
              </span>
            )}
          </p>
          <p className="item-links">
            <Link href="/items" className="link-line">
              ← 상위 50개 전체
            </Link>
            {cats.map((c) => (
              <Link key={c.id} href={categoryHref(c.id)} className="link-line">
                {c.shortName} 카테고리 →
              </Link>
            ))}
            {brand.quietest && (
              <Link
                href={meterHref({ c: brand.quietest.item.categoryId, i: brand.quietest.item.rank, w: 'gypsum', t: gypsum.defaultCm })}
                className="link-line"
              >
                가장 조용한 항목을 계측기에서 보기 →
              </Link>
            )}
          </p>
        </header>

        <section className="item-panel" aria-labelledby="brand-items-title">
          <h2 id="brand-items-title">
            {brand.name} — GenRank {meta.weekLabel} 상위 50개 중 {brand.items.length}개 항목
          </h2>
          <p className="item-p">
            옆 숫자는 구축 원룸 석고보드 {gypsum.defaultCm} cm 벽 통과 예상 dB(A)(질량법칙 근사)입니다. 배지는 그 항목의 소음원 dB 근거(제조사 공식·제3자 측정·추정)이며, 각
            행의 ↗는 GenRank.com 원문입니다.
          </p>
          <ol className="brand-list">
            {brand.items.map((x) => {
              const v = verdictOf(x.db);
              return (
                <li key={x.item.slug} className="brand-row">
                  <span className="brand-row-cat">{x.item.categoryShort.replace(/·.*$/, '')}</span>
                  <Link href={itemHref(x.item.slug)} className="brand-row-name">
                    {x.item.name}
                  </Link>
                  <span className={`basis basis--${x.item.spec.basis}`}>{BASIS_LABEL[x.item.spec.basis]}</span>
                  <span className="brand-row-db" data-verdict={v.id}>
                    {formatDb(x.db)} dB · {v.label}
                  </span>
                  <span className="brand-row-meta">
                    AI {x.item.rank}위 · {x.item.evidence}
                  </span>
                  <span className="brand-row-links">
                    <Link href={meterHref({ c: x.item.categoryId, i: x.item.rank, w: 'gypsum', t: gypsum.defaultCm })}>계측기에서 보기 →</Link>
                    <Link href={itemHref(x.item.slug)}>제품 상세 →</Link>
                    <a href={genrankEntityUrl(x.item.entityId)} target="_blank" rel="noreferrer noopener">
                      GenRank.com {x.item.name} 원문 ↗
                    </a>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="spec-foot">
            출처: GenRank.com {meta.weekLabel} ({meta.weekStart} 측정 · 방법론 {meta.methodologyVersion}) · 소음원 dB 근거와 벽 통과 근사는{' '}
            <Link href="/method">/method</Link> · 야간 기준 {NIGHT_AIR_LEQ_DB} dB(A)는 공동주택 층간소음 규칙 별표 비교 기준선 · 브랜드 묶음은 slug 접두사 규칙(
            <code>lib/brands.ts</code>)으로 정하며 GenRank.com의 공식 브랜드 분류가 아닙니다.
          </p>
          <p className="item-links brand-cat-links">
            GenRank.com 원문:{' '}
            {cats.map((c) => (
              <a key={c.id} href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener" className="link-line">
                {c.shortName} 랭킹 ↗
              </a>
            ))}
          </p>
        </section>
      </main>
    </>
  );
}
