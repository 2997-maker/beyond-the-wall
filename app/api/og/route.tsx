import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { WALLS, formatDb, throughWallDb, verdictOf, type WallId } from '@/lib/acoustics';
import { getCategories, getItemBySlug, getQuestion, getSnapshot, nightOrder } from '@/lib/data';
import { getMeasuredDiscovery } from '@/lib/insights';
import { getBrand } from '@/lib/brands';
import { SITE_NAME, getSiteUrl } from '@/lib/site';
import { nextWeekInfo } from '@/lib/weekly';
import type { CategoryView, ItemView } from '@/lib/types';

export const runtime = 'nodejs';

const BG = '#141412';
const INK = '#ede8dd';
const DIM = '#9a9488';
const AMBER = '#e6a93c';
const SLAB = '#2c2a27';

type LoadedFont = { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' };
let fontsPromise: Promise<LoadedFont[]> | null = null;

async function loadFonts(): Promise<LoadedFont[]> {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      const dir = path.join(process.cwd(), 'app', 'api', 'og', 'fonts');
      const load = async (file: string) => {
        try {
          const buf = await readFile(path.join(dir, file));
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
        } catch {
          return null;
        }
      };
      const [bold, regular] = await Promise.all([load('Pretendard-Bold.otf'), load('Pretendard-Regular.otf')]);
      const fonts: LoadedFont[] = [];
      if (bold) fonts.push({ name: 'Pretendard', data: bold, weight: 700, style: 'normal' });
      if (regular) fonts.push({ name: 'Pretendard', data: regular, weight: 400, style: 'normal' });
      return fonts;
    })();
  }
  return fontsPromise;
}

function safeHost(): string {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return 'beyond-the-wall-eta.vercel.app';
  }
}

interface Resolved {
  item: ItemView;
  category: CategoryView;
  wallId: WallId;
  cm: number;
  db: number;
  nightRank: number;
}

function resolveState(searchParams: URLSearchParams): Resolved {
  const categories = getCategories();
  const itemParam = searchParams.get('item');
  let item: ItemView | undefined;
  if (itemParam) {
    let decoded = itemParam;
    try {
      decoded = decodeURIComponent(itemParam);
    } catch {
      /* keep raw */
    }
    item = getItemBySlug(decoded) ?? getItemBySlug(itemParam);
  }
  let category: CategoryView | undefined = item ? categories.find((c) => c.id === item!.categoryId) : undefined;
  if (!item) {
    const c = searchParams.get('c');
    category = categories.find((x) => x.id === c) ?? categories[0];
    const rank = Number(searchParams.get('i') ?? '1');
    item = category.items.find((it) => it.rank === (Number.isFinite(rank) ? Math.round(rank) : 1)) ?? category.items[0];
  }
  category = category ?? categories.find((c) => c.id === item!.categoryId)!;

  const wParam = searchParams.get('w');
  const wallId: WallId = wParam === 'alc' || wParam === 'rc' || wParam === 'gypsum' ? wParam : 'gypsum';
  const wall = WALLS[wallId];
  const tParam = Number(searchParams.get('t') ?? '');
  const cm = Number.isFinite(tParam) && searchParams.get('t')
    ? Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(tParam)))
    : wall.defaultCm;

  const db = throughWallDb(item.spec.sourceDb, item.spec.spectrum, wall, cm);
  const order = nightOrder(category, wallId, cm);
  const nightRank = order.find((r) => r.item.slug === item!.slug)?.nightRank ?? item.rank;
  return { item, category, wallId, cm, db, nightRank };
}

interface PageCard {
  kicker: string;
  title: string;
  lines: string[];
  footer: string;
}

