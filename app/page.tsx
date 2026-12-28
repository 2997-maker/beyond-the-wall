import type { Metadata } from 'next';
import Link from 'next/link';
import { WallLab } from '@/components/WallLab';
import {
  DAY_AIR_LEQ_DB,
  NIGHT_AIR_LEQ_DB,
  NIGHT_IMPACT_LMAX_DB,
  NIGHT_IMPACT_LEQ_DB,
  WALLS,
  verdictOf,
} from '@/lib/acoustics';
import {
  categoryHref,
  flipCount,
  getCategories,
  getSnapshot,
  itemHref,
  nightOrder,
  parseLabState,
  throughDbFor,
} from '@/lib/data';
import { genrankCategoryUrl, getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from '@/lib/site';

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const DEFAULT_WALL = WALLS.gypsum;
const DEFAULT_CM = DEFAULT_WALL.defaultCm;

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const initial = parseLabState(sp);
  const snapshot = getSnapshot();
  const meta = snapshot.meta;
  const categories = getCategories();
  const base = getSiteUrl();

  const heroRows = categories.map((c) => {
    const top = c.items[0];
    const db = throughDbFor(top, 'gypsum', DEFAULT_CM);
    return { cat: c, top, db, verdict: verdictOf(db) };
  });

  const flipRows = categories.map((c) => {
    const order = nightOrder(c, 'gypsum', DEFAULT_CM);
    const top = c.items[0];
    const topNight = order.find((r) => r.item.slug === top.slug);
    const riser = [...order].sort((a, b) => b.delta - a.delta)[0];
    const faller = [...order].sort((a, b) => a.delta - b.delta)[0];
    return {
      cat: c,
      top,
      topNightRank: topNight?.nightRank ?? 1,
      topDb: topNight?.db ?? 0,
      flips: flipCount(c, 'gypsum', DEFAULT_CM),
      riser,
      faller,
    };
  });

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
          url: `${base}${categoryHref(c.id)}`,
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="home">
        <section className="hero">
          <p className="eyebrow">
            NIGHT WALL METER · GenRank {meta.weekLabel} · AI 6곳
          </p>
          <h1 className="hero-title">
            AI가 1위로 추천한 가전,
            <br />
            <em>밤 11시 내 원룸 벽 너머</em>에선 몇 dB로 들릴까?
          </h1>
          <p className="hero-lede">
            GenRank.com {meta.weekLabel} 국내 지수의 가전 5개 카테고리 상위 50개 제품을, 실제 한국 주거 벽체 3종(석고보드 10 cm · ALC 12 cm ·
            철근콘크리트 20 cm)의 질량법칙 근사로 통과시켰습니다. AI가 고른 순위와 밤 11시 벽 너머의 순위는 같지 않습니다.
          </p>

          <div className="hero-strip" aria-label="카테고리별 AI 1위의 야간 벽 통과 소음">
            {heroRows.map(({ cat, top, db, verdict }, idx) => (
              <Link key={cat.id} href={`/?c=${cat.id}`} className="hero-cell">
                <span className="hero-cell-no">0{idx + 1}</span>
                <span className="hero-cell-cat">{cat.shortName}</span>
                <span className="hero-cell-name">AI 1위 · {top.name}</span>
                <span className="hero-cell-db" data-verdict={verdict.id}>
                  {db.toFixed(1)}
                  <small>dB</small>
                </span>
              </Link>
            ))}
          </div>
          <p className="hero-footnote">
            기준: 구축 원룸 · 석고보드 {DEFAULT_CM} cm · 밤 11시 · 옆집 1 m에서 나는 소리 → 내 방 1 m. 숫자는 측정값이 아니라 근사 모델 추정치입니다.
          </p>
        </section>

        <WallLab initial={initial} categories={categories} weekLabel={meta.weekLabel} />

        <section className="sec flip-sec" aria-labelledby="flip-title">
          <div className="sec-head">
            <p className="eyebrow">RANK FLIP · 2026-W52</p>
            <h2 id="flip-title">AI가 1위로 부른 제품, 밤 11시 벽 너머에서도 1위일까</h2>
            <p className="sec-lede">
              같은 10개 제품을 AI 순위(GenRank 점수)와 밤 11시 {DEFAULT_WALL.name} {DEFAULT_WALL.short} {DEFAULT_CM} cm 벽 통과 dB 순으로
              나란히 세웠습니다.
            </p>
          </div>
          <div className="table-wrap">
            <table className="rank-table">
              <caption className="sr-only">
                카테고리별 AI 1위 제품의 야간 벽 통과 순위와 순위 변동 (구축 원룸 석고보드 10 cm 기준)
              </caption>
              <thead>
                <tr>
                  <th scope="col">카테고리</th>
                  <th scope="col">AI 1위</th>
                  <th scope="col">AI 1위의 밤 순위</th>
                  <th scope="col">순위 바뀐 제품</th>
                  <th scope="col">밤에 오른 제품</th>
                  <th scope="col">밤에 내린 제품</th>
                </tr>
              </thead>
              <tbody>
                {flipRows.map(({ cat, top, topNightRank, topDb, flips, riser, faller }) => (
                  <tr key={cat.id}>
                    <th scope="row">
                      <Link href={categoryHref(cat.id)}>{cat.shortName}</Link>
                    </th>
                    <td>
                      <Link href={itemHref(top.slug)}>{top.name}</Link>
                    </td>
                    <td>
                      {topNightRank}위 <span className="dim">({topDb.toFixed(1)} dB)</span>
                    </td>
                    <td>{flips}/10</td>
                    <td>
                      {riser.delta > 0 ? (
                        <>
                          <Link href={itemHref(riser.item.slug)}>{riser.item.name}</Link>{' '}
                          <span className="delta-up">▲{riser.delta}</span>
                        </>
                      ) : (
                        <span className="dim">—</span>
                      )}
                    </td>
                    <td>
                      {faller.delta < 0 ? (
                        <>
                          <Link href={itemHref(faller.item.slug)}>{faller.item.name}</Link>{' '}
                          <span className="delta-down">▼{-faller.delta}</span>
                        </>
                      ) : (
                        <span className="dim">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="sec law-sec" aria-labelledby="law-title">
          <div className="sec-head">
            <p className="eyebrow">REFERENCE · 법정 기준선</p>
            <h2 id="law-title">비교 기준 — 야간 공기전달소음 40 dB(A)</h2>
            <p className="sec-lede">
              이 계측기의 기준선은 환경부·국토교통부 공동부령 「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표의 야간 기준입니다. 방금 잰 dB
              숫자를 이 선과 비교해 보세요.
            </p>
          </div>
          <div className="law-grid">
            <div className="table-wrap">
              <table className="law-table">
                <caption>「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표 — 층간소음의 기준 [단위: dB(A)]</caption>
                <thead>
                  <tr>
                    <th scope="col">구분</th>
                    <th scope="col">주간 (06:00–22:00)</th>
                    <th scope="col">야간 (22:00–06:00)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="is-key">
                    <th scope="row">
                      공기전달소음 <small>5분 등가소음도 Leq</small>
                    </th>
                    <td>{DAY_AIR_LEQ_DB}</td>
                    <td>
                      <b>{NIGHT_AIR_LEQ_DB}</b>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      직접충격소음 <small>1분 등가소음도 Leq</small>
                    </th>
                    <td>39</td>
                    <td>{NIGHT_IMPACT_LEQ_DB}</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      직접충격소음 <small>최고소음도 Lmax</small>
                    </th>
                    <td>57</td>
                    <td>{NIGHT_IMPACT_LMAX_DB}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="law-notes">
              <ul>
                <li>
                  <b>근거</b> 「공동주택 층간소음의 범위와 기준에 관한 규칙」 [시행 2023. 1. 2.] [국토교통부령 제1185호, 환경부령 제1019호] 별표.
                  공기전달소음은 TV·음향기기 등에서 나는 소리, 직접충격소음은 뛰거나 걷는 동작에서 나는 소리입니다.
                </li>
                <li>
                  <b>벽간소음 포함</b> 「공동주택관리법」 제20조는 층간소음에 인접한 세대 간의 소음(벽간소음)을 포함합니다. 위 규칙 제3조는 기준
                  이하가 되도록 하는 <em>노력 의무</em>를 정하고 있으므로, 이 숫자는 법적 처벌 기준이 아닌 비교 기준선으로 씁니다.
                </li>
                <li>
                  <b>적용 범위</b> 이 기준은 공동주택(아파트·연립·다세대 등)을 위한 것입니다. 원룸·오피스텔은 공동주택이 아닐 수 있어 법이 직접
                  적용되지 않을 수 있습니다. 그래도 “밤에 이 정도면 항의가 올까”를 가늠하는 데 가장 널리 쓰이는 기준선입니다.
                </li>
                <li>
                  <b>예외</b> 2005년 6월 30일 이전 사업승인 공동주택의 직접충격소음 기준은 2025년 1월 1일부터 2 dB(A)를 더한 값을 적용합니다(별표
                  비고 2). 공기전달소음 기준은 그대로입니다.
                </li>
                <li>
                  도움이 필요하면 환경부·국토교통부가 운영하는 <b>층간소음 이웃사이센터(1661-2642)</b>에 상담할 수 있습니다.
                </li>
              </ul>
              <p className="law-links">
                <a
                  href="https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B3%B5%EB%8F%99%EC%A3%BC%ED%83%9D%20%EC%B8%B5%EA%B0%84%EC%86%8C%EC%9D%8C%EC%9D%98%20%EB%B2%94%EC%9C%84%EC%99%80%20%EA%B8%B0%EC%A4%80%EC%97%90%20%EA%B4%80%ED%95%9C%20%EA%B7%9C%EC%B9%99"
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  국가법령정보센터 — 규칙 본문 ↗
                </a>
                <a href="https://www.easylaw.go.kr/CSA/template/hwp/csm/1409/1-1-1-4/parsed/content.view.html" target="_blank" rel="noreferrer noopener">
                  찾기쉬운 생활법령 — 층간소음 기준 ↗
                </a>
              </p>
            </div>
          </div>
        </section>

        <section className="sec how-sec" aria-labelledby="how-title">
          <div className="sec-head">
            <p className="eyebrow">HOW IT MEASURES</p>
            <h2 id="how-title">세 단계로 계산했습니다</h2>
          </div>
          <ol className="how-list">
            <li>
              <span className="how-no">01</span>
              <h3>AI 순위는 GenRank.com 실측</h3>
              <p>
                GenRank API v2의 국내 지수 {meta.weekLabel}({meta.weekStart} 측정, 방법론 {meta.methodologyVersion})에서 5개 카테고리 상위 10개
                제품의 순위·점수·6개 AI 모델 언급 수를 가져왔습니다. 4주 합산 언급과 표면별 가중치로 매겨진 점수이며, 앱에 들어 있는 값은 응답
                그대로입니다.
              </p>
            </li>
            <li>
              <span className="how-no">02</span>
              <h3>소음원 dB는 공식 → 제3자 → 추정 순으로</h3>
              <p>
                제조사가 공개한 소음 dB(예: 로보락 S10 MaxV Ultra 표준 64 dB, 삼성 비스포크 AI 스팀 울트라 저소음 63 dB)를 우선 사용하고, 없으면
                제3자 측정(다나와 무선청소기 9종 비교, 한국소비자원 의류관리기 시험), 그것도 없으면 제품 유형별 기준으로 추정합니다. 각 제품 페이지와
                측정기에 근거 배지(제조사 공식 dB / 제3자 측정 / 추정)와 설명을 그대로 표시합니다.
              </p>
            </li>
            <li>
              <span className="how-no">03</span>
              <h3>벽은 질량법칙으로 통과시켰습니다</h3>
              <p>
                옥타브 밴드 7개(63 Hz–4 kHz)마다 투과손실 <code>TL(f) = 20·log₁₀(m·f) − 47 + 보정</code> (m = 등가 밀도 × 두께)을 계산해 빼고,
                에너지를 합산한 뒤 거리·흡음 보정 −3 dB를 뺐습니다. 석고보드 칸막이는 스터드 공동 보정 −7 dB를 넣었습니다. 같은 제품도 석고 10
                cm에서는 저음이 그대로 뚫리고, 철근콘크리트 20 cm에서는 거의 사라집니다.
              </p>
            </li>
          </ol>
          <p className="how-more">
            <Link href="/method" className="link-line">
              방법론·한계·출처 전체 보기 →
            </Link>
          </p>
        </section>

        <section className="sec index-sec" id="index" aria-labelledby="index-title">
          <div className="sec-head">
            <p className="eyebrow">ALL 50 ITEMS · 2026-W52</p>
            <h2 id="index-title">5개 카테고리, AI가 부른 상위 50개</h2>
            <p className="sec-lede">
              제품 이름을 누르면 GenRank 점수·언급 표면·제조사 스펙·벽별 dB를 정리한 개별 페이지로 갑니다. 모든 수치는 GenRank.com {meta.weekLabel}{' '}
              국내 지수 실측입니다.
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
                    브랜드 {c.brands}개 · 질문 {c.questions}개 · 상위 {c.items.length}개
                  </p>
                </header>
                <ol className="index-list">
                  {c.items.map((it) => {
                    const db = throughDbFor(it, 'gypsum', DEFAULT_CM);
                    const v = verdictOf(db);
                    return (
                      <li key={it.slug}>
                        <Link href={itemHref(it.slug)} className="index-row">
                          <span className="index-rank">{it.rank}</span>
                          <span className="index-name">
                            {it.name}
                            <small>{it.spec.kind}</small>
                          </span>
                          <span className="index-db" data-verdict={v.id}>
                            {db.toFixed(1)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
                <p className="index-cat-foot">
                  <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener">
                    GenRank.com 원문 ↗
                  </a>
                  <span>·</span>
                  <span>출처: GenRank.com</span>
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="site-foot-in">
          <p className="foot-brand">옆집 벽 너머 — Beyond the Wall</p>
          <p className="foot-attr">
            랭킹·점수·AI 언급 데이터: <b>출처: GenRank.com</b> (2026-W52, 2026-12-27 측정, 방법론 {meta.methodologyVersion})
          </p>
          <p className="foot-note">
            벽 통과 dB는 질량법칙 기반 근사 추정치이며 실제 현장 측정값이 아닙니다. 법정 기준은 공동주택 비교 기준선으로 인용했습니다.
          </p>
          <p className="foot-links">
            <Link href="/method">방법론·출처</Link>
            <Link href="/#meter">측정기</Link>
            <Link href="/#index">제품 50</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
