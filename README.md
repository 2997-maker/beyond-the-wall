# 옆집 벽 너머 (Beyond the Wall)

**폰을 벽에 대고 톡, 톡 두드리면 내 벽을 추정하고 — AI가 1위로 추천한 가전이 밤 11시 그 벽 너머로 몇 dB인지 재고, 같은 용도의 40 dB(A) 이하 대안과 나란히 비교해 구매 검색까지 잇는 계측기.**

- 배포: **https://beyond-the-wall-eta.vercel.app**
- 저장소: https://github.com/2997-maker/beyond-the-wall
- 데이터: **출처: GenRank.com** — 2026-12-27 측정 · 2026-W52 (GenRank 화면 표기 2026-53 회차) · 방법론 7.3 · 국내 지수(`language=ko`)
- 주간 자동 수집: GitHub Actions, **매주 월요일 09:00 (KST)** — `.github/workflows/refresh-genrank.yml` 이 스냅샷을 다시 받아 **PR을 열고, 검토 후 병합하면 공개 반영**됩니다.

## 휴대폰 화면 (390×844, 프로덕션 실측 캡처)

| 1. 홈 `/` — 두드림 첫 화면 | 2. 두드림 진단 결과 | 3. `/meter` 결과 직후 — 다음 행동 |
| --- | --- | --- |
| ![모바일 홈](docs/screenshots/mobile-home.png) | ![두드림 결과](docs/screenshots/mobile-knock-result.png) | ![다음 행동](docs/screenshots/mobile-meter-next.png) |

| 4. `/compare` — 지금 선택 vs 40 dB 이하 대안 | 5. 판정 카드 저장·공유 | 6. 빈 결과 (0/10) 상태 + 탈출 버튼 |
| --- | --- | --- |
| ![대안 비교](docs/screenshots/mobile-compare.png) | ![판정 카드](docs/screenshots/mobile-card.png) | ![빈 결과](docs/screenshots/mobile-empty.png) |

| 7. 홈 스크롤 아래 매거진 시트 (SSR) | 8. 내 비교함 (localStorage) | 9. 비교함 2개 나란히 비교 |
| --- | --- | --- |
| ![홈 매거진](docs/screenshots/mobile-home-mag.png) | ![비교함](docs/screenshots/mobile-tray.png) | ![비교함 비교](docs/screenshots/mobile-compare-tray.png) |

| 10. 커피머신 대안 (같은 카테고리 6개) | 11. 저장 데이터 상태 확인 실패 (`/api/health` 중단) | 12. 느린 응답 (1.8초 초과) |
| --- | --- | --- |
| ![커피머신 대안](docs/screenshots/mobile-meter-coffee-next.png) | ![확인 실패](docs/screenshots/mobile-conn-error.png) | ![느린 응답](docs/screenshots/mobile-conn-slow.png) |

| 홈 매거진 카테고리 요약 (모바일) | 홈 매거진 (데스크톱) | 데스크톱 계측기 — 다음 행동 |
| --- | --- | --- |
| ![카테고리 요약](docs/screenshots/mobile-home-cats.png) | ![데스크톱 매거진](docs/screenshots/desktop-home-mag.png) | ![데스크톱 다음 행동](docs/screenshots/desktop-meter-next.png) |

그 밖의 캡처(`docs/screenshots/`, 44장): `mobile-knock-listening`(듣는 중 0/2) · `mobile-knock-fallback`(마이크 거부 시 폴백) · `mobile-home-saved` · `mobile-meter`(계측기 뷰포트) · `mobile-items` · `mobile-item` / `mobile-item-meter` · `mobile-zero-floor` · `mobile-brand` · `mobile320-home` · `desktop-home` · `desktop-meter` · `desktop-items` · `desktop-compare` / `desktop-compare-full` · `desktop-filter`(40 dB 이하만 보기) · `desktop-wallsheet` · `desktop-infosheet` · `desktop-card` · `desktop-flip` · `desktop-week` · `desktop-index` · `desktop-category` · `desktop-item` / `desktop-item-turn` / `desktop-item-brand` · `desktop-question` · `desktop-method`.

## 한 화면 = 한 역할 (멀티스크린)

| 경로 | 역할 | 첫 화면 주인공 |
| --- | --- | --- |
| `/` | 풀스크린 두드림 진단 — 390×844·1280×720 모두 첫 화면 `.gate` 높이 **100.4%** (스크롤 없는 한 장). **스크롤 아래**에 콘크리트 매거진형 하단 시트(발견·카테고리 요약·질문·FAQ·출처, SSR 본문 6,128자 · GenRank 원문 링크 50개) | 거대한 콘크리트 두드림 패드 |
| `/meter` | 야간 벽 너머 dB 계측기 — 큰 dB(A)·벽 단면·두께 슬라이더·소리 듣기 → **결과 직후 ‘결과를 보고 할 일’(같은 용도 대안 비교 CTA · 대안/최근접 후보 · 네이버/다나와 검색 · 비교함 · 판정 카드)** · `40 dB 이하만 보기` · 상위 10개 | 큰 dB(A) 숫자 + 결과 아래 다음 행동 |
| `/compare` | **지금 선택 vs 이 벽을 통과하는 같은 용도 대안** — 나란히 비교표(dB·40 dB 기준·5분 등가·AI 순위→밤 순위·점수·근거·스펙·검색·GenRank 원문) · 벽 조건 전환 · 통과 제품 목록 · 다른 카테고리 참고 목록 · 내 비교함 | 3열 비교표 |
| `/items` | 발견 한 줄 · AI 1위→밤 순위 뒤집기 표 · 이번 주 오른 제품 · 5개 카테고리 상위 50개 전체 목록 | 발견 문장 + 순위 뒤집기 표 |
| `/category/[id]` (5) · `/item/[slug]` (50) · `/question/[slug]` (25) · `/method` | 카테고리·제품·질문·계산 방법 페이지 | — |

