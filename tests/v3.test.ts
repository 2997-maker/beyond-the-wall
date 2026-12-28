import { describe, expect, it } from 'vitest';
import { NIGHT_AIR_LEQ_DB, WALLS } from '@/lib/acoustics';
import {
  closestInCategory,
  estimateSensitivity,
  itemSearchLinks,
  otherCategoryPasses,
  passRequirement,
  passingAlternatives,
  sameCategoryPassingCount,
  totalPassing,
} from '@/lib/alternatives';
import { compareHref, getCategories, getItemBySlug, getSnapshot, nightOrder } from '@/lib/data';
import { getQuestionNoiseGap, getSurfaceSplit, maxSurfaceSplit } from '@/lib/insights';
import { TRAY_MAX, parseTray, toggleTray, loadTray } from '@/lib/prefs';

// 2026-W52(2026-12-27 측정) 스냅샷의 사실 고정 테스트 — 주간 갱신 때 자동으로 건너뛴다.
const IS_W52 = getSnapshot().meta.weekStart === '2026-12-27';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

describe('v3 — 결과 다음 행동 (대안·검색·비교)', () => {
  it('대안은 같은 카테고리(용도) 통과 제품만 고르고, 다른 카테고리는 참고 목록으로 분리한다', () => {
    const cats = getCategories();
    const current = cats[0].items[0];
    const alts = passingAlternatives(cats, current, 'gypsum', 10, 3);
    expect(alts.every((a) => a.sameCategory && a.item.categoryId === current.categoryId)).toBe(true);
    expect(alts.every((a) => a.db <= NIGHT_AIR_LEQ_DB)).toBe(true);
    expect(alts.every((a) => a.item.slug !== current.slug)).toBe(true);
    const others = otherCategoryPasses(cats, current, 'gypsum', 10);
    expect(others.length).toBeGreaterThan(0);
    expect(others.every((a) => !a.sameCategory && a.item.categoryId !== current.categoryId)).toBe(true);
    expect(others.every((a) => a.db <= NIGHT_AIR_LEQ_DB)).toBe(true);
  });

  it.runIf(IS_W52)('석고 10 cm 스피커(AT-LP60X)는 같은 카테고리 통과 0개 → 가장 조용한 스피커와 필요한 조건을 제시한다', () => {
    const cats = getCategories();
    const current = cats[0].items[0];
    expect(current.name).toBe('오디오테크니카 AT-LP60X');
    expect(sameCategoryPassingCount(cats, current, 'gypsum', 10)).toBe(0);
    expect(passingAlternatives(cats, current, 'gypsum', 10)).toEqual([]);
    const closest = closestInCategory(cats, current, 'gypsum', 10, 2);
    expect(closest).toHaveLength(2);
    expect(closest[0].db).toBeLessThanOrEqual(closest[1].db);
    expect(closest[0].needReduceDb).toBeGreaterThan(0);
    expect(closest[0].needReduceDb).toBeCloseTo(closest[0].db - NIGHT_AIR_LEQ_DB, 1);
    // 가장 조용한 스피커(43.1 dB)를 통과시키려면 두께/벽을 바꿔야 한다 — 조건 계산이 결과를 돌려준다
    const req = passRequirement(closest[0].item, 'gypsum', 10);
    expect(req).not.toBeNull();
    if (req) {
      expect(req.db).toBeLessThanOrEqual(NIGHT_AIR_LEQ_DB);
      expect(['thicker', 'other-wall']).toContain(req.kind);
    }
  });

  it.runIf(IS_W52)('커피머신 AI 1위(Bambino Plus)는 같은 카테고리 통과 대안 6개를 AI 순위순으로 보여 준다', () => {
    const cats = getCategories();
    const coffee = cats.find((c) => c.id === 'coffee')!;
    const current = coffee.items[0];
    expect(current.name).toBe('Breville Bambino Plus');
    expect(sameCategoryPassingCount(cats, current, 'gypsum', 10)).toBe(6);
    const alts = passingAlternatives(cats, current, 'gypsum', 10, 99);
    expect(alts).toHaveLength(6);
    expect(alts.every((a) => a.sameCategory && a.db <= NIGHT_AIR_LEQ_DB)).toBe(true);
    for (let i = 1; i < alts.length; i++) expect(alts[i - 1].item.rank).toBeLessThanOrEqual(alts[i].item.rank);
    const order = nightOrder(coffee, 'gypsum', 10);
    for (const a of alts) {
      const row = order.find((r) => r.item.slug === a.item.slug)!;
      expect(a.db).toBe(row.db);
    }
    expect(alts[0].item.name).toBe('필립스 1200 시리즈');
    expect(alts[0].db).toBe(23.5);
    // 이미 통과하는 제품은 통과 조건이 없다
    expect(passRequirement(alts[0].item, 'gypsum', 10)).toBeNull();
  });

  it('통과 제품이 있으면 같은 벽 두께를 늘려 통과하는 조건을 계산한다 (미통과 제품)', () => {
    const cats = getCategories();
    const speakers = cats.find((c) => c.id === 'speakers')!;
    // 스피커 중 이 벽에서 통과 못 하는 제품 하나: 석고 10 cm에서 두께를 늘리면 통과하는 최소 두께
    const notPassing = nightOrder(speakers, 'gypsum', 10).filter((r) => r.db > NIGHT_AIR_LEQ_DB);
    expect(notPassing.length).toBeGreaterThan(0);
    const quietest = notPassing.sort((a, b) => a.db - b.db)[0];
    const req = passRequirement(quietest.item, 'gypsum', 10);
    if (req && req.kind === 'thicker') {
      expect(req.wallId).toBe('gypsum');
      expect(req.cm).toBeGreaterThan(10);
      expect(req.cm).toBeLessThanOrEqual(WALLS.gypsum.maxCm);
    }
  });

  it('RC 20 cm에서는 스피커도 통과 제품이 생기고 전체 통과 수가 늘어난다', () => {
    const cats = getCategories();
    const speakers = cats.find((c) => c.id === 'speakers')!;
    const top = speakers.items[0];
    expect(sameCategoryPassingCount(cats, top, 'rc', 20)).toBeGreaterThan(sameCategoryPassingCount(cats, top, 'gypsum', 10));
    expect(totalPassing(cats, 'rc', 20)).toBeGreaterThan(totalPassing(cats, 'gypsum', 10));
  });

  it('외부 스펙·가격 검색 링크는 인코딩된 네이버·다나와 URL이다', () => {
    const item = getItemBySlug('coffee--breville-barista-express')!;
    const s = itemSearchLinks(item);
    expect(s.naver.startsWith('https://search.naver.com/search.naver?query=')).toBe(true);
    expect(s.danawa.startsWith('https://search.danawa.com/dsearch.php?query=')).toBe(true);
    expect(decodeURIComponent(s.query)).toContain(item.name);
    expect(s.naver).not.toContain(' ');
  });

  it('compareHref는 지금 선택·벽·비교함 목록을 /compare 쿼리로 만든다', () => {
    expect(compareHref({ c: 'coffee', i: 2, w: 'gypsum', t: 10 })).toBe('/compare?c=coffee&i=2&w=gypsum&t=10');
    expect(compareHref({ items: ['a', 'b'], w: 'rc', t: 20 })).toBe('/compare?items=a%2Cb&w=rc&t=20');
    expect(compareHref({})).toBe('/compare');
  });
});

