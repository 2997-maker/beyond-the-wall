import { describe, expect, it } from 'vitest';
import { NIGHT_AIR_LEQ_DB, WALLS, formatDb, leq5MinDb, throughWallDb, verdictOf } from '@/lib/acoustics';
import { flipCount, getAllItems, getAllQuestions, getCategories, getItemBySlug, getQuestion, getSnapshot, nightOrder, passCount, throughDbFor, weeklyMovers } from '@/lib/data';

// 이 회차(2026-W52 · 2026-12-27 측정) 스냅샷의 사실을 고정하는 테스트.
// 주간 갱신으로 스냅샷이 바뀌면 자동으로 건너뛰고, 구조·계산 규칙 계약 테스트만 계속 돈다.
const IS_W52 = getSnapshot().meta.weekStart === '2026-12-27';
import { getDiscovery, getFlipHighlights, topKeptCount } from '@/lib/insights';
import { WALL_STORAGE_KEY, clampWallCm, loadSavedWall, parseSavedWall, storeSavedWall } from '@/lib/prefs';
import { EVIDENCE, evidenceFor } from '@/lib/specs';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    dump: () => Object.fromEntries(map),
  };
}

describe('전수 검수 — 숫자 표기와 근거', () => {
  it('0 dB는 "0 미만"으로 표시한다 (소리가 정확히 0이라는 뜻이 아니다)', () => {
    expect(formatDb(0)).toBe('0 미만');
    expect(formatDb(47.2)).toBe('47.2');
    expect(throughWallDb(25, 'fan', WALLS.gypsum, 10)).toBe(0);
    expect(verdictOf(0).id).toBe('silent');
    expect(verdictOf(0).description).toContain('0 dB 미만');
  });

  it('50개 제품 모두 숫자 옆 한 줄 근거(evidence)가 있고, 맵 키와 일치한다', () => {
    const items = getAllItems();
    expect(items).toHaveLength(50);
    expect(Object.keys(EVIDENCE)).toHaveLength(50);
    for (const it of items) {
      expect(it.evidence.length).toBeGreaterThan(5);
      expect(evidenceFor(it.slug, it.spec)).toBe(it.evidence);
      expect(it.spec.specNote.length).toBeGreaterThan(10);
    }
  });

  it.runIf(IS_W52)('턴테이블 3종은 "턴테이블 자체 무음 · 연결 스피커" 가정을 숫자 옆에 밝힌다', () => {
    for (const slug of ['speakers--오디오테크니카-at-lp60x', 'speakers--at-lp60xbt', 'speakers--데논-dp-29f']) {
      const it = getItemBySlug(slug)!;
      expect(it.spec.kind).toBe('턴테이블');
      expect(it.evidence).toContain('턴테이블 자체 무음');
      expect(it.evidence).toContain('연결 스피커');
      expect(it.spec.specNote + it.spec.specLine).toContain('스피커');
    }
  });

  it.runIf(IS_W52)('브랜드·라인 항목은 대표 모델 기준임을 숫자 옆에 밝힌다', () => {
    const brandSlugs = [
      'vacuums--lg전자',
      'vacuums--dyson-2',
      'vacuums--samsung-electronics-2',
      'vacuums--삼성',
      'air--lg전자',
      'air--samsung-electronics-2',
      'major--lg전자',
      'major--samsung-electronics-2',
      'coffee--breville-bambino-및-bambino-plus',
      'coffee--네스프레소-오리지널-라인',
    ];
    for (const slug of brandSlugs) {
      const it = getItemBySlug(slug)!;
      expect(it.evidence).toMatch(/LG전자|Dyson|Samsung|삼성|Breville|Nespresso/);
      expect(it.spec.specNote.length).toBeGreaterThan(10);
    }
  });

  it('고데기·드라이기(소음이 없거나 밤 소음원이 아닌 카테고리)는 제품 목록에 없다', () => {
    const items = getAllItems();
    expect(items.some((i) => i.slug.startsWith('hair--'))).toBe(false);
    expect(items.some((i) => /고데기|드라이기|헤어/.test(i.name + i.spec.kind))).toBe(false);
  });

  it.runIf(IS_W52)('커피머신 10개는 모두 실제 커피머신 제품이고 소음원·근거가 있다', () => {
    const coffee = getCategories().find((c) => c.id === 'coffee')!;
    expect(coffee.key).toBe('products-home-coffee-machines');
    expect(coffee.items).toHaveLength(10);
    for (const it of coffee.items) {
      expect(it.spec.kind).toMatch(/커피머신|에스프레소/);
      expect(it.spec.sourceDb).toBeGreaterThanOrEqual(40);
      expect(it.spec.sourceDb).toBeLessThanOrEqual(90);
      expect(['thirdparty', 'official', 'estimate']).toContain(it.spec.basis);
      expect(['fan', 'grind', 'air']).toContain(it.spec.spectrum);
    }
  });
});