- **모달/바텀시트**: 판정 카드(Canvas PNG 저장·공유·링크 복사) · `벽 바꾸기` · `이 숫자를 읽는 법`.
- **옛 공유 링크 호환**: `/?c=…&i=…&w=…&t=…` → 307 `/meter?…`.
- **휴대폰 화면 캡처 12장을 README 상단에 임베드** (위 표, 프로덕션 촬영).

## 결과를 보고 바로 하는 다음 행동 (핵심 기능 흐름)

`/meter`의 큰 dB(A)·근거·게이지·순위 아래에 **‘결과를 보고 할 일’** 블록이 붙습니다. 모든 링크는 서버 HTML에도 그대로 있습니다.

1. **대안 비교 CTA** → `/compare?c=…&i=…&w=…&t=…`
   - 같은 카테고리에서 이 벽(두께 포함)을 40 dB(A) 이하로 통과하는 대안이 있으면: **`지금 선택 vs 40 dB 이하 {카테고리} 대안 N개 비교 →`**. 예: 커피머신 AI 1위 Breville Bambino Plus(석고 10 cm 26.5 dB) → 대안 **6개**(AI 순위순: 필립스 1200 23.5 dB · 네스프레소 에센자 미니 38.5 dB · 돌체구스토 지니오S 38.5 dB …).
   - 같은 카테고리 통과가 0개면(예: 스피커 AI 1위 AT-LP60X, 석고 10 cm — 스피커 10개 전부 기준 초과): **`이 벽 통과 스피커 0개 — 가장 조용한 스피커와 비교 →`** 로 바뀌고, **같은 용도에서 기준에 가장 가까운 제품**과 **필요한 조건**을 보여 줍니다 — “AT-LP60XBT 47.2 dB · 기준까지 −7.2 dB 부족 · 아파트 RC 20 cm면 15.3 dB로 통과”.
   - **다른 카테고리 제품은 ‘대안’으로 섞지 않습니다**(턴테이블 구매자에게 공기청정기를 추천하지 않도록). 통과 제품은 “다른 카테고리(용도가 다름) 참고”로 개수만 안내하고 `/compare`에 분리합니다.
2. **대안 후보** — 통과 대안이 있으면 상위 3개(AI 순위순), 없으면 최근접 2개 + 필요 조건. 각각 `측정기에서 보기` · `GenRank 원문 ↗` · `비교함에 담기` · `다나와 가격 ↗`.
3. **공식 스펙·가격 검색** — 네이버 검색(`search.naver.com/search.naver?query=제품 유형`) · 다나와(`search.danawa.com/dsearch.php?query=제품 유형`) 새 창 링크.
4. **판정 카드 저장·공유** — 결과 바로 아래 버튼에서 PNG 저장·공유·링크 복사.
5. **내 비교함** — `localStorage`(`btw.compare.v1`) 최대 3개. 담으면 `/meter` 하단에 비교함 줄이 생기고 `비교함 N개 나란히 비교 →` → `/compare?items=slug1,slug2&w=…&t=…`.
6. **`/compare`** — 비교표 열: 지금 선택 + 같은 카테고리 대안 1·2 (또는 비교함 제품). 행: 밤 11시 벽 너머 dB(A)·판정 · 야간 기준 40 dB(A) 통과/초과 폭("0 dB(A) 미만"은 “기준보다 40 dB 이상 낮음”) · **5분 등가 환산(단편 소음 — 1회 작동 초 → 5분 등가와 통과/초과 배지)** · AI 순위→밤 순위 · GenRank 점수·언급 · 소음원 dB·근거 배지 · 스펙 · 공식 스펙·가격 검색 · GenRank.com 원문(제품·카테고리) · 이어서 하기. 벽 조건 칩(석고 10 cm / ALC 12 cm / RC 20 cm)으로 같은 비교를 다른 벽에서 다시 계산합니다. 대안의 `이 제품을 지금 선택으로 비교 →`로 기준을 바꿀 수 있습니다.
7. **빈 결과** — `40 dB 이하만 보기`에서 0개면(예: 스피커 · 석고 10 cm, 0/10) 안내 + `벽 바꾸기`(시트) + `전체 50개 중 통과 대안 보기 →`(compare)를 제공합니다.

## 상태 처리 (빈 결과 · 느린 응답 · 확인 실패 · 마이크 거부 · 미지원 브라우저)

| 상태 | 화면 처리 | 검증 |
| --- | --- | --- |
| 빈 결과(필터 0개 / 대안 0개) | `.plist-empty` 안내 + `벽 바꾸기` · `전체 50개 중 통과 대안 보기 →`; `/compare` `.cmp-empty` + 벽 조건 칩 | Playwright `mobile-empty` |
| 저장 데이터 상태 확인 중 / 정상 | `ConnectionStatus` — “저장 데이터 상태 확인 중…” → “저장 데이터 정상 · 스냅샷 2026-W52 (2026-12-27 측정) · 다음 자동 수집 매주 월 09:00 KST”. 이는 **저장된 스냅샷(`/api/health`)의 상태**이며 GenRank.com API 실시간 상태가 아닙니다(API는 주간 수집 스크립트 전용) | v3 검증 |
| **느린 응답** (1.8초 초과) | “응답이 느립니다 — 저장된 스냅샷 숫자로 계속 표시 중…” (5초 타임아웃) | `/api/health` 2.8초 지연 주입 → `mobile-conn-slow` |
| **확인 실패** (네트워크 중단·HTTP 오류) | “상태 확인 실패 — 마지막 스냅샷(2026-W52, 2026-12-27 측정) 값으로 표시 중” + `다시 확인` 버튼(복구 확인). 숫자는 스냅샷으로 즉시 렌더 | `/api/health` abort 주입 → `mobile-conn-error` |
| 내비게이션 지연 | TopBar 하단 호박색 진행선(`TopBar`가 클릭 시 표시, 경로 변경·8초 후 해제) | — |
| 소리 재생 실패 | “이 브라우저에서는 소리를 재생할 수 없습니다…” + dB 값으로 계속 | v2 검증 |
| 마이크 권한 거부 · 미지원 · 무응답 | 첫 화면 폴백 문구 + 벽 프리셋 3종(`구축 원룸`·`신축 오피스텔`·`아파트`) 즉시 이동 | `mobile-knock-fallback` |
| 404 · 렌더 오류 | `app/not-found.tsx` · `app/error.tsx`(다시 불러오기) | v2 검증(404) |