/** 라우트별 고유 공유 카드 — /api/og?page=home|meter|compare|items|method|watch|question&q=slug */
function resolvePageCard(page: string, searchParams: URLSearchParams): PageCard | null {
  const meta = getSnapshot().meta;
  const week = `GenRank ${meta.weekLabel} · ${meta.weekStart} 측정`;
  const categories = getCategories();
  const measured = getMeasuredDiscovery(categories);
  const next = nextWeekInfo(meta.weekStart);

  switch (page) {
    case 'home':
      return {
        kicker: `NIGHT WALL METER · ${week}`,
        title: '옆집 벽 너머',
        lines: [
          `소음원 dB 확인 ${measured.measuredTotal}개 중 ${measured.measuredOver}개 — 석고보드 10 cm 벽 통과 시 야간 40 dB(A) 초과 예상`,
          `폰을 벽에 대고 톡, 톡 두드려 내 벽을 추정하고 AI 1위 가전의 밤 11시 dB를 잽니다`,
        ],
        footer: '질량법칙 근사 예상치 · 출처: GenRank.com',
      };
    case 'meter':
      return {
        kicker: `NIGHT WALL METER · ${week}`,
        title: '밤 11시 벽 너머 dB 계측기',
        lines: [
          'AI 1위 가전을 내 벽(석고보드 10 cm · ALC 12 cm · RC 20 cm) 너머로 통과시켜 밤 11시 dB(A)를 잽니다',
          '야간 기준 40 dB(A) 초과 여부 · 벽 두께 슬라이더 · 원본↔벽 통과 소리 · 40 dB 이하 대안 비교',
        ],
        footer: '질량법칙 근사 추정치 · 출처: GenRank.com',
      };
    case 'compare':
      return {
        kicker: `COMPARE · ${week}`,
        title: '지금 선택 vs 40 dB(A) 이하 대안',
        lines: [
          '이 벽을 통과하는 같은 용도의 대안을 나란히 비교 — 야간 dB · 40 dB 통과 폭 · 5분 등가 · AI 순위→밤 순위',
          '소음원 근거(공식·제3자 실측·추정 배지) · 공식 스펙·가격 검색 · GenRank.com 원문',
        ],
        footer: '질량법칙 근사 추정치 · 출처: GenRank.com',
      };
    case 'items':
      return {
        kicker: `ALL ${measured.total} ITEMS · ${week}`,
        title: `소음원 dB 확인 ${measured.measuredTotal}개 · 통과 예상 초과 ${measured.measuredOver}개`,
        lines: [
          `제조사 공식 ${measured.officialTotal}(예상 초과 ${measured.officialOver}) · 제3자 실측 ${measured.thirdpartyTotal}(예상 초과 ${measured.thirdpartyOver}) · 추정 ${measured.estimateTotal}개는 분리`,
          `추정까지 넓혀 참고하면 ${measured.overIncludingEstimates}/${measured.total} 예상 — AI 순위와 밤 순위가 뒤집히는 제품 목록`,
        ],
        footer: '석고보드 10 cm 기준 · 질량법칙 근사 추정치 · 출처: GenRank.com',
      };
    case 'method':
      return {
        kicker: `METHOD · ${week}`,
        title: '계산 방법과 출처',
        lines: [
          '질량법칙 근사 TL(f) = 20·log10(m·f) − 47 + 벽 보정 · 7밴드(63 Hz~4 kHz) · 법정 야간 기준 40 dB(A)',
          '소음원 dB 근거(공식 8 · 제3자 15 · 추정 27) · 오차 민감도 · 질문 분석 · 두드림 진단 원리와 한계',
        ],
        footer: '현장 측정이 아닌 근사 모델 · 출처: GenRank.com',
      };
    case 'watch':
      return {
        kicker: `MY WALL · WEEKLY · ${week}`,
        title: '내 벽 · 주간 변화',
        lines: [
          '내 벽과 관심 카테고리를 저장하면 다음 측정 주 스냅샷이 반영될 때 지난주 대비 초과/통과 변화를 자동으로 표시',
          `이번 주 ${meta.weekLabel} 기준 저장 · 다음 측정 주 ${next.nextWeekLabel} (${next.nextWeekStart} 측정) · 수집 예약 ${next.refreshLabel}`, 
        ],
        footer: '과거 주차를 지어내지 않음 · 저장 스냅샷과 현재 스냅샷 비교 · 출처: GenRank.com',
      };
    case 'category': {
      const cid = searchParams.get('c') ?? '';
      const cat = categories.find((x) => x.id === cid);
      if (!cat) return null;
      const top = cat.items[0];
      const db = throughWallDb(top.spec.sourceDb, top.spec.spectrum, WALLS.gypsum, WALLS.gypsum.defaultCm);
      const row = measured.byCategory.find((r) => r.id === cat.id);
      return {
        kicker: `CATEGORY · GenRank ${meta.weekLabel} · ${cat.shortName}`,
        title: cat.name,
        lines: [
          `AI 1위 ${top.name} — 석고보드 10 cm 벽 통과 ${formatDb(db)} dB(A) (${top.evidence})`,
          `상위 ${cat.items.length}개 · 소음원 dB 확인 ${row?.measured ?? 0}개(예상 초과 ${row?.measuredOver ?? 0}) · 추정 ${row?.estimate ?? 0}개 · 브랜드 ${cat.brands}개`,
        ],
        footer: `${week} · 질량법칙 근사 예상치 · 출처: GenRank.com`,
      };
    }
    case 'question': {
      const raw = searchParams.get('q') ?? '';
      let decoded = raw;
      try {
        decoded = decodeURIComponent(raw);
      } catch {
        /* keep raw */
      }
      const q = getQuestion(decoded) ?? getQuestion(raw);
      if (!q) return null;
      const top = q.category.items[0];
      const db = throughWallDb(top.spec.sourceDb, top.spec.spectrum, WALLS.gypsum, WALLS.gypsum.defaultCm);
      return {
        kicker: `AI QUESTION · GenRank ${meta.weekLabel} · ${q.category.shortName}`,
        title: `“${q.text}”`,
        lines: [
          `${q.category.name} AI 1위 ${top.name} — 석고보드 10 cm 벽 너머 ${formatDb(db)} dB(A)`,
          `카테고리 상위 10개와 밤 11시 벽 너머 dB · 출처: GenRank.com 질문 원문`,
        ],
        footer: `${week} · 질량법칙 근사 추정치 · 출처: GenRank.com`,
      };
    }
    case 'brand': {
      const bid = searchParams.get('b') ?? '';
      const brand = getBrand(bid);
      if (!brand) return null;
      const catNames = brand.categoryIds.map((id) => categories.find((c) => c.id === id)?.shortName.replace(/·.*$/, '') ?? id).join(' · ');
      return {
        kicker: `BRAND · GenRank ${meta.weekLabel} · ${meta.weekStart} 측정`,
        title: `${brand.name}${brand.nameEn ? ` (${brand.nameEn})` : ''}`,
        lines: [
          `GenRank 상위 50개 중 ${brand.items.length}개 항목 — ${catNames}`,
          `소음원 dB 확인 ${brand.measured}개 · 석고보드 10 cm 벽 통과 예상 초과 ${brand.over}/${brand.items.length}`,
        ],
        footer: '질량법칙 근사 예상치 · 출처: GenRank.com',
      };
    }
    default:
      return null;
  }
}