describe('발견 문장과 주간 변동', () => {
  it.runIf(IS_W52)('발견 문장의 숫자는 실제 계산값과 일치한다', () => {
    const cats = getCategories();
    const d = getDiscovery(cats);
    expect(d.total).toBe(50);
    const over = cats.reduce(
      (n, c) => n + nightOrder(c, 'gypsum', 10).filter((r) => r.db > NIGHT_AIR_LEQ_DB).length,
      0,
    );
    expect(d.over).toBe(over);
    expect(d.headline).toContain(`상위 ${d.total}개 전체로 넓히면 작동 중 소음으로 ${d.over}개`);
    expect(d.headline).toContain('40 dB(A)');
    expect(d.headline).toContain('스피커는 10개 전부');
    expect(d.headline).toContain('커피머신은 AI 2위 Breville Barista Express');
    for (const row of d.byCategory) {
      expect(d.support).toContain(`${row.shortName} ${row.over}/${row.total}`);
    }
    expect(d.headline).toMatch(/넘습니다\.$/);
    expect(d.support).toContain('석고보드 10 cm');
    expect(d.overByWall.gypsum).toBe(d.over);
    expect(d.overByWall.gypsum).toBeGreaterThanOrEqual(d.overByWall.alc);
    expect(d.overByWall.alc).toBeGreaterThanOrEqual(d.overByWall.rc);
    // 2026-W52 실측값
    expect(d.over).toBe(21);
    expect(d.overByWall).toEqual({ gypsum: 21, alc: 2, rc: 0 });
    expect(d.aiTop.total).toBe(5);
    expect(d.aiTop.over.map((i) => i.slug)).toEqual(['speakers--오디오테크니카-at-lp60x']);
  });

  it.runIf(IS_W52)('AI 1위가 밤에도 1위인 카테고리 수와 가장 크게 밀린 AI 1위를 계산한다', () => {
    const cats = getCategories();
    expect(topKeptCount(cats)).toBe(1);
    const d = getDiscovery(cats);
    expect(d.sharpest?.categoryShort).toBe('대형 가전');
    expect(d.sharpest?.fallerName).toBe('LG전자');
    expect(d.sharpest?.fallerNightRank).toBe(9);
    expect(d.sharpest?.fallerEvidence).toContain('트롬 건조기');
    const flips = getFlipHighlights(cats);
    expect(flips).toHaveLength(5);
    expect(flips.find((f) => f.id === 'coffee')?.topName).toBe('Breville Bambino Plus');
  });

  it.runIf(IS_W52)('이번 주 오른 제품은 상승 폭 내림차순이고 previousRank·rank와 일치한다', () => {
    const movers = weeklyMovers(getCategories(), 5);
    expect(movers.length).toBeGreaterThan(0);
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      expect(m.delta).toBe(m.previousRank - m.item.rank);
      expect(m.delta).toBeGreaterThan(0);
      if (i > 0) expect(movers[i - 1].delta).toBeGreaterThanOrEqual(m.delta);
    }
    expect(movers[0].item.categoryId).toBe('vacuums');
    expect(movers[0].item.name).toBe('삼성');
    expect(movers[0].previousRank).toBe(23);
    expect(movers[0].item.rank).toBe(9);
  });

  it.runIf(IS_W52)('기준 이하 통과 수는 nightOrder의 40 dB 이하 행 수와 같다', () => {
    for (const c of getCategories()) {
      const rows = nightOrder(c, 'gypsum', 10);
      expect(passCount(c, 'gypsum', 10)).toBe(rows.filter((r) => r.db <= NIGHT_AIR_LEQ_DB).length);
    }
    const speakers = getCategories().find((c) => c.id === 'speakers')!;
    expect(passCount(speakers, 'gypsum', 10)).toBe(0);
  });
});

