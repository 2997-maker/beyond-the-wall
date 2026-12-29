import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BANDS,
  BASIS_LABEL,
  DAY_AIR_LEQ_DB,
  NIGHT_AIR_LEQ_DB,
  NIGHT_IMPACT_LMAX_DB,
  NIGHT_IMPACT_LEQ_DB,
  SPECTRA,
  SPECTRUM_LABEL,
  WALLS,
  WALL_ORDER,
  formatDb,
} from '@/lib/acoustics';
import { getAllItems, getCategories, getSnapshot, itemHref } from '@/lib/data';
import { getMeasuredDiscovery, getQuestionNoiseGap, getSensitivity, getSurfaceSplit } from '@/lib/insights';
import { genrankCategoryUrl, getSiteUrl, SITE_NAME } from '@/lib/site';
import type { SpecBasis, SpectrumId } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  const meta = getSnapshot().meta;
  const title = '계산 방법과 출처 — 어떻게 계산했고 무엇이 한계인가';
  const description = `옆집 벽 너머의 계산 방식: GenRank.com API v2 ${meta.weekLabel}(${meta.weekStart} 측정) 실측 데이터, 법정 야간 소음 기준(공기전달 40 dB(A)), 질량법칙 투과손실 모델, 50개 항목의 소음원 dB 근거와 가정, 오차 민감도, 질문 분석, 폰 두드림 진단 원리, 한계와 출처를 모두 공개합니다.`;
  const ogDesc = `GenRank ${meta.weekLabel} 실측 + 질량법칙 벽 통과 근사 + 공동주택 야간 기준 40 dB(A). 제품별 dB 근거와 한계, 두드림 진단 원리 전체 공개.`;
  return {
    title,
    description,
    alternates: { canonical: '/method' },
    openGraph: {
      title: '계산 방법과 출처 · 옆집 벽 너머',
      description: ogDesc,
      url: '/method',
      images: [{ url: '/api/og?page=method', width: 1200, height: 630, alt: '옆집 벽 너머 — 계산 방법과 출처' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: '계산 방법과 출처 · 옆집 벽 너머',
      description: ogDesc,
      images: ['/api/og?page=method'],
    },
  };
}

const SPECTRUM_ROWS: SpectrumId[] = ['music', 'motor', 'grind', 'air', 'fan', 'rumble', 'quiet'];

export default function MethodPage() {
  const snapshot = getSnapshot();
  const meta = snapshot.meta;
  const categories = getCategories();
  const items = getAllItems();

  const basisCount: Record<SpecBasis, number> = { official: 0, thirdparty: 0, estimate: 0 };
  for (const it of items) basisCount[it.spec.basis] += 1;

  const sourceMap = new Map<string, { label: string; url: string; items: string[] }>();
  for (const it of items) {
    if (!it.spec.specUrl) continue;
    const key = it.spec.specUrl;
    if (!sourceMap.has(key)) sourceMap.set(key, { label: it.spec.specUrlLabel ?? key, url: key, items: [] });
    sourceMap.get(key)!.items.push(it.name);
  }
  const sources = Array.from(sourceMap.values());
  const splits = getSurfaceSplit(categories);
  const qgap = getQuestionNoiseGap(categories);
  const sens = getSensitivity(categories);
  const measured = getMeasuredDiscovery(categories);
  const base = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${base}/method#page`,
        url: `${base}/method`,
        name: '계산 방법과 출처 — 옆집 벽 너머',
        description:
          'GenRank.com API v2 데이터, 공동주택 야간 소음 기준 40 dB(A), 질량법칙 벽 통과 모델, 50개 항목의 소음원 dB 근거와 가정, 오차 민감도, 질문 분석, 한계와 출처.',
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${base}/#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: base },
          { '@type': 'ListItem', position: 2, name: '계산 방법', item: `${base}/method` },
        ],
      },
    ],
  };

  return (
    <main className="item-page method-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="crumbs" aria-label="위치">
        <Link href="/">홈</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">계산 방법</span>
      </nav>

      <header className="item-head">
        <p className="eyebrow">METHODOLOGY · SOURCES · LIMITS</p>
        <h1>어떻게 계산했고, 무엇이 한계인가</h1>
        <p className="cat-desc">
          「옆집 벽 너머」는 AI가 추천한 가전의 <b>밤 11시 야간 소음</b>을 따지는 계측기입니다. 첫 화면의 <b>벽 두드림 진단</b>은 실험적 추정이고, 이 페이지의
          숫자는 모두 근거와 가정을 여기서 밝힙니다.
        </p>
      </header>

      <section className="item-panel" aria-labelledby="m-knock">
        <h2 id="m-knock">1. 첫 화면 — 폰으로 벽 두드려 진단 (실험적 추정)</h2>
        <p className="item-p">
          폰 마이크를 벽에 대고 <b>톡, 톡 두 번</b> 두드리면 Web Audio(<code>getUserMedia</code> + <code>AnalyserNode</code>)로 그 울림을 브라우저 안에서만 분석합니다.
          마이크 소리는 서버로 보내지 않습니다. 두드림 두 번 사이 최소 간격은 0.45초, 최대 대기는 약 5초이고, 너무 작게 두드리면 한 번만 더 세게 두드리라고 알립니다.
        </p>
        <div className="table-wrap">
          <table className="matrix-table">
            <caption>두드림 진단이 재는 값과 판정 기준</caption>
            <thead>
              <tr>
                <th scope="col">지표</th>
                <th scope="col">재는 방법</th>
                <th scope="col">속 빈 경량벽 쪽 특징</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">공진 주파수 (Hz)</th>
                <td>55–700 Hz FFT 피크(±2빈 파워 가중 평균)</td>
                <td>낮을수록 가벼운 판 (점수 = (360 − f) / (360 − 80))</td>
              </tr>
              <tr>
                <th scope="row">잔향 감쇠 (ms)</th>
                <td>피크에서 −30 dB로 떨어지기까지의 시간 (최대 620 ms)</td>
                <td>길수록 속 빈 벽 (점수 = (t − 40) / (230 − 40))</td>
              </tr>
              <tr>
                <th scope="row">저역 비율</th>
                <td>≤350 Hz 에너지 ÷ 55–1,800 Hz 에너지</td>
                <td>높을수록 속 빈 벽 (점수 = (r − 0.3) / 0.45)</td>
              </tr>
              <tr>
                <th scope="row">판정</th>
                <td>0.5·감쇠 + 0.3·주파수 + 0.2·저역 점수 (0~1)</td>
                <td>≥0.55 석고보드 · ≤0.25 철근콘크리트 · 그 사이 ALC · 가능성은 정성 표현(높음/보통/낮음, 경계 구간은 “다시 두드리기”)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="item-p">
          <b>실험적인 추정 보조</b>이며 정확한 계측기가 아닙니다. 실제 벽에서의 임계값은 실기기 보정 중입니다. 마이크 미지원·권한 거부·두드림 미감지·주변 소음이 크면
          화면에 한 줄 안내를 띄우고 <b>벽 프리셋 선택</b>으로 그대로 이어집니다(막다른 화면 없음). 두드림 진단은 벽 <b>재질만</b> 추정하며, 두께는 그 벽 종류의 기본값
          (석고 10 cm · ALC 12 cm · RC 20 cm)을 적용합니다 — 계측기 두께 슬라이더에서 바로 바꿀 수 있습니다. 추정한 벽은 이 기기의 <code>localStorage</code>에 저장되어 다시 열면 바로
          적용되어 있고, 결과 화면에서 다른 벽으로 바로 바꿀 수 있습니다.
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-data">
        <h2 id="m-data">2. 데이터 — GenRank.com API v2 실측</h2>
        <p className="item-p">
          랭킹·점수·AI 언급 수는 모두 GenRank.com API v2의 국내 지수(<code>language=ko</code>)에서 받은 값 그대로입니다. 측정 주는{' '}
          <b>
            {meta.weekStart} 시작 ({meta.weekLabel}), 이전 주 {meta.previousWeek}
          </b>
          , 방법론 버전은 {meta.methodologyVersion}입니다. 앱은 런타임에 API를 호출하지 않고, 아래 응답을 스냅샷으로 저장해 읽습니다. 스냅샷은 GitHub Actions가 매주
          월요일 갱신합니다.
        </p>
        <p className="spec-foot">
          표기 안내: GenRank.com 웹사이트는 같은 {meta.weekStart} 측정 회차를 ‘2026-53’ 주차로 표기합니다. 이 앱의 라벨 {meta.weekLabel}은 ISO 주 번호(월요일 시작) 기준이며
          같은 회차입니다.
        </p>
        <div className="table-wrap">
          <table className="matrix-table">
            <caption>사용한 GenRank API v2 경로</caption>
            <thead>
              <tr>
                <th scope="col">경로</th>
                <th scope="col">용도</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <code>GET /api/v2/categories?language=ko</code>
                </th>
                <td>전체 657개 카테고리 중 실제 존재하는 가전 5개 선정·확인</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>GET /api/v2/categories/{'{key}'}/rankings?language=ko&amp;limit=10</code>
                </th>
                <td>최신 측정 주({meta.weekStart}) 상위 10개 제품·점수·지난주 순위</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>GET /api/v2/categories/{'{key}'}/matrix?language=ko&amp;limit=10</code>
                </th>
                <td>6개 AI 표면별 4주 합산 언급/시도와 가중치</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>GET /api/v2/categories/{'{key}'}/questions?language=ko</code>
                </th>
                <td>카테고리 질문 텍스트와 슬러그(질문 원문 링크용)</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>https://www.genrank.com/ko-kr/e/{'{entitySlug}'}</code>
                </th>
                <td>제품별 GenRank.com 원문 페이지 링크 (화면의 ‘GenRank 원문 ↗’)</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>https://www.genrank.com/ko-kr/c/{'{key}'}</code>
                </th>
                <td>카테고리 원문 페이지 링크</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>https://www.genrank.com/ko-kr/q/{'{questionSlug}'}</code>
                </th>
                <td>질문 원문 페이지 링크 (질문 목록의 ↗) · 이 앱의 질문 페이지는 <code>/question/{'{slug}'}</code> (25개, 사이트맵 수록)</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 className="item-h3">선정한 5개 카테고리 ({meta.weekLabel})</h3>
        <div className="table-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th scope="col">카테고리</th>
                <th scope="col">GenRank key</th>
                <th scope="col">브랜드</th>
                <th scope="col">질문</th>
                <th scope="col">상위 제품</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  <td>
                    <code>{c.key}</code>
                  </td>
                  <td>{c.brands}</td>
                  <td>{c.questions}</td>
                  <td>
                    <Link href={`/category/${c.id}`}>{c.items[0].name}</Link> 등 10개 ·{' '}
                    <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener">
                      GenRank 원문 ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="spec-foot">
          AI 표면 6곳: {categories[0].surfaces.map((s) => `${s.name}(${s.weight}%)`).join(' · ')} — 가중 합으로 GenRank 점수가 정해집니다.
        </p>

        <h3 className="item-h3">같은 주, AI 표면 6곳의 최다 언급 제품이 갈렸다 — 그리고 수집 상위 질문 {qgap.total}개 중 소음 관련 키워드 {qgap.noise}개</h3>
        <p className="item-p">
          이번 주 5개 카테고리 각각의 상위 10개 중 <b>표면별 언급 수가 가장 많은 제품</b>을 비교하면, 카테고리마다{' '}
          {splits.map((s) => `${s.shortName} ${s.distinctTops}가지`).join(' · ')}로 1순위가 갈렸습니다.
        </p>
        <div className="table-wrap">
          <table className="matrix-table">
            <caption>AI 표면별 최다 언급 제품(4주 합산 · 공동 1위 포함) · {meta.weekLabel} ({meta.weekStart} 측정)</caption>
            <thead>
              <tr>
                <th scope="col">카테고리</th>
                <th scope="col">AI 표면 → 최다 언급 제품 (언급 수)</th>
                <th scope="col">서로 다른 제품(공동 1위 포함)</th>
              </tr>
            </thead>
            <tbody>
              {splits.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.shortName}</th>
                  <td>
                    {s.leaders.map((l) => (
                      <span key={l.surface} className="split-cell">
                        <b>{l.surface}</b> — {l.items.map((it) => `${it.name}(${it.mentions})`).join(', ') || '—'}
                      </span>
                    ))}
                  </td>
                  <td>
                    <b>{s.distinctTops}</b>가지 / {s.surfaceCount}곳
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="spec-foot">
          GenRank.com이 실제 AI 답변에서 모은 카테고리별 상위 질문 {qgap.total}개(질문 풀 {qgap.categoryQuestions}개) 중 ‘소음·조용·데시벨·dB·방음’ 키워드를 언급한 질문은{' '}
          <b>{qgap.noise}개</b>입니다. 이는 수집한 상위 질문 기준이며 모든 사용자 질문을 대표하지는 않습니다. AI 순위는 “얼마나 추천받았나”이고, “밤 11시 내 벽 너머로 몇 dB”는 이 질문들에도 답변에도 없습니다 — 이 앱이 GenRank.com
          데이터 위에 붙이는 이유입니다.
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-law">
        <h2 id="m-law">3. 비교 기준 — 공동주택 야간 소음 기준</h2>
        <p className="item-p">
          환경부·국토교통부 공동부령 「공동주택 층간소음의 범위와 기준에 관한 규칙」 [시행 2023. 1. 2.] [국토교통부령 제1185호, 환경부령 제1019호]
          별표의 기준을 비교선으로 씁니다.
        </p>
        <div className="table-wrap">
          <table className="law-table">
            <caption>층간소음의 기준 [단위: dB(A)]</caption>
            <thead>
              <tr>
                <th scope="col">구분</th>
                <th scope="col">주간 (06:00–22:00)</th>
                <th scope="col">야간 (22:00–06:00)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="is-key">
                <th scope="row">공기전달소음 · 5분 등가소음도(Leq)</th>
                <td>{DAY_AIR_LEQ_DB}</td>
                <td>
                  <b>{NIGHT_AIR_LEQ_DB}</b>
                </td>
              </tr>
              <tr>
                <th scope="row">직접충격소음 · 1분 등가소음도(Leq)</th>
                <td>39</td>
                <td>{NIGHT_IMPACT_LEQ_DB}</td>
              </tr>
              <tr>
                <th scope="row">직접충격소음 · 최고소음도(Lmax)</th>
                <td>57</td>
                <td>{NIGHT_IMPACT_LMAX_DB}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="law-notes-list">
          <li>
            공기전달소음은 TV·음향기기 등에서 나는 소리, 직접충격소음은 뛰거나 걷는 동작에서 나는 소리입니다. 가전 소음은 공기전달소음(그리고 세탁기·로봇청소기의 진동)에
            가깝습니다.
          </li>
          <li>
            「공동주택관리법」 제20조는 층간소음에 <b>인접한 세대 간의 소음(벽간소음)</b>을 포함합니다. 위 규칙 제3조는 기준 이하가 되도록 하는 <b>노력 의무</b>를 정한 것으로,
            처벌 기준이 아니라 비교 기준선입니다.
          </li>
          <li>공동주택(아파트·연립·다세대 등)이 아닌 원룸·오피스텔에는 법이 직접 적용되지 않을 수 있습니다. 이 앱은 “밤에 이 정도면 항의가 올까”를 가늠하는 용도로만 기준선을 빌려 씁니다.</li>
          <li>2005년 6월 30일 이전 사업승인 공동주택의 직접충격소음 기준은 2025년 1월 1일부터 2 dB(A)를 더합니다(별표 비고 2). 공기전달소음 기준은 같습니다.</li>
          <li>
            상담: 환경부·국토교통부 운영 <b>층간소음 이웃사이센터 1661-2642</b>.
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
      </section>

      <section className="item-panel" aria-labelledby="m-model">
        <h2 id="m-model">4. 벽 통과 모델 — 질량법칙 근사</h2>
        <p className="item-p">
          벽에 부딪힌 소리는 질량이 클수록, 주파수가 높을수록 더 많이 막힙니다. 옥타브 밴드 7개(63·125·250·500·1k·2k·4k Hz)마다 질량법칙으로 투과손실을 구합니다.
        </p>
        <p className="formula">
          <code>TL(f) = 20 · log₁₀(m · f) − 47 + 보정</code>
          <span>m = 등가 밀도(kg/m³) × 두께(m) [kg/m²] · 6 ≤ TL ≤ 68 dB</span>
        </p>
        <p className="item-p">
          밴드별 기여도는 <code>L_밴드 = L_소음원 + 스펙트럼 가중치 − TL(f)</code>, 전체는 에너지 합산{' '}
          <code>L = 10·log₁₀(Σ 10^(L_밴드/10)) − 3 dB</code>(거리·흡음 보정)입니다. 결과가 0 dB 미만이면 화면에는 “<b>0 미만</b>”으로 표시합니다 — 소리가 정확히 0이라는
          뜻이 아니라 이 모델의 계산 하한 아래라는 뜻입니다.
        </p>

        <h3 className="item-h3">벽 프리셋 3종</h3>
        <div className="table-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th scope="col">프리셋</th>
                <th scope="col">구조</th>
                <th scope="col">등가 밀도</th>
                <th scope="col">보정</th>
                <th scope="col">두께 범위 · 기본</th>
              </tr>
            </thead>
            <tbody>
              {WALL_ORDER.map((id) => {
                const w = WALLS[id];
                return (
                  <tr key={id}>
                    <th scope="row">
                      {w.name} <small>({w.short})</small>
                    </th>
                    <td>{w.material}</td>
                    <td>{w.density} kg/m³</td>
                    <td>{w.offsetDb === 0 ? '0 dB' : `${w.offsetDb} dB`}</td>
                    <td>
                      {w.minCm}–{w.maxCm} cm · 기본 {w.defaultCm} cm
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="spec-foot">
          석고보드 프리셋의 −7 dB는 스터드 공동·공진 때문에 질량법칙보다 실제 투과손실이 낮아지는 것을 반영한 보정입니다. ALC·RC의 보정은 소량입니다.
        </p>

        <h3 className="item-h3">소음원 스펙트럼 7종 (A보정 상대 밴드 레벨, 합계 0 dB 정규화)</h3>
        <div className="table-wrap">
          <table className="matrix-table spec-table">
            <thead>
              <tr>
                <th scope="col">유형</th>
                {BANDS.map((b) => (
                  <th scope="col" key={b}>
                    {b >= 1000 ? `${b / 1000}k` : b}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SPECTRUM_ROWS.map((sid) => (
                <tr key={sid}>
                  <th scope="row">
                    {SPECTRUM_LABEL[sid]} <small>({sid})</small>
                  </th>
                  {SPECTRA[sid].map((v, i) => (
                    <td key={BANDS[i]}>{v.toFixed(1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="item-panel" aria-labelledby="m-src">
        <h2 id="m-src">5. 소음원 dB — 공식·제3자·추정을 구분합니다</h2>
        <p className="item-p" data-testid="method-measured">
          <b>소음원 dB 확인 기반 메인 발견</b> — {measured.headline}
        </p>
        <p className="item-p">{measured.support}</p>
        <p className="item-p">
          50개 제품의 소음원 dB는 <b>제조사 공식 {basisCount.official}개</b>, <b>제3자 측정 {basisCount.thirdparty}개</b>, <b>추정 {basisCount.estimate}개</b>입니다. 각 숫자 옆에 한 줄
          근거(모드·거리·대표 모델)를 붙였습니다. 소음원 dB가 확인된 {measured.measuredTotal}개를 석고보드 10 cm 벽에 통과시켜 보면 야간 기준 초과 예상은 <b>{measured.measuredOver}개</b> — 제조사 공식{' '}
          {measured.officialTotal}개(예상 초과 {measured.officialOver}) · 제3자 실측 {measured.thirdpartyTotal}개(예상 초과 {measured.thirdpartyOver})이고, 추정 {measured.estimateTotal}개는 추정 배지로 분리해
          별도로 셉니다. 벽 통과 값은 질량법칙 근사 예상치입니다.
        </p>
        <p className="item-p">
          <b>오차 민감도</b> — 추정 {sens.estimateTotal}개 제품의 소음원 dB에 일괄 −{sens.deltaDb} dB를 적용해 다시 계산해도, 석고보드 10 cm 기준 상위{' '}
          {sens.over}개 중 <b>{sens.overWithMargins}개</b>가 여전히 야간 기준 {NIGHT_AIR_LEQ_DB} dB(A)를 넘습니다(추정 항목만: {sens.estimateOver}개 →{' '}
          {sens.estimateOverWithMargins}개). 이 {sens.over}개는 추정 {measured.estimateOver}개를 포함한 참고 수치이며, 소음원 dB 확인만 세면 예상 {measured.measuredOver}/{measured.measuredTotal}입니다. “추정치라 결론이
          흔들린다”는 우려를 숫자로 밝혀 두기 위해, 추정 항목만 값을 낮춰 본 값을 함께 적습니다.
        </p>
        <ul className="law-notes-list">
          <li>
            <b>실측 비율을 더 높이려는 추가 검증(2026-12-29)</b>: 남은 추정 27개 중 제품이 특정되는 항목을 다시 확인했습니다 — LG 퓨리케어 AS305DWWA · LG 휘센 벽걸이 · 삼성
            AR06D1150HZ · 삼성 비스포크 식기세척기 DW80F71Y1UEW · LG 디오스 DUE4BGL1E · LG 트롬 워시콤보 FH24WN · 파나소닉 MC-DC10W · 한경희 HEVS-D100 · 삼성 비스포크 AI 제트
            VS90F40CRG. 공식 페이지·다나와·판매처 스펙에 모드별 소음 dB가 없거나(CA 인증 ‘55 dB 이하’ 같은 인증 조건만 있음), 모델이 달라 숫자를 옮길 수 없어 추정으로 유지했습니다. 검증되지 않은 숫자는 넣지 않았습니다.
          </li>
          <li>
            <b>0 dB 미만 표기</b>: 위닉스 수면모드 25 dB처럼 벽을 통과하면 계산 하한 아래가 되는 값은 “0.0 dB”가 아니라 “0 dB 미만”으로 씁니다.
          </li>
          <li>
            <b>턴테이블 3종</b>(AT-LP60X · AT-LP60XBT · 데논 DP-29F)은 본체가 소리를 내지 않습니다. 숫자는 ‘턴테이블 자체 무음 · 연결 스피커 72 dB 가정’임을 숫자 옆에 그대로 씁니다.
          </li>
          <li>
            <b>브랜드·라인 항목</b>(LG전자, 삼성, Dyson, Samsung Electronics, Breville Bambino 라인, 네스프레소 오리지널 라인)은 어느 제품인지 특정할 수 없어, 숫자 옆에 기준이 된
            대표 모델과 측정값을 함께 적었습니다(예: LG전자 = 트롬 건조기 조용조용 56.6 dB 인터텍 시험).
          </li>
          <li>
            <b>모드·거리</b>: 제조사 공식 dB는 보통 특정 모드(저소음·수면 등) 기준이고 측정 거리·시험 기관도 제각각입니다. 이 앱은 “옆집 1 m, 밤 11시에 주로 쓰는 모드” 하나를
            고르고, 어떤 모드인지 근거 줄에 적었습니다.
          </li>
          <li>
            <b>커피머신은 짧은 단편 소음</b>: 그라인딩 8~17초, 추출 20~30초, 스팀 20~30초입니다. 기준은 5분 등가소음도이므로 이 앱의 판정은 “그 순간이 5분 내내 이어진다고
            놓았을 때”의 보수적 비교입니다. 계측기에는 1회 작동 시간과 5분 등가 환산값(Leq = L + 10·log10(초/300))을 함께 표시합니다.
          </li>
          <li>
            <b>스피커 10개는 모두 가정 시나리오</b>: 제조사 소음 dB가 없는 제품이라 “1 m에서 밤 11시 일반 청취” 음량(턴테이블 연결 스피커 72 · 소형 74 · 일반 78 · 사운드바 82 dB)을
            가정한 비교입니다. 볼륨을 낮추면 소음도 함께 낮아집니다.
          </li>
          <li>
            <b>청소기는 모드가 다릅니다</b>: 로보락은 표준 모드 64 dB(물걸레 56), 삼성 스팀 울트라는 저소음 모드 63 dB(자동 먼지 비움 87 dB) 기준입니다. 모드가 다른 제품 간 1 dB 차이는 참고용입니다.
          </li>
          <li>
            <b>온수매트 2개</b>(일월·스팀보이): GenRank 브랜드 프로필에서 전기요·온수매트 전문 브랜드로 확인됐습니다(질문 “온수매트 좋은 브랜드 추천해 줘”). 팬 없이 순환 펌프만
            간헐 작동하므로 실측 dB가 없어 25 dB로 가정했고, 벽을 통과하면 0 미만(거의 들리지 않음)입니다.
          </li>
          <li>
            <b>주간 자동 갱신</b>: 스펙 표에 없는 신제품은 ‘제조사 스펙 미수집’ 기본 추정값으로 표시되며, 스펙을 사람이 확인해 넣기 전까지는 PR 검토 대상입니다.
          </li>
        </ul>

        <h3 className="item-h3">제품별 소음원 dB · 근거 · 가정 (50개)</h3>
        <div className="table-wrap">
          <table className="matrix-table">
            <caption>
              소음원 dB는 옆집 1 m·밤 11시 기준. 구축 원룸 석고보드 10 cm 벽 통과 값은 별도 계산 · {meta.weekStart} 측정
            </caption>
            <thead>
              <tr>
                <th scope="col">카테고리</th>
                <th scope="col">제품 (AI 순위)</th>
                <th scope="col">유형</th>
                <th scope="col">소음원 dB</th>
                <th scope="col">근거</th>
                <th scope="col">한 줄 근거 · 가정</th>
              </tr>
            </thead>
            <tbody>
              {categories.flatMap((c) =>
                c.items.map((it) => (
                  <tr key={it.slug}>
                    <td>{c.shortName}</td>
                    <th scope="row">
                      <Link href={itemHref(it.slug)}>
                        {it.rank}. {it.name}
                      </Link>
                    </th>
                    <td>{it.spec.kind}</td>
                    <td>
                      <b>{formatDb(it.spec.sourceDb)}</b>
                    </td>
                    <td>
                      <span className={`basis basis--${it.spec.basis}`}>{BASIS_LABEL[it.spec.basis]}</span>
                    </td>
                    <td>{it.evidence}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>

        <h3 className="item-h3">공식 스펙 출처 ({sources.length}곳)</h3>
        <ul className="src-list">
          {sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer noopener">
                {s.label} ↗
              </a>
              <span> — {s.items.join(', ')}</span>
            </li>
          ))}
        </ul>
        <p className="spec-foot">
          출처 표기: <b>Source: GenRank.com</b> — GenRank.com Data 이용 약관(제3조)에 따라 GenRank.com을 출처로 밝히고, 가공한 추정치를 GenRank의 공식 결과인 것처럼 제시하지 않습니다.
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-limit">
        <h2 id="m-limit">6. 한계와 정직하게 말할 것</h2>
        <ul className="law-notes-list">
          <li>
            <b>현장 측정이 아닙니다.</b> 벽 통과 dB는 질량법칙 근사입니다. 실제 벽은 공진·일치효과(코인시던스)·틈새·배관·창문으로 소리가 샐 수 있어, 같은 두께라도 벽마다 차이가 큽니다.
          </li>
          <li>
            <b>단일 소음원 가정.</b> 한 제품이 같은 모드로 계속 울린다고 가정한 값입니다. 실제 실내 반사·가구·벽면적·거리·복도 전달은 반영하지 않았습니다.
          </li>
          <li>
            <b>dB(A) 근사.</b> 저주파(63–125 Hz)는 A보정으로 크게 깎이지만, 실제로는 낮은 웅웅거림이 더 거슬릴 수 있습니다. 밴드별 막대에서 저역만 남는 모습을 함께 보세요.
          </li>
          <li>
            <b>법정 기준과 측정 조건이 다릅니다.</b> 기준은 5분 등가소음도로 잰 “내 방” 소음이고, 이 앱은 제품 1대의 단순화된 기여도를 계산합니다. 기준 초과/이하 판정은 참고용입니다.
          </li>
          <li>
            <b>폰 마이크 두드림 진단은 실험적 추정입니다.</b> 저주파 공진·잔향 감쇠·저역 비율로 가려 보는 보조 기능이며 정확한 계측기가 아닙니다. 마이크 소리는 서버로 보내지 않고 브라우저
            안에서만 분석합니다.
          </li>
          <li>
            <b>소리 재생은 합성음입니다.</b> 실제 제품 녹음이 아니라 유형별 합성음에 벽 통과 로우패스와 게인을 입힌 것으로, 음색과 상대 크기를 비교하는 용도입니다.
          </li>
          <li>
            <b>브랜드·라인 항목.</b> GenRank 랭킹에는 브랜드 단위·라인 단위 엔티티가 포함됩니다. 이 경우 대표 모델을 기준으로 추정했으며 숫자 옆과 제품 페이지에 적었습니다.
          </li>
        </ul>
      </section>

      <section className="item-panel" aria-labelledby="m-auto">
        <h2 id="m-auto">7. 주간 자동 갱신</h2>
        <p className="item-p">
          <code>scripts/fetch-genrank.mjs</code>가 GenRank API v2에서 5개 카테고리의 최신 주 랭킹·매트릭스·질문을 받아 <code>lib/data/snapshot.json</code>을 다시 씁니다.{' '}
          <code>.github/workflows/refresh-genrank.yml</code>이 매주 월요일 09:00 KST에 실행해 바뀐 게 있으면 PR을 엽니다(저장소 secret <code>GENRANK_API_KEY</code> 필요 · 키는
          코드·로그에 남지 않음). 스펙 표에 없는 신제품이 10위 안에 들어오면 유형별 기본 추정값으로 자동 표시됩니다.
        </p>
        <ul className="law-notes-list">
          <li>
            <b>자동 수집 일정과 반영</b>: <code>cron: &apos;0 0 * * 1&apos;</code> = 매주 월요일 00:00 UTC = <b>09:00 KST</b>. 회차가 새로 시작되는 일요일(week_start) 다음 날에
            지난주 회차를 마감한 최신 랭킹을 받습니다. 워크플로는 바뀐 스냅샷을 <b>PR로 열고</b>, 단위 테스트(구조·계산 규칙)를 통과하면 사람이 검토 후 병합해 공개 반영합니다 — 수집과 공개 반영은 이렇게 분리됩니다. 수동 실행(workflow_dispatch)으로
            대상 주를 지정할 수 있습니다.
          </li>
          <li>
            <b>워크플로 파일</b>:{' '}
            <a
              href="https://github.com/2997-maker/beyond-the-wall/blob/main/.github/workflows/refresh-genrank.yml"
              target="_blank"
              rel="noreferrer noopener"
            >
              .github/workflows/refresh-genrank.yml ↗
            </a>
          </li>
          <li>
            <b>실패·지연 시</b>: 갱신이 실패하거나 늦어져도 사이트는 마지막 스냅샷({meta.weekStart} 측정 · {meta.weekLabel})으로 계속 동작합니다. 화면 하단의 ‘저장 데이터 상태’는 <b>저장된 스냅샷
            상태</b>(정상·느림·확인 실패)를 알려 주는 것이며 GenRank.com API의 실시간 상태가 아닙니다. 실패하면 스냅샷 숫자로 표시 중임을 명시합니다.
          </li>
        </ul>
        <p className="item-p">
          이번 스냅샷: {meta.weekLabel} · {meta.weekStart} 측정 · 방법론 {meta.methodologyVersion} · 생성 {meta.generatedAt ?? '-'} · 50개 제품 ·{' '}
          <Link href="/items">전체 제품 보기</Link>
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-next">
        <h2 id="m-next">8. 결과를 본 다음 행동 · 상태 처리</h2>
        <ul className="law-notes-list">
          <li>
            <b>결과 → 대안 비교</b>: 계측기 결과 아래 ‘지금 선택 vs 40 dB 이하 대안 비교’가 같은 벽 기준 통과 제품(같은 카테고리 우선, 없으면 다른 카테고리)을 보여 줍니다.{' '}
            <Link href="/compare">/compare</Link>에서 나란히 비교합니다.
          </li>
          <li>
            <b>공식 스펙·가격 검색</b>: 제품마다 네이버 검색 · 다나와 검색 링크로 이어집니다.
          </li>
          <li>
            <b>비교함</b>: 최대 3개 제품을 <code>localStorage</code>(<code>btw.compare.v1</code>)에 담아 같은 벽 기준으로 나란히 비교합니다.
          </li>
          <li>
            <b>빈 결과</b>: ‘40 dB 이하만 보기’에서 해당 벽에 통과 제품이 없으면 안내와 함께 ‘벽 바꾸기’·‘전체 50개 중 통과 대안 보기’를 제공합니다.
          </li>
          <li>
            <b>느린 응답 · 연결 실패</b>: 데이터 연결 상태가 1.8초 넘게 확인 중이면 “응답이 느립니다”, 실패하면 “연결 실패 — 마지막 스냅샷 값으로 표시 중”과 ‘다시 확인’ 버튼을 띄웁니다.
            숫자는 스냅샷으로 즉시 렌더되므로 연결 오류로 화면이 비지 않습니다.
          </li>
          <li>
            <b>마이크 권한 거부 · 미지원 브라우저 · 무응답</b>: 첫 화면이 벽 프리셋 3종으로 바로 열려 막다른 화면이 없습니다.
          </li>
          <li>
            <b>소리 재생 실패</b>: Web Audio를 열지 못하면 “이 브라우저에서는 소리를 재생할 수 없습니다”를 띄우고 dB 값으로 계속합니다.
          </li>
        </ul>
      </section>

      <p className="item-p">
        제품 예시: <Link href={itemHref(items[0].slug)}>{items[0].name}</Link> ·{' '}
        <Link href={itemHref(items.find((i) => i.slug === 'vacuums--로보락-s10-maxv-ultra')!.slug)}>로보락 S10 MaxV Ultra</Link> ·{' '}
        <Link href={itemHref(items.find((i) => i.slug === 'coffee--breville-barista-express')!.slug)}>Breville Barista Express</Link>
      </p>
    </main>
  );
}