function PageCardImage({ card, family }: { card: PageCard; family: string }) {
  const titleLen = card.title.length;
  const titleSize = titleLen > 46 ? 48 : titleLen > 28 ? 60 : titleLen > 16 ? 76 : 104;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: BG,
        color: INK,
        fontFamily: family,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', height: 14, backgroundColor: AMBER, width: '100%' }} />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '46px 60px 26px 60px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: AMBER, letterSpacing: 1 }}>{card.kicker}</div>
          <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: DIM }}>{SITE_NAME}</div>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: titleSize,
            fontWeight: 700,
            lineHeight: 1.12,
            marginTop: 34,
            letterSpacing: '-0.02em',
            maxWidth: 1080,
          }}
        >
          {card.title}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 26, gap: 12 }}>
          {card.lines.map((line, i) => (
            <div key={i} style={{ display: 'flex', fontSize: 28, color: i === 0 ? INK : DIM, lineHeight: 1.4, maxWidth: 1080 }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flex: 1 }} />
        <div style={{ display: 'flex', fontSize: 22, color: DIM, borderTop: '1px solid rgba(237,232,221,0.18)', paddingTop: 16 }}>
          야간 기준 40 dB(A) · 공동주택 층간소음 규칙 별표 비교 기준선
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          height: 64,
          backgroundColor: SLAB,
          borderTop: '1px solid rgba(255,255,255,0.14)',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 60px',
          fontSize: 20,
          color: DIM,
        }}
      >
        <div style={{ display: 'flex' }}>{card.footer}</div>
        <div style={{ display: 'flex' }}>{safeHost()}</div>
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fonts = await loadFonts();
  const family = fonts.length ? 'Pretendard, sans-serif' : 'sans-serif';
  const meta = getSnapshot().meta;

  // 라우트별 고유 공유 카드 (홈·계측기·비교·목록·방법·내 벽·질문)
  const page = searchParams.get('page');
  // 'brand' 카드는 ?b=, 'category' 카드는 ?c= 를 함께 받으므로 c가 있어도 page 카드로 보낸다 (제품 카드는 ?item= 사용)
  if (page && !searchParams.get('item') && (!searchParams.get('c') || page === 'category')) {
    const card = resolvePageCard(page, searchParams);
    if (card) {
      return new ImageResponse(<PageCardImage card={card} family={family} />, {
        width: 1200,
        height: 630,
        fonts,
        headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
      });
    }
  }

  const state = resolveState(searchParams);
  const { item, category, wallId, cm, db, nightRank } = state;
  const wall = WALLS[wallId];
  const verdict = verdictOf(db);

  const nameSize = item.name.length > 24 ? 44 : item.name.length > 14 ? 54 : 64;
  const flipText =
    nightRank === item.rank
      ? `AI ${item.rank}위 = 밤 11시 벽 너머 ${nightRank}위`
      : `AI ${item.rank}위 → 밤 11시 벽 너머 ${nightRank}위 (10개 중)`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: BG,
          color: INK,
          fontFamily: family,
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', height: 14, backgroundColor: AMBER, width: '100%' }} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            padding: '42px 60px 24px 60px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: AMBER, letterSpacing: 1 }}>
              NIGHT WALL VERDICT · GenRank {meta.weekLabel}
            </div>
            <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: DIM }}>{SITE_NAME}</div>
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: nameSize,
              fontWeight: 700,
              lineHeight: 1.12,
              marginTop: 26,
              letterSpacing: '-0.02em',
              maxWidth: 1080,
            }}
          >
            {item.name}
          </div>
          <div style={{ display: 'flex', fontSize: 26, color: DIM, marginTop: 10 }}>
            {category.name} · {item.spec.kind} · 점수 {item.score.toFixed(1)}
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 18 }}>
            <div style={{ display: 'flex', alignItems: 'baseline' }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 190,
                  fontWeight: 700,
                  lineHeight: 0.95,
                  letterSpacing: '-0.03em',
                  color: verdict.id === 'over' ? AMBER : '#f0d9a8',
                }}
              >
                {db <= 0 ? '0' : db.toFixed(1)}
              </div>
              <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: DIM, marginLeft: 12 }}>
                {db <= 0 ? 'dB(A) 미만' : 'dB(A)'}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontSize: 34,
                  fontWeight: 700,
                  padding: '10px 22px',
                  backgroundColor: verdict.id === 'over' ? AMBER : 'transparent',
                  color: verdict.id === 'over' ? BG : verdict.id === 'edge' ? AMBER : INK,
                  border: verdict.id === 'over' ? 'none' : '3px solid rgba(237,232,221,0.5)',
                }}
              >
                {verdict.label}
              </div>
              <div style={{ display: 'flex', fontSize: 18, color: DIM, marginTop: 8, letterSpacing: 2 }}>{verdict.stamp}</div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(237,232,221,0.18)' }}>
            <div style={{ display: 'flex', color: INK }}>
              {wall.name} · {wall.material} {cm} cm
            </div>
            <div style={{ display: 'flex', color: verdict.id === 'over' ? AMBER : INK }}>{flipText}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 22, color: DIM, marginTop: 12 }}>{item.evidence}</div>
        </div>

        <div
          style={{
            display: 'flex',
            height: 64,
            backgroundColor: SLAB,
            borderTop: '1px solid rgba(255,255,255,0.14)',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 60px',
            fontSize: 20,
            color: DIM,
          }}
        >
          <div style={{ display: 'flex' }}>출처: GenRank.com · {meta.weekLabel} ({meta.weekStart} 측정) · 질량법칙 근사 추정치</div>
          <div style={{ display: 'flex' }}>{safeHost()}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
    },
  );
}
