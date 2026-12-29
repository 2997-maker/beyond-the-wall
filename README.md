# 옆집 벽 너머 (Beyond the Wall)

AI가 1위로 추천한 가전을 밤 11시 벽 너머 dB로 재는 야간 벽 계측기. 폰을 벽에 대고 톡, 톡 두드리면 내 벽을 추정하고, GenRank.com 상위 50개를 벽에 통과시켜 야간 기준 40 dB(A)와 비교합니다.

- **배포**: https://beyond-the-wall-eta.vercel.app · **저장소**: https://github.com/2997-maker/beyond-the-wall
- **데이터**: 출처 GenRank.com API v2 · **2026-12-27 측정 · 2026-W52** (국내 지수 `language=ko`, 방법론 7.3)
- **자동 갱신 워크플로**: `.github/workflows/refresh-genrank.yml` — 매주 월요일 09:00 KST (`cron: '0 0 * * 1'`), `scripts/fetch-genrank.mjs` → `lib/data/snapshot.json` → PR → 검토 후 병합

## 로컬 실행

```bash
git clone https://github.com/2997-maker/beyond-the-wall.git && cd beyond-the-wall
npm install
cp .env.example .env.local   # GENRANK_API_KEY=... (주간 수집 스크립트 전용 · 런타임 불필요)
npm run collect              # = npm run data:fetch — GenRank API v2 → lib/data/snapshot.json
npm run dev                  # http://localhost:3000
npm run build && npm start   # 프로덕션 빌드
npm test                     # Vitest 70개
```

## 호출한 GenRank.com API v2 경로 (전부 GET · `Authorization: Bearer $GENRANK_API_KEY`)

| # | 경로 (`https://www.genrank.com/api/v2`) | 파라미터 | 용도 | 저장 파일 |
| --- | --- | --- | --- | --- |
| 1 | `/categories` | `language=ko`, `limit=1000` | 가전 5개 카테고리 key 확인 | `lib/data/snapshot.json` |
| 2 | `/categories/{key}/rankings` | `language=ko`, `limit=10`, 선택 `week=YYYY-MM-DD` | 측정 주 상위 10개·점수·지난주 순위 | `lib/data/snapshot.json` → `categories[].items[]` |
| 3 | `/categories/{key}/matrix` | `language=ko`, `limit=10` | AI 표면 6곳 4주 언급·시도·가중치 | 같은 파일 → `surfaces[]` · `items[].cells[]` |
| 4 | `/categories/{key}/questions` | `language=ko`, `limit=50` | 질문 텍스트·슬러그(상위 5개 저장) | 같은 파일 → `topQuestions[]` |

`{key}` 5개: `products-electronics-speakers` · `products-home-vacuums` · `products-home-coffee-machines` · `products-home-air` · `products-home-appliances-major`. 런타임 페이지는 API를 호출하지 않고 이 스냅샷만 읽습니다.

## 실화면 증빙 — 휴대폰 390×844 · 데스크톱 1280×720 (Playwright, 프로덕션 URL 캡처)

| 1. 모바일 홈 `/` — 콘크리트 두드림 패드 + `샘플 두드림 체험` | 2. 모바일 계측기 `/meter` — 커피머신 AI 1위 | 3. 모바일 3열 비교 `/compare` |
| --- | --- | --- |
| ![모바일 홈](docs/screenshots/v4-mobile-home.png) | ![모바일 계측기](docs/screenshots/v4-mobile-meter.png) | ![3열 비교](docs/screenshots/v4-mobile-compare.png) |

| 4. 모바일 판정 카드 (PNG 저장·공유) | 5. 데스크톱 홈 1280×720 | 6. 빈 결과 (0/10) — `40 dB 이하만 보기` + 탈출 버튼 |
| --- | --- | --- |
| ![판정 카드](docs/screenshots/v4-mobile-card.png) | ![데스크톱 홈](docs/screenshots/v4-desktop-home.png) | ![빈 결과](docs/screenshots/v4-mobile-empty.png) |

| 7. 느린 응답 (1.8초 초과 → 스냅샷으로 계속) | 8. 확인 실패 (`/api/health` 중단 → 다시 확인) | 9. 실측만 보기 빈 상태 (스피커 실측 0/10) |
| --- | --- | --- |
| ![느린 응답](docs/screenshots/v4-mobile-conn-slow.png) | ![확인 실패](docs/screenshots/v4-mobile-conn-error.png) | ![실측만 보기 빈 상태](docs/screenshots/v4-mobile-measured-empty.png) |

| 10. 샘플 두드림 체험 결과 (`샘플 예시` 배지) | 11. 내 벽 · 주간 변화 `/watch` | 12. 주간 변화 비교 (지난주 저장 스냅샷 대비) |
| --- | --- | --- |
| ![샘플 두드림 결과](docs/screenshots/v4-mobile-home-sample.png) | ![내 벽 주간 변화](docs/screenshots/v4-mobile-watch.png) | ![주간 변화 비교](docs/screenshots/v4-mobile-watch-compare.png) |

| 13. 실측 vs 추정 분리 `/items` (데스크톱) | 14. 계측기 `실측만 보기` (커피머신 10/10) | 15. 홈 매거진 시트 (SSR) |
| --- | --- | --- |
| ![실측 vs 추정](docs/screenshots/v4-desktop-items.png) | ![실측만 보기](docs/screenshots/v4-mobile-meter-measured.png) | ![홈 매거진](docs/screenshots/v4-mobile-home-mag.png) |

그 밖의 v4 캡처(총 27장, `docs/screenshots/v4-*.png`): `v4-mobile-home-mag` · `v4-mobile-home-cats` · `v4-mobile-meter-next` · `v4-mobile-meter-coffee-next` · `v4-mobile-compare-table` · `v4-mobile-watch-ics` · `v4-mobile320-home` · `v4-desktop-home-mag` · `v4-desktop-compare` · `v4-desktop-method` · `v4-desktop-watch` · `v4-desktop-meter-next` · **`v4-desktop-brand`**(브랜드 페이지 `/brand/lg`). 이전 v3 캡처(`mobile-*.png` · `desktop-*.png`, 44장)도 그대로 남아 있습니다.

## 디자인 의도와 토큰 (흔한 카드 격자·대시보드가 아닌 ‘콘크리트 벽 + 계측기’)

