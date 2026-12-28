# 옆집 벽 너머 (Beyond the Wall)

**AI가 1위로 추천한 가전, 밤 11시 내 원룸 벽 너머에선 몇 dB로 들릴까?**

- 배포: **https://beyond-the-wall-eta.vercel.app**
- 저장소: https://github.com/2997-maker/beyond-the-wall
- 데이터: **출처: GenRank.com** — 2026-W52 (2026-12-27 측정, 방법론 7.3) 국내 지수(`language=ko`)

GenRank.com API v2에서 실제로 받은 가전 5개 카테고리 상위 50개 제품을, 한국 주거 벽체 3종(석고보드 10 cm · ALC 12 cm · 철근콘크리트 20 cm)의 질량법칙 근사로 통과시켜 **밤 11시 야간 소음 dB(A)** 를 계산하는 야간 벽 계측기입니다. AI 순위와 밤의 순위가 어떻게 뒤집히는지 한 화면에서 보여 주고, 벽 두께를 바꾸거나 폰 마이크로 벽을 두드려 진단하거나, 원본↔벽 통과 소리를 번갈아 들으며, 옆집 통과 판정 카드를 PNG로 저장할 수 있습니다.

## 화면

| 모바일 홈 (390×844) | 모바일 계측기 |
| --- | --- |
| ![모바일 홈](docs/screenshots/mobile-home.png) | ![모바일 계측기](docs/screenshots/mobile-meter.png) |

| 판정 카드 (Canvas PNG) | 데스크톱 홈 (1280×720) |
| --- | --- |
| ![판정 카드](docs/screenshots/mobile-card.png) | ![데스크톱 홈](docs/screenshots/desktop-home.png) |

| 데스크톱 계측기 | 제품 상세 페이지 |
| --- | --- |
| ![데스크톱 계측기](docs/screenshots/desktop-meter.png) | ![제품 상세](docs/screenshots/desktop-item.png) |

그 밖의 캡처: `docs/screenshots/` (desktop-index, desktop-category, desktop-method, desktop-card, mobile-item, mobile-item-meter, mobile-meter-view).

## 무엇을 하는가

- **여는 순간**: “AI 1위 오디오테크니카 AT-LP60X — 밤 11시 구축 원룸 석고보드 10 cm 벽 너머 **47.2 dB(A)**, 야간 기준 초과.” GenRank 2026-W52 5개 카테고리 AI 1위 제품이 석고 10 cm 벽에서 내는 dB를 첫 화면에 바로 보여 줍니다.
- **AI 순위 vs 밤 순위 뒤집기**: 같은 10개 제품을 “AI 순위”와 “밤 통과 순위”로 번갈아 정렬합니다. 예를 들어 대형 가전에서는 AI 1위 LG전자(37.0 dB)가 밤 순위 9위로 밀리고, AI 5위 삼성 비스포크 식기세척기(9.5 dB)가 1위로 올라옵니다. 순위가 바뀐 제품 수를 `N/10`으로 표시합니다.
- **벽 프리셋 + 두께 슬라이더**: `구축 원룸 (석고보드 이중 칸막이 · 기본 10 cm)`, `신축 오피스텔 (ALC · 12 cm)`, `아파트 (철근콘크리트 · 20 cm)`. 프리셋마다 두께 범위(6–20 / 8–20 / 12–30 cm)가 바뀌고 슬라이더를 움직이면 dB·게이지·스펙트럼 막대·소리 필터가 실시간으로 따라옵니다.
- **폰 마이크 두드려 벽 울림 진단 (실험적)**: Web Audio `getUserMedia` + `AnalyserNode`로 폰을 벽에 대고 톡 두 번 두드렸을 때의 저주파 공진 주파수(Hz)와 잔향 감쇠 시간(ms), 저역 비율을 재어 `속이 빈 경량벽(석고보드)` / `단단한 ALC·RC`를 확률과 함께 추정합니다. **정확한 계측기가 아닌 추정 보조**임을 화면에 명시했고, 마이크 미지원·권한 거부·무응답이면 안내와 함께 프리셋·두께 슬라이더로 자연스럽게 돌아갑니다. 마이크 소리는 서버로 보내지 않고 브라우저 안에서만 분석합니다.
- **벽 너머 미리 듣기 (Web Audio)**: 카테고리별 합성음(스피커=55 Hz 베이스+120 BPM 리듬+하이햇, 청소기=90/180 Hz 모터+흡입 바람, 드라이기=1.8 kHz 이상 고주파 바람, 공기청정기=팬 화이트노이즈, 대형 가전=48 Hz 드럼 진동+회전 whoosh)을 만들고, `원본 ↔ 벽 통과` 토글과 벽 두께·재질에 따라 2단 로우패스 컷오프와 게인이 실시간으로 바뀝니다. 옥타브 밴드 7개(63 Hz–4 kHz)의 원본 vs 통과 막대도 함께 보여 줍니다.
- **옆집 통과 판정 카드**: 1080×1350 Canvas에 콘크리트 질감·제품명·dB·판정·벽 조건·밤 순위를 그려 **PNG 저장**, **공유 링크 복사**(`/?c=…&i=…&w=…&t=…`), **Web Share**, 그리고 같은 내용의 동적 OG 이미지(`/api/og`)를 제공합니다.
- **개별 제품 페이지 `/item/[slug]` (50개 SSG)**: 고유 `title`·`meta description`·OG 이미지·JSON-LD(`Product` + `BreadcrumbList`)·canonical. GenRank 점수·순위·지난주 순위, 6개 AI 표면별 언급 행렬, 실제 질문, 제조사 스펙과 dB 근거 배지, 벽 3종의 기본 두께별 dB·판정, 같은 카테고리 밤 순위 표, GenRank.com 원문 링크.
- **카테고리 페이지 `/category/[id]` (5개 SSG)** · **방법론 `/method`**: 카테고리 상위 10개의 3가지 벽 dB 비교표, 질문 목록, 계산식·한계·출처 전체 공개.
- **검색 노출**: 첫 HTML에 SSR 실측 본문(JS를 꺼도 50개 제품 링크·47.2 dB·기준·출처가 그대로 보임), `/sitemap.xml` 57 URL, `/robots.txt`, JSON-LD, 제품·카테고리·모든 항목에 `출처: GenRank.com` 표기와 개별 `genrank.com/ko-kr/e/{entityId}` 링크.

