import type { Metadata } from 'next';
import Link from 'next/link';
import { CompareTrayBar, TrayButton } from '@/components/CompareTray';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { SiteFoot } from '@/components/SiteFoot';
import {
  BASIS_LABEL,
  NIGHT_AIR_LEQ_DB,
  WALLS,
  WALL_ORDER,
  formatDb,
  leq5MinDb,
  verdictOf,
  type Verdict,
  type WallId,
} from '@/lib/acoustics';
import {
  closestInCategory,
  itemSearchLinks,
  otherCategoryPasses,
  passRequirement,
  passingAlternatives,
  sameCategoryPassingCount,
  totalPassing,
} from '@/lib/alternatives';
import {
  categoryHref,
  compareHref,
  getAllItems,
  getCategories,
  getItemBySlug,
  getSnapshot,
  itemHref,
  meterHref,
  nightOrder,
  parseLabState,
  type LabState,
} from '@/lib/data';
import { genrankCategoryUrl, genrankEntityUrl, getSiteUrl, SITE_NAME } from '@/lib/site';
import type { CategoryView, ItemView } from '@/lib/types';

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: '지금 선택 vs 대안 — 40 dB(A) 이하 통과 제품 나란히 비교',
  description:
    '밤 11시 내 벽 너머 40 dB(A) 이하로 통과하는 같은 용도의 대안 제품을 지금 고른 제품과 나란히 비교합니다. 벽 기준 야간 dB, AI 순위→밤 순위, 소음원 근거, GenRank.com 원문, 네이버·다나와 가격 검색으로 이어집니다.',
  alternates: { canonical: '/compare' },
  openGraph: {
    title: '지금 선택 vs 대안 — 40 dB(A) 이하 통과 제품 나란히 비교 · 옆집 벽 너머',
    description: '이 벽을 40 dB(A) 이하로 통과하는 대안과 지금 선택을 나란히 비교. GenRank 2026-W52 (2026-12-27 측정).',
    url: '/compare',
    images: [{ url: '/api/og?page=compare', width: 1200, height: 630, alt: '옆집 벽 너머 — 지금 선택 vs 대안 비교' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '지금 선택 vs 대안 — 40 dB(A) 이하 통과 제품 비교 · 옆집 벽 너머',
    description: '이 벽을 40 dB(A) 이하로 통과하는 대안과 지금 선택을 나란히 비교.',
    images: ['/api/og?page=compare'],
  },
};

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

interface Column {
  item: ItemView;
  cat: CategoryView;
  db: number;
  verdict: Verdict;
  nightRank: number;
  tied: boolean;
  delta: number;
  tag: string;
}

function buildColumn(item: ItemView, categories: CategoryView[], wallId: WallId, cm: number, tag: string): Column {
  const cat = categories.find((c) => c.id === item.categoryId) ?? categories[0];
  const order = nightOrder(cat, wallId, cm);
  const row = order.find((r) => r.item.slug === item.slug) ?? order[0];
  return { item, cat, db: row.db, verdict: verdictOf(row.db), nightRank: row.nightRank, tied: row.tied, delta: row.delta, tag };
}

function passBadgeText(db: number): string {
  if (db <= 0) return '통과 · 0 dB(A) 미만 (기준보다 40 dB 이상 낮음)';
  if (db <= NIGHT_AIR_LEQ_DB) return `통과 · 기준보다 ${(NIGHT_AIR_LEQ_DB - db).toFixed(1)} dB 낮음`;
  return `초과 · 기준보다 +${(db - NIGHT_AIR_LEQ_DB).toFixed(1)} dB`;
}

function CompareTable({ columns, wallId, cm, weekLabel, weekStart }: { columns: Column[]; wallId: WallId; cm: number; weekLabel: string; weekStart: string }) {
  const wall = WALLS[wallId];
  const hasDuty = columns.some((c) => c.item.spec.dutySec);
  return (
    <div className="table-wrap cmp-wrap">
      <table className="cmp-table">
        <caption>
          밤 11시 · {wall.name} {wall.short} {cm} cm · 옆집 1 m → 내 방 1 m 기준 · GenRank.com {weekLabel} ({weekStart} 측정) · 출처: GenRank.com
        </caption>
        <thead>
          <tr>
            <th scope="col" className="cmp-rowhead">
              항목
            </th>
            {columns.map((c) => (
              <th key={c.item.slug} scope="col" className="cmp-prod">
                <span className="cmp-tag">{c.tag}</span>
                <Link href={itemHref(c.item.slug)} className="cmp-name">
                  {c.item.name}
                </Link>
                <span className="cmp-kind">
                  {c.cat.shortName} · {c.item.spec.kind}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="cmp-rowhead">
              밤 11시 벽 너머
            </th>
            {columns.map((c) => (
              <td key={c.item.slug}>
                <div className="cmp-db-inner">
                  <b className="cmp-db" data-verdict={c.verdict.id}>
                    {formatDb(c.db)}
                    <small>{c.db <= 0 ? 'dB(A) 미만' : 'dB(A)'}</small>
                  </b>
                  <span className={`verdict verdict--${c.verdict.id} cmp-verdict`}>
                    {c.verdict.label}
                    <small>{c.verdict.stamp}</small>
                  </span>
                </div>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              야간 기준 {NIGHT_AIR_LEQ_DB} dB(A)
            </th>
            {columns.map((c) => (
              <td key={c.item.slug}>
                <span className={`cmp-pass ${c.db <= NIGHT_AIR_LEQ_DB ? 'is-pass' : 'is-over'}`}>{passBadgeText(c.db)}</span>
              </td>
            ))}
          </tr>
          {hasDuty && (
            <tr>
              <th scope="row" className="cmp-rowhead">
                5분 등가 환산 (단편 소음)
              </th>
              {columns.map((c) => {
                const leq = leq5MinDb(c.db, c.item.spec.dutySec);
                return (
                  <td key={c.item.slug} className="cmp-spec">
                    {c.item.spec.dutySec ? (
                      <>
                        1회 {c.item.spec.dutyLabel ?? '작동'} {c.item.spec.dutySec}초 → 5분 등가 <b>{formatDb(leq)} dB(A)</b>{' '}
                        <span className={`cmp-pass ${leq <= NIGHT_AIR_LEQ_DB ? 'is-pass' : 'is-over'}`}>
                          {leq <= NIGHT_AIR_LEQ_DB ? '5분 환산 통과' : '5분 환산 초과'}
                        </span>
                      </>
                    ) : (
                      <span className="cmp-na">— 연속 소음원</span>
                    )}
                  </td>
                );
              })}
            </tr>
          )}
          <tr>
            <th scope="row" className="cmp-rowhead">
              AI 순위 → 밤 순위
            </th>
            {columns.map((c) => (
              <td key={c.item.slug}>
                AI {c.item.rank}위 → 밤 {c.nightRank}위{c.tied ? ' (공동)' : ''}
                {c.delta !== 0 && !c.tied && (
                  <span className={c.delta > 0 ? 'delta-up' : 'delta-down'}>
                    {c.delta > 0 ? ` ▲${c.delta}` : ` ▼${-c.delta}`}
                  </span>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              GenRank 점수 · 언급 ({weekLabel})
            </th>
            {columns.map((c) => (
              <td key={c.item.slug}>
                점수 {c.item.score.toFixed(1)} · AI 6곳 중 {c.item.mentions}/{c.item.trials}회
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              소음원 dB · 근거
            </th>
            {columns.map((c) => (
              <td key={c.item.slug}>
                <b>{formatDb(c.item.spec.sourceDb)} dB(A)</b>{' '}
                <span className={`basis basis--${c.item.spec.basis}`}>{BASIS_LABEL[c.item.spec.basis]}</span>
                <small className="cmp-evidence">{c.item.evidence}</small>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              스펙
            </th>
            {columns.map((c) => (
              <td key={c.item.slug} className="cmp-spec">
                {c.item.spec.specLine}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              공식 스펙·가격 검색
            </th>
            {columns.map((c) => {
              const s = itemSearchLinks(c.item);
              return (
                <td key={c.item.slug} className="cmp-links">
                  <a href={s.naver} target="_blank" rel="noreferrer noopener">
                    네이버 검색 ↗
                  </a>
                  <a href={s.danawa} target="_blank" rel="noreferrer noopener">
                    다나와 가격·스펙 ↗
                  </a>
                  {c.item.spec.specUrl && (
                    <a href={c.item.spec.specUrl} target="_blank" rel="noreferrer noopener">
                      {c.item.spec.specUrlLabel ?? '공식 스펙'} ↗
                    </a>
                  )}
                </td>
              );
            })}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              GenRank.com 원문
            </th>
            {columns.map((c) => (
              <td key={c.item.slug} className="cmp-links">
                <a href={genrankEntityUrl(c.item.entityId)} target="_blank" rel="noreferrer noopener">
                  제품 원문 ↗
                </a>
                <a href={genrankCategoryUrl(c.cat.key)} target="_blank" rel="noreferrer noopener">
                  {c.cat.shortName.replace(/·.*$/, '')} 랭킹 ↗
                </a>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="cmp-rowhead">
              이어서 하기
            </th>
            {columns.map((c) => (
              <td key={c.item.slug} className="cmp-links">
                <Link href={meterHref({ c: c.cat.id, i: c.item.rank, w: wallId, t: cm })}>측정기에서 이 제품으로 →</Link>
                <Link href={itemHref(c.item.slug)}>제품 상세 →</Link>
                <TrayButton slug={c.item.slug} name={c.item.name} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const state: LabState = parseLabState(sp);
  const categories = getCategories();
  const all = getAllItems();
  const meta = getSnapshot().meta;
  const base = getSiteUrl();
  const wall = WALLS[state.wallId];
  const cm = state.cm;
  const current = getItemBySlug(state.itemSlug) ?? all[0];
  const currentCat = categories.find((c) => c.id === current.categoryId) ?? categories[0];
  const shortCat = currentCat.shortName.replace(/·.*$/, '');

  const itemsRaw = first(sp.items);
  const traySlugs = itemsRaw
    ? Array.from(new Set(itemsRaw.split(',').map((s) => s.trim()).filter(Boolean))).slice(0, 3)
    : [];
  const trayItems = traySlugs.map((s) => getItemBySlug(s)).filter((it): it is ItemView => Boolean(it));

  // 같은 용도(카테고리)에서 통과하는 대안. 없으면 기준에 가장 가까운 같은 용도 제품 + 필요한 조건.
  const samePass = passingAlternatives(categories, current, state.wallId, cm, 99);
  const sameCount = sameCategoryPassingCount(categories, current, state.wallId, cm);
  const closest = sameCount === 0 ? closestInCategory(categories, current, state.wallId, cm, 2) : [];
  const closestReq = closest.map((c) => ({ ...c, req: passRequirement(c.item, state.wallId, cm) }));
  // 다른 카테고리 통과 제품은 용도가 달라 '대안'이 아니라 참고 목록으로 분리한다.
  const others = otherCategoryPasses(categories, current, state.wallId, cm);
  const passTotal = totalPassing(categories, state.wallId, cm);

  const usingTray = trayItems.length >= 2;
  const focusCount = sameCount > 0 ? sameCount : closest.length;
  const altColumns: Column[] =
    sameCount > 0
      ? samePass.slice(0, 2).map((a, i) => buildColumn(a.item, categories, state.wallId, cm, `대안 ${i + 1} · 같은 카테고리`))
      : closest.map((a, i) => buildColumn(a.item, categories, state.wallId, cm, `최근접 ${i + 1} · 같은 카테고리(미통과)`));
  const columns: Column[] = usingTray
    ? trayItems.map((it, i) => buildColumn(it, categories, state.wallId, cm, `비교함 ${i + 1}`))
    : [buildColumn(current, categories, state.wallId, cm, '지금 선택'), ...altColumns];

  const trayBarProducts = all.map((it) => ({ slug: it.slug, name: it.name }));
  const wallLinks: { id: WallId; label: string }[] = WALL_ORDER.map((id) => ({ id, label: `${WALLS[id].name} ${WALLS[id].short} ${WALLS[id].defaultCm} cm` }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${base}/compare#page`,
        url: `${base}/compare`,
        name: `지금 선택 vs 40 dB(A) 이하 대안 — ${current.name}`,
        description: `${current.name}의 밤 11시 ${wall.name} ${wall.short} ${cm} cm 벽 너머 dB(A)와 같은 용도 대안 제품 비교. GenRank.com ${meta.weekLabel} (${meta.weekStart} 측정).`,
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
        isBasedOn: { '@type': 'Dataset', name: 'GenRank.com', url: 'https://www.genrank.com' },
      },
      {
        '@type': 'ItemList',
        name: `지금 선택과 대안 — ${wall.name} ${wall.short} ${cm} cm`,
        numberOfItems: columns.length,
        itemListElement: columns.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.item.name,
          url: `${base}${itemHref(c.item.slug)}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '지금 선택 vs 대안', item: `${base}/compare` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="item-page cmp-page">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <Link href={meterHref({ c: currentCat.id, i: current.rank, w: state.wallId, t: cm })}>계측기</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">비교</span>
        </nav>

        <header className="item-head cmp-head">
          <p className="eyebrow">
            COMPARE · AI 순위 {meta.weekStart} 측정 · {meta.weekLabel} · GenRank.com
          </p>
          <h1>
            {usingTray ? (
              '내 비교함 — 고른 제품 나란히 비교'
            ) : sameCount > 0 ? (
              <>
                지금 선택 <em>{current.name}</em> vs 40 dB 이하 대안 {focusCount}개
              </>
            ) : (
              <>
                지금 선택 <em>{current.name}</em> vs 같은 카테고리 최근접 대안 {focusCount}개
              </>
            )}
          </h1>
          <p className="item-sub">
            <span>
              벽 <b>{wall.name} {wall.short} {cm} cm</b>
            </span>
            <span>
              기준 <b>야간 {NIGHT_AIR_LEQ_DB} dB(A)</b>
            </span>
            <span>
              이 벽 통과 <b>{passTotal}개</b> / 상위 50개
            </span>
            <span>
              같은 카테고리({shortCat}) 통과 <b>{sameCount}개</b>
            </span>
          </p>
          <p className="item-links">
            <Link href={meterHref({ c: currentCat.id, i: current.rank, w: state.wallId, t: cm })} className="link-line">
              ← 측정기로 돌아가기
            </Link>
            <Link href={categoryHref(currentCat.id)} className="link-line">
              {currentCat.name} 카테고리 →
            </Link>
            <a href={genrankCategoryUrl(currentCat.key)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank.com {shortCat} 원문 ↗
            </a>
          </p>
        </header>

        <nav className="cmp-switch" aria-label="벽 바꿔 비교">
          <span className="lab-label">벽 조건</span>
          <div className="cmp-chips">
            {wallLinks.map((w) => {
              const on = w.id === state.wallId && WALLS[w.id].defaultCm === cm;
              return (
                <Link
                  key={w.id}
                  href={
                    usingTray
                      ? compareHref({ items: trayItems.map((t) => t.slug), w: w.id, t: WALLS[w.id].defaultCm })
                      : compareHref({ c: currentCat.id, i: current.rank, w: w.id, t: WALLS[w.id].defaultCm })
                  }
                  className={`cmp-chip ${on ? 'on' : ''}`}
                  aria-current={on ? 'true' : undefined}
                >
                  {w.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <section className="item-panel" aria-labelledby="cmp-title">
          <h2 id="cmp-title">{usingTray ? `내 비교함 ${trayItems.length}개 나란히 비교` : '지금 선택 vs 대안 — 한눈 비교'}</h2>
          <p className="item-p">
            {usingTray
              ? `비교함에 담은 제품을 지금 벽(${wall.name} ${wall.short} ${cm} cm) 기준으로 나란히 놓았습니다. 아래 “지금 선택 vs 대안” 표에서 이 선택의 대안도 함께 볼 수 있습니다.`
              : sameCount > 0
                ? '지금 선택한 제품과, 같은 벽에서 야간 기준 40 dB(A) 이하로 통과하는 같은 용도의 대안을 같은 조건으로 나란히 비교합니다. 대안은 같은 카테고리에서 AI 순위가 높은 것부터 고릅니다.'
                : `같은 카테고리(${shortCat})에는 이 벽을 40 dB(A) 이하로 통과하는 제품이 없습니다. 그래서 기준에 가장 가까운 같은 용도 제품을 나란히 두고, 통과에 무엇이 필요한지(두께·벽 종류) 함께 계산했습니다.`}
          </p>
          {sameCount === 0 && !usingTray && closestReq.length > 0 && (
            <ul className="cmp-req">
              {closestReq.map((c) => (
                <li key={c.item.slug}>
                  <b>{c.item.name}</b> — {formatDb(c.db)} dB(A), 기준까지 <b>−{c.needReduceDb.toFixed(1)} dB</b> 부족 ·{' '}
                  {c.req
                    ? c.req.kind === 'thicker'
                      ? `이 벽 두께를 ${c.req.cm} cm로 늘리면 ${formatDb(c.req.db)} dB(A)로 통과`
                      : `${WALLS[c.req.wallId].name} ${WALLS[c.req.wallId].short} ${c.req.cm} cm면 ${formatDb(c.req.db)} dB(A)로 통과`
                    : '이 벽 범위에서는 통과하지 못합니다'}
                </li>
              ))}
            </ul>
          )}
          <CompareTable columns={columns} wallId={state.wallId} cm={cm} weekLabel={meta.weekLabel} weekStart={meta.weekStart} />
          <p className="spec-foot">
            벽 통과 dB는 질량법칙 근사 추정치이며 현장 측정값이 아닙니다. AI 순위·점수·언급은 GenRank.com {meta.weekLabel}({meta.weekStart} 측정, 방법론 {meta.methodologyVersion}) 값입니다. 짧게 작동하는 소음(커피머신 등)은 5분 등가 환산을 함께 표시합니다.
          </p>
        </section>

        {usingTray && (
          <section className="item-panel" aria-labelledby="cmp-cur-title">
            <h2 id="cmp-cur-title">지금 선택({current.name}) vs 대안</h2>
            <CompareTable
              columns={[buildColumn(current, categories, state.wallId, cm, '지금 선택'), ...altColumns]}
              wallId={state.wallId}
              cm={cm}
              weekLabel={meta.weekLabel}
              weekStart={meta.weekStart}
            />
          </section>
        )}

        <section className="item-panel" aria-labelledby="cmp-alt-title">
          <h2 id="cmp-alt-title">
            {sameCount > 0
              ? `같은 카테고리(${shortCat})에서 이 벽을 통과하는 제품 ${sameCount}개`
              : `같은 카테고리(${shortCat}) 통과 0개 — 기준에 가장 가까운 제품 ${closest.length}개`}
          </h2>
          {sameCount > 0 ? (
            <ul className="cmp-alt-list">
              {samePass.map((a) => (
                <li key={a.item.slug} className="cmp-alt">
                  <span className="cmp-alt-rank">AI {a.item.rank}위</span>
                  <Link href={itemHref(a.item.slug)} className="cmp-alt-name">
                    {a.item.name}
                  </Link>
                  <span className="cmp-alt-db" data-verdict={a.db <= 0 ? 'silent' : 'below'}>
                    {formatDb(a.db)} dB
                  </span>
                  <span className="cmp-alt-ev">{a.item.evidence}</span>
                  <span className="next-alt-links">
                    <Link href={compareHref({ c: a.item.categoryId, i: a.item.rank, w: state.wallId, t: cm })}>이 제품을 지금 선택으로 비교 →</Link>
                    <a href={genrankEntityUrl(a.item.entityId)} target="_blank" rel="noreferrer noopener">
                      GenRank 원문 ↗
                    </a>
                    <TrayButton slug={a.item.slug} name={a.item.name} />
                  </span>
                </li>
              ))}
            </ul>
          ) : closestReq.length > 0 ? (
            <ul className="cmp-alt-list">
              {closestReq.map((c) => (
                <li key={c.item.slug} className="cmp-alt">
                  <span className="cmp-alt-rank">최근접 · AI {c.item.rank}위</span>
                  <Link href={itemHref(c.item.slug)} className="cmp-alt-name">
                    {c.item.name}
                  </Link>
                  <span className="cmp-alt-db" data-verdict="over">
                    {formatDb(c.db)} dB
                  </span>
                  <span className="cmp-alt-ev">
                    {c.item.evidence} · 기준까지 −{c.needReduceDb.toFixed(1)} dB 부족 ·{' '}
                    {c.req
                      ? c.req.kind === 'thicker'
                        ? `이 벽 두께 ${c.req.cm} cm면 통과`
                        : `${WALLS[c.req.wallId].name} ${WALLS[c.req.wallId].short} ${c.req.cm} cm면 통과`
                      : '이 벽 범위에서는 통과 불가'}
                  </span>
                  <span className="next-alt-links">
                    <Link href={compareHref({ c: c.item.categoryId, i: c.item.rank, w: state.wallId, t: cm })}>이 제품을 지금 선택으로 비교 →</Link>
                    <a href={genrankEntityUrl(c.item.entityId)} target="_blank" rel="noreferrer noopener">
                      GenRank 원문 ↗
                    </a>
                    <TrayButton slug={c.item.slug} name={c.item.name} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cmp-empty" role="status">
              <p>이 벽에서 야간 기준 40 dB(A) 이하로 통과하는 제품이 없습니다. 벽을 더 두껍게 바꾸거나 다른 벽 조건을 골라 보세요.</p>
              <div className="cmp-chips">
                {wallLinks.map((w) => (
                  <Link key={w.id} href={compareHref({ c: currentCat.id, i: current.rank, w: w.id, t: WALLS[w.id].defaultCm })} className="cmp-chip">
                    {w.label}로 보기
                  </Link>
                ))}
              </div>
            </div>
          )}
          {others.length > 0 && (
            <>
              <h3 className="item-h3">
                다른 카테고리(용도가 다름 · 참고) 중 이 벽을 통과하는 제품 — {others.length}개
              </h3>
              <p className="spec-foot">
                같은 용도의 대안이 아니라 “이 벽에서 살아남는 것들” 참고 목록입니다. 예: 스피커 대신 공기청정기·커피머신은 대안이 아니므로 비교표에는 넣지 않았습니다.
              </p>
              <ul className="cmp-alt-list">
                {others.slice(0, 12).map((a) => (
                  <li key={a.item.slug} className="cmp-alt">
                    <span className="cmp-alt-rank">
                      {a.item.categoryShort.replace(/·.*$/, '')} · AI {a.item.rank}위
                    </span>
                    <Link href={itemHref(a.item.slug)} className="cmp-alt-name">
                      {a.item.name}
                    </Link>
                    <span className="cmp-alt-db" data-verdict={a.db <= 0 ? 'silent' : 'below'}>
                      {formatDb(a.db)} dB
                    </span>
                    <span className="cmp-alt-ev">{a.item.evidence}</span>
                    <span className="next-alt-links">
                      <Link href={meterHref({ c: a.item.categoryId, i: a.item.rank, w: state.wallId, t: cm })}>측정기에서 보기</Link>
                      <a href={genrankEntityUrl(a.item.entityId)} target="_blank" rel="noreferrer noopener">
                        GenRank 원문 ↗
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="spec-foot">
            통과 기준: 「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표 공기전달소음 야간 5분 등가 {NIGHT_AIR_LEQ_DB} dB(A) 비교 기준선. GenRank.com {meta.weekLabel} · {meta.weekStart} 측정 · 매주 월요일 09:00(KST) 자동 수집(PR 검토 후 반영) ·{' '}
            <Link href="/method">계산 방법 →</Link>
          </p>
        </section>

        <CompareTrayBar wallId={state.wallId} cm={cm} products={trayBarProducts} current={{ catId: currentCat.id, rank: current.rank }} alwaysShow />
        <ConnectionStatus weekLabel={meta.weekLabel} weekStart={meta.weekStart} />
      </main>

      <SiteFoot />
    </>
  );
}