describe('내 벽 저장 (localStorage)', () => {
  it('저장 문자열을 검증하고 두께를 프리셋 범위로 자른다', () => {
    expect(parseSavedWall(null)).toBeNull();
    expect(parseSavedWall('not json')).toBeNull();
    expect(parseSavedWall('{"wallId":"brick","cm":10}')).toBeNull();
    expect(parseSavedWall('{"wallId":"alc","cm":"12"}')).toBeNull();
    expect(parseSavedWall('{"wallId":"alc","cm":99}')).toEqual({ wallId: 'alc', cm: WALLS.alc.maxCm });
    expect(parseSavedWall('{"wallId":"gypsum","cm":1}')).toEqual({ wallId: 'gypsum', cm: WALLS.gypsum.minCm });
    expect(clampWallCm('rc', 20.4)).toBe(20);
  });

  it('저장한 벽을 다시 읽으면 같은 값이 나온다', () => {
    const storage = fakeStorage();
    storeSavedWall(storage, 'gypsum', 14);
    expect(JSON.parse(storage.dump()[WALL_STORAGE_KEY])).toEqual({ wallId: 'gypsum', cm: 14 });
    expect(loadSavedWall(storage)).toEqual({ wallId: 'gypsum', cm: 14 });
    expect(loadSavedWall(null)).toBeNull();
  });
});

describe('계측기 기본값', () => {
  it.runIf(IS_W52)('기본 조건(스피커 AI 1위 · 석고 10 cm)은 47.2 dB로 야간 기준 초과다', () => {
    const top = getCategories()[0].items[0];
    expect(throughDbFor(top, 'gypsum', 10)).toBe(47.2);
    expect(verdictOf(47.2).id).toBe('over');
  });
});

describe('Codex 독립 검수 반영', () => {
  it.runIf(IS_W52)('일월·스팀보이는 온수매트(난방)로 표기하고 사실상 무음으로 계산한다', () => {
    for (const slug of ['air--일월', 'air--스팀보이']) {
      const it = getItemBySlug(slug)!;
      expect(it.spec.kind).toContain('온수매트');
      expect(it.spec.spectrum).toBe('quiet');
      expect(it.evidence).toContain('온수매트');
      expect(it.spec.specNote).toContain('온수매트');
      expect(throughDbFor(it, 'gypsum', 10)).toBe(0);
      expect(verdictOf(throughDbFor(it, 'gypsum', 10)).id).toBe('silent');
    }
  });

  it.runIf(IS_W52)('짧게 작동하는 커피머신 10개는 1회 작동 시간과 5분 등가 환산값을 가진다', () => {
    const coffee = getCategories().find((c) => c.id === 'coffee')!;
    for (const it of coffee.items) {
      expect(it.spec.dutySec).toBeGreaterThan(0);
      expect(it.spec.dutyLabel?.length).toBeGreaterThan(0);
    }
    // 17초 그라인딩 48.3 dB → 5분 등가 35.8 dB
    expect(leq5MinDb(48.3, 17)).toBe(35.8);
    expect(leq5MinDb(48.3, 300)).toBe(48.3);
    expect(leq5MinDb(0, 17)).toBe(0);
  });

  it('0 dB 미만 분기와 20 dB 미만 분기의 설명이 다르다', () => {
    expect(verdictOf(0).description).toContain('0 dB 미만');
    expect(verdictOf(19).description).not.toContain('0 dB 미만');
    expect(verdictOf(19).description).toContain('20 dB대 아래');
    expect(verdictOf(19).id).toBe('silent');
  });

  it.runIf(IS_W52)('질문 페이지 25개가 카테고리·슬러그와 대응한다', () => {
    const qs = getAllQuestions();
    expect(qs).toHaveLength(25);
    expect(new Set(qs.map((q) => q.slug)).size).toBe(25);
    expect(getQuestion('home-coffee-machines-best-fully-automatic')?.category.id).toBe('coffee');
    expect(getQuestion('home-coffee-machines-best-fully-automatic')?.text).toContain('커피머신');
    expect(getQuestion('nope')).toBeUndefined();
  });

  it.runIf(IS_W52)('같은 dB 공동 순위는 순위 변동 수에서 빠진다 (스피커 47.2 dB 턴테이블 3종 공동 1위)', () => {
    const speakers = getCategories().find((c) => c.id === 'speakers')!;
    const rows = nightOrder(speakers, 'gypsum', 10);
    const tiedTop = rows.filter((r) => r.nightRank === 1);
    expect(tiedTop.map((r) => r.item.name).sort()).toEqual(['AT-LP60XBT', '데논 DP-29F', '오디오테크니카 AT-LP60X'].sort());
    expect(tiedTop.every((r) => r.tied)).toBe(true);
    expect(flipCount(speakers, 'gypsum', 10)).toBe(1);
  });
});
