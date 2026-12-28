import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KnockGate } from '@/components/KnockGate';
import { SiteFoot } from '@/components/SiteFoot';
import { NIGHT_AIR_LEQ_DB, WALLS, formatDb, verdictOf } from '@/lib/acoustics';
import { categoryHref, getCategories, getSnapshot, itemHref, legacyMeterPath, nightOrder, questionHref, throughDbFor } from '@/lib/data';
import {
  getDiscovery,
  getFlipHighlights,
  getQuestionNoiseGap,
  getSensitivity,
  getSurfaceSplit,
  maxSurfaceSplit,
  topKeptCount,
} from '@/lib/insights';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from '@/lib/site';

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

const GYPSUM_CM = WALLS.gypsum.defaultCm;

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
  const kept = topKeptCount(categories);
  const flips = getFlipHighlights(categories);
  const qgap = getQuestionNoiseGap(categories);
  const splits = getSurfaceSplit(categories);
  const splitMax = maxSurfaceSplit(categories);
  const coffeeSplit = splits.find((s) => s.id === 'coffee');
  const sens = getSensitivity(categories);
  const sharpest = discovery.sharpest;
  const basisCount = { official: 0, thirdparty: 0, estimate: 0 };
  for (const it of categories.flatMap((c) => c.items)) basisCount[it.spec.basis] += 1;

  const catRows = categories.map((c) => {
    const top = c.items[0];
    const db = throughDbFor(top, 'gypsum', GYPSUM_CM);
    const order = nightOrder(c, 'gypsum', GYPSUM_CM);
    const row = order.find((r) => r.item.slug === top.slug);
    return { c, top, db, verdict: verdictOf(db), nightRank: row?.nightRank ?? top.rank, tied: row?.tied ?? false, evidence: top.evidence };
  });

  const questionRows = categories.flatMap((c) => {
    const q = c.topQuestions[0];
    return q ? [{ c, q }] : [];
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
          url: `${base}/category/${c.id}`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: '왜 AI 1위가 밤 순위에서 밀리나요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `GenRank.com AI 순위는 AI 답변에서 얼마나 많이 추천받았는지를 나타내고, 밤 11시 벽 너머 dB는 제품의 소음원 dB를 내 벽(질량법칙 근사)으로 통과시킨 값입니다. 이번 주 AI 1위 5개 중 밤에도 1위를 지킨 카테고리는 ${kept}곳뿐입니다.`,
            },
          },
          {
            '@type': 'Question',
            name: '벽 너머 dB는 실제 측정값인가요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `아닙니다. 제조사 공식·제3자 실측·추정 소음원 dB에 질량법칙 근사를 적용한 추정치입니다. 추정 ${sens.estimateTotal}개에 일괄 −${sens.deltaDb} dB를 적용해도 상위 ${discovery.total}개 중 ${sens.overWithMargins}개가 여전히 야간 기준 ${NIGHT_AIR_LEQ_DB} dB(A)를 넘습니다.`,
            },
          },
          {
            '@type': 'Question',
            name: '40 dB(A)는 어떤 기준인가요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: '「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표의 공기전달소음 5분 등가소음도 야간(22:00~06:00) 기준입니다. 원룸·오피스텔에는 직접 적용되지 않을 수 있어 비교 기준선으로 씁니다.',
            },
          },
          {
            '@type': 'Question',
            name: '데이터는 언제 갱신되나요?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `GenRank.com API v2 ${meta.weekLabel}(${meta.weekStart} 측정, 방법론 ${meta.methodologyVersion})이며, GitHub Actions가 매주 월요일 09:00(KST) 자동으로 갱신합니다.`,
            },
          },
        ],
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
            <Link href="/compare">대안 비교</Link>
            <Link href="/method">계산 방법</Link>
            <a href="https://www.genrank.com" target="_blank" rel="noreferrer noopener">
              GenRank.com
            </a>
          </nav>
          <p className="gate-attr">
            벽 통과 dB는 질량법칙 근사 추정치 · 출처: GenRank.com ({meta.weekLabel}, {meta.weekStart} 측정) · 매주 월요일 09:00 자동 갱신
          </p>
        </footer>
      </main>

      {/* 스크롤 아래 — 첫 화면(100svh)을 건드리지 않는 콘크리트 매거진형 하단 시트.
          JS를 꺼도 읽히는 SSR 본문(발견·카테고리 요약·질문·FAQ·출처 + GenRank.com 원문 링크) */}
      <section className="home-mag" aria-labelledby="mag-title">
        <div className="mag-in">
          <header className="mag-head">
            <p className="eyebrow">
              이번 주 발견 · GenRank.com {meta.weekLabel} · AI 순위 {meta.weekStart} 측정
            </p>
            <h2 id="mag-title" className="mag-title">
              석고보드 {GYPSUM_CM} cm 벽 너머, 상위 {discovery.total}개 중 <em>{discovery.over}개</em>가 야간 기준 초과
            </h2>
            <p className="mag-lede">{discovery.headline}</p>
            <p className="mag-support">
              {discovery.support} ·{' '}
              <Link href="/method" className="link-line">
                센 방법 →
              </Link>
            </p>
          </header>

          <dl className="mag-stats">
            <div className="mag-stat">
              <dt>석고보드 {GYPSUM_CM} cm · 야간 {NIGHT_AIR_LEQ_DB} dB(A) 초과</dt>
              <dd>
                <b>{discovery.over}</b>/{discovery.total}
              </dd>
              <span>벽 두께별 석고 {discovery.overByWall.gypsum} → ALC {discovery.overByWall.alc} → RC {discovery.overByWall.rc}</span>
            </div>
            <div className="mag-stat">
              <dt>AI 1위가 밤에도 1위</dt>
              <dd>
                <b>{kept}</b>/{categories.length}곳
              </dd>
              <span>
                {sharpest
                  ? `${sharpest.categoryShort} AI 1위 ${sharpest.topName} ${formatDb(sharpest.topDb)} dB → 밤 ${sharpest.fallerNightRank}위`
                  : '카테고리별 AI 1위가 밤 순위에서 밀린다'}
              </span>
            </div>
            <div className="mag-stat">
              <dt>소음 관련 키워드를 물은 질문 (수집 상위 질문)</dt>
              <dd>
                <b>{qgap.noise}</b>/{qgap.total}
              </dd>
              <span>GenRank.com에서 수집한 카테고리별 상위 질문 {qgap.total}개(질문 풀 {qgap.categoryQuestions}개) 중 소음·조용·데시벨·dB·방음 언급 0개</span>
            </div>
            <div className="mag-stat">
              <dt>AI 표면 6곳의 최다 언급이 갈린 제품 (공동 1위 포함)</dt>
              <dd>
                <b>{coffeeSplit?.distinctTops ?? 0}</b>가지
              </dd>
              <span>커피머신 — AI 6곳이 각각 다른 6개 제품(공동 1위 포함)을 최다로 불렀다 · 청소기는 {splitMax?.distinctTops ?? 8}개</span>
            </div>
          </dl>

          <section className="mag-sec" aria-labelledby="mag-cats-title">
            <h3 id="mag-cats-title">카테고리 5개 — AI 1위와 밤 11시 벽 너머</h3>
            <ol className="mag-cats">
              {catRows.map(({ c, top, db, verdict, nightRank, tied, evidence }, idx) => (
                <li key={c.id} className="mag-cat">
                  <span className="mag-cat-no" aria-hidden="true">
                    0{idx + 1}
                  </span>
                  <div className="mag-cat-body">
                    <Link href={categoryHref(c.id)} className="mag-cat-name">
                      {c.name}
                    </Link>
                    <p className="mag-cat-top">
                      AI 1위 <b>{top.name}</b> — 석고보드 {GYPSUM_CM} cm 벽 너머 <b>{formatDb(db)} dB(A)</b> · {verdict.label} · 밤 {nightRank}위
                      {tied ? ' (공동)' : ''}
                    </p>
                    <p className="mag-cat-meta">
                      {evidence} · 브랜드 {c.brands}개 · 질문 {c.questions}개 · 상위 10개 · {c.weekStart} 측정 · AI 표면 {c.surfaces.length}곳
                    </p>
                    <p className="mag-cat-links">
                      <Link href={itemHref(top.slug)}>제품 상세 →</Link>
                      <Link href={`/meter?c=${c.id}`}>측정기에서 열기 →</Link>
                      <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener">
                        GenRank.com {c.shortName} 원문 ↗
                      </a>
                      <a href={genrankEntityUrl(top.entityId)} target="_blank" rel="noreferrer noopener">
                        AI 1위 {top.name} GenRank 원문 ↗
                      </a>
                    </p>
                  </div>
                  <span className="mag-cat-db" data-verdict={verdict.id}>
                    {formatDb(db)}
                    <small>dB</small>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mag-sec" aria-labelledby="mag-flip-title">
            <h3 id="mag-flip-title">AI가 1위로 부른 것 vs 밤 11시 내 벽 너머 살아남는 것</h3>
            <ul className="mag-flips">
              {catRows.map(({ c, top, db, nightRank, tied }) => {
                const cat = categories.find((x) => x.id === c.id)!;
                const f = flips.find((x) => x.id === c.id);
                return (
                  <li key={c.id} className="mag-flip">
                    <span className="mag-flip-cat">{c.shortName}</span>
                    <Link href={itemHref(top.slug)} className="mag-flip-name">
                      {top.name}
                    </Link>
                    <span className="mag-flip-move">
                      AI {top.rank}위 → 밤 {nightRank}위{tied ? ' (공동)' : ''} · {formatDb(db)} dB
                      {f && f.flips > 0 ? ` · 순위 바뀐 제품 ${f.flips}/${f.total}` : ''}
                    </span>
                    <a href={genrankEntityUrl(top.entityId)} target="_blank" rel="noreferrer noopener" className="mag-flip-src">
                      GenRank.com 원문 ↗
                    </a>
                    <Link href={`/meter?c=${cat.id}&i=${top.rank}&w=gypsum&t=${GYPSUM_CM}`} className="mag-flip-meter">
                      측정기에서 보기 →
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mag-sec" aria-labelledby="mag-ai-title">
            <h3 id="mag-ai-title">같은 주, AI 표면 6곳의 최다 언급 제품이 서로 갈렸다 (공동 1위 포함)</h3>
            <p className="mag-p">
              GenRank.com은 GPT-6 Luna(25%) · Naver AI Briefing(23%) · Claude Haiku 5.5(19%) · Gemini 3.5 Flash-Lite(16%) · Google AI
              Overviews(9%) · Naver AI Tab(8%)의 답변을 모아 점수를 냅니다. 이번 주 5개 카테고리의 4주 합산 언급을 표면별로 나눠 보면, 카테고리마다{' '}
              {splits.map((s) => `${s.shortName} ${s.distinctTops}가지`).join(' · ')}로 최다 언급 제품이 갈렸습니다. 특히 커피머신은 AI 6곳이 각각 다른
              6개 제품(공동 1위 포함; Breville Bambino Plus · 네스프레소 에센자 미니 · 필립스 1200 시리즈 · 네스카페 돌체구스토 지니오S · Breville Barista Express · Breville
              Barista Express Impress)을 최다로 불렀습니다 — 같은 “AI 1위”라도 어느 AI에게 물었는지에 따라 달라집니다. 상위 질문 {qgap.total}개 기준의 키워드 확인이며, 전체 사용자 질문을 대표하지는 않습니다.
            </p>
            <ul className="mag-split">
              {(splitMax ?? splits[0]).leaders.map((l) => (
                <li key={l.surface}>
                  <span className="mag-split-surface">
                    {l.surface} <small>{l.weight}%</small>
                  </span>
                  <span className="mag-split-top">
                    {l.items.map((it) => (
                      <Link key={it.slug} href={itemHref(it.slug)}>
                        {it.name}
                      </Link>
                    ))}
                    <small>최다 언급 {l.items[0]?.mentions ?? 0}회{l.items.length > 1 ? ' · 공동 1위' : ''}</small>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mag-sec" aria-labelledby="mag-q-title">
            <h3 id="mag-q-title">수집한 상위 질문 {qgap.total}개 중 ‘소음’ 관련 키워드를 물은 질문은 {qgap.noise}개</h3>
            <p className="mag-p">
              GenRank.com이 실제 AI 답변에서 모은 카테고리별 상위 질문 {qgap.total}개(질문 풀 {qgap.categoryQuestions}개)에서 소음·조용·데시벨·dB·방음을 물은 질문은 {qgap.noise}개였습니다.
              질문은 “추천해 줘”, “가성비 좋은 것은?”처럼 무엇을 살지 묻는 쪽이었고, 밤 11시에 몇 dB인지·벽 너머로 들릴지를 물은 질문은 없었습니다.
              그래서 이 서비스는 GenRank.com 순위 옆에 ‘내 벽 너머 밤 dB’를 나란히 붙입니다.
            </p>
            <ul className="mag-questions">
              {questionRows.map(({ c, q }) => (
                <li key={q.slug}>
                  <span className="mag-q-cat">{c.shortName}</span>
                  <Link href={questionHref(q.slug)}>{q.text}</Link>
                  <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noreferrer noopener">
                    GenRank.com 질문 원문 ↗
                  </a>
                </li>
              ))}
            </ul>
            <p className="mag-links-more">
              <Link href="/items">상위 50개와 순위 뒤집기 표 →</Link>
              <Link href="/compare">지금 선택 vs 40 dB 이하 대안 비교 →</Link>
              <Link href="/method">질문 25개와 계산 방법 전체 →</Link>
            </p>
          </section>

          <section className="mag-sec mag-faq" aria-labelledby="mag-faq-title">
            <h3 id="mag-faq-title">자주 묻는 것</h3>
            <dl>
              <div>
                <dt>왜 AI 1위가 밤 순위에서 밀리나요?</dt>
                <dd>
                  GenRank.com AI 순위는 AI 답변에서 얼마나 많이 추천받았는지이고, 밤 11시 벽 너머 dB는 제품의 소음원 dB와 스펙트럼을 내 벽(질량법칙
                  근사)으로 통과시킨 값입니다. 이번 주 AI 1위 5개 중 밤에도 1위를 지킨 카테고리는 {kept}곳뿐이고, 대형 가전 AI 1위 LG전자({formatDb(sharpest?.topDb ?? 37)} dB)는 밤{' '}
                  {sharpest?.fallerNightRank ?? 9}위로 내려갑니다.
                </dd>
              </div>
              <div>
                <dt>벽 너머 dB는 실제 측정값인가요?</dt>
                <dd>
                  아닙니다. 소음원 dB는 제조사 공식 {basisCount.official}개·제3자 측정 {basisCount.thirdparty}개·추정 {basisCount.estimate}개를 구분해 표시하고, 벽 통과는
                  질량법칙 근사로 계산한 추정치입니다. 추정 {sens.estimateTotal}개에 일괄 −{sens.deltaDb} dB를 적용해도 상위 {discovery.total}개 중{' '}
                  {sens.overWithMargins}개가 여전히 야간 기준 {NIGHT_AIR_LEQ_DB} dB(A)를 넘습니다.
                </dd>
              </div>
              <div>
                <dt>40 dB(A)는 어떤 기준인가요?</dt>
                <dd>
                  「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표의 공기전달소음 5분 등가소음도 야간(22:00~06:00) 기준입니다. 원룸·오피스텔에는 법이 직접
                  적용되지 않을 수 있어 비교 기준선으로 씁니다.
                </dd>
              </div>
              <div>
                <dt>데이터는 언제 갱신되나요?</dt>
                <dd>
                  이번 스냅샷은 GenRank.com {meta.weekLabel}({meta.weekStart} 측정, 방법론 {meta.methodologyVersion})입니다. GitHub Actions가 매주 월요일
                  09:00(KST)에 GenRank.com API v2에서 5개 카테고리의 랭킹·매트릭스·질문을 다시 받아 자동 갱신합니다.
                </dd>
              </div>
              <div>
                <dt>결과를 본 다음에는 무엇을 하나요?</dt>
                <dd>
                  측정기에서 “지금 선택 vs 40 dB 이하 대안 비교”로 이 벽을 통과하는 대안과 나란히 비교하고, 네이버·다나와에서 가격과 공식 스펙을 검색하고,
                  판정 카드를 저장·공유할 수 있습니다. 비교함에 최대 3개 제품을 담아 두고 다시 비교할 수도 있습니다.
                </dd>
              </div>
            </dl>
          </section>

          <p className="mag-foot">
            출처: <b>GenRank.com</b> — 데이터 GenRank.com API v2 {meta.weekLabel}({meta.weekStart} 측정 · 방법론 {meta.methodologyVersion}) · 매주 월요일 09:00(KST)
            GitHub Actions 자동 갱신 · <Link href="/items">상위 50개 전체</Link> · <Link href="/meter">계측기</Link> ·{' '}
            <Link href="/compare">대안 비교</Link> · <Link href="/method">계산 방법과 한계</Link> ·{' '}
            <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer noopener">
              GenRank.com 한국어 홈 ↗
            </a>
          </p>
        </div>
      </section>

      <SiteFoot />
    </>
  );
}
