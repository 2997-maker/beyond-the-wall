import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { WALLS, formatDb, verdictOf } from '@/lib/acoustics';
import {
  categoryHref,
  getAllQuestions,
  getQuestion,
  getSnapshot,
  itemHref,
  meterHref,
  nightOrder,
  questionHref,
  throughDbFor,
} from '@/lib/data';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, getSiteUrl, SITE_NAME } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllQuestions().map((q) => ({ slug: q.slug }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug: raw } = await params;
  const q = getQuestion(safeDecode(raw)) ?? getQuestion(raw);
  if (!q) return {};
  const top = q.category.items[0];
  const db = throughDbFor(top, 'gypsum', WALLS.gypsum.defaultCm);
  const title = `"${q.text}" — ${q.category.name} AI 추천 1위 ${top.name}, 밤 11시 벽 너머 ${formatDb(db)} dB(A)`;
  const description = `GenRank.com이 실제 AI 답변에서 모은 질문 "${q.text}"의 카테고리(${q.category.name}) 상위 10개. AI 1위 ${top.name} — 구축 원룸 석고보드 10 cm 벽 너머 ${formatDb(db)} dB(A), ${verdictOf(db).label}. 제품별 근거와 GenRank 원문 링크.`;
  const canonical = questionHref(q.slug);
  const og = `/api/og?page=question&q=${encodeURIComponent(q.slug)}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, images: [{ url: og, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function QuestionPage({ params }: PageProps) {
  const { slug: raw } = await params;
  const q = getQuestion(safeDecode(raw)) ?? getQuestion(raw);
  if (!q) notFound();
  const { category: cat } = q;
  const base = getSiteUrl();
  const meta = getSnapshot().meta;
  const gypsum = WALLS.gypsum;
  const order = nightOrder(cat, 'gypsum', gypsum.defaultCm);
  const top = cat.items[0];
  const topDb = throughDbFor(top, 'gypsum', gypsum.defaultCm);
  const siblings = cat.topQuestions.filter((x) => x.slug !== q.slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: q.text,
        description: `${cat.name} 카테고리의 GenRank.com 질문. 이 질문이 속한 카테고리의 AI 상위 10개와 밤 11시 벽 너머 dB.`,
        inLanguage: 'ko-KR',
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: genrankQuestionUrl(q.slug) },
        mainEntity: { '@type': 'Question', name: q.text, text: q.text },
      },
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
          { '@type': 'ListItem', position: 2, name: cat.name, item: `${base}${categoryHref(cat.id)}` },
          { '@type': 'ListItem', position: 3, name: q.text, item: `${base}${questionHref(q.slug)}` },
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
          <Link href={categoryHref(cat.id)}>{cat.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">질문</span>
        </nav>

        <header className="item-head">
          <p className="eyebrow">
            GenRank 질문 · {cat.name} · AI 순위 {meta.weekStart} 측정
          </p>
          <h1 className="q-title">“{q.text}”</h1>
          <p className="item-sub">
            <span>
              카테고리 <b>{cat.name}</b>
            </span>
            <span>
              브랜드 <b>{cat.brands}</b>개 중 상위 {cat.items.length}개
            </span>
            <span>
              측정 주 <b>{meta.weekStart}</b>
            </span>
          </p>
          <p className="item-links">
            <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank.com 질문 원문 ↗
            </a>
            <Link href={categoryHref(cat.id)} className="link-line">
              {cat.name} 카테고리 페이지 →
            </Link>
            <Link href={meterHref({ c: cat.id })} className="link-line">
              측정기에서 이 카테고리로 열기 →
            </Link>
          </p>
        </header>

        <section className="item-panel" aria-labelledby="q-top-title">
          <h2 id="q-top-title">이 질문이 속한 카테고리, AI 상위 10개와 밤 11시 벽 너머 dB</h2>
          <p className="item-p">
            {cat.scenario}. 아래는 구축 원룸 석고보드 {gypsum.defaultCm} cm 기준 추정 dB(A) — AI 순위와 밤 순위가 다른 제품에는 화살표를 붙였습니다. 같은 dB는 공동 순위.
          </p>
          <div className="table-wrap">
            <table className="rank-table">
              <caption>
                {cat.name} AI 상위 10개 · {meta.weekStart} 측정 · 출처: GenRank.com
              </caption>
              <thead>
                <tr>
                  <th scope="col">AI</th>
                  <th scope="col">제품</th>
                  <th scope="col">석고 {gypsum.defaultCm} cm</th>
                  <th scope="col">판정</th>
                  <th scope="col">밤 순위</th>
                  <th scope="col">GenRank.com</th>
                </tr>
              </thead>
              <tbody>
                {cat.items.map((it) => {
                  const db = throughDbFor(it, 'gypsum', gypsum.defaultCm);
                  const v = verdictOf(db);
                  const row = order.find((x) => x.item.slug === it.slug);
                  return (
                    <tr key={it.slug}>
                      <td>{it.rank}</td>
                      <th scope="row">
                        <Link href={itemHref(it.slug)}>{it.name}</Link>
                        <small className="row-kind">{it.spec.kind}</small>
                        <small className="row-evidence">{it.evidence}</small>
                      </th>
                      <td>
                        <b>{formatDb(db)}</b>
                      </td>
                      <td>
                        <span className={`vdot vdot--${v.id}`} aria-hidden="true" />
                        {v.label}
                      </td>
                      <td>
                        {row?.nightRank}
                        {row?.tied ? ' (공동)' : ''}
                        {row && row.delta !== 0 && !row.tied && (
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
            AI 1위 {top.name} — {formatDb(topDb)} dB(A), {verdictOf(topDb).label}. 출처: GenRank.com ({meta.weekLabel}, {meta.weekStart} 측정, 방법론 {meta.methodologyVersion}) ·{' '}
            <a href={genrankCategoryUrl(cat.key)} target="_blank" rel="noreferrer noopener">
              {cat.name} GenRank.com 원문 ↗
            </a>
          </p>
        </section>

        <section className="item-panel" aria-labelledby="q-more-title">
          <h2 id="q-more-title">이 카테고리의 다른 질문</h2>
          <ul className="q-list">
            {siblings.map((s) => (
              <li key={s.slug}>
                <Link href={questionHref(s.slug)}>{s.text}</Link>{' '}
                <a href={genrankQuestionUrl(s.slug)} target="_blank" rel="noreferrer noopener">
                  GenRank ↗
                </a>
              </li>
            ))}
          </ul>
          <p className="spec-foot">
            <Link href="/method">계산 방법과 한계 →</Link>
          </p>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-foot-in">
          <p className="foot-attr">
            랭킹·점수·AI 언급 데이터: <b>출처: GenRank.com</b> ({meta.weekLabel}, {meta.weekStart} 측정)
          </p>
          <p className="foot-note">벽 통과 dB는 질량법칙 기반 근사 추정치이며 실제 현장 측정값이 아닙니다.</p>
        </div>
      </footer>
    </>
  );
}
