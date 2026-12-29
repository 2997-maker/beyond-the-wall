import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STATE,
  categoryHref,
  flipCount,
  getAllItems,
  getCategories,
  getCategory,
  getItemBySlug,
  getSnapshot,
  itemHref,
  legacyMeterPath,
  meterHref,
  nightOrder,
  parseLabState,
  throughDbFor,
} from '@/lib/data';
import sitemap from '@/app/sitemap';
import { getBrands } from '@/lib/brands';
import { SPECS, resolveSpec } from '@/lib/specs';
import { WALLS } from '@/lib/acoustics';

/**
 * 계약 테스트 — 주간 자동 갱신으로 랭킹·브랜드 수·특정 순위가 바뀌어도 깨지지 않도록
 * 변동값이 아닌 구조와 불변식을 검증한다. (2026-W52의 실제 값은 docs/verification-prod.json 참고)
 */
describe('data — GenRank 스냅샷 계약', () => {
  it('메타는 GenRank API v2 스냅샷이고 주 라벨·시작일 형식이 맞다', () => {
    const meta = getSnapshot().meta;
    expect(meta.source).toBe('GenRank.com API v2');
    expect(meta.weekStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(meta.weekLabel).toMatch(/^\d{4}-W\d{2}$/);
    expect(meta.weekStart).toBe('2026-12-27');
    expect(meta.weekLabel).toBe('2026-W52');
    expect(meta.methodologyVersion.length).toBeGreaterThan(0);
  });

  it('실제 GenRank 카테고리 5개(key 고정)와 브랜드·질문·표면 6곳이 있다', () => {
    const cats = getCategories();
    expect(cats.map((c) => c.id)).toEqual(['speakers', 'vacuums', 'coffee', 'air', 'major']);
    expect(cats.map((c) => c.key)).toEqual([
      'products-electronics-speakers',
      'products-home-vacuums',
      'products-home-coffee-machines',
      'products-home-air',
      'products-home-appliances-major',
    ]);
    for (const c of cats) {
      expect(c.brands).toBeGreaterThan(50);
      expect(c.questions).toBeGreaterThan(0);
      expect(c.surfaces).toHaveLength(6);
      expect(c.surfaces.reduce((s, x) => s + x.weight, 0)).toBe(100);
      expect(c.topQuestions.length).toBeGreaterThan(0);
      for (const q of c.topQuestions) {
        expect(q.text.length).toBeGreaterThan(3);
        expect(q.slug.length).toBeGreaterThan(3);
      }
      expect(c.scenario.length).toBeGreaterThan(5);
    }
  });

  it('카테고리마다 상위 10개, 순위 1~10, 언급·점수·표면 6곳·스펙이 채워져 있다', () => {
    for (const c of getCategories()) {
      expect(c.items).toHaveLength(10);
      expect(c.items.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      for (const it of c.items) {
        expect(it.score).toBeGreaterThan(0);
        expect(it.mentions).not.toBeNull();
        expect(it.trials).not.toBeNull();
        expect(it.mentions!).toBeLessThanOrEqual(it.trials!);
        expect(it.cells).toHaveLength(6);
        expect(it.spec.sourceDb).toBeGreaterThanOrEqual(20);
        expect(it.spec.sourceDb).toBeLessThanOrEqual(90);
        expect(it.spec.specNote.length).toBeGreaterThan(10);
        expect(['official', 'thirdparty', 'estimate']).toContain(it.spec.basis);
        expect(it.entityId).toMatch(/^[0-9a-f-]{36}$/);
        expect(it.slug).toBe(`${c.id}--${it.entitySlug}`);
      }
    }
  });

  it('전체 50개 제품의 slug는 유일하다', () => {
    const items = getAllItems();
    expect(items).toHaveLength(50);
    expect(new Set(items.map((i) => i.slug)).size).toBe(50);
  });

  it('dB 근거 배지는 세 종류가 모두 있고 합이 50이다 (2026-W52 v3: 공식 8 · 제3자 15 · 추정 27)', () => {
    const counts = { official: 0, thirdparty: 0, estimate: 0 };
    for (const it of getAllItems()) counts[it.spec.basis] += 1;
    expect(counts.official + counts.thirdparty + counts.estimate).toBe(50);
    expect(counts.official).toBeGreaterThanOrEqual(5);
    expect(counts.thirdparty).toBeGreaterThanOrEqual(4);
    expect(counts.estimate).toBeGreaterThanOrEqual(20);
    // 2026-W52 기준값 (스펙 표는 lib/specs.ts에서 사람이 관리하므로 다음 주에도 유지된다)
    expect(counts).toEqual({ official: 8, thirdparty: 15, estimate: 27 });
  });

  it('제조사 공식·제3자 dB 스펙이 lib/specs.ts에 고정되어 있다', () => {
    expect(SPECS['vacuums--로보락-s10-maxv-ultra']).toMatchObject({ sourceDb: 64, basis: 'official' });
    expect(SPECS['vacuums--삼성-비스포크-ai-스팀-울트라']).toMatchObject({ sourceDb: 63, basis: 'official' });
    expect(SPECS['air--위닉스']).toMatchObject({ sourceDb: 25, basis: 'official' });
    expect(SPECS['air--경동나비엔']).toMatchObject({ sourceDb: 39.4, basis: 'official' });
    expect(SPECS['air--파세코']).toMatchObject({ sourceDb: 41, basis: 'official' });
    expect(SPECS['major--lg전자']).toMatchObject({ sourceDb: 57, basis: 'official' });
    expect(SPECS['major--speed-queen-2']).toMatchObject({ sourceDb: 43, basis: 'official' });
    expect(SPECS['vacuums--lg전자-코드제로-a5']).toMatchObject({ sourceDb: 68.9, basis: 'thirdparty' });
    expect(SPECS['major--lg-스타일러']).toMatchObject({ sourceDb: 48, basis: 'thirdparty' });
    expect(SPECS['speakers--jbl-플립-7']).toMatchObject({ sourceDb: 78, basis: 'estimate' });
    expect(SPECS['coffee--breville-barista-express']).toMatchObject({ sourceDb: 80, basis: 'thirdparty', spectrum: 'grind' });
    expect(SPECS['coffee--breville-bambino-plus-2']).toMatchObject({ sourceDb: 53, basis: 'thirdparty' });
    expect(SPECS['coffee--breville-barista-express-impress-2']).toMatchObject({ sourceDb: 88, basis: 'thirdparty' });
  });

  it('스펙 표에 없는 신제품은 유형별 기본 추정값으로 폴백한다', () => {
    const fallback = resolveSpec('speakers', 'speakers--신제품');
    expect(fallback.basis).toBe('estimate');
    expect(fallback.sourceDb).toBe(78);
    expect(resolveSpec('vacuums', 'vacuums--신제품').spectrum).toBe('motor');
  });

  it('기본 상태는 첫 카테고리(스피커) AI 1위 · 석고보드 기본 두께다', () => {
    const first = getCategory('speakers')!.items[0];
    expect(DEFAULT_STATE).toEqual({
      categoryId: 'speakers',
      itemSlug: first.slug,
      wallId: 'gypsum',
      cm: WALLS.gypsum.defaultCm,
    });
    expect(throughDbFor(first, 'gypsum', 10)).toBeLessThanOrEqual(first.spec.sourceDb);
  });

  it('밤 순위는 dB 오름차순이고 같은 dB는 공동 순위, delta = AI순위 − 밤순위, 변동 수는 0~10이다', () => {
    for (const c of getCategories()) {
      for (const wid of ['gypsum', 'alc', 'rc'] as const) {
        const rows = nightOrder(c, wid);
        expect(rows[0].nightRank).toBe(1);
        for (let i = 0; i < rows.length; i++) {
          if (i > 0) {
            expect(rows[i].db).toBeGreaterThanOrEqual(rows[i - 1].db - 0.001);
            expect(rows[i].nightRank).toBeGreaterThanOrEqual(rows[i - 1].nightRank);
          }
          const r = rows[i];
          // 공동 순위: 나보다 작은 dB의 개수 + 1
          expect(r.nightRank).toBe(1 + rows.filter((o) => o.db < r.db - 1e-9).length);
          expect(r.tied).toBe(rows.filter((o) => Math.abs(o.db - r.db) < 0.05).length > 1);
          expect(r.delta).toBe(r.item.rank - r.nightRank);
        }
        const flips = flipCount(c, wid);
        expect(flips).toBeGreaterThanOrEqual(0);
        expect(flips).toBeLessThanOrEqual(10);
        // 같은 dB 공동 순위는 변동 수에서 제외
        expect(flips).toBe(rows.filter((r) => r.delta !== 0 && !r.tied).length);
      }
    }
  });

  it('알 수 없는 slug·카테고리는 undefined를 돌려준다 (404 처리)', () => {
    expect(getItemBySlug('speakers--없는-제품')).toBeUndefined();
    expect(getCategory('nope')).toBeUndefined();
  });
});

describe('data — URL 상태 파싱', () => {
  it('기본 상태는 DEFAULT_STATE와 같다', () => {
    expect(parseLabState(undefined)).toEqual(DEFAULT_STATE);
    expect(parseLabState({})).toEqual(DEFAULT_STATE);
  });

  it('유효한 쿼리(c, i, w, t)를 읽고 범위를 벗어난 두께는 프리셋 범위로 자른다', () => {
    const cat = getCategory('vacuums')!;
    const rank4 = cat.items.find((it) => it.rank === 4)!;
    expect(parseLabState({ c: 'vacuums', i: '4', w: 'alc', t: '15' })).toEqual({
      categoryId: 'vacuums',
      itemSlug: rank4.slug,
      wallId: 'alc',
      cm: 15,
    });
    const majorTop = getCategory('major')!.items[0];
    expect(parseLabState({ c: 'major', i: '999', w: 'rc', t: '99' })).toEqual({
      categoryId: 'major',
      itemSlug: majorTop.slug,
      wallId: 'rc',
      cm: WALLS.rc.maxCm,
    });
    expect(parseLabState({ c: 'nope', w: 'brick', t: 'abc', i: 'x' })).toEqual(DEFAULT_STATE);
    expect(parseLabState({ c: 'coffee', w: 'gypsum', t: '1' })).toMatchObject({ wallId: 'gypsum', cm: WALLS.gypsum.minCm });
  });

  it('링크 헬퍼는 인코딩된 경로와 쿼리를 만든다', () => {
    expect(itemHref('speakers--jbl-플립-7')).toBe('/item/speakers--jbl-%ED%94%8C%EB%A6%BD-7');
    expect(categoryHref('speakers')).toBe('/category/speakers');
    expect(meterHref({ c: 'air', i: 2, w: 'gypsum', t: 10 })).toBe('/meter?c=air&i=2&w=gypsum&t=10');
    expect(meterHref({ w: 'alc', t: 12 })).toBe('/meter?w=alc&t=12');
    expect(meterHref({})).toBe('/meter');
  });

  it('옛 홈 공유 링크(?c·i·w·t)는 /meter 경로로 잇고, 상태 쿼리가 없으면 null이다', () => {
    expect(legacyMeterPath({ c: 'air', i: '2', w: 'gypsum', t: '10' })).toBe('/meter?c=air&i=2&w=gypsum&t=10');
    expect(legacyMeterPath({ w: 'rc' })).toBe('/meter?w=rc');
    expect(legacyMeterPath({ c: ['coffee', 'air'] })).toBe('/meter?c=coffee');
    expect(legacyMeterPath({})).toBeNull();
    expect(legacyMeterPath(undefined)).toBeNull();
    expect(legacyMeterPath({ utm_source: 'share' })).toBeNull();
    expect(legacyMeterPath({ w: '', t: '' })).toBeNull();
  });
});

describe('화면 분리 — 라우트와 sitemap', () => {
  it('sitemap은 홈·계측기·비교·목록·내 벽·방법·카테고리 5·질문 25·제품 50 + 브랜드 25 = 111 URL이다', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(86 + getBrands().length);
    expect(entries).toHaveLength(111);
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => /\/meter$/.test(u))).toBe(true);
    expect(urls.some((u) => /\/compare$/.test(u))).toBe(true);
    expect(urls.some((u) => /\/items$/.test(u))).toBe(true);
    expect(urls.some((u) => /\/watch$/.test(u))).toBe(true);
    expect(urls.filter((u) => u.includes('/category/'))).toHaveLength(5);
    expect(urls.filter((u) => u.includes('/question/'))).toHaveLength(25);
    expect(urls.filter((u) => u.includes('/item/'))).toHaveLength(50);
    expect(urls.some((u) => u.includes('/category/hair'))).toBe(false);
    expect(urls.filter((u) => u.includes('/brand/'))).toHaveLength(getBrands().length);
  });
});