- **한 화면 = 한 사물**: 홈 `/`은 스크롤 없는 콘크리트 두드림 패드 한 장(390×844에서 `.gate` 792 px, 상단 바 포함 847/844 = **100.4%**), `/meter`는 큰 dB(A) 숫자 하나가 주인공이고 카드 격자·알약 버튼·설명 배너를 두지 않았습니다. 구분은 얇은 1 px 선과 모노 라벨로만 합니다.
- **무드**: 장식용 보라/파란 그라데이션을 쓰지 않고(#131311 콘크리트 다크 바탕 + #e3a63a 호박색 계기등), 두드림 패드는 회색 콘크리트 질감의 여러 겹 `linear-gradient`·`radial-gradient`·노이즈 SVG로 벽 단면을 만듭니다. 벽 단면 그림(`.wallviz`)은 두께(cm)에 따라 두꺼워집니다.
- **색상 토큰** (`app/globals.css` `:root`): `--bg #131311` · `--bg-2 #181714` · `--ink #ede8dd` · `--ink-2 #c9c3b6` · `--dim #9a9488` · `--amber #e3a63a` · `--red #e06a45`(초과) · `--green #9bb58a`(통과) · `--line rgba(237,232,221,.14)`.
- **타입 토큰**: `--sans 'Pretendard Variable'`(본문) · `--cond 'Barlow Condensed'`(큰 dB 숫자·순위) · `--mono 'JetBrains Mono'`(측정 주·라벨·태그). 본문 최소 10 px·입력 13.3 px·주요 조작 대상 44 px 이상.
- **근거 배지**: `제조사 공식`(호박 채움) · `제3자 측정`(실선 테두리) · `추정`(점선 테두리) — `components/MeterApp.tsx` 목록 행(`.prow-basis`)·`app/items/page.tsx` 분리 목록·`app/page.tsx` 카테고리 행.

## 오류 · 빈 결과 · 느림 처리 (코드 경로 → 화면)

| 상태 | 코드 파일 | 화면 | 캡처 |
| --- | --- | --- | --- |
| 빈 결과 — 필터 0개 | `components/MeterApp.tsx` `.plist-empty` (40 dB 이하만 보기 0/10 → `벽 바꾸기` 시트 · `전체 50개 중 통과 대안 보기 →`) | 스피커 · 석고 10 cm | `v4-mobile-empty.png` |
| 빈 결과 — 실측 0개 | `components/MeterApp.tsx` `.plist-empty` (`실측만 보기 0/10` → “전부 추정으로 계산했습니다” + `실측만 보기 끄기`) | 스피커 10개 모두 제조사 dB 미공개 | `v4-mobile-measured-empty.png` |
| 빈 결과 — 실측+통과 두 필터 교집합 0 | `components/MeterApp.tsx` (실측 N개 · 40 dB 이하 M개 중 동시 만족 0개 안내 + `40 dB 이하만 보기 끄기`·`실측만 보기 끄기`) | 두 필터 동시에 켠 경우 | — |
| 빈 결과 — 대안 0개 | `app/compare/page.tsx` `.cmp-empty` + 벽 조건 칩 | `/compare` | — |
| 느린 응답 (1.8초 초과) | `components/ConnectionStatus.tsx` (`slow` 상태 타이머 1800 ms, 5초 타임아웃) | “응답이 느립니다 — 저장된 스냅샷 숫자로 계속 표시 중…” | `v4-mobile-conn-slow.png` |
| 저장(localStorage) 차단 | `components/WeeklyWatch.tsx` `safeLocalStorage()` · `lib/weekly.ts` `saveWatchStore()`가 false → `.watch-blocked` 안내 | “이 브라우저에서는 저장이 막혀 있어 이번 방문에서만 유지됩니다” | — |
| 확인 실패 | `components/ConnectionStatus.tsx` (`error` + `다시 확인` 버튼 → `/api/health` 재요청) | “상태 확인 실패 — 마지막 스냅샷(2026-W52, 2026-12-27 측정) 값으로 표시 중” + `다시 확인` | `v4-mobile-conn-error.png` |
| 내비게이션 지연 | `components/TopBar.tsx` (`is-nav-pending` 호박색 진행선, 8초 안전 해제) | 상단 바 아래 진행선 | — |
| 마이크 거부 · 미지원 · 무응답 | `components/KnockGate.tsx` (`error` 상태 + 프리셋 3종 폴백 + `샘플 두드림 체험`) | 첫 화면 패드 | `v4-mobile-home-sample.png` |
| 소리 재생 실패 | `components/MeterApp.tsx` `audioNotice` | “이 브라우저에서는 소리를 재생할 수 없습니다…” | — |
| 404 · 렌더 오류 | `app/not-found.tsx` · `app/error.tsx` (다시 불러오기) | 이 벽은 여기 없습니다 / 계측기가 잠시 멈췄습니다 | — |

## 한 화면 = 한 역할 (멀티스크린)

| 경로 | 역할 | 첫 화면 주인공 |
| --- | --- | --- |
| `/` | 풀스크린 두드림 진단 — 390×844·1280×720 모두 첫 화면 `.gate` 높이 **약 100.4%** (스크롤 없는 한 장). 마이크 없이 누르는 **`샘플 두드림 체험 →`** 버튼이 프리셋 라벨 줄에 붙어 있다. **스크롤 아래**에 콘크리트 매거진형 하단 시트(실측 발견·추정 분리 통계·카테고리 요약·질문·FAQ·내 벽 주간 변화·출처, SSR 본문) | 거대한 콘크리트 두드림 패드 |
| `/meter` | 야간 벽 너머 dB 계측기 — 큰 dB(A)·벽 단면·두께 슬라이더·소리 듣기 → **결과 직후 ‘결과를 보고 할 일’(같은 용도 대안 비교 CTA · 대안/최근접 후보 · 네이버/다나와 검색 · 비교함 · 판정 카드)** · `40 dB 이하만 보기` · **`실측만 보기`**(제조사 공식·제3자 실측만, 추정 제외) · 상위 10개 | 큰 dB(A) 숫자 + 결과 아래 다음 행동 |
| `/compare` | **지금 선택 vs 이 벽을 통과하는 같은 용도 대안** — 나란히 비교표(dB·40 dB 기준·5분 등가·AI 순위→밤 순위·점수·근거·스펙·검색·GenRank 원문) · 벽 조건 전환 · 통과 제품 목록 · 다른 카테고리 참고 목록 · 내 비교함 | 3열 비교표 |
| `/items` | **실측 확인 23개 vs 추정 27개 분리 목록** · AI 1위→밤 순위 뒤집기 표 · 이번 주 오른 제품 · 5개 카테고리 상위 50개 전체 목록 | 실측 전용 발견 문장 + 분리 목록 |
| `/watch` | **내 벽 · 주간 변화** — 내 벽 저장(`btw.wall.v1`) · 관심 카테고리 체크 · 이번 주 상태 스냅샷(`btw.watch.v1`) · **지난주 저장 스냅샷 대비 초과/통과 변화** · 다음 측정 주 배지 · 주간 리마인드 `.ics` 다운로드 | 이번 주 내 벽 상태 + 주간 변화 |
| `/brand/[id]` (25) | **브랜드별 독립 페이지** — LG전자(9개)·삼성전자(11개)·Breville(4개) 등 GenRank 상위 50개에 오른 제조사 25곳의 항목을 한 화면에 모아 소음원 dB 근거 배지·석고 10 cm 벽 통과 예상 dB·GenRank 원문 링크·제품/계측기 링크 제공 (`lib/brands.ts` slug 접두사 규칙) | 브랜드명 + 항목 수·통과 예상 |
| `/category/[id]` (5) · `/item/[slug]` (50) · `/question/[slug]` (25) · `/method` | 카테고리·제품·질문·계산 방법 페이지 (제품 페이지에서 `브랜드 {이름} 페이지 →` 연결) | — |

- **모달/바텀시트**: 판정 카드(Canvas PNG 저장·공유·링크 복사) · `벽 바꾸기` · `이 숫자를 읽는 법`.
- **옛 공유 링크 호환**: `/?c=…&i=…&w=…&t=…` → 307 `/meter?…`.
- **실화면 캡처 15장을 README 상단에 임베드** (`v4-*.png`, 390×844 모바일 · 1280×720 데스크톱, Playwright 실제 빌드 캡처 — 배포 후 프로덕션 URL로 재촬영).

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

위 **“오류 · 빈 결과 · 느림 처리 (코드 경로 → 화면)”** 표에 코드 파일·문구·캡처를 모았습니다. 요약:

- **빈 결과**: `components/MeterApp.tsx` `.plist-empty`(40 dB 이하 0/10 → `벽 바꾸기`·`전체 50개 중 통과 대안 보기 →`; `실측만 보기` 0/10 → 전부 추정 안내 + `실측만 보기 끄기`) · `app/compare/page.tsx` `.cmp-empty` + 벽 조건 칩.
- **느린 응답 / 확인 실패**: `components/ConnectionStatus.tsx` — `/api/health`(저장 스냅샷 상태, GenRank API 실시간 상태 아님)를 1.8초 넘게 기다리면 `slow`, 실패·5초 타임아웃이면 `error` + `다시 확인`. 숫자는 항상 스냅샷으로 즉시 렌더.
- **내비게이션 지연**: `components/TopBar.tsx` 호박색 진행선(경로 변경·8초 후 해제). 루트 `app/loading.tsx`는 의도적으로 두지 않음(첫 HTML 본문·GenRank 링크 보존).
- **마이크 거부·미지원**: `components/KnockGate.tsx` 폴백 문구 + 프리셋 3종 + `샘플 두드림 체험`. **소리 재생 실패**: `MeterApp.tsx` `audioNotice`. **404/오류**: `app/not-found.tsx` · `app/error.tsx`.

## 첫 화면 — 벽 두드림 진단 (실험적 추정) + 샘플 두드림 체험

1. 제목 한 줄 아래 큰 콘크리트 패드: “폰을 벽에 대고 톡, 톡 — 두 번이면 벽이 나옵니다” · “눌러서 마이크를 켜면 최대 5초 동안 두드림을 듣습니다 · 소리는 기기 밖으로 나가지 않음”.
2. **듣는 중**: 두드림마다 펄스 + `1/2`, `2/2` + 진동. 최대 약 5초, 약한 두드림 경고.
3. **결과**: 추정 벽(속 빈 경량벽 석고보드 / ALC / RC) + 정성 표현(높음/보통/낮음 · 경계면 다시 두드리기) + 공진 Hz·잔향 ms·저역 %·두드림 횟수 → **`이 벽으로 계측기 열기 →`** (`/meter?w=…&t=…`, `localStorage` `btw.wall.v1` 저장).
4. **마이크 없이 바로 체험 — `샘플 두드림 체험 →`** (`components/KnockGate.tsx` `runSample`): 같은 듣기 카운트(`1/2`→`2/2`)·펄스·분석·결과 화면을 거치되, 결과 배지가 **`샘플 예시`**이고 “체험용 샘플입니다 — 실제 마이크 진단이 아니라 … 예시(석고보드 계열)입니다” 문장을 함께 띄웁니다. 마이크를 읽지 않고 바로 결과를 맛본 뒤 `이 벽으로 계측기 열기 →`로 이어집니다.
5. **폴백**: 마이크 미지원·권한 거부·미감지 → 프리셋 3종. 마이크 소리는 기기 밖으로 나가지 않습니다.

## 이번 주 데이터에서 나온 발견 (AI 순위 2026-12-27 측정, 구축 원룸 석고보드 10 cm 기준)

> **메인 발견(소음원 dB 확인 기준) — GenRank 상위 50개 중 소음원 dB가 확인된 23개(제조사 공식 8 · 제3자 실측 15)를 석고보드 10 cm 벽에 통과시켜 보면 6개가 야간 40 dB(A)를 넘을 것으로 예상**
>
> 제조사 공식 8개(예상 초과 0) · 제3자 실측 15개(예상 초과 6) — 청소기 3/5 · 커피머신 3/10 · 공기청정·냉난방 0/3 · 대형 가전 0/5. 예상 초과 6개는 Dyson 40.5 · LG전자 41.0 · LG전자 코드제로 A5 41.0 · 드롱기 데디카 41.3 · Breville Barista Express 48.3 · Breville Barista Express Impress 54.3 dB(A). **스피커는 10개 모두 제조사 dB가 공개되지 않아 소음원 dB 확인 0개**라 판정하지 않고, 추정 배지로만 표시합니다. 벽 통과 dB는 질량법칙 근사 **예상치**이며 현장 측정이 아닙니다.
>
> <sub>`lib/insights.ts` `getMeasuredDiscovery()` — `lib/data/snapshot.json`(GenRank.com API v2 응답 스냅샷)과 `lib/specs.ts`에서 계산, 홈 매거진·`/items`·`/watch`·`/method`·FAQ·OG 카드에 표시</sub>

> **추정 포함 참고 수치(추정 기반) — 상위 50개 중 21개가 넘을 것으로 예상** (추정 27개 중 예상 초과 15개 포함). 추정은 제조사 dB가 없어 유형·출력 기준으로 가정한 값이며, 소음원 dB 확인 수치(6/23)와 항상 분리해 표시합니다. 추정 27개에 일괄 −3 dB를 적용해도 21 → 18개로 여전히 기준 초과입니다.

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

모든 API 요청은 `GET https://www.genrank.com/api/v2/…`(+ `GENRANK_API_BASE`로 변경 가능), `Authorization: Bearer $GENRANK_API_KEY`, `Accept: application/json`, `language=ko`. 키는 **`scripts/fetch-genrank.mjs`에서만** 환경변수로 읽으며 런타임 페이지 렌더는 API를 호출하지 않습니다(스냅샷 읽기). 응답은 `lib/data/snapshot.json` 한 파일에만 저장합니다.

| # | 엔드포인트 URL (`GET`) | 파라미터 | 용도 | 저장 · 폴백 | 자동 갱신 |
| --- | --- | --- | --- | --- | --- |
| 1 | `https://www.genrank.com/api/v2/categories` | `language=ko`, `limit=1000` | 전체 카테고리 목록에서 가전 5개 key 확인 | `lib/data/snapshot.json`(런타임 호출 없음) · 실패 시 기존 스냅샷 유지 | 매주 월 09:00 KST `.github/workflows/refresh-genrank.yml` |
| 2 | `https://www.genrank.com/api/v2/categories/{key}/rankings` | `language=ko`, `limit=10`, 선택 `week=YYYY-MM-DD` | 최신(또는 지정) 측정 주 상위 10개·점수·지난주 순위 | 같은 파일 `categories[].items[]` · 새 주 응답이 비면 이전 스냅샷 유지 | 〃 → PR → 검토 후 병합 |
| 3 | `https://www.genrank.com/api/v2/categories/{key}/matrix` | `language=ko`, `limit=10` | AI 표면 6곳별 4주 합산 언급/시도·가중치 | 같은 파일 `surfaces[]` · `items[].cells[]` | 〃 |
| 4 | `https://www.genrank.com/api/v2/categories/{key}/questions` | `language=ko`, `limit=50` | 질문 텍스트 + 슬러그(상위 5개 저장) | 같은 파일 `topQuestions[]` | 〃 |
| (링크) | `https://www.genrank.com/ko-kr/e/{entitySlug}` · `/ko-kr/c/{key}` · `/ko-kr/q/{questionSlug}` | — | 공개 원문 페이지로 가는 `<a>` 링크(API 아님) | 정적 `<a>` · 새 창 | 스냅샷 바뀌면 자동 반영 |

- AI 표면 6곳(가중치): GPT-6 Luna 25% · Naver AI Briefing 23% · Claude Haiku 5.5 19% · Gemini 3.5 Flash-Lite 16% · Google AI Overviews 9% · Naver AI Tab 8%.
- `lib/data/snapshot.json`은 API 응답을 그대로 옮긴 스냅샷이며, **API 장애·지연·쿼터 소진 시에도 사이트는 이 스냅샷으로 그대로 동작**합니다. 화면 하단 `ConnectionStatus`가 `/api/health`(스냅샷 상태, `no-store`)로 정상/느림/확인 실패를 알립니다. `/api/health` 응답에는 `week·weekStart·generatedAt·fetchedAt·schedule·note`가 들어 있습니다.
- **회차 표기**: GenRank.com 웹은 같은 2026-12-27 회차를 “2026-53” 주차로 표기합니다. 이 앱의 라벨 `2026-W52`는 ISO 주 번호 기준이며 같은 회차입니다(화면에는 항상 날짜 `2026-12-27 측정`을 함께 표기). 페이지 메타데이터·구조화 데이터의 회차는 스냅샷 meta에서 계산해, 주간 갱신 시 자동으로 바뀝니다.
- **주간 테스트 분리**: 이 회차(2026-W52) 스냅샷의 수치를 고정한 테스트는 `it.runIf(IS_W52)`로 묶어, 다음 주 스냅샷 PR에서 자동으로 건너뜁니다. 구조·계산 규칙 계약 테스트(50개, 5카테고리, 대안 정렬, 민감도 계산, 질문 분석 형태 등)만 매주 계속 돕니다.

### 카테고리 교체 — '드라이기와 고데기' → '커피머신' (2026-12-28)

사용자 검수 피드백 “고데기는 원래 소음이 없잖아…” → `products-beauty-hair-tools`를 `products-home-coffee-machines`로 교체(이유: 상위 10개 전부 실제 제품·실제 소음원, 9개 제3자 실측, AI 순위와 밤 순위가 크게 어긋남). 옛 `/category/hair`·`/item/hair--…`는 404.

### GenRank.com 연결 — 모든 화면의 모든 데이터 옆에 원문 링크 + 측정 주

- 카테고리 → `/ko-kr/c/{key}`, 제품 → `/ko-kr/e/{entityId}`, 질문 → `/ko-kr/q/{slug}`. 데이터가 나오는 행마다 `↗` 원문 링크와 `AI 순위 2026-12-27 측정 · 2026-W52` 표기를 붙입니다(목록 행·비교표 캡션·비교표 점수 행·표 foot).
- **첫 HTML(JS 없이)에 보이는 GenRank.com 원문 링크 수** (`docs/verification-v4-local.json` `notes.ssr`): 홈 `/` **78**(제품·카테고리·AI 표면 최다 언급 옆 원문 링크 포함) · `/meter` **17** · `/compare` **60** · `/items` **240**(실측 23 + 추정 27 분리 목록 포함) · `/watch` **27** · `/method` **22** · 제품 **17** · 카테고리 **32** · 질문 **34** · 브랜드 **24**. 숨김(`sr-only`) 텍스트 없이 모두 화면에 보이는 링크입니다.
- **모든 핵심 숫자는 `/data` 스냅샷에서 생성**: `lib/data/snapshot.json`(GenRank.com API v2 응답 스냅샷)과 `lib/specs.ts`를 `lib/data.ts`·`lib/insights.ts`·`lib/alternatives.ts`가 읽어 계산합니다. 화면·OG 카드·메타데이터의 측정 주·회차도 스냅샷 meta에서 계산하며, 111개 라우트의 OG 이미지(`/api/og?…`)는 그 페이지의 제품·카테고리·질문·브랜드를 스냅샷에서 다시 그립니다. 소음원 dB는 제조사·제3자 자료(`lib/specs.ts`), 벽 통과 값은 질량법칙 근사 예상치입니다.
- **주간 자동 수집 일정**을 홈 푸터(`매주 월요일 09:00 자동 갱신`), 공통 푸터(`GitHub Actions가 매주 월요일 09:00 (KST)에 … 갱신 … PR 생성 → 검토 후 병합·반영`), `/method` 7장, README에 표시합니다.
- 공통 푸터(`SiteFoot`)에 GenRank.com 카테고리 원문 링크 5개를 항상 노출합니다.

## 소음원 dB — 공식·제3자·추정의 구분 (50개)

**제조사 공식 8 · 제3자 측정 15 · 추정 27.** 이 중 소음원 dB가 확인된 **23개**(제조사 공식 8·제3자 실측 15)를 석고보드 10 cm 벽에 통과시켜 보면 야간 40 dB(A) 초과 예상은 **6개**이고, 추정 27개는 별도 배지(`basis--estimate`, 점선)와 `/items` 분리 목록·`/meter` `실측만 보기` 필터로 명확히 분리합니다. “실측”은 소음원 dB에 대한 표현이며 벽 통과 값은 질량법칙 근사 예상치입니다. 각 숫자 옆에 한 줄 근거(`lib/specs.ts`의 `EVIDENCE`)를 붙이고, 제품 페이지·`/method` 표에 상세를 적습니다.

| 배지 | 뜻 | 예 |
| --- | --- | --- |
| `제조사 공식 dB` | 제조사가 공개한 모드별 소음 | 로보락 표준 64 dB · 삼성 스팀 울트라 저소음 63 dB · 위닉스 수면모드 25 dB · 경동나비엔 39.4 dB · 파세코 41 dB · LG 트롬 건조기 조용조용 56.6 dB · Speed Queen 교반 43 dB · **삼성 비스포크 AI 콤보 표준 코스 51.7 dB** |
| `제3자 측정` | 제3자 시험·벤치마크 | 다나와 무선청소기 9종(코드제로 A5 68.9 · 다이슨 68.4 dB) · 한국소비자원 의류관리기 48 dB 이하 · 커피머신 9종 실측(TechRadar·Les Numériques·ZPS 등) |
| `추정` | 제조사 dB 미공개 → 유형·출력 기준 가정 | 턴테이블 연결 스피커 72 dB · 포터블 스피커 78 dB · 사운드바 82 dB · 무선청소기 대표 69 dB · 식기세척기 36~38 dB · 공기청정 표준 풍량 38 dB |

**추정 → 실측 전환 (2026-12-28 v3)** — 제조사 공식·제3자 dB를 웹으로 재조사(공기청정·에어컨·식기세척기·세탁건조기·침구청소기·무선청소기 12종 이상 확인):

- **전환 1건**: `삼성 AI 세탁기 + 건조기 세트 (Bespoke AI 콤보)` 55 dB 추정 → **51.7 dB 제조사 공식**(표준 코스, AI 진동소음 저감 시스템 — 삼성전자 브리핑 보도). 벽 통과 35.0 → 31.7 dB, 밤 순위 7위(공동) → 8위. (공식 7→8 · 추정 28→27)
- **확인했지만 전환하지 않은 것(정직하게 추정 유지)**: LG 퓨리케어 AS305DWWA · LG 휘센 · 삼성 AR06D1150HZ · 삼성 비스포크 식기세척기 DW80F71Y1UEW · LG 디오스 DUE4BGL1E · LG 워시콤보 · 파나소닉 MC-DC10W · 한경희 HEVS-D100 · 삼성 무선청소기 — 제조사·판매 페이지에 소음 dB 비공개(삼성 식기세척기는 “전 모델 소음 dB 미공개, 야간 저소음 코스만 표기” 확인). 대신 **오차 민감도(−3 dB → 21개 중 18개 유지)**와 근거 배지로 정직하게 드러냅니다.
- **실측(소음원 dB 확인) 비율을 더 높이려는 재검증 (2026-12-29 v4)**: 남은 추정 27개 중 제품이 특정되는 9개 — LG 퓨리케어 AS305DWWA · LG 휘센 벽걸이 · 삼성 AR06D1150HZ · 삼성 비스포크 식기세척기 DW80F71Y1UEW · LG 디오스 DUE4BGL1E · LG 트롬 워시콤보 FH24WN · 파나소닉 MC-DC10W · 한경희 HEVS-D100 · 삼성 비스포크 AI 제트 VS90F40CRG — 를 공식 페이지·다나와·판매처 스펙에서 다시 확인했으나 모드별 소음 dB가 없거나(CA 인증 ‘55 dB(A) 이하’ 같은 인증 조건만 있음) 모델이 달라 숫자를 옮길 수 없어 **추정으로 유지**했습니다. 검증되지 않은 숫자는 넣지 않았습니다.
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
- **v4 1차(2026-12-29 10:05, `codex exec --sandbox read-only -m gpt-6.3-astra`, 6명 AI 심사위원 시뮬레이션)** — **71.5/80** (전 항목: 독창성 9.5 · 데이터 8.4 · 사용자 9.0 · 핵심 기능 9.0 · 디자인 9.0 · 검색 노출 8.6 · GenRank 연결 8.5 · 안정성 9.5). 5개 보완 판정: README **통과(0/3→3/3)**, OG 전수·워크플로 **통과**, 실측 23/6 **조건부 통과**(“실측”이 벽 통과 측정처럼 읽힘), 디자인·오류 증빙 **대체로 통과**, 샘플·주간 재방문 **조건부 통과**. 지적 12건: ①“실측” 범위 모호 ②2주 전 스냅샷도 ‘지난주’ 표기 ③저장 실패 후 저장 성공 안내 ④자동 갱신 시각=배포 시각 혼동 ⑤두 필터 교집합 설명 부정확 ⑥개인화 결과 옆 원문 링크 부족 ⑦공동 1위 혼용 ⑧고정 제품명 문구 ⑨localStorage 직접 접근 ⑩`.ics` 반복 UID ⑪보조 문구 낮은 대비 ⑫OG 이미지 내용 중복 미검사. → **12건 전부 반영**(문구 “소음원 dB 확인 23개 · 벽 통과 예상 초과 6개” 통일, `isPreviousWeek`·‘마지막 저장 주’ 표기, `saveWatchStore` boolean+`.watch-blocked`+`safeLocalStorage()`, “수집 예약 → PR 검토 후 병합·반영” 통일, 교집합 행 수·전용 빈 상태, `/watch` 카테고리 행 GenRank 원문+측정일·홈 AI 표면 원문 링크, “공동 1위 포함 6종”·동적 제품명, 안정 UID `.ics`, `--dim #9a9488` 상향, OG SHA-256 바이트 고유성) + **브랜드 25개 독립 페이지 `/brand/[id]` 신설**.
- **v4 2차 재채점(2026-12-29 10:40, 같은 모델, 수정본 대상)** — **74.4/80** (1차 대비 +2.9, Top 15 컷 73.0 상회 · 6인 평균 74.4 · 최고 75.6 · 최저 72.8 · 73점 이상 5/6명). 항목: 독창성 9.5 · 데이터 8.8 · 사용자 9.3 · 핵심 기능 9.3 · 디자인 9.0 · 검색 노출 9.7 · GenRank 연결 9.4 · 안정성 9.4. 새로 지적 4건 中 3건 즉시 반영: 저장 차단 브라우저에서 “저장해 두었습니다” 문구 → “저장이 막혀 이번 방문에서만 유지됩니다” 분기 · 브랜드 ‘가장 조용한 항목’은 소음원 dB 확인 항목만(추정만 있으면 표시 안 함) · 제출 초안 머리말 “스냅샷 실측값” 표현 정정. 남은 한계: 실제 폰·벽체별 검증, 추정 27개 비중, 실제 연속 주간 운영 증빙, 브랜드 규칙에 없는 신규 브랜드. (결과 전문은 로컬 `work/tmp/codex-review-v4.log`·`codex-review-v4b.log`)

## 폭별 측정표 (Playwright 실측, 2026-12-29 v4)

`docs/verification-v4-widths.json` — 홈 `/` 첫 화면 `.gate` 높이 비율(뷰포트 높이 대비, 1.000 = 스크롤 없는 한 장)과 9개 라우트(`/`·`/meter`·`/items`·`/category`·`/item`·`/compare`·`/watch`·`/method`·`/brand/lg`)의 가로 넘침(px):

| 폭 (px) | 홈 `.gate` 높이 비율 | `.gate` 하단(px) | 두드림 패드 높이(px) | 홈 넘침 | `/meter` | `/items` | `/compare` | `/watch` | `/method` | 카테고리·제품 | `/brand/lg` |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 320 | 1.004 | 847 | 412 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 360 | 1.004 | 847 | 428 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 390 | 1.004 | 847 | 454 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 768 | 1.004 | 847 | 536 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1024 | 1.004 | 723 (720 높이) | 410 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1280 | 1.004 | 723 (720 높이) | 402 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- **390×844**: `.gate` 792 px + 상단 바 55 px = **847 / 844 = 100.4%** · 패드 454 px · 스크롤 아래 `.home-mag` 매거진 시트(문서 전체 6,292 px).
- **1280×720**: `.gate` 668 px + 상단 바 55 px = **723 / 720 = 100.4%** · 패드 402 px.
- **비교표만** `.cmp-wrap` 안에서 가로 스크롤(`overflow-x: auto`)되고 페이지 자체는 모든 폭에서 넘침 0 px.
- **조작 대상 높이(390×844 실측)**: `실측만 보기`·`40 dB 이하만 보기`·`판정 카드` 44 px · 대안 비교 CTA 46 px · `내 벽 저장` 44 px · 관심 카테고리 체크 44 px · `.ics` 다운로드 44 px · 벽 프리셋 48 px(`/watch` 82 px) · 샘플 두드림 체험 버튼은 라벨 줄 높이를 지키려고 시각 30 px + `::after` 히트 영역 확장(좌우 −8 px, 상하 −8 px → 터치 46 px).

## 검증 결과 (2026-12-29 v4)

- **단위 테스트**: Vitest **70/70** — `tests/acoustics.test.ts` 9 · `tests/data.test.ts` 15 · `tests/review.test.ts` 18 · `tests/v3.test.ts` 12 · **`tests/v4.test.ts` 16** (실측 23개 중 6개·공식 8(예상 초과 0)·제3자 15(예상 초과 6)·추정 27(예상 초과 15)·포함 21/50 · 주차 라벨 `2026-W52`→다음 주 `2026-W53`(2027-01-03 측정·2027-01-04(월) 09:00 KST) · 주간 스냅샷 생성·기록·이전 주 조회 · 비교(새로 초과/통과·관심 카테고리 범위·다른 벽 거부·**직전 주가 아니면 `isPreviousWeek=false`**) · localStorage 파싱/클램프 · **저장 실패 시 `saveWatchStore`가 false** · `.ics`(DTSTART 20270104T090000 Asia/Seoul·RRULE·**주마다 같은 안정 UID**·URL /watch) · **브랜드 25개에 50개 항목이 빠짐없이 정확히 한 번 묶임** · LG전자 9·삼성전자 11·Breville 4).
- **타입·린트·빌드**: `tsc --noEmit` 0 · `eslint .` 0 errors(0 warning) · `next build` 성공(**119 정적 페이지**: `/item/[slug]` 50 · `/brand/[id]` 25 · `/category/[id]` 5 · `/question/[slug]` 25 · `/items` · `/watch` · `/method` · `/api/health` · `/robots.txt` · `/sitemap.xml` + 동적 `/` · `/meter` · `/compare` · `/api/og`).
- **프로덕션 배포**: 커밋 `e765bcc` → Vercel 프로덕션 https://beyond-the-wall-eta.vercel.app (CLI `vercel deploy --prod`, Ready 60s). 프로덕션에서 핵심 경로 13개 200 · OG 786/786 · Playwright 175/175 재확인 · `v4-*.png` 27장도 프로덕션 URL로 재촬영(카드·OG의 주소가 `beyond-the-wall-eta.vercel.app`).
- **Playwright 전수 검증**: **175/175 통과** — 로컬 `docs/verification-v4-local.json` · 프로덕션 `docs/verification-v4-prod.json`. 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · 가로 넘침 0.
  - 홈: 첫 화면 `.gate` 847/844(100.4%) 유지 · `샘플 두드림 체험 →` 클릭 → `1/2`→`2/2` → `샘플 예시` 배지·석고보드 결과·“체험용 샘플입니다” 문장 → `이 벽으로 계측기 열기 →` → `btw.wall.v1` 저장 + `/meter?w=gypsum&t=10`.
  - 매거진(SSR): 통계 5칸(실측 **6/23**, 추정 포함 **21/50**, AI 1위 1/5, 소음 질문 0/25, AI 표면 최다 언급 6종) · 카테고리 5행·GenRank 링크 · 질문 5 · FAQ 5(수집 예약·검토 후 반영 문구) · AI 표면 6곳 최다 언급 옆 GenRank 원문 링크 + 동적 제품명 · 내 벽 주간 변화 링크(`/watch`, 다음 주 2026-W53).
  - `/meter`: 스피커 `실측만 보기 0/10` → “전부 추정으로 계산했습니다” + `실측만 보기 끄기` → 10행 복귀 · 커피머신 `실측만 보기 10/10` · **두 필터 동시(40 dB 이하 + 실측만) → 교집합 7행 + “실측 + 40 dB 이하 동시 조건 7개만 표시 중”** · `40 dB 이하만 보기 0/10` 빈 상태 + `벽 바꾸기` 시트 · 다음 행동 · 비교함(localStorage) · 판정 카드 · 연결 상태 정상.
  - `/compare`: 3열 비교표 · 5분 등가 행 · 캡션 주간 표기 · 26.5/23.5 · 네이버/다나와/GenRank 링크 · 같은 카테고리 통과 6개 · 다른 카테고리 참고 분리 · RC 20 cm 전환 · 대안을 지금 선택으로 · 비교함 2개 나란히(26.5 통과 vs 48.3 초과).
  - `/watch`: 기본 석고 10 cm·5개 카테고리 → 스냅샷 기록(50개·초과 21·소음원 dB 확인 6/23) · **카테고리별 행마다 GenRank.com 원문 링크 + `2026-12-27 측정` 표기(5행)** · 이전 스냅샷 없음 안내(지어내지 않음) · 커피머신 해제 → 관심 4곳·이번 주 40개 · RC 20 cm 저장 → `btw.wall.v1` rc/20·초과 0 · 되돌리기 · **지난주(2026-W51) 저장 스냅샷 픽스처 비교** → “지난주 2026-W51 → 이번 주 2026-W52”, 초과 22→21(−1), 통과 28→29(+1), 청소기 +1·커피머신 −1·공기청정 −1, 새로 초과 Dyson·새로 통과 LG전자·Breville Bambino Plus · 다른 벽 스냅샷은 “다른 벽” 안내 후 비교 거부 · **2026-W50(2주 전) 스냅샷은 `마지막 저장 주`로 표기(제목·문구 ‘지난주’ 대신)** · `.ics` 다운로드(`beyond-the-wall-weekly-2027-01-03.ics`, `DTSTART;TZID=Asia/Seoul:20270104T090000`, `RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=12`, `UID:beyond-the-wall-weekly-reminder@beyond-the-wall`, `URL:…/watch`, “PR을 검토” 안내).
  - 연결 상태: `/api/health` 중단 → “상태 확인 실패 — 마지막 스냅샷…” + `다시 확인` → 정상 복구 · 2.8초 지연 → “응답이 느립니다…” → 정상 · 320/390/1280 넘침 0 · **`/brand/lg` h1 “LG전자 LG Electronics”·9행·행마다 GenRank 원문 링크 9개** · 제품 페이지 `브랜드 Breville 페이지 →` 링크.
  - `/method`: “소음원 dB 확인 기반 메인 발견”(23개 중 6개 예상·공식 8개(예상 초과 0)·제3자 실측 15개(예상 초과 6)) · 9개 후보 재검증 문단 · AI 표면 분할·소음 질문 0개·민감도 21→18(−3 dB) · 09:00 KST 워크플로 링크.
- **OG 전수 점검** (`scripts/check-og.mjs`, `npm run check:og`): `docs/verification-v4-og-local.json` · `docs/verification-v4-og-prod.json` — sitemap **111개 URL 전부**에서 status 200 · `<title>` 111개 고유 · meta description 111개 고유 · `og:title`/`og:description` 111개 고유 · **`og:image` 111개 고유**(홈 `?page=home`, `/meter` `?page=meter`, `/compare` `?page=compare`, `/items` `?page=items`, `/watch` `?page=watch`, `/method` `?page=method`, 카테고리 `?page=category&c=…`, 제품 `?item=…`, 질문 `?page=question&q=…`, **브랜드 `?page=brand&b=…`**) · **111개 이미지 모두 `200 image/png`이고 SHA-256 내용 해시도 111개 모두 다름(바이트 단위 고유)** · Twitter 카드 · canonical · JSON-LD. **786/786 통과**.
- **SSR(JS 꺼짐) 본문 글자 수 · GenRank 원문 링크** (`docs/verification-v4-local.json` `notes.ssr`, 프로덕션 동일):

| 라우트 | 본문 글자 수 | GenRank 원문 링크(`/ko-kr/e|c|q/`) | title | description | canonical | OG 이미지(고유) | Twitter | JSON-LD |
| --- | ---: | ---: | --- | --- | --- | --- | --- | ---: |
| `/` | 7,363 | 78 | 고유 | 고유 | `/` | `?page=home` | ✓ | 2 |
| `/meter` | 2,240 | 17 | 고유 | 고유 | `/meter` | `?page=meter` | ✓ | 2 |
| `/compare?c=coffee&i=1&w=gypsum&t=10` | 4,848 | 60 | 고유 | 고유 | `/compare` | `?page=compare` | ✓ | 2 |
| `/items` | 10,128 | 240 | 고유 | 고유 | `/items` | `?page=items` | ✓ | 2 |
| `/watch` | 3,855 | 27 | 고유 | 고유 | `/watch` | `?page=watch` | ✓ | 2 |
| `/method` | 17,160 | 22 | 고유 | 고유 | `/method` | `?page=method` | ✓ | 2 |
| `/item/coffee--breville-barista-express` | 2,611 | 17 | 고유 | 고유 | `/item/…` | `?item=…` | ✓ | 2 |
| `/category/coffee` | 2,041 | 32 | 고유 | 고유 | `/category/coffee` | `?page=category&c=coffee` | ✓ | 2 |
| `/question/home-coffee-machines-best-fully-automatic` | 1,883 | 34 | 고유 | 고유 | `/question/…` | `?page=question&q=…` | ✓ | 2 |
| `/brand/lg` | 2,036 | 24 | 고유 | 고유 | `/brand/lg` | `?page=brand&b=lg` | ✓ | 3(CollectionPage·ItemList·Breadcrumb) |

- `sitemap.xml` **111 URL**(홈·`/meter`·`/compare`·`/items`·`/watch`·`/method`·카테고리 5·질문 25·제품 50·**브랜드 25**) · `robots.txt` · `/api/health` · `/api/og`(페이지 카드 8종 + 제품·카테고리 카드) 200 · 옛 `/?c=…` → 307 `/meter?…`.
- **가상 마이크 두드림 파이프라인**(v3 회귀, 2026-12-28): Chrome headless 가상 입력(합성 두드림 WAV 2회)으로 클릭 → “듣는 중 0/2” → “속이 빈 경량벽(석고보드 계열) · 높음 · 추정” → `이 벽으로 계측기 열기 →` → `/meter?…&w=gypsum&t=10`(47.2 dB) + 저장. **가상 입력이며 실제 폰 마이크·실제 벽은 미검증.**
- 안전: 저장소 추적 파일·화면에 `GENRANK_API_KEY` 값 없음(패턴 0건). API 키는 `scripts/fetch-genrank.mjs`(GitHub Actions secret)에서만 환경변수로 읽습니다.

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
11. **시연 영상**은 2026-12-28 오전 v2(멀티스크린 두드림→계측기→목록) 기준이며, v3의 `/compare`·다음 행동과 v4의 실측 우선 발견·샘플 두드림·`/watch` 주간 변화는 영상에 나오지 않습니다(README 상단 v4 실화면 캡처 15장으로 보완 — v4 시연 영상은 미촬영).
12. **저장 데이터 상태** 표시는 저장된 스냅샷(`/api/health`)의 상태이며, GenRank.com API 자체의 실시간 장애 감지는 아닙니다(API는 주간 수집 스크립트에서만 호출).
13. **브랜드 페이지는 slug 접두사 규칙 묶음** — `/brand/[id]` 25개(LG전자 9·삼성전자 11·Breville 4 등)는 `lib/brands.ts`의 접두사 규칙으로 묶은 것이며 GenRank.com의 공식 브랜드 분류가 아닙니다. ‘Samsung Electronics’와 ‘삼성’처럼 GenRank 항목이 나뉜 것도 같은 브랜드 페이지로 모았고, 규칙에 없는 새 제품은 제품 페이지(`/item/[slug]`)만 열립니다.
14. **실측 비율은 23/50** — 스피커 10개는 제조사 dB가 전부 미공개라 실측 0개이고, 2026-12-29 9개 후보를 더 확인했으나 전환 0건이었습니다. 추정 27개(석고 10 cm 초과 15개)는 추정 배지로 남아 있으며 실측 전용 메인 발견(6/23)과 섞어 쓰지 않습니다.
15. **주간 변화 비교는 이 기기에서만** — `localStorage btw.watch.v1`에 저장된 스냅샷과 현재 사이트 스냅샷을 비교합니다. 계정·서버 동기화가 없고, 2026-W52가 첫 저장 주라 지난주 비교는 각 기기에서 다음 측정 주(2026-W53)가 반영된 뒤부터 실제로 쌓입니다(검증의 2026-W51 비교는 로직 확인용 localStorage 픽스처).
16. **샘플 두드림은 체험용 예시** — 고정된 두드림 샘플(공진 145 Hz·잔향 165 ms·저역 51%)로 결과 화면을 보여 주는 것이며 실제 마이크 진단이 아닙니다(`샘플 예시` 배지·안내 문장으로 구분).
17. **실제 폰 마이크·실제 벽 보정 미검증** — 가상 입력으로 파이프라인만 확인했고, 실기기 정확도 자료는 없습니다.
18. **추정을 벽 통과시킨 값은 예상치** — 소음원 dB 확인 23개도 서로 다른 시험 환경(모드·거리)의 자료이고 벽 통과는 질량법칙 근사라, 6/23은 “석고보드 10 cm 벽에서 야간 40 dB(A)를 넘을 것으로 예상되는 항목 수”입니다(현장 측정 아님).

## 기술 스택과 구조

Next.js 15.5(App Router) · React 19 · TypeScript · Web Audio API · Canvas 2D · `next/og` · Vitest · Playwright.

```text
app/
  layout.tsx · page.tsx (홈 `/` 첫 화면 두드림 + 샘플 체험 + 스크롤 아래 매거진·주간 변화 안내, 옛 ?c·i·w·t는 /meter로 307) · globals.css
  meter/page.tsx (`/meter` 계측기) · compare/page.tsx (`/compare` 지금 선택 vs 대안 · 비교함) · items/page.tsx (`/items` 실측/추정 분리)
  watch/page.tsx (`/watch` 내 벽 · 주간 변화, SSR 요약 + WeeklyWatch) · brand/[slug]/page.tsx (`/brand/[id]` 25개 SSG)
  item/[slug]/page.tsx (50 SSG) · category/[id]/page.tsx (5 SSG) · question/[slug]/page.tsx (25 SSG) · method/page.tsx
  api/og/route.tsx (페이지 카드 8종 + 제품·카테고리 카드) · api/health/route.ts · sitemap.ts (111 URL) · robots.ts · not-found.tsx · error.tsx
components/
  KnockGate.tsx (두드림 패드 + `샘플 두드림 체험`) · MeterApp.tsx (계측기 + 다음 행동 + `실측만 보기`·`40 dB 이하만 보기` 교집합 처리) · CompareTray.tsx
  WeeklyWatch.tsx (내 벽 저장 · 관심 카테고리 · 이번 주 스냅샷 · 주간 변화 비교 · .ics · 저장 차단 안내) · ConnectionStatus.tsx · TopBar.tsx
  Sheet.tsx · VerdictCard.tsx · ItemMeter.tsx · SpectrumBars.tsx · SiteFoot.tsx
lib/
  acoustics.ts · alternatives.ts · insights.ts (`getDiscovery` + **`getMeasuredDiscovery`** — 소음원 dB 확인 기준 발견)
  weekly.ts (`btw.watch.v1` 스냅샷·주간 비교(`isPreviousWeek`)·다음 측정 주·`.ics` 생성) · brands.ts (브랜드 25개 규칙·집계)
  prefs.ts (`btw.wall.v1` · `btw.compare.v1`) · audio.ts · specs.ts · data.ts · data/snapshot.json · site.ts · types.ts
scripts/
  fetch-genrank.mjs (주간 갱신, `npm run collect`/`data:fetch`) · check-og.mjs (111개 라우트 OG 전수 점검 + 이미지 내용 SHA-256 고유성, `npm run check:og`) · .github/workflows/refresh-genrank.yml
tests/ acoustics.test.ts · data.test.ts · review.test.ts · v3.test.ts · v4.test.ts (70 tests)
docs/screenshots/ (`v4-*.png` 27장 + 이전 캡처) · docs/verification-v4-local.json · docs/verification-v4-og-local.json · docs/verification-v4-widths.json · docs/verification-v4-prod.json · docs/verification-v4-og-prod.json · docs/genrank-submission.md
```

## 로컬 실행 (요약 — 전체는 맨 위 “로컬 실행” 참고)

```bash
git clone https://github.com/2997-maker/beyond-the-wall.git && cd beyond-the-wall
npm install
cp .env.example .env.local   # GENRANK_API_KEY=... (수집 스크립트 전용) · 선택: NEXT_PUBLIC_SITE_URL
npm run collect              # = npm run data:fetch — GenRank API v2 → lib/data/snapshot.json
npm run dev                  # http://localhost:3000
npm run build && npm start   # next build (119 페이지) → 프로덕션 서버
npm test                     # Vitest 70개
npm run check:og             # 실행 중인 서버의 111개 라우트 OG 전수 점검 (기본 http://127.0.0.1:3100)
```

## 주간 자동 갱신

`.github/workflows/refresh-genrank.yml` — `cron: '0 0 * * 1'` = **매주 월요일 09:00 KST**(00:00 UTC), `workflow_dispatch`로 대상 주(`week`, 일요일 YYYY-MM-DD) 지정 가능, 저장소 secret `GENRANK_API_KEY` 필요(없으면 안내 후 건너뜀). `scripts/fetch-genrank.mjs`가 5개 카테고리의 `rankings`·`matrix`·`questions`를 받아 `lib/data/snapshot.json`을 다시 쓰고, 구조 계약 테스트(`npm ci && npm test` — 회차 고정 수치는 `it.runIf(IS_W52)`로 건너뜀)를 통과하면 바뀐 게 있을 때 `data/genrank-YYYY-Www` 브랜치 PR을 엽니다. 사람이 검토 후 병합하면 이번 주 → 다음 측정 주(**2026-W53 · 2027-01-03 측정**, 자동 수집 **2027-01-04 (월) 09:00 KST**)로 스냅샷 meta가 바뀌고, OG·메타·`/watch` 다음 주 배지·`.ics` 날짜도 스냅샷 meta에서 자동으로 다시 계산됩니다. `/watch`는 그때 기기에 저장된 지난주 스냅샷과 새 스냅샷을 비교해 “지난주 대비 초과/통과 변화”를 보여 줍니다. Vercel Git 자동 배포는 미연동 — CLI `vercel deploy --prod`.

## 출처와 라이선스

- 랭킹·점수·AI 언급 데이터: **출처: GenRank.com** (GenRank.com Data 이용 약관 제3조 — 출처를 밝히고, 가공 추정치를 GenRank의 공식 결과인 것처럼 제시하지 않음).
- 법령: 국가법령정보센터 「공동주택 층간소음의 범위와 기준에 관한 규칙」.
- 제조사·제3자 스펙 출처: 각 제품 페이지와 `/method`의 “공식 스펙 출처” 목록.
- GenRank 제출 양식용 초안: [`docs/genrank-submission.md`](docs/genrank-submission.md)
- 이 저장소의 코드는 공모전 출품·열람 목적으로 공개합니다.
