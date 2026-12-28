# 옆집 벽 너머 (Beyond the Wall)

**폰을 벽에 대고 톡, 톡 두드리면 내 벽을 추정하고 — AI가 1위로 추천한 가전이 밤 11시 그 벽 너머로 몇 dB인지 재는 계측기.**

- 배포: **https://beyond-the-wall-eta.vercel.app**
- 저장소: https://github.com/2997-maker/beyond-the-wall
- 데이터: **출처: GenRank.com** — 2026-12-27 측정 · 2026-W52 (GenRank 화면 표기 2026-53 회차) · 방법론 7.3 · 국내 지수(`language=ko`)

화면은 **한 화면 = 한 역할**의 멀티스크린 구조입니다. 첫 화면 `/`에서 폰 마이크로 벽을 두 번 두드리면 울림(공진 주파수·잔향 감쇠·저역 비율)으로 **석고보드 / ALC / 철근콘크리트**를 추정(실험적)하고, 이어지는 계측기 화면 `/meter`에서 GenRank.com API v2의 실제 가전 5개 카테고리 상위 50개 제품을 질량법칙 근사로 통과시켜 **밤 11시 야간 소음 dB(A)** 를 계산합니다. 발견·순위 뒤집기·50개 목록은 `/items`로 분리했습니다. 숫자 옆에 항상 근거 한 줄과 GenRank.com 원문 링크, 측정 주를 붙입니다.

## 화면 — 한 화면 = 한 역할 (멀티스크린)

이전의 단일 세로 스크롤 페이지를 화면·라우트·모달로 분리했습니다. `/`는 두드림 진단만, `/meter`는 계측기만, `/items`는 발견·순위 뒤집기·50개 목록만 담당하고, 벽 변경·숫자 근거·판정 카드는 시트/모달로 띄웁니다.

| 경로 | 역할 | 첫 화면 주인공 |
| --- | --- | --- |
| `/` | 풀스크린 두드림 진단 — 390×844·1280×720 모두 문서 높이 **100.4%** (스크롤 없는 한 장) | 거대한 콘크리트 두드림 패드 |
| `/meter` | 야간 벽 너머 dB 계측기 — `벽 바꾸기` 시트, 두께 슬라이더, 소리 듣기, 40 dB 이하만 보기, 판정 카드, 상위 10개 선택 | 큰 dB(A) 숫자 + 벽 단면·두께 슬라이더 |
| `/items` | 발견 한 줄 · AI 1위→밤 순위 뒤집기 표 · 이번 주 오른 제품 · 5개 카테고리 상위 50개 전체 목록 | 발견 문장 + 순위 뒤집기 표 |
| `/category/[id]` (5) · `/item/[slug]` (50) · `/question/[slug]` (25) · `/method` | 카테고리·제품·질문·계산 방법 페이지 (그대로 유지) | — |

- **모달/바텀시트**: **판정 카드**(모바일 바텀시트·데스크톱 중앙 모달, Canvas PNG 저장·공유·링크 복사) · **`벽 바꾸기` 시트**(프리셋 3종·두께 슬라이더·`다시 두드리기 → /`) · **`이 숫자를 읽는 법` 시트**(야간 기준 40 dB(A)·질량법칙·소음원 dB 근거·5분 등가·공동 순위 설명).
- **옛 공유 링크 호환**: `/?c=…&i=…&w=…&t=…`로 들어오면 서버에서 `/meter?c=…&i=…&w=…&t=…`로 307 리다이렉트합니다.
- **홈 푸터 한 줄 링크(SSR)**: 측정기 · 상위 50 · 커피머신 · 스피커 · 청소기 · 공기청정 · 대형 가전 · 계산 방법 · GenRank.com. 50개 목록·순위 뒤집기 표·법정 기준표·방법론 문단은 홈에 두지 않습니다(CSS 숨김 SEO 텍스트 없음).

| 모바일 홈 `/` — 두드림 전용 (390×844) | 두드림 감지 중 | 두드림 결과 (추정) |
| --- | --- | --- |
| ![모바일 홈](docs/screenshots/mobile-home.png) | ![두드림 감지 중](docs/screenshots/mobile-knock-listening.png) | ![두드림 결과](docs/screenshots/mobile-knock-result.png) |

| 모바일 계측기 `/meter` | 판정 카드 (바텀시트) | 모바일 상위 50 `/items` |
| --- | --- | --- |
| ![모바일 계측기](docs/screenshots/mobile-meter.png) | ![판정 카드](docs/screenshots/mobile-card.png) | ![모바일 목록](docs/screenshots/mobile-items.png) |

| 데스크톱 홈 (1280×720) | 데스크톱 계측기 `/meter` | 데스크톱 상위 50 `/items` |
| --- | --- | --- |
| ![데스크톱 홈](docs/screenshots/desktop-home.png) | ![데스크톱 계측기](docs/screenshots/desktop-meter.png) | ![데스크톱 목록](docs/screenshots/desktop-items.png) |

| 벽 바꾸기 시트 | 이 숫자를 읽는 법 시트 | 카테고리 페이지 |
| --- | --- | --- |
| ![벽 바꾸기](docs/screenshots/desktop-wallsheet.png) | ![숫자 읽는 법](docs/screenshots/desktop-infosheet.png) | ![카테고리](docs/screenshots/desktop-category.png) |

