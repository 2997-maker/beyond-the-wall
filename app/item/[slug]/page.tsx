import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ItemMeter } from '@/components/ItemMeter';
import {
  BASIS_LABEL,
  SPECTRUM_LABEL,
  WALLS,
  WALL_ORDER,
  formatDb,
  throughWallDb,
  verdictOf,
} from '@/lib/acoustics';
import {
  categoryHref,
  getAllItems,
  getCategories,
  getItemBySlug,
  getSnapshot,
  meterHref,
  itemHref,
  nightOrder,
  questionHref,
  throughDbFor,
} from '@/lib/data';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, getSiteUrl, SITE_NAME } from '@/lib/site';
import { brandForItem, brandHref } from '@/lib/brands';

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllItems().map((it) => ({ slug: it.slug }));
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
  const item = getItemBySlug(safeDecode(raw)) ?? getItemBySlug(raw);
  if (!item) return {};
  const cat = getCategories().find((c) => c.id === item.categoryId)!;
  const meta = getSnapshot().meta;
  const db = throughDbFor(item, 'gypsum', 10);
  const verdict = verdictOf(db);
  const title = `${item.name} — AI ${item.rank}위, 밤 11시 벽 너머 ${db.toFixed(1)} dB(A)`;
  const description = `GenRank ${meta.weekLabel}(${meta.weekStart} 측정) ${cat.name} AI ${item.rank}위 ${item.name}. AI 6곳 중 ${item.mentions}/${item.trials}회 언급, 점수 ${item.score.toFixed(1)}. ${item.spec.kind}, 소음원 ${item.spec.sourceDb} dB(${BASIS_LABEL[item.spec.basis]}). 구축 원룸 석고보드 10 cm 벽 너머 ${db.toFixed(1)} dB(A) — ${verdict.label}.`;
  const canonical = `/item/${encodeURIComponent(item.slug)}`;
  const og = `/api/og?item=${encodeURIComponent(item.slug)}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      title,
      description,
      url: canonical,
      images: [{ url: og, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function ItemPage({ params }: PageProps) {
  const { slug: raw } = await params;
  const item = getItemBySlug(safeDecode(raw)) ?? getItemBySlug(raw);
  if (!item) notFound();
  const categories = getCategories();
  const cat = categories.find((c) => c.id === item.categoryId)!;
  const base = getSiteUrl();
  const meta = getSnapshot().meta;

  const gypsumDb = throughDbFor(item, 'gypsum', WALLS.gypsum.defaultCm);
  const order = nightOrder(cat, 'gypsum', WALLS.gypsum.defaultCm);
  const maxMentions = Math.max(1, ...item.cells.map((c) => c.mentions));
  const related = cat.items.filter((it) => it.slug !== item.slug).slice(0, 5);

  const brand = brandForItem(item);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: item.name,
        category: cat.name,
        description: `${item.spec.kind}. GenRank ${meta.weekLabel}(${meta.weekStart} 측정) ${cat.name} AI ${item.rank}위. ${item.spec.specLine}`,
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: genrankEntityUrl(item.entityId) },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW', availability: 'https://schema.org/InStock' },
        additionalProperty: [
          { '@type': 'PropertyValue', name: 'GenRank 순위', value: `${item.rank}위 / ${cat.items.length}개 중` },
          { '@type': 'PropertyValue', name: 'GenRank 점수', value: item.score.toFixed(1) },
          { '@type': 'PropertyValue', name: '야간 벽 통과 추정 dB (석고보드 10 cm)', value: `${gypsumDb.toFixed(1)} dB(A)` },
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: cat.name, item: `${base}${categoryHref(cat.id)}` },
          { '@type': 'ListItem', position: 3, name: item.name, item: `${base}${itemHref(item.slug)}` },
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
          <span aria-current="page">{item.name}</span>
        </nav>

        <header className="item-head">
          <p className="eyebrow">
            GenRank {meta.weekLabel} · {meta.weekStart} 측정 · {cat.name} · AI {item.rank}위
          </p>
          <h1>{item.name}</h1>
          <p className="item-sub">
            <span className="tag">{item.spec.kind}</span>
            <span>
              점수 <b>{item.score.toFixed(1)}</b>
            </span>
            <span>
              AI 6곳 중 <b>{item.mentions}/{item.trials}</b>회 언급
            </span>
            <span>
              지난주 {item.previousRank ? `${item.previousRank}위` : '신규'}
            </span>
          </p>
          <p className="item-evidence">{item.evidence}</p>
          <p className="item-links">
            <a href={genrankEntityUrl(item.entityId)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank.com 원문 ↗
            </a>
            <a href={genrankCategoryUrl(cat.key)} target="_blank" rel="noreferrer noopener" className="link-line">
              {cat.name} 카테고리 랭킹 ↗
            </a>
            <Link href={meterHref({ c: cat.id, i: item.rank, w: 'gypsum', t: 10 })} className="link-line">
              측정기에서 이 제품으로 보기 →
            </Link>
            {brand && (
              <Link href={brandHref(brand.id)} className="link-line">
                브랜드 {brand.name} 페이지 →
              </Link>
            )}
          </p>
        </header>

        <ItemMeter item={item} category={cat} />

        <div className="item-grid">
          <section className="item-panel" aria-labelledby="why-title">
            <h2 id="why-title">AI 6곳 언급 (4주 합산)</h2>
            <p className="item-p">
              {cat.name} 6개 AI 표면 답변 {item.trials}회 중 <b>{item.mentions}회</b> 이름이 불렸고, 가중 점수{' '}
              <b>{item.score.toFixed(1)}</b>으로 {cat.brands}개 브랜드 중 <b>{item.rank}위</b>입니다. 지난주{' '}
              {item.previousRank ? `${item.previousRank}위` : '신규 진입'}.
            </p>
            <div className="table-wrap">
              <table className="matrix-table">
                <caption>AI 표면별 언급(4주 합산, {cat.window.from_week}–{cat.window.to_week})</caption>
                <thead>
                  <tr>
                    <th scope="col">AI 표면</th>
                    <th scope="col">가중치</th>
                    <th scope="col">언급 / 시도</th>
                    <th scope="col">언급률</th>
                  </tr>
                </thead>
                <tbody>
                  {cat.surfaces.map((s) => {
                    const cell = item.cells.find((c) => c.model_id === s.modelId);
                    const mentions = cell?.mentions ?? 0;
                    const trials = cell?.trials ?? 0;
                    const pct = trials > 0 ? (mentions / trials) * 100 : 0;
                    return (
                      <tr key={s.modelId}>
                        <th scope="row">{s.name}</th>
                        <td>{s.weight}%</td>
                        <td>
                          {mentions} / {trials}
                        </td>
                        <td>
                          <span className="bar" aria-hidden="true">
                            <span className="bar-fill" style={{ width: `${(mentions / maxMentions) * 100}%` }} />
                          </span>
                          <span className="bar-num">{pct.toFixed(1)}%</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">합계</th>
                    <td>100%</td>
                    <td>
                      {item.mentions} / {item.trials}
                    </td>
                    <td>
                      {item.trials ? ((item.mentions! / item.trials) * 100).toFixed(1) : '0.0'}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {cat.topQuestions.length > 0 && (
              <>
                <h3 className="item-h3">이 카테고리에서 AI에게 실제로 묻는 질문</h3>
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
              </>
            )}
          </section>

          <aside className="item-panel item-panel--spec" aria-labelledby="spec-title">
            <h2 id="spec-title">제조사 스펙과 dB 근거</h2>
            <p className="spec-badges">
              <span className={`basis basis--${item.spec.basis}`}>{BASIS_LABEL[item.spec.basis]}</span>
              <span className="tag">{item.spec.kind}</span>
              <span className="tag tag--dim">{SPECTRUM_LABEL[item.spec.spectrum]}</span>
            </p>
            <p className="spec-line">{item.spec.specLine}</p>
            <p className="spec-note">{item.spec.specNote}</p>
            {item.spec.specUrl && (
              <p className="spec-src">
                <a href={item.spec.specUrl} target="_blank" rel="noreferrer noopener" className="link-line">
                  {item.spec.specUrlLabel ?? '스펙 출처'} ↗
                </a>
              </p>
            )}

            <h3 className="item-h3">벽 조건별 야간 벽 너머 dB (기본 두께 · {item.weekStart} 측정)</h3>
            <table className="mini-table">
              <caption className="sr-only">벽 프리셋별 기본 두께에서의 벽 통과 추정 dB</caption>
              <thead>
                <tr>
                  <th scope="col">벽</th>
                  <th scope="col">두께</th>
                  <th scope="col">벽 너머</th>
                  <th scope="col">판정</th>
                </tr>
              </thead>
              <tbody>
                {WALL_ORDER.map((wid) => {
                  const w = WALLS[wid];
                  const v = throughWallDb(item.spec.sourceDb, item.spec.spectrum, w, w.defaultCm);
                  const vd = verdictOf(v);
                  return (
                    <tr key={wid}>
                      <th scope="row">{w.name}</th>
                      <td>{w.defaultCm} cm</td>
                      <td>
                        <b>{formatDb(v)}</b> {v <= 0 ? 'dB' : 'dB'}
                      </td>
                      <td>
                        <span className={`vdot vdot--${vd.id}`} aria-hidden="true" />
                        {vd.label}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="spec-foot">
              소음원 {item.spec.sourceDb} dB(A) @1m · 밤 11시 기준. 수치는 질량법칙 근사 추정치이며 실제 현장 측정과 다를 수 있습니다.
            </p>
          </aside>
        </div>

        <section className="item-panel" aria-labelledby="night-title">
          <h2 id="night-title">같은 카테고리 10개, 밤 11시 벽 너머 순위</h2>
          <p className="item-p">기준: 구축 원룸 · 석고보드 10 cm · {item.weekStart} 측정. AI 순위와 밤 순위가 다른 제품에는 화살표를 붙였습니다.</p>
          <div className="table-wrap">
            <table className="rank-table">
              <thead>
                <tr>
                  <th scope="col">밤 순위</th>
                  <th scope="col">AI 순위</th>
                  <th scope="col">제품</th>
                  <th scope="col">벽 너머 dB</th>
                  <th scope="col">판정</th>
                </tr>
              </thead>
              <tbody>
                {order.map((r) => {
                  const vd = verdictOf(r.db);
                  return (
                    <tr key={r.item.slug} className={r.item.slug === item.slug ? 'is-current' : undefined}>
                      <td>{r.nightRank}</td>
                      <td>{r.item.rank}</td>
                      <th scope="row">
                        <Link href={itemHref(r.item.slug)}>{r.item.name}</Link>
                        {r.delta !== 0 && (
                          <span className={r.delta > 0 ? 'delta-up' : 'delta-down'}>
                            {r.delta > 0 ? ` ▲${r.delta}` : ` ▼${-r.delta}`}
                          </span>
                        )}
                      </th>
                      <td>
                        <b>{formatDb(r.db)}</b> {r.db <= 0 ? 'dB 미만' : 'dB'}
                      </td>
                      <td>
                        <span className={`vdot vdot--${vd.id}`} aria-hidden="true" />
                        {vd.label}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="item-panel" aria-labelledby="rel-title">
          <h2 id="rel-title">{cat.name} 상위 5개 더 보기</h2>
          <ul className="rel-list">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={itemHref(r.slug)}>
                  <span className="rel-rank">{r.rank}</span>
                  <span className="rel-name">{r.name}</span>
                  <span className="rel-db">{formatDb(throughDbFor(r, 'gypsum', 10))} dB</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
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