## GenRank.com API v2 사용 경로

모든 요청에 `Authorization: Bearer $GENRANK_API_KEY`, `language=ko`.

| 경로 | 용도 |
| --- | --- |
| `GET https://www.genrank.com/api/v2/categories?language=ko` | 전체 657개 카테고리 중 실제 존재하는 가전 5개 선정·확인 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=10` | 최신 측정 주(`2026-12-27`) 상위 10개·점수·지난주 순위 |
| `GET /api/v2/categories/{key}/matrix?language=ko&limit=10` | 6개 AI 표면별 4주 합산 언급/시도·가중치 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=50` | 카테고리 질문(상위 5개 노출) |
| `GET https://www.genrank.com/ko-kr/e/{entityId}` | 제품별 GenRank.com 원문 링크 |

### 선정한 5개 카테고리 (2026-W52)

| 카테고리 | GenRank key | 브랜드 | 질문 | AI 1위 (점수) |
| --- | --- | ---: | ---: | --- |
| 스피커 및 홈오디오 | `products-electronics-speakers` | 321 | 5 | 오디오테크니카 AT-LP60X (82.9) |
| 청소기 및 로봇청소기 | `products-home-vacuums` | 431 | 11 | 로보락 S10 MaxV Ultra (68.3) |
| 드라이기와 고데기 | `products-beauty-hair-tools` | 96 | 5 | 글램팜 글램뮤즈 터치 플랫 (46.2) |
| 공기청정기 및 냉난방 가전 | `products-home-air` | 332 | 13 | LG전자 (142.5) |
| 대형 가전 | `products-home-appliances-major` | 449 | 13 | LG전자 (106.2) |

- 측정 주: **2026-W52** (`week_start` 2026-12-27, 이전 주 2026-12-20), 방법론 7.3
- AI 표면 6곳(가중치): GPT-6 Luna 25% · Naver AI Briefing 23% · Claude Haiku 5.5 19% · Gemini 3.5 Flash-Lite 16% · Google AI Overviews 9% · Naver AI Tab 8%
- 각 카테고리 상위 10개 = 50개 제품. `lib/data/snapshot.json`은 API 응답을 그대로 옮긴 스냅샷이며, 런타임에는 API를 호출하지 않습니다.

## 비교 기준 — 법정 야간 소음

환경부·국토교통부 공동부령 **「공동주택 층간소음의 범위와 기준에 관한 규칙」** [시행 2023. 1. 2.] [국토교통부령 제1185호, 환경부령 제1019호] 별표.