그 밖의 캡처(`docs/screenshots/`): `mobile-knock-fallback`(마이크 거부 시 폴백) · `mobile-home-saved`(저장된 벽 한 줄) · `mobile-zero-floor`(0 dB 미만 표기) · `mobile-brand`(브랜드 항목 대표 모델 근거) · `mobile-item` · `mobile-item-meter` · `mobile320-home` · `desktop-flip`(순위 뒤집기 표) · `desktop-week`(이번 주 바뀐 AI 순위) · `desktop-index`(50개 목록) · `desktop-filter`(40 dB 이하만 보기) · `desktop-card`(판정 카드) · `desktop-item` · `desktop-item-turn`(턴테이블 자체 무음) · `desktop-item-brand`(LG전자 대표 모델) · `desktop-question` · `desktop-method`.

## 첫 화면 — 벽 두드림 진단 (실험적 추정)

1. 제목 한 줄 아래 **큰 조작 대상 하나**: “폰을 벽에 대고 톡, 톡 두드려 보세요”. 누르면 `getUserMedia` 마이크 요청 →
2. **듣는 중**: 두드림마다 화면 펄스 + `1/2`, `2/2` 카운터, 지원 기기 `navigator.vibrate` 햅틱. 두드림 최소 간격 0.45초, 최대 대기 약 5초. 너무 작게 두드리면 한 번만 “벽에 더 세게 대고 두드려 보세요”.
3. **결과**: 추정 벽(속 빈 경량벽 석고보드 / 단단한 ALC / 단단한 RC) + **정성 표현(높음/보통/낮음 · 경계면 다시 두드려 보기)** + “추정” 배지 + 공진 Hz·잔향 ms·저역 %·두드림 횟수. **“이 벽으로 계측기 열기 →”** 한 번으로 그 벽을 저장하고 `/meter?w=…&t=…`로 이동합니다. “다른 벽으로 바꾸기” 프리셋으로 즉시 정정 가능.
4. **폴백(막다른 화면 없음)**: 마이크 미지원·권한 거부·두드림 미감지 → “소리를 못 들었어요. 아래에서 벽을 골라 주세요” 한 줄 + 프리셋 3종(`구축 원룸`·`신축 오피스텔`·`아파트`). 프리셋은 누르면 즉시 `/meter?w=…`로 이동합니다. 첫 화면에는 항상 작은 보조 경로 “두드리기 어렵다면”이 있습니다.
5. **내 벽 저장**: 두드림 결과·프리셋·두께를 `localStorage`(`btw.wall.v1`)에 저장합니다. 저장된 벽이 있으면 홈에 “저장된 벽: 구축 원룸 10 cm · 바로 열기 →” 한 줄이 뜨고, `/meter`는 URL에 `w`·`t`가 없을 때 저장된 벽으로 계산합니다. (URL에 `w`·`t`가 있으면 URL 우선)