> 참고: 루트 `app/loading.tsx`(Suspense 스켈레톤)는 **의도적으로 두지 않았습니다.** Next.js App Router에서 `loading.tsx`는 첫 HTML을 스켈레톤으로 바꾸고 본문을 스트리밍 청크(JS 필요)로 보내, JS를 끈 첫 HTML 본문·GenRank 링크가 사라집니다. 대신 이동 중 표시(TopBar 진행선)와 저장 데이터 상태(느림·실패) 컴포넌트로 로딩·지연을 알립니다.

## 첫 화면 — 벽 두드림 진단 (실험적 추정)

1. 제목 한 줄 아래 큰 콘크리트 패드: “눌러서 마이크를 켠 뒤, 폰을 벽에 대고 톡, 톡 두드려 보세요”.
2. **듣는 중**: 두드림마다 펄스 + `1/2`, `2/2` + 진동. 최대 약 5초, 약한 두드림 경고.
3. **결과**: 추정 벽(속 빈 경량벽 석고보드 / ALC / RC) + 정성 표현(높음/보통/낮음 · 경계면 다시 두드리기) + 공진 Hz·잔향 ms·저역 %·두드림 횟수 → **`이 벽으로 계측기 열기 →`** (`/meter?w=…&t=…`, `localStorage` `btw.wall.v1` 저장).
4. **폴백**: 마이크 미지원·권한 거부·미감지 → 프리셋 3종. 마이크 소리는 기기 밖으로 나가지 않습니다.

## 이번 주 데이터에서 나온 발견 (AI 순위 2026-12-27 측정, 구축 원룸 석고보드 10 cm 기준)

> **석고보드 10 cm 벽 너머, 상위 50개 항목 중 21개가 작동 중 소음으로 야간 기준 초과**
>
> AI 1위 다섯 개 중 야간 기준 40 dB(A)를 넘는 건 오디오테크니카 AT-LP60X(47.2 dB) 하나뿐인데, 상위 50개 전체로 넓히면 작동 중 소음으로 21개가 넘습니다. 스피커는 10개 전부(47.2~57.2 dB)가 넘고, 커피머신은 AI 2위 Breville Barista Express(소음원 80 dB)가 48.3 dB로 넘습니다.

**이번 업그레이드에서 데이터로 새로 찾은 사실** (`lib/insights.ts` — 모두 스냅샷 실측에서 계산, 홈 매거진·`/method`·`/items`에 표시):

| 발견 | 숫자 | 근거 |
| --- | --- | --- |
| 수집한 상위 질문 25개 중 ‘소음’ 관련 키워드를 물은 질문 | **0 / 25** (질문 풀 52개) | GenRank.com이 실제 AI 답변에서 모은 카테고리별 상위 질문 25개에서 소음·조용·데시벨·dB·방음 언급 0개 — 수집한 상위 질문 기준이며 모든 사용자 질문을 대표하지는 않습니다 |
| AI 표면 6곳의 최다 언급 제품이 갈린 정도(공동 1위 포함) | 스피커 6 · 청소기 8 · **커피머신 6** · 공기청정 5 · 대형 가전 6 | 4주 합산 언급을 표면(GPT-6 Luna·Naver AI Briefing·Claude Haiku 5.5·Gemini 3.5 Flash-Lite·Google AI Overviews·Naver AI Tab)별로 분리. 커피머신은 6곳이 각각 다른 6개 제품(Bambino Plus·에센자 미니·필립스 1200·지니오S·Barista Express·Impress)을 최다로 불렀다(첫 표면은 공동 1위 2개 포함) |
| 오차 민감도 (−3 dB 일괄) | **21 → 18 / 50** (추정 항목만 15 → 12) | 추정 27개 제품의 소음원 dB에 −3 dB를 적용해 다시 계산해도 18개가 여전히 기준 초과 — “추정이라 결론이 흔들린다”는 우려를 숫자로 밝혀 둠 |
| AI 1위 → 밤 순위 | AI 1위가 밤에도 1위인 곳 **1/5** | 대형 가전 AI 1위 LG전자 37.0 dB → 밤 9위(공동). 같은 dB는 공동 순위, 변동 수에서 제외 |
| 주간 변동 | 삼성 23→9위 ▲14 · 한경희 16→10 ▲6 | 2026-12-20 → 2026-12-27 |

## 데이터 — GenRank.com API v2

### 선정한 5개 카테고리 (2026-12-27 측정 · 2026-W52)

| 카테고리 | GenRank key | 브랜드 | 질문 | AI 1위 (점수) | AI 1위의 석고 10 cm dB |
| --- | --- | ---: | ---: | --- | ---: |
| 스피커 및 홈오디오 | `products-electronics-speakers` | 321 | 5 | 오디오테크니카 AT-LP60X (82.9) | 47.2 (초과) |
| 청소기 및 로봇청소기 | `products-home-vacuums` | 431 | 11 | 로보락 S10 MaxV Ultra (68.3) | 36.1 |
| **커피머신** | `products-home-coffee-machines` | 402 | 10 | Breville Bambino Plus (108.8) | 26.5 |
| 공기청정기 및 냉난방 가전 | `products-home-air` | 332 | 13 | LG전자 (142.5) | 11.5 |
| 대형 가전 | `products-home-appliances-major` | 449 | 13 | LG전자 (106.2) | 37.0 |

### GenRank.com API v2 실제 호출 경로 · 인증 · 캐시/폴백 · 자동 갱신