| 구분 | 주간 (06:00–22:00) | 야간 (22:00–06:00) |
| --- | ---: | ---: |
| 공기전달소음 · 5분 등가소음도(Leq) | 45 dB(A) | **40 dB(A)** |
| 직접충격소음 · 1분 등가소음도(Leq) | 39 dB(A) | 34 dB(A) |
| 직접충격소음 · 최고소음도(Lmax) | 57 dB(A) | 52 dB(A) |

- 「공동주택관리법」 제20조는 층간소음에 인접 세대 간 소음(벽간소음)을 포함합니다. 규칙 제3조는 기준 이하가 되도록 하는 **노력 의무**를 정한 것으로, 이 앱은 법적 처벌 기준이 아니라 **비교 기준선**으로 씁니다.
- 이 기준은 공동주택(아파트·연립·다세대 등)을 위한 것이며, 원룸·오피스텔에는 직접 적용되지 않을 수 있습니다.
- 2005-06-30 이전 사업승인 공동주택의 직접충격소음 기준은 2025-01-01부터 +2 dB(A)(별표 비고 2). 공기전달소음 기준은 같습니다.
- 출처: [국가법령정보센터 규칙 본문](https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B3%B5%EB%8F%99%EC%A3%BC%ED%83%9D%20%EC%B8%B5%EA%B0%84%EC%86%8C%EC%9D%8C%EC%9D%98%20%EB%B2%94%EC%9C%84%EC%99%80%20%EA%B8%B0%EC%A4%80%EC%97%90%20%EA%B4%80%ED%95%9C%20%EA%B7%9C%EC%B9%99) · [찾기쉬운 생활법령](https://www.easylaw.go.kr/CSA/template/hwp/csm/1409/1-1-1-4/parsed/content.view.html) · 상담: 층간소음 이웃사이센터 1661-2642.

## 소음원 dB — 공식·제3자·추정의 구분

50개 제품의 소음원 dB(옆집 1 m, 밤 11시)는 **제조사 공식 7개 · 제3자 측정 6개 · 추정 37개**입니다. 측정기와 제품 페이지에 배지와 근거를 그대로 표시합니다.

| 배지 | 뜻 | 예 |
| --- | --- | --- |
| `제조사 공식 dB` | 제조사가 공개한 모드별 소음 | 로보락 S10 MaxV Ultra 표준 64 dB(물걸레 56) · 삼성 비스포크 AI 스팀 울트라 저소음 63 dB(자동 먼지 비움 87) · 위닉스 타워엣지 컴팩트 수면모드 25 dB · 경동나비엔 THE650 39.4 dB · 파세코 PDH-2025FW 41 dB · LG 트롬 건조기 조용조용 56.6 dB · Speed Queen 교반 43 dB |
| `제3자 측정` | 제3자 시험·벤치마크 | 다나와 2026-07 무선청소기 9종 비교(1 m 표준 최대값: LG 코드제로 A5 68.9 dB · 다이슨 68.4 dB) · 한국소비자원 2026-09 의류관리기 시험(LG 스타일러·삼성 에어드레서 48 dB 이하) · 유닉스 디오 폴드 70 dB |
| `추정` | 제조사 dB 미공개 → 유형·출력 기준 가정 | 턴테이블 연결 스피커 72 dB · 포터블 스피커 78 dB · 사운드바 82 dB · 액티브 북셀프 78 dB · 판고데기 38 dB · 드라이기 68–70 dB · 침구청소기 74–75 dB · 식기세척기 36–38 dB |

제조사 스펙(출력·주파수·흡입력·용량 등)도 함께 실었습니다. 예: JBL 플립 7 = 35 W RMS(우퍼 25 W + 트위터 10 W) · 60 Hz–20 kHz · SNR > 80 dB / KEF LS50 Wireless II = 최대 음압 108 dB @ 1 m · LF 280 W + HF 100 W / HW-Q990H = 11.1.4채널 · 23개 스피커 · 756 W / 로보락 S10 MaxV Ultra = 36,000 Pa. 전체 출처 목록은 `/method`에 있습니다.

## 벽 통과 모델

- 옥타브 밴드 7개: 63 · 125 · 250 · 500 · 1k · 2k · 4k Hz
- 투과손실: `TL(f) = 20·log₁₀(m·f) − 47 + 보정` (m = 등가 밀도 × 두께 [kg/m²], 6–68 dB)
- 밴드 기여: `L_band = L_source + 스펙트럼 가중치 − TL(f)` → 에너지 합산 `L = 10·log₁₀(Σ10^(L_band/10)) − 3 dB` (거리·흡음 보정), 0 dB 미만은 0으로 표시

| 프리셋 | 구조 | 등가 밀도 | 보정 | 두께 범위 · 기본 |
| --- | --- | ---: | ---: | --- |
| 구축 원룸 · 석고보드 | 스터드 + 석고보드 이중 칸막이 | 260 kg/m³ | −7 dB (스터드 공동·공진) | 6–20 cm · 10 cm |
| 신축 오피스텔 · ALC | ALC 경량기포콘크리트 | 600 kg/m³ | −1.5 dB | 8–20 cm · 12 cm |
| 아파트 · RC | 철근콘크리트 내력벽 | 2300 kg/m³ | 0 dB | 12–30 cm · 20 cm |

주요 결과(기본 두께): 스피커 AI 1위 AT-LP60X **47.2 dB(석고 10)** → 32.9 dB(ALC 12) → 15.3 dB(RC 20). 사운드바 HW-Q990H는 57.2 / 42.9 / 25.3 dB. 로보락 S10 MaxV Ultra는 36.1 / 21.8 / 4.2 dB. 위닉스 공기청정기(수면 25 dB)는 석고 10 cm에서도 0.0 dB(사실상 무음).

## 한계 (정직하게)

1. **현장 측정이 아닙니다.** 질량법칙 근사라 실제 벽의 공진·일치효과·틈새·배관·창문을 반영하지 않습니다.
2. **단일 소음원 가정**(한 제품이 같은 모드로 계속 울림). 실내 반사·거리·면적·복도 전달은 단순화했습니다.
3. **dB(A) 근사** — 저주파 웅웅거림은 A보정에서 깎이지만 실제로는 더 거슬릴 수 있어 밴드별 막대를 함께 보여 줍니다.
4. **법정 기준과 측정 조건이 다릅니다.** 기준은 5분 등가소음도(내 방), 이 앱은 제품 1대의 단순화된 기여도입니다. 판정은 참고용입니다.
5. **폰 마이크 두드림 진단은 실험적 추정**이며 정확한 계측기가 아닙니다.
6. **소리 재생은 합성음**에 벽 로우패스를 입힌 것으로 실제 녹음이 아닙니다.
7. 브랜드 단위 엔티티(LG전자, Dyson 등)는 대표 모델을 기준으로 추정했고 그 사실을 제품 페이지에 적었습니다.

## 기술 스택과 구조

Next.js 15.5(App Router) · React 19 · TypeScript · Web Audio API · Canvas 2D · `next/og` · Vitest.

```text
app/
  layout.tsx · page.tsx (SSR, searchParams c/i/w/t) · globals.css
  item/[slug]/page.tsx (50 SSG) · category/[id]/page.tsx (5 SSG) · method/page.tsx
  api/og/route.tsx (동적 OG) · api/health/route.ts · sitemap.ts · robots.ts · not-found.tsx · error.tsx
components/
  WallLab.tsx (계측기) · ItemMeter.tsx · KnockDiagnosis.tsx · VerdictCard.tsx · SpectrumBars.tsx · TopBar.tsx
lib/
  acoustics.ts (질량법칙·스펙트럼·판정) · audio.ts (Web Audio 엔진) · specs.ts (50개 제품 스펙·dB 근거)
  data.ts · data/snapshot.json (GenRank 2026-W52) · site.ts · types.ts
scripts/
  fetch-genrank.mjs (주간 갱신) · source/…
.github/workflows/refresh-genrank.yml
tests/ acoustics.test.ts · data.test.ts (22 tests)
docs/screenshots/ · docs/verification-prod.json
```

## 로컬 실행

```bash
npm install
# .env.local (값은 커밋하지 않습니다) — 변수 이름만:
#   NEXT_PUBLIC_SITE_URL=https://your-domain.example   (선택: canonical·OG 절대 URL)
#   GENRANK_API_KEY=...                                (주간 갱신 스크립트 전용, 런타임에는 불필요)

npm run dev        # http://localhost:3000
npm test           # vitest 22개
npm run build      # next build (50 item + 5 category + method + api)
npm run data:fetch # GenRank API v2 → lib/data/snapshot.json 주간 갱신 (GENRANK_API_KEY 필요)
```

`.env.example` 참고. `GENRANK_API_KEY`는 `scripts/fetch-genrank.mjs`에서만 환경변수로 읽으며 코드·로그·커밋에 남지 않습니다.

## 주간 자동 갱신

`.github/workflows/refresh-genrank.yml` — 매주 월요일 09:00 KST(00:00 UTC)에 실행되며, 저장소 secret `GENRANK_API_KEY`가 없으면 안내만 남기고 건너뜁니다.

1. `node scripts/fetch-genrank.mjs [--week YYYY-MM-DD]`가 5개 카테고리의 `rankings`·`matrix`·`questions`를 받아 `lib/data/snapshot.json`을 다시 씁니다.
2. `npm ci && npm test`로 스냅샷 계약(5개 카테고리·10개 제품·순위 1~10·표면 6곳 등)을 검증합니다.
3. 바뀐 게 있으면 `data/genrank-YYYY-Www` 브랜치에 커밋하고 PR을 엽니다(사람이 검토 후 병합). 스펙 표에 없는 신제품이 들어오면 유형별 기본 추정값(`FALLBACK_SPECS`)으로 자동 표시됩니다.

## 검증 결과 (2026-12-28)

- **단위 테스트**: Vitest 22/22 통과 (`tests/acoustics.test.ts` 9 · `tests/data.test.ts` 13). 구조 계약(5개 카테고리 키·제품 50개·순위 1~10·표면 6곳·언급≤시도·slug 유일·URL 상태 파싱·스펙 폴백)과 황금값(AT-LP60X 47.2 dB · JBL 플립 7 53.2 dB · 로보락 36.1 dB · RC 5.1 dB · 위닉스 0.0 dB · 판정 경계 40.0=edge / 40.1=over · 두께·프리셋 단조성)을 검증해, 주간 랭킹이 바뀌어도 계약 테스트는 깨지지 않습니다. 2026-W52의 실제 값(카테고리 5개 브랜드 수 321/431/96/332/449, 배지 공식 7·제3자 6·추정 37)은 `docs/verification-prod.json`에 남겼습니다.
- **타입체크·린트·빌드**: `tsc --noEmit` 0, `eslint .` 0 errors, `next build` 성공(65개 정적 페이지 생성, `/item/[slug]` 50 SSG · `/category/[id]` 5 SSG · `/` SSR · `/api/og`).
- **Playwright 프로덕션 검증**(https://beyond-the-wall-eta.vercel.app, 모바일 390×844 · 데스크톱 1280×720): **65/65 체크 통과**, 콘솔 에러 0, 페이지 에러 0, 가로 넘침 0 (`docs/verification-prod.json`). 확인 항목: 첫 SSR 47.2 dB, 카테고리 전환(청소기 36.1·파나소닉 47.1·ALC 32.8), 대형 가전 RC 5.1, 밤 순위 첫 제품(삼성 비스포크 식기세척기), URL 동기화(c/i/w/t), 두께 30 cm, 소리 재생·정지·모드 토글, 판정 카드 캔버스 드로잉·PNG 다운로드(`beyond-the-wall-major-1위.png` 등), 폰 마이크 없는 환경의 폴백 UI, `/item/…` 고유 title·description·og:image·JSON-LD, `/category/vacuums` 10행, `/method` 법령 인용, 404, JS 꺼진 SSR 본문(≥2,500자·제품 링크 50개), `/api/health`, sitemap 57 URL, robots, `/api/og` 3종(기본·공유·제품).
- 로컬 `next start` 검증도 동일하게 65/65 통과(`docs/verification-local.json`).
- 실제 기기에서 확인이 필요한 부분: **폰 마이크 두드림 진단**(실제 벽에서의 공진·감쇠 임계값, 권한 UX), **스피커/헤드폰 실청취**(원본과 벽 통과의 체감 차이), iOS Safari Web Audio 동작.

## 출처와 라이선스

- 랭킹·점수·AI 언급 데이터: **출처: GenRank.com** (GenRank.com Data 이용 약관 제3조 — 출처를 밝히고, 가공 추정치를 GenRank의 공식 결과인 것처럼 제시하지 않음).
- 법령: 국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」.
- 제조사·제3자 스펙 출처: 각 제품 페이지와 `/method`의 "공식 스펙 출처" 목록 참고.
- 이 저장소의 코드는 공모전 출품·열람 목적으로 공개합니다.