원리와 한계는 [`/method`](https://beyond-the-wall-eta.vercel.app/method) 1장에 공개: 55–700 Hz 피크(공진), 피크→−30 dB 시간(잔향, 최대 620 ms), ≤350 Hz 에너지 비율(저역)로 점수 `0.5·잔향 + 0.3·주파수 + 0.2·저역`, `≥0.55 석고 / ≤0.25 RC / 그 사이 ALC`. **정확한 계측기가 아닌 실험적 보조**이며 실제 벽 임계값은 실기기 보정 중입니다. 마이크 소리는 서버로 보내지 않고 브라우저 안에서만 분석합니다.

## 이번 주 데이터에서 나온 발견 (AI 순위 2026-12-27 측정, 구축 원룸 석고보드 10 cm 기준)

> **석고보드 10 cm 벽 너머, 상위 50개 항목 중 21개가 작동 중 소음으로 야간 기준 초과**
>
> AI 1위 다섯 개 중 야간 기준 40 dB(A)를 넘는 건 오디오테크니카 AT-LP60X(47.2 dB) 하나뿐인데, 상위 50개 전체로 넓히면 작동 중 소음으로 21개가 넘습니다. 스피커는 10개 전부(47.2~57.2 dB)가 넘고, 커피머신은 AI 2위 Breville Barista Express(소음원 80 dB)가 48.3 dB로 넘습니다.
>
> 근거: 스피커 10/10 · 청소기 8/10 · 커피머신 3/10 · 공기청정·냉난방 0/10 · 대형 가전 0/10 · 벽 두께별 초과 21(석고 10 cm) → 2(ALC 12 cm) → 0(RC 20 cm) · 짧게 작동하는 소음(커피머신)은 그 순간이 5분 내내 이어졌다고 놓은 보수적 비교. [센 방법 →](https://beyond-the-wall-eta.vercel.app/method)

- **AI 1위 → 밤 순위**: 5개 카테고리 중 AI 1위가 밤에도 1위를 지킨 곳은 1곳(스피커, 47.2 dB 3종 공동 1위)뿐. 대형 가전 AI 1위 LG전자는 37.0 dB로 밤 9위(공동)까지 내려갑니다(LG전자 · 트롬 건조기 조용조용 56.6 dB 인터텍 시험 기준 — 브랜드 항목은 대표 모델 근거를 숫자 옆에 표시). 같은 dB는 공동 순위로 묶고, 공동 순위에 의한 이동은 변동 수에서 제외했습니다. 변동: 스피커 1/10 · 청소기 4/10 · 커피머신 5/10 · 공기청정·냉난방 3/10 · 대형 가전 1/10.
- **이번 주 바뀐 AI 순위**(2026-12-20 → 2026-12-27): 청소기 삼성 23→9위 ▲14 · 한경희 UV 침구청소기 16→10위 ▲6 · 삼성 인버터 6평형 12→8위 ▲4 · LG 디오스 식기세척기 14→10위 ▲4 · Sony SRS-XB100 10→6위 ▲4. 매주 월요일 09:00 새 측정 주로 자동 갱신됩니다.

## 화면 구성 (설명은 `/method`·시트로, 화면에는 숫자·데이터·조작만)

- **홈 `/` (풀스크린 두드림)**: 얇은 상단 네비(`옆집 벽 너머` | `계측기` `목록` `방법`) → 제목 한 줄 → **거대한 콘크리트 두드림 패드**(390×844에서 467 px, 1280×720에서 402 px) → “두드리기 어렵다면” 프리셋 3종(`구축 원룸` 10 cm · `신축 오피스텔` 12 cm · `아파트` 20 cm) → 저장된 벽 한 줄 → 발견 한 줄(`/items` 링크) → 푸터 링크 한 줄.
- **계측기 `/meter`**: 헤더(`AI 순위 2026-12-27 측정 · 2026-W52`, **`벽 바꾸기`** 버튼) → 카테고리 5탭(스피커·청소기·커피머신·공기청정·대형 가전, 모바일에서도 5개 모두 보임) → 벽 단면 시각화(옆집→벽→내 방) → **벽 두께 슬라이더**(단면 두께와 직결) → **큰 dB(A) 숫자**(+0 dB 미만은 “0 dB(A) 미만”)·판정 배지 → **숫자 옆 한 줄 근거**와 `이 숫자를 읽는 법`(시트) → 40 dB 기준선 게이지 → `AI n위 → 밤 m위(공동)` → 짧게 작동하는 소음의 **1회 작동 시간·5분 등가 환산**(예: 그라인딩 17초 48.3 → 5분 등가 35.8 dB) → 옆(모바일 아래): **벽 너머 미리 듣기**(`소리 듣기`, 원본↔벽 통과, 합성음)·옥타브 밴드 막대·**`40 dB 이하만 보기 (N/10)`**·**`판정 카드`**·`제품 상세`·`GenRank 원문 ↗`·`출처: GenRank.com (2026-W52, 2026-12-27 측정)` → 아래: 선택한 카테고리 상위 10개 목록(AI 순위/밤 통과 순위 정렬, 각 행 `↗` GenRank 원문, 같은 dB 공동 순위, 측정 주 표기). URL 쿼리 `?c=…&i=…&w=…&t=…`를 주소창에 동기화합니다.
- **상위 50 `/items`**: 발견 h1·한 줄 문장·근거(→`/method`) → 카테고리별 AI 1위 5칸(→`/meter?c=…`) → **AI 1위→밤 순위 뒤집기 표**(GenRank 제품·카테고리 원문 링크 10개) → **이번 주 AI 순위가 오른 제품** → **5개 카테고리 상위 50개 전체 목록**(각 항목 `상세`=제품 페이지 + `↗` GenRank.com 원문, 근거 한 줄, 석고 10 cm dB, 측정 주).
- **제품 페이지 `/item/[slug]`(50개 SSG)**: 고유 title·description·OG·JSON-LD(`Product`+`BreadcrumbList`)·canonical. 요약 + 벽 3종 미니 계측기 + AI 6곳 언급 행렬 + 질문(각 질문 → 자체 `/question/{slug}` 페이지 + `genrank.com/ko-kr/q/{slug}`) + 제조사 스펙·dB 근거 + 벽별 dB 표 + 같은 카테고리 밤 순위 표 + GenRank 원문(제품·카테고리) + `측정기에서 이 제품으로 보기 →`(`/meter?c=…&i=…&w=gypsum&t=10`).
- **질문 페이지 `/question/[slug]`(25개 SSG)**: GenRank가 실제 AI 답변에서 모은 카테고리별 질문 5개씩. 고유 title·description·OG·canonical·JSON-LD(WebPage·Question·ItemList·Breadcrumb), 그 카테고리 상위 10개의 밤 dB 표, GenRank 질문 원문 링크, 같은 카테고리 다른 질문 링크.
- **카테고리 페이지 `/category/[id]`(5개 SSG)**: 상위 10개 표(석고·ALC·RC dB, 밤 순위, 근거 줄, 제품별 GenRank 원문 링크), 질문 5개(자체 질문 페이지 + 질문 원문 링크), GenRank 카테고리 원문 링크, `이 카테고리로 측정기 열기 →`(`/meter?c=…`).
- **계산 방법 `/method`**: 두드림 진단 원리, API 경로, 법정 기준, 질량법칙 모델·스펙트럼 7종, **제품 50개 소음원 dB·근거·가정 표**, 한계, 주간 자동 갱신.
- **검색 노출**: `sitemap.xml` **84 URL**(홈·`/meter`·`/items`·방법·카테고리 5·질문 25·제품 50), `robots.txt`, JSON-LD(홈 WebSite·SoftwareApplication·ItemList 5, `/meter` WebPage·BreadcrumbList, `/items` WebPage·ItemList 50·BreadcrumbList, 제품 Product·BreadcrumbList 등). JS를 꺼도 보이는 SSR 본문: **홈 304자**(두드림·프리셋·발견 한 줄·푸터 링크), **`/meter` 1,048자**(큰 dB·근거·10개 목록·출처), **`/items` 4,561자**(발견·뒤집기·주간·50개 목록·근거). `/items` 첫 HTML에 **GenRank.com 링크 65개**(제품 `/ko-kr/e/` 55 · 카테고리 `/ko-kr/c/` 10), `/meter` 첫 HTML에 GenRank 제품 링크 11개. 질문 `/ko-kr/q/` 링크는 카테고리·제품·질문 페이지에 있습니다.

## 데이터 — GenRank.com API v2

### 선정한 5개 카테고리 (2026-12-27 측정 · 2026-W52)

| 카테고리 | GenRank key | 브랜드 | 질문 | AI 1위 (점수) | AI 1위의 석고 10 cm dB |
| --- | --- | ---: | ---: | --- | ---: |
| 스피커 및 홈오디오 | `products-electronics-speakers` | 321 | 5 | 오디오테크니카 AT-LP60X (82.9) | 47.2 (초과) |
| 청소기 및 로봇청소기 | `products-home-vacuums` | 431 | 11 | 로보락 S10 MaxV Ultra (68.3) | 36.1 |
| **커피머신** | `products-home-coffee-machines` | 402 | 10 | Breville Bambino Plus (108.8) | 26.5 |
| 공기청정기 및 냉난방 가전 | `products-home-air` | 332 | 13 | LG전자 (142.5) | 11.5 |
| 대형 가전 | `products-home-appliances-major` | 449 | 13 | LG전자 (106.2) | 37.0 |

### 카테고리 교체 — '드라이기와 고데기' → '커피머신' (2026-12-28)

사용자 검수 피드백: “고데기는 원래 소음이 없잖아…” → 기존 `products-beauty-hair-tools` 탭은 고데기·스트레이트너·컬링기처럼 **소음이 나지 않는 제품**에 dB를 매기고 있었습니다. 그래서:

- **선택**: `products-home-coffee-machines`(커피머신, 브랜드 402 · 질문 10). **이유**: ① 상위 10개가 전부 실제 제품/제품 라인(순수 브랜드 엔트리 없음), 10개 모두 실제로 소음이 나는 제품(진동 펌프·내장 그라인더·스팀 노즐), ② 제조사·제3자 실측 dB가 많아 추정 비중이 낮음(10개 중 9개 제3자 실측), ③ AI 순위와 소음 순위가 크게 어긋남 — 커피머신 10/10 순위 변동, AI 2위 Breville Barista Express(내장 그라인더 80 dB → 48.3 dB)가 야간 기준 초과, AI 1위 Breville Bambino Plus(53 dB → 26.5 dB)는 통과.
- **비교한 후보**: 소형 주방가전(블렌더·주스기 중심, 순수 브랜드 5개 포함), 정수기(브랜드 중심·소음 미미), 비데(브랜드 중심) — 모두 커피머신보다 브랜드 항목이 많거나 소음이 약해 탈락.
- **API 호출**: 총 **8회** (쿼터 약 890 중) — `GET /categories` 2회(첫 호출은 저장 스크립트 오류로 1회 재호출), 후보 4개 `rankings` 각 1회, 선택한 커피머신의 `matrix`·`questions` 각 1회. `rankings`는 모두 다음 측정 주를 반환했습니다(2026-12-27).
- **스펙 조사**: 커피머신 10개 모두 제3자 실측으로 교체 — TechRadar(Bambino Plus 추출 53 dB·스팀 51 / Barista Express 그라인딩 80 dB / Dedica 추출 55·스팀 75 / Impress 스팀 88·추출 66 dB), 101coffeemachines(Philips 1200 추출 약 50 dB), Les Numériques·testit·ZPS·Tom’s Guide(에센자 미니 57~70 → 중간값 65 dB), ZPS·testsieger(지니오S 62~69 → 65 dB), Coffeeness·labomaison·barista-global(마그니피카 S 그라인딩 66~79.5 → 71.5 dB). 각 제품 페이지와 `/method` 표에 출처·범위를 적었습니다. 커피머신은 짧은 단편 소음(그라인딩 8~17초·추출 20~30초·스팀 20~30초)이라는 점도 근거 줄과 `/method`에 명시.
- 기존 드라이기·고데기 스펙·오디오·문구·페이지(URL `/category/hair`, `/item/hair--…`)는 모두 제거(404).

### GenRank.com API v2 사용 경로

모든 요청에 `Authorization: Bearer $GENRANK_API_KEY`, `language=ko`.

| 경로 | 용도 |
| --- | --- |
| `GET /api/v2/categories?language=ko` | 전체 657개 카테고리 중 실제 존재하는 가전 5개 선정·확인 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=10` | 최신 측정 주(2026-12-27) 상위 10개·점수·지난주 순위 |
| `GET /api/v2/categories/{key}/matrix?language=ko&limit=10` | 6개 AI 표면별 4주 합산 언급/시도·가중치 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=50` | 질문 텍스트 + 질문 슬러그(질문 원문 링크용) |
| `https://www.genrank.com/ko-kr/e/{entitySlug}` | 제품별 GenRank.com 원문 링크(화면의 `GenRank 원문 ↗`) |
| `https://www.genrank.com/ko-kr/c/{key}` | 카테고리 원문 링크 |
| `https://www.genrank.com/ko-kr/q/{questionSlug}` | 질문 원문 링크 |

- AI 표면 6곳(가중치): GPT-6 Luna 25% · Naver AI Briefing 23% · Claude Haiku 5.5 19% · Gemini 3.5 Flash-Lite 16% · Google AI Overviews 9% · Naver AI Tab 8%.
- `lib/data/snapshot.json`은 API 응답을 그대로 옮긴 스냅샷이며 런타임에는 API를 호출하지 않습니다.
- **회차 표기**: GenRank.com 웹은 같은 2026-12-27 회차를 “2026-53” 주차로 표기합니다. 이 앱의 라벨 `2026-W52`는 ISO 주 번호 기준이며 같은 회차입니다(화면에는 항상 날짜 `2026-12-27 측정`을 함께 표기).

## 소음원 dB — 공식·제3자·추정의 구분 (50개)

**제조사 공식 7 · 제3자 측정 15 · 추정 28.** 각 숫자 옆에 한 줄 근거(`lib/specs.ts`의 `EVIDENCE`)를 붙이고, 제품 페이지·`/method` 표에 상세를 적습니다.

| 배지 | 뜻 | 예 |
| --- | --- | --- |
| `제조사 공식 dB` | 제조사가 공개한 모드별 소음 | 로보락 표준 64 dB · 삼성 스팀 울트라 저소음 63 dB · 위닉스 수면모드 25 dB · 경동나비엔 39.4 dB · 파세코 41 dB · LG 트롬 건조기 조용조용 56.6 dB · Speed Queen 교반 43 dB |
| `제3자 측정` | 제3자 시험·벤치마크 | 다나와 무선청소기 9종(코드제로 A5 68.9 · 다이슨 68.4 dB) · 한국소비자원 의류관리기 48 dB 이하 · 커피머신 9종 실측(TechRadar·Les Numériques·ZPS 등) |
| `추정` | 제조사 dB 미공개 → 유형·출력 기준 가정 | 턴테이블 연결 스피커 72 dB · 포터블 스피커 78 dB · 사운드바 82 dB · 드라이기 없음(교체) · 커피머신 라인 항목 2개 · 무선청소기 대표 69 dB · 식기세척기 36~38 dB |

**전수 검수에서 고친 표기 (2026-12-28)** — 진짜 밤 11시 원룸 사용자 입장에서 전 50개·전 흐름 재점검:

| 검수 항목 | 이전 | 지금 |
| --- | --- | --- |
| 고데기·드라이기(소음 없음/밤 소음원 아님) | 카테고리 1개(10개 제품)가 dB를 매김 | 카테고리 교체 → **커피머신** |
| 턴테이블 3종(AT-LP60X·AT-LP60XBT·데논 DP-29F) | “47.2 dB”가 턴테이블 소리처럼 보임 | 숫자 옆에 **“턴테이블 자체 무음 · 연결 스피커 72 dB 가정 (1 m·야간 청취)”** + 제품 페이지 근거 |
| 브랜드·라인 항목 10개(LG전자·삼성·Samsung Electronics·Dyson·Breville Bambino 라인·네스프레소 오리지널 라인) | 브랜드에 dB만 매김 | 숫자 옆에 **대표 모델 근거**(예: “LG전자 · 트롬 건조기 조용조용 56.6 dB (인터텍 시험 · 대표 모델 기준)”, “네스프레소 오리지널 라인 · 에센자 미니 실측 57~70 dB 중간값”) |
| 0.0 dB 표시(위닉스 수면모드 25 dB 등) | “0.0 dB” | **“0 dB(A) 미만”** + 판정 “거의 들리지 않음” (계산 하한 아래라는 뜻을 `/method`에 설명) |
| dB의 성격 | 숫자만 | 근거 한 줄에 모드·거리·범위 명시(“표준 모드 64 dB”, “1 m 일반 청취 78 dB 가정 (최대 출력 아님)”, “시험별 57~70 dB”). 커피머신은 짧은 단편 소음(8~30초)임을 명시하고 5분 등가 환산을 함께 표시 |
| 온수매트 2개(일월·스팀보이) | “공기청정·제습 40 dB”, “가습·스팀 35 dB”로 잘못 추정 | GenRank 프로필에서 **전기요·온수매트 전문 브랜드**로 확인해 정정 — 순환 펌프 25 dB 가정, 벽 통과 후 0 미만(거의 들리지 않음) |
| 같은 dB에 다른 밤 순위 | 47.2 dB 턴테이블 3종이 1·2·3위로 갈림 | **공동 순위**로 묶고 공동 순위 이동은 변동 수에서 제외 |
| 마이크 진단 “90% 확률” | 검증되지 않은 퍼센트 | **정성 표현(높음/보통/낮음 · 경계면 다시 두드리기)**만 표시 |
| 두께 자동 적용 | 측정 두께처럼 보임 | “재질 추정 · 두께는 기본값 10 cm(슬라이더로 조정)” 명시 |
| “제품 50 / 2026-12-27 측정” | 실제 50개 항목·AI 순위 측정일이 모호 | **“상위 50개 항목”**, **“AI 순위 2026-12-27 측정”**으로 표기 |
| 설명 글(“주저리주저리”) | 홈에 방법론 문단·법정 기준 5불릿·3단계 설명 | 전부 `/method`로 이동. 화면에는 숫자·데이터·조작 대상만. 정직성 배지는 한 줄 |
| 0 dB를 숫자처럼 보이던 목록·표(“0.0”) | `0.0` | 목록·표·OG·판정 카드 모두 `0 미만` |

**고치지 않은 논쟁 항목(정직하게 남김)**: ① 질량법칙 근사는 현장 측정이 아니고 실제 벽 공진·틈새·배관을 반영하지 않음 — 모델을 바꾸지 않고 `/method`에 한계로 명시. ② 법정 기준(공기전달 5분 등가 40 dB)과 이 앱의 “제품 1대 단순 기여도”는 측정 조건이 다름 — 비교 기준선으로만 씀을 유지. ③ 위닉스·경동나비엔 등 제조사 dB는 특정 모드 기준이라 다른 제품과 조건이 같지 않음 — 각 근거 줄에 모드를 적는 방식으로 처리. ④ 추정 28개는 제조사 dB 미공개 제품이라 없앨 수 없어 배지·근거·범위를 그대로 노출.

## 비교 기준 — 법정 야간 소음 (요약)

환경부·국토교통부 공동부령 「공동주택 층간소음의 범위와 기준에 관한 규칙」 [시행 2023. 1. 2.] 별표 — 공기전달소음 5분 등가소음도 **주간 45 · 야간 40 dB(A)**, 직접충격소음 1분 Leq 39/34, Lmax 57/52. 「공동주택관리법」 제20조는 벽간소음을 포함하며 규칙 제3조는 노력 의무 → **처벌 기준이 아닌 비교 기준선**. 원룸·오피스텔에는 법이 직접 적용되지 않을 수 있음. 전문·출처 링크·예외(2005-06-30 이전 승인 공동주택 +2 dB 등)는 [`/method` 3장](https://beyond-the-wall-eta.vercel.app/method)에 있습니다.

## 벽 통과 모델 (요약)

- 옥타브 밴드 7개(63·125·250·500·1k·2k·4k Hz), `TL(f) = 20·log₁₀(m·f) − 47 + 보정` (6~68 dB), `L = 10·log₁₀(Σ10^(L_band/10)) − 3 dB`, 0 dB 미만은 “0 미만”.
- 프리셋: 구축 원룸 석고보드(등가 260 kg/m³ · 보정 −7 dB · 6–20 cm · 기본 10) / 신축 오피스텔 ALC(600 · −1.5 · 8–20 · 12) / 아파트 RC(2300 · 0 · 12–30 · 20).
- 소음원 스펙트럼 7종: music · motor · **grind(그라인더 분쇄음, 신규)** · air · fan · rumble · quiet.
- 주요 값: AT-LP60X 47.2 → 32.9 → 15.3 dB · Breville Barista Express 48.3 → 33.9 → 16.5 dB · 위닉스 0 미만.

## 독립 검수 (OpenAI Codex CLI, 2026-12-28)

로컬 Codex CLI(기본 모델, `codex exec --sandbox read-only`) 1회 호출로 코드·README·초안·스크린샷을 독립 심사(15개 지적)받아 타당한 항목을 반영했습니다. 주요 반영: 위 표의 온수매트·공동 순위·마이크 정성 표현·두께 기본값·“상위 50개 항목”·“AI 순위 측정일”, 커피머신 5분 등가 환산 표시, 질문 페이지 25개 신설, 19 dB 판정 설명 분리, 첫 화면 “눌러서 마이크를 켠 뒤…” 문구, 모바일 5탭 모두 보이게 수정. **부분 반영**: 5분 등가로 판정 자체를 바꾸지는 않고 환산값을 함께 표시(보수적 비교임을 명시), 커피머신 비교는 “가장 큰 소음 단계 실측 최대” 기준임을 명시, 스피커는 “같은 청취 음량 가정 시나리오”임을 명시.

## 폭별 측정표 (Playwright 실측, 2026-12-28)

`docs/verification-prod.json`의 `measurements.widths` — 홈 `/` 높이 비율(문서 높이 ÷ 뷰포트 높이, 1.00 = 스크롤 없는 한 장)과 각 화면 가로 넘침. 카테고리·제품 페이지도 가로 넘침 0 px:

| 폭 (px) | 홈 높이 비율 | 홈 가로 넘침 (px) | 계측기 `/meter` 넘침 (px) | 목록 `/items` 넘침 (px) | 카테고리 넘침 (px) | 제품 넘침 (px) | 주요 조작 대상 최소 높이 (px) | 본문 최소 글자 (px) | 입력 최소 글자 (px) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 320 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 360 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 390 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 768 | 1.003 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 1024 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 1280 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |

- 측정 대상 조작 요소(`/meter` 기준): `.wall-btn`(벽 바꾸기) · `.rail-tab`(카테고리 5탭) · `.act-btn` · `.playbtn` · `.seg button` · `.prow` · `input[type=range]`. 홈은 `.gate-pad`(두드림 패드, 높이 307~592 px) · `.gate-preset`(48 px) · `.gate-cta`(48 px)입니다.
- 최소 글자 10 px는 목록·표의 보조 캡션(예: `턴테이블 · AI 1위`), 9.5 px는 장식 라벨(단위 `dB`, `OVER` 스탬프 등)입니다. 본문 문단은 11~13.5 px, 입력은 13.3 px.
- **390×844 홈 `/` 첫 화면에 보이는 것**(프로덕션 실측): 상단 바(0–52) · 제목 `AI가 1위로 부른 가전, 밤 11시 벽 너머에선 몇 dB?`(89–140) · **두드림 패드**(150–617, **467 px**) · 실험 안내 한 줄(625–643) · “두드리기 어렵다면” 프리셋 3개(651–722) · 푸터(732–837). 문서 높이 847 / 844 = **100.4%**. 두드림 결과 화면도 100.4%(CTA 하단 643).
- **1280×720 홈 `/` 첫 화면**: 제목(95–137) · 두드림 패드(149–551, **402 px**) · 안내 한 줄(559–577) · 프리셋 3개 가로 배치(585–633) · 푸터(645–709). 문서 높이 723 / 720 = **100.4%**.
- **390×844 `/meter` 첫 화면**: 헤더·`벽 바꾸기` 버튼 · 카테고리 5탭 · 벽 단면 · **벽 두께 슬라이더** · **47.2 dB(A) 큰 숫자** · 판정 배지 · 근거 한 줄 · 게이지 · `AI 1위 → 밤 1위(공동)`까지 844 px 안에 들어옵니다(읽기 시작점 727, 목록은 아래로).

## 검증 결과 (2026-12-28)

- **단위 테스트**: Vitest **42/42** (`tests/acoustics.test.ts` 9 · `tests/data.test.ts` 15 · `tests/review.test.ts` 18). 구조 계약(카테고리 5키·제품 50·표면 6곳·질문 슬러그) + 황금값 + 전수 검수(턴테이블 자체 무음 근거·브랜드 대표 모델 근거·0 dB “0 미만”·고데기 없음·커피머신 10개·온수매트 정정) + 발견 문장 일치(50개 중 21개, 벽별 21/2/0) + 주간 상승 목록 + `localStorage` 내 벽 + 공동 순위·5분 등가·질문 25개 + **`/meter` 링크 헬퍼·옛 `/?c=…` → `/meter?…` 변환·sitemap 84 URL** 검증.
- **타입·린트·빌드**: `tsc --noEmit` 0 · `eslint .` 0 errors · `next build` 성공(**92 페이지 생성**: `/item/[slug]` 50 · `/category/[id]` 5 · `/question/[slug]` 25 · `/items` · `/method` · `/api/health` · `/robots.txt` · `/sitemap.xml` 정적, `/`·`/meter`·`/api/og` 동적 SSR).
- **Playwright 검증**: 로컬 `next start` **199/199** · 프로덕션 **199/199**, 콘솔 에러 0 · 페이지 에러 0 · 가로 넘침 0 (`docs/verification-local.json` · `docs/verification-prod.json`). 주요 항목: `/` 첫 화면 높이 100.4%(390×844·1280×720)·패드·프리셋·푸터가 뷰포트 안 · 홈에 50개 목록·표 없음 · 프리셋 클릭 → 즉시 `/meter?w=…&t=…` + `localStorage` 저장 · 저장된 벽 한 줄 → 바로 열기 · 마이크 거부 시 폴백 · 옛 `/?c=coffee&i=2&w=alc&t=12` → 307 `/meter?…` 리다이렉트 · `/meter` 기본 47.2(턴테이블 자체 무음)·커피머신 탭 26.5 · Barista Express 48.3·5분 등가 35.8 · `벽 바꾸기` 시트(아파트 20 cm·두께 24 cm 15.1·30 cm 13.5) · 메인 두께 슬라이더 · URL `?c=&i=&w=&t=` 동기화 · `소리 듣기` 재생·원본/벽 통과·정지 · `40 dB 이하만 보기` 커피머신 7/10 · 밤 통과 순위 정렬(필립스 1200 1위) · `이 숫자를 읽는 법` 시트(법령·질량법칙·소스 근거·5분 등가) · 판정 카드 캔버스·PNG 다운로드·`/meter` 공유 링크 · `/items` h1 21/50·발견 문장·뒤집기 5행·GenRank 링크 10·주간 5·50개 `상세` 링크·GenRank 원문 50 · 턴테이블 근거 · 0 dB 미만(위닉스) · 브랜드 대표 모델(LG전자) · 카테고리·제품·질문 페이지 회귀 · 404·옛 `/category/hair` 404 · `/api/health` · **sitemap 84** · robots · `/api/og` 4종 · **JS 꺼진 SSR**(홈 304자·`/meter` 1,048자·`/items` 4,561자·제품 1,868자·카테고리 1,492자·질문 1,344자·방법 9,746자, `/items` GenRank 링크 65개·`/meter` 11개).
- **가상 마이크 두드림 파이프라인**: Chrome headless `--use-fake-device-for-media-stream` + `--use-file-for-fake-audio-capture`(합성 두드림 WAV 2회)로 `/` 클릭 → “듣는 중 0/2” → 결과 “속이 빈 경량벽(석고보드 계열) · 높음 · 추정”(공진 157 Hz·잔향 267 ms·저역 99%·두드림 2회 평균) → **`이 벽으로 계측기 열기 →`** 클릭 → `/meter?c=speakers&i=1&w=gypsum&t=10`(47.2 dB) + `localStorage` 저장까지 확인. **가상 입력이며 실제 폰 마이크·실제 벽은 아직 검증하지 않았습니다.**
- 안전: 저장소 추적 파일·화면에 `GENRANK_API_KEY` 값 없음(`grk_`/`vcp_`/`ghp_` 패턴 0건). API 키는 `scripts/fetch-genrank.mjs`(GitHub Actions secret)에서만 환경변수로 읽습니다.

## 한계 (정직하게)

1. **현장 측정이 아닙니다.** 질량법칙 근사라 실제 벽의 공진·일치효과·틈새·배관·창문을 반영하지 않습니다.
2. **단일 소음원 가정** — 한 제품이 같은 모드로 계속 울린다고 놓은 값. 커피머신은 실제로 8~30초 단편 소음입니다.
3. **dB(A) 근사** — 저음 웅웅거림은 A보정에서 깎이지만 실제로는 더 거슬릴 수 있어 밴드별 막대를 함께 보여 줍니다.
4. **법정 기준과 측정 조건이 다릅니다** — 기준은 5분 등가소음도(내 방), 이 앱은 제품 1대의 단순화된 기여도. 원룸·오피스텔은 법 적용 밖일 수 있어 비교 기준선으로만 씁니다.
5. **폰 마이크 두드림 진단은 실험적 추정** — 실기기 보정 중이며 정확한 계측기가 아닙니다.
6. **소리 재생은 합성음** — 실제 녹음이 아닙니다.
7. **브랜드·라인 항목**은 대표 모델 기준 추정이며 숫자 옆에 명시했습니다. **추정 28개**는 제조사 dB 미공개라서 남아 있습니다.
8. 이 회차 스냅샷에서 10등급 전부·카테고리별 일부는 AI 순위와 밤 순위가 같지 않으며(같은 dB는 공동 순위), 순위는 매주 바뀝니다.
9. **커피머신 등 짧게 작동하는 소음**은 5분 등가소음도로 환산한 값(예: 17초 그라인딩 48.3 → 35.8 dB)을 함께 표시하지만, 화면의 기준선 판정은 작동 중 최대 소음 기준의 **보수적 비교**입니다.
10. **온수매트 2개**(일월·스팀보이)는 실측 dB가 없어 25 dB 가정이며, 벽 통과 후 0 미만으로 계산됩니다. **마이크 진단 가능성**은 검증된 확률이 아닌 정성 표현입니다.

## 기술 스택과 구조

Next.js 15.5(App Router) · React 19 · TypeScript · Web Audio API · Canvas 2D · `next/og` · Vitest.

```text
app/
  layout.tsx · page.tsx (홈 `/` — 풀스크린 두드림, 옛 ?c·i·w·t는 /meter로 307) · globals.css
  meter/page.tsx (`/meter` 계측기) · items/page.tsx (`/items` 발견·뒤집기·50개)
  item/[slug]/page.tsx (50 SSG) · category/[id]/page.tsx (5 SSG) · question/[slug]/page.tsx (25 SSG) · method/page.tsx
  api/og/route.tsx · api/health/route.ts · sitemap.ts · robots.ts · not-found.tsx · error.tsx
components/
  KnockGate.tsx (홈 두드림 패드 → /meter 이동 + localStorage) · MeterApp.tsx (계측기)
  Sheet.tsx (바텀시트/다이얼로그) · VerdictCard.tsx (판정 카드 Canvas) · SiteFoot.tsx · TopBar.tsx (활성 탭)
  ItemMeter.tsx (제품 페이지 미니 계측기) · SpectrumBars.tsx
lib/
  acoustics.ts · insights.ts (발견 문장 계산) · prefs.ts (내 벽 저장) · audio.ts · specs.ts (50개 스펙·EVIDENCE)
  data.ts (parseLabState · meterHref · legacyMeterPath · nightOrder) · data/snapshot.json (GenRank 2026-W52) · site.ts · types.ts
scripts/fetch-genrank.mjs (주간 갱신) · .github/workflows/refresh-genrank.yml
tests/ acoustics.test.ts · data.test.ts · review.test.ts (42 tests)
docs/screenshots/ · docs/verification-local.json · docs/verification-prod.json · docs/genrank-submission.md
```

## 로컬 실행

```bash
npm install
# .env.local (값은 커밋하지 않습니다) — 변수 이름만:
#   NEXT_PUBLIC_SITE_URL=https://your-domain.example   (선택: canonical·OG 절대 URL)
#   GENRANK_API_KEY=...                                (주간 갱신 스크립트 전용, 런타임에는 불필요)

npm run dev        # http://localhost:3000
npm test           # vitest 42개
npm run build      # next build (홈·/meter·/items + 50 item + 5 category + 25 question + method + api)
npm run data:fetch # GenRank API v2 → lib/data/snapshot.json 주간 갱신 (GENRANK_API_KEY 필요)
```

## 주간 자동 갱신

`.github/workflows/refresh-genrank.yml` — 매주 월요일 09:00 KST(00:00 UTC), 저장소 secret `GENRANK_API_KEY` 필요(없으면 안내 후 건너뜀). `scripts/fetch-genrank.mjs`가 5개 카테고리(커피머신 포함)의 `rankings`·`matrix`·`questions`를 받아 `lib/data/snapshot.json`을 다시 쓰고, `npm ci && npm test` 검증 후 바뀐 게 있으면 `data/genrank-YYYY-Www` 브랜치 PR을 엽니다. 질문은 텍스트와 슬러그를 함께 저장합니다. 스펙 표에 없는 신제품은 유형별 기본 추정값으로 자동 표시됩니다.

## 출처와 라이선스

- 랭킹·점수·AI 언급 데이터: **출처: GenRank.com** (GenRank.com Data 이용 약관 제3조 — 출처를 밝히고, 가공 추정치를 GenRank의 공식 결과인 것처럼 제시하지 않음).
- 법령: 국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」.
- 제조사·제3자 스펙 출처: 각 제품 페이지와 `/method`의 “공식 스펙 출처” 목록.
- GenRank 제출 양식용 초안: [`docs/genrank-submission.md`](docs/genrank-submission.md)
- 이 저장소의 코드는 공모전 출품·열람 목적으로 공개합니다.