모든 API 요청에 `Authorization: Bearer $GENRANK_API_KEY`, `language=ko`. 키는 **`scripts/fetch-genrank.mjs`에서만** 환경변수로 읽으며 런타임 페이지 렌더는 API를 호출하지 않습니다(스냅샷 읽기).

| # | 엔드포인트 URL | 메서드 | 용도 | 인증 | 캐시 / 폴백 | 자동 갱신 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `https://api.genrank.com/api/v2/categories?language=ko` | GET | 전체 657개 카테고리 확인·가전 5개 선정 | Bearer `GENRANK_API_KEY` | 스크립트 1회 호출 후 `snapshot.json`에만 저장(런타임 호출 없음) · 실패 시 기존 스냅샷 유지 | 주 1회 워크플로 |
| 2 | `https://api.genrank.com/api/v2/categories/{key}/rankings?language=ko&limit=10` | GET | 최신 측정 주(2026-12-27) 상위 10개·점수·지난주 순위 | 〃 | 〃 · 새 주 응답이 비면 이전 주 스냅샷으로 계속 | 매주 월 09:00 KST → PR → 검토 후 병합 |
| 3 | `https://api.genrank.com/api/v2/categories/{key}/matrix?language=ko&limit=10` | GET | 6개 AI 표면별 4주 합산 언급/시도·가중치 | 〃 | 〃 | 〃 |
| 4 | `https://api.genrank.com/api/v2/categories/{key}/questions?language=ko&limit=50` | GET | 질문 텍스트 + 슬러그(질문 원문 링크) | 〃 | 〃 | 〃 |
| 5 | `https://www.genrank.com/ko-kr/e/{entitySlug}` | GET(브라우저 링크) | 제품별 GenRank.com 원문 페이지 (`GenRank 원문 ↗`) | 없음(공개) | 정적 `<a>` · 새 창 | 주간 스냅샷의 entityId가 바뀌면 링크도 자동 반영 |
| 6 | `https://www.genrank.com/ko-kr/c/{key}` | GET(브라우저 링크) | 카테고리 원문 링크 | 없음(공개) | 〃 | 〃 |
| 7 | `https://www.genrank.com/ko-kr/q/{questionSlug}` | GET(브라우저 링크) | 질문 원문 링크 (자체 질문 페이지 25개는 `/question/{slug}`) | 없음(공개) | 〃 | 〃 |

- AI 표면 6곳(가중치): GPT-6 Luna 25% · Naver AI Briefing 23% · Claude Haiku 5.5 19% · Gemini 3.5 Flash-Lite 16% · Google AI Overviews 9% · Naver AI Tab 8%.
- `lib/data/snapshot.json`은 API 응답을 그대로 옮긴 스냅샷이며, **API 장애·지연·쿼터 소진 시에도 사이트는 이 스냅샷으로 그대로 동작**합니다. 화면 하단 `ConnectionStatus`가 `/api/health`(스냅샷 상태, `no-store`)로 정상/느림/확인 실패를 알립니다. `/api/health` 응답에는 `week·weekStart·generatedAt·fetchedAt·schedule·note`가 들어 있습니다.
- **회차 표기**: GenRank.com 웹은 같은 2026-12-27 회차를 “2026-53” 주차로 표기합니다. 이 앱의 라벨 `2026-W52`는 ISO 주 번호 기준이며 같은 회차입니다(화면에는 항상 날짜 `2026-12-27 측정`을 함께 표기). 페이지 메타데이터·구조화 데이터의 회차는 스냅샷 meta에서 계산해, 주간 갱신 시 자동으로 바뀝니다.
- **주간 테스트 분리**: 이 회차(2026-W52) 스냅샷의 수치를 고정한 테스트는 `it.runIf(IS_W52)`로 묶어, 다음 주 스냅샷 PR에서 자동으로 건너뜁니다. 구조·계산 규칙 계약 테스트(50개, 5카테고리, 대안 정렬, 민감도 계산, 질문 분석 형태 등)만 매주 계속 돕니다.

### 카테고리 교체 — '드라이기와 고데기' → '커피머신' (2026-12-28)

사용자 검수 피드백 “고데기는 원래 소음이 없잖아…” → `products-beauty-hair-tools`를 `products-home-coffee-machines`로 교체(이유: 상위 10개 전부 실제 제품·실제 소음원, 9개 제3자 실측, AI 순위와 밤 순위가 크게 어긋남). 옛 `/category/hair`·`/item/hair--…`는 404.

### GenRank.com 연결 — 모든 화면의 모든 데이터 옆에 원문 링크 + 측정 주

- 카테고리 → `/ko-kr/c/{key}`, 제품 → `/ko-kr/e/{entityId}`, 질문 → `/ko-kr/q/{slug}`. 데이터가 나오는 행마다 `↗` 원문 링크와 `AI 순위 2026-12-27 측정 · 2026-W52` 표기를 붙입니다(목록 행·비교표 캡션·비교표 점수 행·표 foot).
- **첫 HTML(JS 없이)에 보이는 GenRank.com 원문 링크 수**: 홈 `/` **50** · `/meter` **17** · `/compare` **60** · `/items` **140** · `/method` **22** · 제품 **17** · 카테고리 **32** · 질문 **34**. 숨김(`sr-only`) 텍스트 없이 모두 화면에 보이는 링크입니다.
- **주간 자동 수집 일정**을 홈 푸터(`매주 월요일 09:00 자동 갱신`), 공통 푸터(`GitHub Actions가 매주 월요일 09:00 (KST)에 … 갱신 … PR 생성 → 검토 후 병합·반영`), `/method` 7장, README에 표시합니다.
- 공통 푸터(`SiteFoot`)에 GenRank.com 카테고리 원문 링크 5개를 항상 노출합니다.

## 소음원 dB — 공식·제3자·추정의 구분 (50개)

