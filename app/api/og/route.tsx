import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { WALLS, throughWallDb, verdictOf, type WallId } from '@/lib/acoustics';
import { getCategories, getItemBySlug, nightOrder } from '@/lib/data';
import { SITE_NAME, getSiteUrl } from '@/lib/site';
import type { CategoryView, ItemView } from '@/lib/types';

export const runtime = 'nodejs';

const BG = '#131311';
const INK = '#ede8dd';
const DIM = '#9a9488';
const AMBER = '#e3a63a';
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = resolveState(searchParams);
  const { item, category, wallId, cm, db, nightRank } = state;
  const wall = WALLS[wallId];
  const verdict = verdictOf(db);
  const fonts = await loadFonts();
  const family = fonts.length ? 'Pretendard, sans-serif' : 'sans-serif';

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
              NIGHT WALL VERDICT · GenRank 2026-W52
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
          <div style={{ display: 'flex' }}>출처: GenRank.com · 2026-W52 (2026-12-27 측정) · 질량법칙 근사 추정치</div>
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
