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
  homeHref,
  itemHref,
  nightOrder,
  parseLabState,
  throughDbFor,
} from '@/lib/data';
import { WALLS, VERDICT_IDS } from './helpers';

describe('data — GenRank 2026-W52 스냅샷', () => {
  it('메타는 2026-W52(2026-12-27 측정)를 가리킨다', () => {
    const meta = getSnapshot().meta;
    expect(meta.weekLabel).toBe('2026-W52');
    expect(meta.weekStart).toBe('2026-12-27');
    expect(meta.previousWeek).toBe('2026-12-20');
    expect(meta.methodologyVersion).toBe('7.3');
    expect(meta.source).toBe('GenRank.com API v2');
  });

  it('실제 GenRank 카테고리 5개가 모두 있다', () => {
    const cats = getCategories();
    expect(cats.map((c) => c.id)).toEqual(['speakers', 'vacuums', 'hair', 'air', 'major']);
    expect(cats.map((c) => c.key)).toEqual([
      'products-electronics-speakers',
      'products-home-vacuums',
      'products-beauty-hair-tools',
      'products-home-air',
      'products-home-appliances-major',
    ]);
    expect(cats.map((c) => c.brands)).toEqual([321, 431, 96, 332, 449]);
  });

  it('카테고리마다 상위 10개, 순위 1~10, 언급·점수·표면 6곳이 채워져 있다', () => {
    for (const c of getCategories()) {
      expect(c.items).toHaveLength(10);
      expect(c.items.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(c.surfaces).toHaveLength(6);
      const weights = c.surfaces.reduce((s, x) => s + x.weight, 0);
      expect(weights).toBe(100);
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
      }
    }
  });

  it('전체 50개 제품의 slug는 유일하다', () => {
    const items = getAllItems();
    expect(items).toHaveLength(50);
    expect(new Set(items.map((i) => i.slug)).size).toBe(50);
    expect(new Set(items.map((i) => i.entityId)).size).toBeGreaterThanOrEqual(45);
  });

  it('dB 근거 배지는 공식 7 · 제3자 6 · 추정 37개다', () => {
    const counts = { official: 0, thirdparty: 0, estimate: 0 };
    for (const it of getAllItems()) counts[it.spec.basis] += 1;
    expect(counts.official).toBe(7);
    expect(counts.thirdparty).toBe(6);
    expect(counts.estimate).toBe(37);
  });

  it('제조사 공식 dB를 쓴 대표 제품의 소음원 값이 맞다', () => {
    expect(getItemBySlug('vacuums--로보락-s10-maxv-ultra')!.spec).toMatchObject({ sourceDb: 64, basis: 'official' });
    expect(getItemBySlug('vacuums--삼성-비스포크-ai-스팀-울트라')!.spec).toMatchObject({ sourceDb: 63, basis: 'official' });
    expect(getItemBySlug('air--위닉스')!.spec).toMatchObject({ sourceDb: 25, basis: 'official' });
    expect(getItemBySlug('major--speed-queen-2')!.spec).toMatchObject({ sourceDb: 43, basis: 'official' });
  });

  it('스피커 AI 1위는 턴테이블이고, 석고 10 cm 벽 너머 47.2 dB로 야간 기준을 넘는다', () => {
    const top = getCategory('speakers')!.items[0];
    expect(top.name).toBe('오디오테크니카 AT-LP60X');
    expect(top.spec.kind).toBe('턴테이블');
    const db = throughDbFor(top, 'gypsum', 10);
    expect(db).toBeCloseTo(47.2, 1);
    expect(VERDICT_IDS).toContain('over');
  });

  it('밤 순위는 dB 오름차순이고, 순위 변동 수는 0~10이다', () => {
    for (const c of getCategories()) {
      const rows = nightOrder(c, 'gypsum', 10);
      expect(rows.map((r) => r.nightRank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      for (let i = 1; i < rows.length; i++) {
        expect(rows[i].db).toBeGreaterThanOrEqual(rows[i - 1].db - 0.001);
      }
      const flips = flipCount(c, 'gypsum', 10);
      expect(flips).toBeGreaterThanOrEqual(0);
      expect(flips).toBeLessThanOrEqual(10);
    }
  });

  it('대형 가전은 석고 10 cm에서 AI 1위(LG전자)가 밤 순위에서 밀려난다', () => {
    const cat = getCategory('major')!;
    const rows = nightOrder(cat, 'gypsum', 10);
    const lg = rows.find((r) => r.item.slug === 'major--lg전자')!;
    expect(lg.item.rank).toBe(1);
    expect(lg.nightRank).toBeGreaterThan(5);
    expect(lg.delta).toBeLessThan(0);
  });

  it('알 수 없는 slug는 undefined를 돌려준다 (404 처리)', () => {
    expect(getItemBySlug('speakers--없는-제품')).toBeUndefined();
    expect(getCategory('nope')).toBeUndefined();
  });
});

describe('data — URL 상태 파싱', () => {
  it('기본 상태는 스피커 AI 1위 · 석고보드 10 cm', () => {
    expect(DEFAULT_STATE).toEqual({
      categoryId: 'speakers',
      itemSlug: 'speakers--오디오테크니카-at-lp60x',
      wallId: 'gypsum',
      cm: 10,
    });
    expect(parseLabState(undefined)).toEqual(DEFAULT_STATE);
    expect(parseLabState({})).toEqual(DEFAULT_STATE);
  });

  it('유효한 쿼리(c, i, w, t)를 읽고 범위를 벗어난 두께는 프리셋 범위로 자른다', () => {
    expect(parseLabState({ c: 'vacuums', i: '4', w: 'alc', t: '15' })).toEqual({
      categoryId: 'vacuums',
      itemSlug: 'vacuums--삼성-비스포크-ai-스팀-울트라',
      wallId: 'alc',
      cm: 15,
    });
    expect(parseLabState({ c: 'major', i: '999', w: 'rc', t: '99' })).toMatchObject({
      categoryId: 'major',
      wallId: 'rc',
      cm: WALLS.rc.maxCm,
      itemSlug: 'major--lg전자',
    });
    expect(parseLabState({ c: 'nope', w: 'brick', t: 'abc', i: 'x' })).toEqual(DEFAULT_STATE);
  });

  it('링크 헬퍼는 인코딩된 경로와 쿼리를 만든다', () => {
    expect(itemHref('speakers--jbl-플립-7')).toBe('/item/speakers--jbl-%ED%94%8C%EB%A6%BD-7');
    expect(categoryHref('speakers')).toBe('/category/speakers');
    expect(homeHref({ c: 'air', i: 2, w: 'gypsum', t: 10 })).toBe('/?c=air&i=2&w=gypsum&t=10');
    expect(homeHref({})).toBe('/');
  });
});