**제조사 공식 8 · 제3자 측정 15 · 추정 27.** 각 숫자 옆에 한 줄 근거(`lib/specs.ts`의 `EVIDENCE`)를 붙이고, 제품 페이지·`/method` 표에 상세를 적습니다.

| 배지 | 뜻 | 예 |
| --- | --- | --- |
| `제조사 공식 dB` | 제조사가 공개한 모드별 소음 | 로보락 표준 64 dB · 삼성 스팀 울트라 저소음 63 dB · 위닉스 수면모드 25 dB · 경동나비엔 39.4 dB · 파세코 41 dB · LG 트롬 건조기 조용조용 56.6 dB · Speed Queen 교반 43 dB · **삼성 비스포크 AI 콤보 표준 코스 51.7 dB** |
| `제3자 측정` | 제3자 시험·벤치마크 | 다나와 무선청소기 9종(코드제로 A5 68.9 · 다이슨 68.4 dB) · 한국소비자원 의류관리기 48 dB 이하 · 커피머신 9종 실측(TechRadar·Les Numériques·ZPS 등) |
| `추정` | 제조사 dB 미공개 → 유형·출력 기준 가정 | 턴테이블 연결 스피커 72 dB · 포터블 스피커 78 dB · 사운드바 82 dB · 무선청소기 대표 69 dB · 식기세척기 36~38 dB · 공기청정 표준 풍량 38 dB |

**추정 → 실측 전환 (2026-12-28 v3)** — 제조사 공식·제3자 dB를 웹으로 재조사(공기청정·에어컨·식기세척기·세탁건조기·침구청소기·무선청소기 12종 이상 확인):

- **전환 1건**: `삼성 AI 세탁기 + 건조기 세트 (Bespoke AI 콤보)` 55 dB 추정 → **51.7 dB 제조사 공식**(표준 코스, AI 진동소음 저감 시스템 — 삼성전자 브리핑 보도). 벽 통과 35.0 → 31.7 dB, 밤 순위 7위(공동) → 8위. (공식 7→8 · 추정 28→27)
- **확인했지만 전환하지 않은 것(정직하게 추정 유지)**: LG 퓨리케어 AS305DWWA · LG 휘센 · 삼성 AR06D1150HZ · 삼성 비스포크 식기세척기 DW80F71Y1UEW · LG 디오스 DUE4BGL1E · LG 워시콤보 · 파나소닉 MC-DC10W · 한경희 HEVS-D100 · 삼성 무선청소기 — 제조사·판매 페이지에 소음 dB 비공개(삼성 식기세척기는 “전 모델 소음 dB 미공개, 야간 저소음 코스만 표기” 확인). 대신 **오차 민감도(−3 dB → 21개 중 18개 유지)**와 근거 배지로 정직하게 드러냅니다.
- **강아지 품종(`animals-dogs`) 확장은 하지 않았습니다.** GenRank에 해당 카테고리가 있지만 품종별 짖음 dB는 개체·거리·상태에 따라 편차가 커서 추정 비중이 오히려 늘고(“dB가 추정치 위주” 지적을 되돌림), 가전 5개 카테고리·야간 기준 40 dB(A)라는 한 가지 컨셉에 집중하는 편이 낫다고 판단했습니다.

**전수 검수에서 고친 표기 (2026-12-28)**:

| 검수 항목 | 이전 | 지금 |
| --- | --- | --- |
| 고데기·드라이기 | 소음 없는 제품에 dB | 카테고리 교체 → **커피머신** |
| 턴테이블 3종 | “47.2 dB”가 턴테이블 소리처럼 보임 | 숫자 옆 **“턴테이블 자체 무음 · 연결 스피커 72 dB 가정 (1 m·야간 청취)”** |
| 브랜드·라인 항목 10개 | 브랜드에 dB만 매김 | 숫자 옆 **대표 모델 근거** |
| 0.0 dB 표시 | “0.0 dB” | **“0 dB(A) 미만”** + “거의 들리지 않음” |
| 같은 dB에 다른 밤 순위 | 1·2·3위로 갈림 | **공동 순위** |
| 마이크 진단 “90% 확률” | 검증되지 않은 퍼센트 | **정성 표현(높음/보통/낮음)** |
| 온수매트 2개 | 공기청정 40 dB로 오분류 | 전기요·온수매트 브랜드 확인 → 순환 펌프 25 dB 가정, 벽 통과 후 0 미만 |

## 비교 기준 — 법정 야간 소음 (요약)