describe('v3 — 새 사실 (데이터의 새 쓰임)', () => {
  it.runIf(IS_W52)('수집한 상위 질문 25개 중 소음 관련 키워드를 물은 질문은 0개다', () => {
    const g = getQuestionNoiseGap();
    expect(g.total).toBe(25);
    expect(g.noise).toBe(0);
    expect(g.categoryQuestions).toBe(52);
  });

  it.runIf(IS_W52)('AI 표면 6곳의 최다 언급 제품(공동 1위 포함)은 스피커 6 · 청소기 8 · 커피머신 6 · 공기청정 5 · 대형 가전 6으로 갈린다', () => {
    const splits = getSurfaceSplit();
    expect(splits).toHaveLength(5);
    for (const s of splits) expect(s.surfaceCount).toBe(6);
    expect(Object.fromEntries(splits.map((s) => [s.id, s.distinctTops]))).toEqual({
      speakers: 6,
      vacuums: 8,
      coffee: 6,
      air: 5,
      major: 6,
    });
    expect(maxSurfaceSplit()?.id).toBe('vacuums');
    const coffee = splits.find((s) => s.id === 'coffee')!;
    expect(coffee.leaders).toHaveLength(6);
    for (const l of coffee.leaders) expect(l.items.length).toBeGreaterThanOrEqual(1);
  });

  it.runIf(IS_W52)('추정 27개에 −3 dB를 일괄 적용해도 기준 초과는 21 → 18개로 유지된다', () => {
    const s = estimateSensitivity(getCategories(), 'gypsum', WALLS.gypsum.defaultCm, 3);
    expect(s.deltaDb).toBe(3);
    expect(s.over).toBe(21);
    expect(s.estimateTotal).toBe(27);
    expect(s.estimateOver).toBe(15);
    expect(s.estimateOverWithMargins).toBe(12);
    expect(s.overWithMargins).toBe(18);
  });
});

describe('v3 — 비교함(localStorage)', () => {
  it('비교함은 slug를 검증하고 최대 3개까지 유지한다', () => {
    expect(parseTray(null)).toEqual([]);
    expect(parseTray('not json')).toEqual([]);
    expect(parseTray('{"a":1}')).toEqual([]);
    expect(parseTray('["a", 1, "", "a", "b", "c", "d"]')).toEqual(['a', 'b', 'c']);
    expect(TRAY_MAX).toBe(3);
  });

  it('담기·빼기 토글과 3개 제한이 동작한다', () => {
    const storage = fakeStorage();
    expect(toggleTray(storage, 'a')).toEqual(['a']);
    expect(toggleTray(storage, 'b')).toEqual(['a', 'b']);
    expect(toggleTray(storage, 'c')).toEqual(['a', 'b', 'c']);
    expect(toggleTray(storage, 'a')).toEqual(['b', 'c']);
    expect(toggleTray(storage, 'd')).toEqual(['b', 'c', 'd']);
    expect(loadTray(storage)).toEqual(['b', 'c', 'd']);
  });
});
