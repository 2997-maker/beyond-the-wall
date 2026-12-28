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
} from '@/lib/acoustics';
import { getAllItems, getCategories, getSnapshot, itemHref } from '@/lib/data';
import type { SpecBasis, SpectrumId } from '@/lib/types';

export const metadata: Metadata = {
  title: '방법론과 출처 — 어떻게 계산했고 무엇이 한계인가',
  description:
    '옆집 벽 너머의 계산 방식: GenRank API v2 실측 데이터, 법정 야간 소음 기준(공기전달 40 dB(A)), 질량법칙 투과손실 모델, 옥타브 밴드 스펙트럼, 제조사 공식 dB와 추정치의 구분, 한계와 출처를 모두 공개합니다.',
  alternates: { canonical: '/method' },
  openGraph: {
    title: '방법론과 출처 · 옆집 벽 너머',
    description: 'GenRank 2026-W52 실측 + 질량법칙 벽 통과 근사 + 공동주택 야간 기준 40 dB(A). 계산식과 한계, 출처 전체 공개.',
    url: '/method',
  },
};

const SPECTRUM_ROWS: SpectrumId[] = ['music', 'motor', 'air', 'fan', 'rumble', 'quiet'];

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

  return (
    <main className="item-page method-page">
      <nav className="crumbs" aria-label="위치">
        <Link href="/">측정기</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">방법론</span>
      </nav>

      <header className="item-head">
        <p className="eyebrow">METHODOLOGY · SOURCES · LIMITS</p>
        <h1>어떻게 계산했고, 무엇이 한계인가</h1>
        <p className="cat-desc">
          「옆집 벽 너머」는 AI가 추천한 가전의 <b>밤 11시 야간 소음</b>을 따지는 계측기입니다. 숫자를 믿기 전에 무엇이 실측이고 무엇이 근사인지
          여기서 모두 밝힙니다.
        </p>
      </header>

      <section className="item-panel" aria-labelledby="m-data">
        <h2 id="m-data">1. 데이터 — GenRank.com API v2 실측</h2>
        <p className="item-p">
          랭킹·점수·AI 언급 수는 모두 GenRank.com API v2의 국내 지수(<code>language=ko</code>)에서 받은 값 그대로입니다. 측정 주는{' '}
          <b>
            {meta.weekLabel} ({meta.weekStart} 시작, 이전 주 {meta.previousWeek})
          </b>
          , 방법론 버전은 {meta.methodologyVersion}입니다. 앱은 런타임에 API를 호출하지 않고, 아래 응답을 스냅샷으로 저장해 읽습니다(하루 한도
          보호 + 빠른 SSR). 스냅샷은 GitHub Actions가 매주 갱신합니다.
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
                <td>전체 {snapshotTotalCategories()}개 카테고리 중 실제 존재하는 가전 5개 선정</td>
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
                <td>카테고리에서 AI에게 실제로 묻는 질문</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>GET https://www.genrank.com/ko-kr/e/{'{entityId}'}</code>
                </th>
                <td>제품별 GenRank.com 원문 페이지 링크</td>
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
                    <Link href={`/category/${c.id}`}>{c.items[0].name}</Link> 등 10개
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="spec-foot">
          AI 표면 6곳: {categories[0].surfaces.map((s) => `${s.name}(${s.weight}%)`).join(' · ')} — 가중 합으로 GenRank 점수가 정해집니다.
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-law">
        <h2 id="m-law">2. 비교 기준 — 공동주택 야간 소음 기준</h2>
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
            공기전달소음은 TV·음향기기 등에서 나는 소리, 직접충격소음은 뛰거나 걷는 동작에서 나는 소리입니다. 가전 소음은 공기전달소음(그리고
            세탁기·로봇청소기의 진동)에 가깝습니다.
          </li>
          <li>
            「공동주택관리법」 제20조는 층간소음에 <b>인접한 세대 간의 소음(벽간소음)</b>을 포함합니다. 위 규칙 제3조는 기준 이하가 되도록 하는{' '}
            <b>노력 의무</b>를 정한 것으로, 처벌 기준이 아니라 비교 기준선입니다.
          </li>
          <li>
            공동주택(아파트·연립·다세대 등)이 아닌 원룸·오피스텔에는 법이 직접 적용되지 않을 수 있습니다. 이 앱은 “밤에 이 정도면 항의가 올까”를
            가늠하는 용도로만 기준선을 빌려 씁니다.
          </li>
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
        <h2 id="m-model">3. 벽 통과 모델 — 질량법칙 근사</h2>
        <p className="item-p">
          벽에 부딪힌 소리는 질량이 클수록, 주파수가 높을수록 더 많이 막힙니다. 옥타브 밴드 7개(63·125·250·500·1k·2k·4k Hz)마다 질량법칙으로
          투과손실을 구합니다.
        </p>
        <p className="formula">
          <code>TL(f) = 20 · log₁₀(m · f) − 47 + 보정</code>
          <span>m = 등가 밀도(kg/m³) × 두께(m) [kg/m²] · 6 ≤ TL ≤ 68 dB</span>
        </p>
        <p className="item-p">
          밴드별 기여도는 <code>L_밴드 = L_소음원 + 스펙트럼 가중치 − TL(f)</code>, 전체는 에너지 합산{' '}
          <code>L = 10·log₁₀(Σ 10^(L_밴드/10)) − 3 dB</code>(거리·흡음 보정)입니다. 결과가 0 dB 미만이면 0 dB로 표시합니다.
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
          석고보드 프리셋의 −7 dB는 스터드 공동·공진 때문에 질량법칙보다 실제 투과손실이 낮아지는 것을 반영한 보정입니다. ALC·RC의 보정은
          소량입니다.
        </p>

        <h3 className="item-h3">소음원 스펙트럼 6종 (A보정 상대 밴드 레벨, 합계 0 dB 정규화)</h3>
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
        <h2 id="m-src">4. 소음원 dB — 공식·제3자·추정을 구분합니다</h2>
        <p className="item-p">
          50개 제품의 소음원 dB는 <b>제조사 공식 {basisCount.official}개</b>, <b>제3자 측정 {basisCount.thirdparty}개</b>,{' '}
          <b>추정 {basisCount.estimate}개</b>입니다. 각 제품 페이지와 측정기에 근거 배지와 설명을 표시하며, 추정치는 “추정”이라고 씁니다.
        </p>
        <div className="table-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th scope="col">배지</th>
                <th scope="col">뜻</th>
                <th scope="col">예</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <span className="basis basis--official">{BASIS_LABEL.official}</span>
                </th>
                <td>제조사가 공개한 소음 dB(모드 조건 포함)</td>
                <td>로보락 S10 MaxV Ultra 표준 64 dB · 삼성 비스포크 AI 스팀 울트라 저소음 63 dB · Speed Queen 교반 43 dB</td>
              </tr>
              <tr>
                <th scope="row">
                  <span className="basis basis--thirdparty">{BASIS_LABEL.thirdparty}</span>
                </th>
                <td>제3자 시험·벤치마크 공개 수치</td>
                <td>다나와 2026-07 무선청소기 9종 비교(1 m 표준 모드) · 한국소비자원 2026-09 의류관리기 시험 48 dB 이하</td>
              </tr>
              <tr>
                <th scope="row">
                  <span className="basis basis--estimate">{BASIS_LABEL.estimate}</span>
                </th>
                <td>제조사 dB가 없을 때 제품 유형·출력·용도 기준으로 가정</td>
                <td>턴테이블 연결 스피커 72 dB · 포터블 스피커 78 dB · 사운드바 82 dB · 판고데기 38 dB · 드라이기 68–70 dB</td>
              </tr>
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
          출처 표기: <b>Source: GenRank.com</b> — GenRank.com Data 이용 약관(제3조)에 따라 GenRank.com을 출처로 밝히고, 가공한 추정치를 GenRank의
          공식 결과인 것처럼 제시하지 않습니다.
        </p>
      </section>

      <section className="item-panel" aria-labelledby="m-limit">
        <h2 id="m-limit">5. 한계와 정직하게 말할 것</h2>
        <ul className="law-notes-list">
          <li>
            <b>현장 측정이 아닙니다.</b> 벽 통과 dB는 질량법칙 근사입니다. 실제 벽은 공진·일치효과(코인시던스)·틈새·배관·창문으로 소리가 샐 수 있어, 같은
            두께라도 벽마다 차이가 큽니다.
          </li>
          <li>
            <b>단일 소음원 가정.</b> 한 제품이 밤 내내 같은 모드로 울린다고 가정한 값입니다. 실제 실내 반사·가구·벽면적·거리·복도 전달은 반영하지
            않았습니다.
          </li>
          <li>
            <b>dB(A) 근사.</b> 저주파(63–125 Hz)는 A보정으로 크게 깎이지만, 실제로는 낮은 웅웅거림이 더 거슬릴 수 있습니다. 밴드별 막대에서 저역만 남는
            모습을 함께 보세요.
          </li>
          <li>
            <b>법정 기준과 측정 조건이 다릅니다.</b> 기준은 5분 등가소음도로 잰 “내 방” 소음이고, 이 앱은 제품 1대의 단순화된 기여도를 계산합니다.
            기준 초과/이하 판정은 참고용입니다.
          </li>
          <li>
            <b>폰 마이크 두드림 진단은 실험적 추정입니다.</b> 저주파 공진과 잔향 감쇠로 속 빈 벽/단단한 벽을 가려 보는 보조 기능이며 정확한 계측기가
            아닙니다. 마이크로 들어온 소리는 서버로 보내지 않고 브라우저 안에서만 분석합니다.
          </li>
          <li>
            <b>소리 재생은 합성음입니다.</b> 실제 제품 녹음이 아니라 유형별 합성음에 벽 통과 로우패스와 게인을 입힌 것으로, 음색과 상대 크기를 비교하는
            용도입니다.
          </li>
          <li>
            <b>브랜드 항목.</b> GenRank 랭킹에는 브랜드 단위 엔티티(LG전자, Dyson, Samsung Electronics 등)가 포함됩니다. 이 경우 대표 모델을 기준으로
            추정했으며 각 제품 페이지에 어떤 모델을 기준했는지 적었습니다.
          </li>
        </ul>
      </section>

      <section className="item-panel" aria-labelledby="m-auto">
        <h2 id="m-auto">6. 주간 자동 갱신</h2>
        <p className="item-p">
          <code>scripts/fetch-genrank.mjs</code>가 GenRank API v2에서 5개 카테고리의 최신 주 랭킹·매트릭스·질문을 받아{' '}
          <code>lib/data/snapshot.json</code>을 다시 씁니다. <code>.github/workflows/refresh-genrank.yml</code>이 매주 월요일 09:00 KST에 실행해
          바뀐 게 있으면 PR을 엽니다(저장소 secret <code>GENRANK_API_KEY</code> 필요 · 키는 코드·로그에 남지 않음). 스펙 표에 없는 신제품이 10위 안에
          들어오면 유형별 기본 추정값으로 자동 표시됩니다.
        </p>
        <p className="item-p">
          이번 스냅샷: {meta.weekLabel} · {meta.weekStart} 측정 · 방법론 {meta.methodologyVersion} · 생성 {meta.generatedAt ?? '-'} · 50개 제품 ·{' '}
          <Link href="/#index">전체 제품 보기</Link>
        </p>
      </section>

      <p className="item-p">
        제품 예시: <Link href={itemHref(items[0].slug)}>{items[0].name}</Link> ·{' '}
        <Link href={itemHref(items.find((i) => i.slug === 'vacuums--로보락-s10-maxv-ultra')!.slug)}>로보락 S10 MaxV Ultra</Link> ·{' '}
        <Link href={itemHref(items.find((i) => i.slug === 'major--speed-queen-2')!.slug)}>Speed Queen</Link>
      </p>
    </main>
  );
}

function snapshotTotalCategories(): number {
  return 657;
}