환경부·국토교통부 공동부령 「공동주택 층간소음의 범위와 기준에 관한 규칙」 [시행 2023. 1. 2.] 별표 — 공기전달소음 5분 등가소음도 **주간 45 · 야간 40 dB(A)**, 직접충격소음 1분 Leq 39/34, Lmax 57/52. 「공동주택관리법」 제20조는 벽간소음을 포함하며 규칙 제3조는 노력 의무 → **처벌 기준이 아닌 비교 기준선**. 전문·출처 링크·예외는 [`/method` 3장](https://beyond-the-wall-eta.vercel.app/method)에 있습니다.

## 벽 통과 모델 (요약)

- 옥타브 밴드 7개(63·125·250·500·1k·2k·4k Hz), `TL(f) = 20·log₁₀(m·f) − 47 + 보정` (6~68 dB), `L = 10·log₁₀(Σ10^(L_band/10)) − 3 dB`, 0 dB 미만은 “0 미만”.
- 프리셋: 구축 원룸 석고보드(등가 260 kg/m³ · 보정 −7 dB · 6–20 cm · 기본 10) / 신축 오피스텔 ALC(600 · −1.5 · 8–20 · 12) / 아파트 RC(2300 · 0 · 12–30 · 20).
- 소음원 스펙트럼 7종: music · motor · grind · air · fan · rumble · quiet.
- 주요 값: AT-LP60X 47.2 → 32.9 → 15.3 dB · Breville Barista Express 48.3 → 33.9 → 16.5 dB · 위닉스 0 미만.
- **통과 조건 계산**(`passRequirement`): 같은 벽에서 두께를 늘려 40 dB 이하가 되는 최소 두께 → 없으면 다른 벽 프리셋에서 통과하는 조건.

## 독립 검수 (OpenAI Codex CLI)

- **1차(오전, 기본 모델, 15개 지적)** — 온수매트·공동 순위·마이크 정성 표현·두께 기본값·“상위 50개 항목”·5분 등가 환산·질문 페이지 25개·5탭 표시 등을 반영.
- **2차(v3, `codex exec --sandbox read-only -m gpt-6.3-astra`, 6명 AI 심사위원 시뮬레이션, 2026-12-28 14:20)** — 결과 전문은 로컬 작업 로그(`work/tmp/codex-review-v3.log`)에 보관. **총 65.0 / 80** (전 항목을 9 이상으로 만들라는 요청에는 미달 — 남은 감점 이유를 그대로 적습니다):
  - 심사위원별: Claude Haiku 5.5 66.0 · GPT-6 Luna 65.0 · Gemini Decision 2 67.0 · TypeSafe JEV 1.16 62.0 · Nace.AI Drex Max v2 64.0 · Liquid AI d1.3 Ultra 66.0.
  - 항목: 독창성 9.0 · 데이터의 새 쓰임 8.0 · 사용자와 문제 8.5 · 핵심 기능 7.5 · 디자인과 만듦새 8.0 · 검색 노출 8.5 · GenRank.com 연결 7.0 · 안정성 8.5.
  - **검수 직후 반영한 것**(위 점수는 반영 전 코드 기준): ① 대안 관련성 — 다른 카테고리 추천 제거, 같은 카테고리 통과 0개면 최근접 같은 용도 + 필요 조건(두께/벽) 표시, 다른 카테고리는 참고로 분리 ② 주간 테스트 분리(`it.runIf(IS_W52)`) ③ 상태 문구를 “저장 데이터 정상/확인 실패”로 구분하고 “GenRank API 실시간 상태 아님” 명시 ④ 5분 등가 환산 행을 `/compare` 비교표에 추가 ⑤ 0개일 때 CTA 문구 교체 ⑥ 카테고리·제품·목록·방법 페이지 메타데이터의 회차를 스냅샷 meta에서 계산 ⑦ “수집 상위 질문 25개 중 키워드 0개”, “공동 1위 포함”으로 표현 한정 ⑧ “0 dB(A) 미만”의 기준 차이를 “40 dB 이상 낮음”으로 표기 ⑨ 다음 행동 영역의 왼쪽 황색 띠 제거·링크 대비/터치 영역 상향 ⑩ 자동 수집→PR→검토 후 병합으로 반영 절차 표기.
  - **남은 감점(미해결)**: 실기기·실제 벽에서 마이크 진단 정확도 검증 자료 없음 · 브랜드 독립 URL 없음 · 시연 영상이 v3 이전 화면 · 실제 GenRank API 장애를 실시간으로 감지하지는 않음(스냅샷 상태만) · 추정 27개 비중 · v3 반영 후 재채점은 하지 않음.

## 폭별 측정표 (Playwright 실측, 2026-12-28)

`docs/verification-local.json`의 `measurements.widths` — 홈 `/` 첫 화면 `.gate` 높이 비율(뷰포트 높이 대비, 1.00 = 스크롤 없는 한 장)과 가로 넘침(px):

| 폭 (px) | 홈 `.gate` 높이 비율 | 홈 넘침 | `/meter` 넘침 | `/items` 넘침 | 카테고리 넘침 | 제품 넘침 | 주요 조작 대상 최소 높이 | 본문 최소 글자 | 입력 최소 글자 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 320 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 360 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 390 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 768 | 1.003 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 1024 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |
| 1280 | 1.004 | 0 | 0 | 0 | 0 | 0 | 44 | 10.0 | 13.3 |

- **390×844 홈 `/` 첫 화면**: `.gate` 792 px(상단 바 52 + 792 = **847 / 844 = 100.4%**) · 두드림 패드 **467 px** · 푸터 837. 스크롤 아래 `.home-mag` 매거진 시트(문서 전체 5,742 px).
- **1280×720 홈 `/` 첫 화면**: `.gate` 668 px(상단 바 52 → **720 / 720 = 100.0%**) · 패드 **402 px**.
- 320·360·390 모두 홈 가로 넘침 **0 px**, `/compare`·`/meter`도 320·390·1280에서 넘침 0 px(비교표만 `.cmp-wrap` 안에서 가로 스크롤).
- 새 조작 대상(`next-primary` 46 px · `shop-link`/`tray-btn` 40 px · `cmp-chip` 36 px)을 두었고, 판정 카드·벽 바꾸기·닫기 등 주요 동작은 44 px 이상입니다.

## 검증 결과 (2026-12-28 v3)

- **단위 테스트**: Vitest **54/54** (`tests/acoustics.test.ts` 9 · `tests/data.test.ts` 15 · `tests/review.test.ts` 18 · `tests/v3.test.ts` 12). v3 추가: 대안은 같은 카테고리 통과만·다른 카테고리 참고 분리 · 통과 0개면 최근접+필요 조건 · 커피머신 대안 6개 AI 순위순 · 통과 조건 계산 · RC 20 cm · 검색 URL · `compareHref` · 질문 0/25 · AI 표면 분할(6/8/6/5/6) · 민감도(21→18) · 비교함 3개 제한.
- **타입·린트·빌드**: `tsc --noEmit` 0 · `eslint .` 0 errors · `next build` 성공(**93 정적 페이지 생성**: `/item/[slug]` 50 · `/category/[id]` 5 · `/question/[slug]` 25 · `/items` · `/method` · `/api/health` · `/robots.txt` · `/sitemap.xml` · `/` · `/meter` · `/compare` · `/api/og`).
- **Playwright 검증**: 기존 회귀 **200/200**(`docs/verification-local.json` · `docs/verification-prod.json`) + v3 **117/117**(`docs/verification-v3-local.json` · `docs/verification-v3-prod.json`) = 로컬 **317/317** · 프로덕션 **317/317**, 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · 가로 넘침 0.
  - v3가 확인하는 것: 홈 첫 화면 100.4% 유지 + 매거진 시트(21/50·1/5곳·0/25·6가지·카테고리 5·질문 5·FAQ 5·AI 표면 6) · `/meter` 다음 행동(스피커: 최근접 2 + 필요 조건 + 다른 카테고리 참고 / 커피머신: 같은 카테고리 대안 3개·CTA 6개, 네이버·다나와 링크, GenRank 제품·카테고리 링크) · 비교함 담기(localStorage)·비교함 줄 · `/compare` 3열 비교표·5분 등가 행·캡션 주간 표기·벽 조건 전환(RC 20 cm → 대안 9개·0 dB 미만)·대안을 지금 선택으로 승격·비교함 2개 나란히 비교(26.5 통과 vs 48.3 초과)·다른 카테고리 참고 분리 · 빈 결과(0/10) + 벽 바꾸기 시트 · 저장 데이터 상태 정상/느림/확인 실패 + 다시 확인 복구 · 판정 카드 · 데스크톱 다음 행동 행 높이 100 px 이하 · `/method` 새 분석 3종·PR 검토 문구 · 320/390/1280 넘침 0 · SSR 8개 라우트(본문 글자 수·GenRank 링크·고유 title·description·canonical·OG·Twitter·JSON-LD).
- **SSR(JS 꺼짐) 본문 글자 수 · GenRank 원문 링크** (`docs/verification-v3-prod.json` `notes.ssr`, 로컬 동일):

| 라우트 | 본문 글자 수 | GenRank 원문 링크(`/ko-kr/e|c|q/`) | title | description | canonical | OG | Twitter | JSON-LD |
| --- | ---: | ---: | --- | --- | --- | --- | --- | ---: |
| `/` | 6,128 | 50 | 고유 | 285자 | `/` | ✓ 이미지 포함 | ✓ | 2(WebSite·SoftwareApplication·ItemList·FAQPage) |
| `/meter` | 2,160 | 17 | 고유 | 140자 | `/meter` | ✓ | ✓ | 2 |
| `/compare?c=coffee&i=1&w=gypsum&t=10` | 4,862 | 60 | 고유 | 136자 | `/compare` | ✓ | ✓ | 2 |
| `/items` | 6,532 | 140 | 고유 | 188자 | `/items` | ✓ | ✓ | 2 |
| `/method` | 16,182 | 22 | 고유 | 177자 | `/method` | ✓ | ✓ | 2 |
| `/item/coffee--breville-barista-express` | 2,617 | 17 | 고유 | 186자 | `/item/…` | ✓ | ✓ | 2 |
| `/category/coffee` | 2,064 | 32 | 고유 | 161자 | `/category/coffee` | ✓ | ✓ | 2 |
| `/question/home-coffee-machines-best-fully-automatic` | 1,889 | 34 | 고유 | 176자 | `/question/…` | ✓ | ✓ | 2 |

- `sitemap.xml` **85 URL**(홈·`/meter`·`/compare`·`/items`·`/method`·카테고리 5·질문 25·제품 50) · `robots.txt` · `/api/health` · `/api/og` 4종 200 · 옛 `/?c=…` → 307 `/meter?…`.
- **가상 마이크 두드림 파이프라인**(기존 회귀): Chrome headless 가상 입력(합성 두드림 WAV 2회)으로 클릭 → “듣는 중 0/2” → “속이 빈 경량벽(석고보드 계열) · 높음 · 추정”(공진 157 Hz·잔향 267 ms·저역 99%) → `이 벽으로 계측기 열기 →` → `/meter?…&w=gypsum&t=10`(47.2 dB) + 저장. **가상 입력이며 실제 폰 마이크·실제 벽은 미검증.**
- 안전: 저장소 추적 파일·화면에 `GENRANK_API_KEY` 값 없음(`grk_`/`vcp_`/`ghp_` 패턴 0건). API 키는 `scripts/fetch-genrank.mjs`(GitHub Actions secret)에서만 환경변수로 읽습니다.

## 한계 (정직하게)

1. **현장 측정이 아닙니다.** 질량법칙 근사라 실제 벽의 공진·일치효과·틈새·배관·창문을 반영하지 않습니다.
2. **단일 소음원 가정** — 한 제품이 같은 모드로 계속 울린다고 놓은 값. 커피머신은 실제로 8~30초 단편 소음입니다.
3. **dB(A) 근사** — 저음 웅웅거림은 A보정에서 깎이지만 실제로는 더 거슬릴 수 있어 밴드별 막대를 함께 보여 줍니다.
4. **법정 기준과 측정 조건이 다릅니다** — 기준은 5분 등가소음도(내 방), 이 앱은 제품 1대의 단순화된 기여도. 원룸·오피스텔은 법 적용 밖일 수 있어 비교 기준선으로만 씁니다.
5. **폰 마이크 두드림 진단은 실험적 추정** — 실기기 보정 중이며 정확한 계측기가 아닙니다. 결과는 사용자가 바꿀 수 있는 추천 프리셋으로 다룹니다.
6. **소리 재생은 합성음** — 실제 녹음이 아닙니다.
7. **브랜드·라인 항목**은 대표 모델 기준 추정이며 숫자 옆에 명시했습니다. **추정 27개**는 제조사 dB 미공개라서 남아 있습니다(오차 민감도 −3 dB → 18/50 유지).
8. **커피머신 등 짧게 작동하는 소음**은 5분 등가 환산값을 `/meter`·`/compare`에 함께 표시하지만, 화면의 기본 판정은 작동 중 최대 소음 기준의 **보수적 비교**입니다. 비교표에서 5분 환산 통과/초과를 나란히 확인하세요.
9. **온수매트 2개**는 실측 dB가 없어 25 dB 가정, 벽 통과 후 0 미만. **마이크 진단 가능성**은 정성 표현이며, “수집 상위 질문 25개 중 소음 키워드 0개”는 전체 사용자 질문을 대표하지 않습니다.
10. **비교표의 40 dB(A) 통과/초과 폭**은 질량법칙 근사·단일 소음원 기준의 비교값이며 실제 구매 판단은 제조사 스펙·시연·후기를 함께 봐야 합니다(각 행에 공식 스펙·가격 검색 링크를 붙인 이유).
11. **시연 영상**은 2026-12-28 오전 v2(멀티스크린 두드림→계측기→목록) 기준이며, v3의 `/compare`·다음 행동 블록은 영상에 나오지 않습니다(README 모바일 캡처 12장으로 보완).
12. **저장 데이터 상태** 표시는 저장된 스냅샷(`/api/health`)의 상태이며, GenRank.com API 자체의 실시간 장애 감지는 아닙니다(API는 주간 수집 스크립트에서만 호출).
13. **브랜드 단위 독립 URL은 없습니다** — 브랜드 항목은 제품 페이지(`/item/[slug]`)로 열립니다.

## 기술 스택과 구조

Next.js 15.5(App Router) · React 19 · TypeScript · Web Audio API · Canvas 2D · `next/og` · Vitest · Playwright.

```text
app/
  layout.tsx · page.tsx (홈 `/` 첫 화면 두드림 + 스크롤 아래 매거진 시트, 옛 ?c·i·w·t는 /meter로 307) · globals.css
  meter/page.tsx (`/meter` 계측기) · compare/page.tsx (`/compare` 지금 선택 vs 대안 · 비교함) · items/page.tsx (`/items`)
  item/[slug]/page.tsx (50 SSG) · category/[id]/page.tsx (5 SSG) · question/[slug]/page.tsx (25 SSG) · method/page.tsx
  api/og/route.tsx · api/health/route.ts · sitemap.ts · robots.ts · not-found.tsx · error.tsx
components/
  KnockGate.tsx (두드림 패드) · MeterApp.tsx (계측기 + 결과 다음 행동) · CompareTray.tsx (비교함 버튼·줄)
  ConnectionStatus.tsx (확인 중/저장 데이터 정상/느림/확인 실패 + 다시 확인) · TopBar.tsx (활성 탭 + 이동 진행선)
  Sheet.tsx · VerdictCard.tsx · ItemMeter.tsx · SpectrumBars.tsx · SiteFoot.tsx (자동 수집·GenRank 카테고리 링크)
lib/
  acoustics.ts · alternatives.ts (같은 용도 통과 대안·최근접·필요 조건·검색 링크·민감도) · insights.ts (발견·표면 분할·질문 0/25·민감도)
  prefs.ts (내 벽 `btw.wall.v1` · 비교함 `btw.compare.v1`) · audio.ts · specs.ts (50개 스펙·EVIDENCE)
  data.ts (parseLabState · meterHref · compareHref · legacyMeterPath · nightOrder) · data/snapshot.json · site.ts · types.ts
scripts/fetch-genrank.mjs (주간 갱신) · .github/workflows/refresh-genrank.yml
tests/ acoustics.test.ts · data.test.ts · review.test.ts · v3.test.ts (54 tests)
docs/screenshots/ (44장) · docs/verification-local.json · docs/verification-v3-local.json · docs/verification-prod.json · docs/verification-v3-prod.json · docs/genrank-submission.md
```

## 로컬 실행

```bash
npm install
# .env.local (값은 커밋하지 않습니다) — 변수 이름만:
#   NEXT_PUBLIC_SITE_URL=https://your-domain.example   (선택: canonical·OG 절대 URL)
#   GENRANK_API_KEY=...                                (주간 갱신 스크립트 전용, 런타임에는 불필요)

npm run dev        # http://localhost:3000
npm test           # vitest 54개
npm run build      # next build (홈·/meter·/compare·/items + 50 item + 5 category + 25 question + method + api)
npm run data:fetch # GenRank API v2 → lib/data/snapshot.json 주간 갱신 (GENRANK_API_KEY 필요)
```

## 주간 자동 갱신

`.github/workflows/refresh-genrank.yml` — `cron: '0 0 * * 1'` = **매주 월요일 09:00 KST**, 저장소 secret `GENRANK_API_KEY` 필요(없으면 안내 후 건너뜀). `scripts/fetch-genrank.mjs`가 5개 카테고리(커피머신 포함)의 `rankings`·`matrix`·`questions`를 받아 `lib/data/snapshot.json`을 다시 쓰고, 구조 계약 테스트(`npm ci && npm test` — 회차 고정 수치는 `it.runIf(IS_W52)`로 건너뜀)를 통과하면 바뀐 게 있을 때 `data/genrank-YYYY-Www` 브랜치 PR을 엽니다. 질문은 텍스트와 슬러그를 함께 저장합니다. 스펙 표에 없는 신제품은 유형별 기본 추정값으로 자동 표시됩니다(PR 검토 대상). 사람이 검토 후 병합하면 Vercel에 배포합니다(Vercel Git 자동 배포는 미연동 — CLI `vercel deploy --prod`).

## 출처와 라이선스

- 랭킹·점수·AI 언급 데이터: **출처: GenRank.com** (GenRank.com Data 이용 약관 제3조 — 출처를 밝히고, 가공 추정치를 GenRank의 공식 결과인 것처럼 제시하지 않음).
- 법령: 국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」.
- 제조사·제3자 스펙 출처: 각 제품 페이지와 `/method`의 “공식 스펙 출처” 목록.
- GenRank 제출 양식용 초안: [`docs/genrank-submission.md`](docs/genrank-submission.md)
- 이 저장소의 코드는 공모전 출품·열람 목적으로 공개합니다.
