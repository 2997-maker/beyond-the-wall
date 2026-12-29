import { describe, expect, it } from 'vitest';
import { getAllItems, getCategories, getItemBySlug, getSnapshot } from '@/lib/data';
import { getBrands, getBrand, ruleForSlug, brandForItem, brandHref } from '@/lib/brands';
import { getMeasuredDiscovery } from '@/lib/insights';
import { WALLS, throughWallDb, NIGHT_AIR_LEQ_DB } from '@/lib/acoustics';
import {
  WATCH_STORAGE_KEY,
  addDays,
  buildWeekSnapshot,
  buildWeeklyReminderIcs,
  compareWeekSnapshots,
  emptyWatchStore,
  isoWeekLabel,
  latestPreviousSnapshot,
  loadWatchStore,
  nextWeekInfo,
  parseWatchStore,
  recordWeekSnapshot,
  reminderFileName,
  saveWatchStore,
  type WeekSnapshot,
} from '@/lib/weekly';

const meta = getSnapshot().meta;
const IS_W52 = meta.weekStart === '2026-12-27';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    dump: () => Object.fromEntries(map),
  };
}

describe('v4 — 실측 전용 메인 발견 (공식·제3자 vs 추정 분리)', () => {
  it('실측 수 = 제조사 공식 + 제3자, 추정은 따로 세고, 추정 포함 수는 둘의 합이다', () => {
    const cats = getCategories();
    const m = getMeasuredDiscovery(cats);
    expect(m.measuredTotal).toBe(m.officialTotal + m.thirdpartyTotal);
    expect(m.measuredOver).toBe(m.officialOver + m.thirdpartyOver);
    expect(m.overIncludingEstimates).toBe(m.measuredOver + m.estimateOver);
    expect(m.total).toBe(m.measuredTotal + m.estimateTotal);
    expect(m.measuredOverItems.every((it) => it.spec.basis !== 'estimate')).toBe(true);
    expect(m.measuredOverItems).toHaveLength(m.measuredOver);
    expect(m.headline).toContain(`소음원 dB가 확인된 ${m.measuredTotal}개`);
    expect(m.headline).toContain(`${m.measuredOver}개가 야간 40 dB(A)를 넘을 것으로 예상`);
    expect(m.headline).toContain('추정 포함');
    expect(m.support).toContain(`제조사 공식 ${m.officialTotal}(예상 초과 ${m.officialOver})`);
    expect(m.support).toContain('벽 통과 예상 초과');
    for (const r of m.byCategory) {
      expect(r.measured + r.estimate).toBe(r.total);
      expect(r.measuredOver).toBeLessThanOrEqual(r.measured);
      expect(r.over).toBe(r.measuredOver + r.estimateOver);
    }
    expect(m.byCategory.reduce((s, r) => s + r.measuredOver, 0)).toBe(m.measuredOver);
    expect(m.byCategory.reduce((s, r) => s + r.measured, 0)).toBe(m.measuredTotal);
  });

  it.runIf(IS_W52)('2026-W52 석고 10 cm: 실측 23개 중 6개 초과 (공식 8개 중 0 · 제3자 15개 중 6), 추정 27개 중 15개, 포함 시 21/50', () => {
    const m = getMeasuredDiscovery(getCategories());
    expect(m.officialTotal).toBe(8);
    expect(m.officialOver).toBe(0);
    expect(m.thirdpartyTotal).toBe(15);
    expect(m.thirdpartyOver).toBe(6);
    expect(m.estimateTotal).toBe(27);
    expect(m.estimateOver).toBe(15);
    expect(m.measuredOver).toBe(6);
    expect(m.overIncludingEstimates).toBe(21);
    expect(m.measuredOverByWall).toEqual({ gypsum: 6, alc: 0, rc: 0 });
    const names = m.measuredOverItems.map((it) => it.name).sort();
    expect(names).toEqual(
      [
        'Breville Barista Express',
        'Breville Barista Express Impress',
        'Dyson',
        'LG전자',
        'LG전자 코드제로 A5',
        '드롱기 데디카',
      ].sort(),
    );
    // 실측 6개 각각이 정말 야간 기준을 넘는지 독립 재계산
    for (const it of m.measuredOverItems) {
      expect(throughWallDb(it.spec.sourceDb, it.spec.spectrum, WALLS.gypsum, 10)).toBeGreaterThan(NIGHT_AIR_LEQ_DB);
    }
    // 스피커는 실측 0개 (10개 전부 제조사 dB 미공개 → 추정)
    const speakers = m.byCategory.find((r) => r.id === 'speakers')!;
    expect(speakers.measured).toBe(0);
    expect(speakers.estimate).toBe(10);
  });

  it('측정 주가 바뀌어도 발견 문장 안의 숫자와 실제 계산값이 일치한다', () => {
    const cats = getCategories();
    const m = getMeasuredDiscovery(cats);
    expect(m.headline).toContain(`석고보드 10 cm 벽에 통과시켜 보면 ${m.measuredOver}개가 야간 40 dB(A)를 넘을 것으로 예상됩니다`);
    expect(m.headline).toContain(`상위 ${m.total}개 중 ${m.overIncludingEstimates}개가 넘을 것으로 예상됩니다`);
  });
});

describe('v4 — 주간 변화 (내 벽 저장 · 스냅샷 비교 · .ics)', () => {
  it('주 라벨과 다음 측정 주: 2026-12-27(일) → 다음 주 2027-01-03 측정 · 2027-01-04(월) 09:00 KST 자동 수집', () => {
    expect(isoWeekLabel('2026-12-27')).toBe('2026-W52');
    expect(addDays('2026-12-27', 7)).toBe('2027-01-03');
    const next = nextWeekInfo('2026-12-27');
    expect(next.nextWeekStart).toBe('2027-01-03');
    expect(next.nextWeekLabel).toBe(isoWeekLabel('2027-01-03'));
    expect(next.refreshDate).toBe('2027-01-04');
    expect(next.refreshLabel).toBe('2027-01-04 (월) 09:00 KST');
    // 다음 주부터는 이전 스냅샷이 '지난주'가 된다
    expect(isoWeekLabel(next.nextWeekStart)).not.toBe('2026-W52');
  });

  it('이번 주 스냅샷은 내 벽 기준으로 전체 50개와 관심 카테고리 상태를 계산한다', () => {
    const cats = getCategories();
    const snap = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: ['speakers', 'coffee'],
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: '2026-12-29T00:00:00.000Z',
    });
    expect(Object.keys(snap.items)).toHaveLength(50);
    expect(snap.totals.count).toBe(50);
    expect(snap.totals.over + snap.totals.pass).toBe(50);
    expect(snap.totals.measuredCount + snap.categories.length).toBeGreaterThan(0);
    if (IS_W52) {
      expect(snap.totals.over).toBe(21);
      expect(snap.totals.measuredOver).toBe(6);
      expect(snap.byCategory.speakers.over).toBe(10);
      expect(snap.byCategory.speakers.measuredCount).toBe(0);
      expect(snap.byCategory.coffee.over).toBe(3);
    }
    expect(snap.categories).toEqual(['speakers', 'coffee']);
  });

  it('저장 → 기록 → 이전 스냅샷 조회: 현재 주보다 이전 주만 지난주로 고른다', () => {
    const cats = getCategories();
    const curr = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'now',
    });
    let store = emptyWatchStore();
    store = recordWeekSnapshot(store, curr);
    expect(latestPreviousSnapshot(store, meta.weekStart)).toBeNull();
    const nextStart = addDays(meta.weekStart, 7);
    expect(latestPreviousSnapshot(store, nextStart)?.weekStart).toBe(meta.weekStart);

    // 다음 주에 새 스냅샷을 기록해도 지난주 스냅샷은 남는다
    const nextSnap: WeekSnapshot = { ...curr, weekStart: nextStart, weekLabel: isoWeekLabel(nextStart), savedAt: 'next' };
    store = recordWeekSnapshot(store, nextSnap);
    expect(Object.keys(store.snapshots)).toHaveLength(2);
    expect(latestPreviousSnapshot(store, nextStart)?.weekStart).toBe(meta.weekStart);
    expect(latestPreviousSnapshot(store, addDays(nextStart, 7))?.weekStart).toBe(nextStart);
  });

  it('비교: 지난 스냅샷 대비 초과/통과 변화와 새로 초과·새로 통과한 제품을 계산한다 (같은 벽)', () => {
    const cats = getCategories();
    const curr = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'now',
    });
    // 테스트용 지난 스냅샷 픽스처: 실제 서비스는 localStorage에 저장된 진짜 과거 스냅샷만 사용한다.
    // 여기서는 비교 로직 검증을 위해 통과 제품 1개의 상태만 초과로 뒤집어 둔다.
    const passSlug = 'coffee--breville-bambino-plus-2';
    expect(curr.items[passSlug].over).toBe(false);
    const prev: WeekSnapshot = {
      ...curr,
      weekStart: addDays(meta.weekStart, -7),
      weekLabel: isoWeekLabel(addDays(meta.weekStart, -7)),
      savedAt: 'prev',
      items: { ...curr.items, [passSlug]: { ...curr.items[passSlug], over: true } },
      totals: { ...curr.totals, over: curr.totals.over + 1, pass: curr.totals.pass - 1 },
      byCategory: {
        ...curr.byCategory,
        coffee: { ...curr.byCategory.coffee, over: curr.byCategory.coffee.over + 1, pass: curr.byCategory.coffee.pass - 1 },
      },
    };
    const cmp = compareWeekSnapshots(prev, curr, cats.map((c) => c.id));
    expect(cmp.sameWall).toBe(true);
    expect(cmp.isPreviousWeek).toBe(true);
    expect(cmp.deltaOver).toBe(-1);
    expect(cmp.deltaPass).toBe(1);
    expect(cmp.newlyPass).toEqual([passSlug]);
    expect(cmp.newlyOver).toEqual([]);
    const coffee = cmp.byCategory.find((c) => c.id === 'coffee')!;
    expect(coffee.deltaOver).toBe(-1);
    expect(coffee.deltaPass).toBe(1);
    expect(cmp.count).toBe(50);
  });

  it('관심 카테고리 범위 밖의 변화는 비교에 넣지 않는다', () => {
    const cats = getCategories();
    const curr = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'now',
    });
    const prev: WeekSnapshot = {
      ...curr,
      weekStart: addDays(meta.weekStart, -7),
      weekLabel: isoWeekLabel(addDays(meta.weekStart, -7)),
      items: { ...curr.items, 'coffee--breville-bambino-plus-2': { over: true, measured: true } },
    };
    const cmp = compareWeekSnapshots(prev, curr, ['speakers']);
    expect(cmp.byCategory.map((c) => c.id)).toEqual(['speakers']);
    expect(cmp.newlyPass).toEqual([]);
    expect(cmp.count).toBe(10);
  });

  it('벽(종류·두께)이 다르면 비교하지 않고 sameWall=false', () => {
    const cats = getCategories();
    const gypsum = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'a',
    });
    const rc = buildWeekSnapshot(cats, {
      wall: { wallId: 'rc', cm: 20 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'b',
    });
    const cmp = compareWeekSnapshots(gypsum, rc, cats.map((c) => c.id));
    expect(cmp.sameWall).toBe(false);
    expect(cmp.newlyOver).toEqual([]);
    expect(cmp.newlyPass).toEqual([]);
    expect(rc.totals.over).toBeLessThan(gypsum.totals.over);
  });

  it('localStorage 저장소: 잘못된 값은 버리고, 유효한 값은 그대로 읽는다', () => {
    expect(parseWatchStore(null)).toEqual(emptyWatchStore());
    expect(parseWatchStore('{broken')).toEqual(emptyWatchStore());
    expect(parseWatchStore(JSON.stringify({ wall: { wallId: 'nope', cm: 10 }, snapshots: { x: 1 } }))).toEqual(emptyWatchStore());
    const storage = fakeStorage();
    const cats = getCategories();
    const snap = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: ['coffee'],
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'x',
    });
    const store = recordWeekSnapshot({ ...emptyWatchStore(), wall: { wallId: 'alc', cm: 99 }, categories: ['coffee'] }, snap);
    saveWatchStore(storage, store);
    expect(storage.dump()[WATCH_STORAGE_KEY]).toBeTruthy();
    const loaded = loadWatchStore(storage);
    expect(loaded.wall).toEqual({ wallId: 'alc', cm: 20 }); // 범위 밖 두께는 프리셋 최대값으로 자름
    expect(loaded.categories).toEqual(['coffee']);
    expect(loaded.snapshots[meta.weekStart].totals.count).toBe(50);
  });

  it('.ics 주간 리마인드: 다음 주 월요일 09:00 KST 시작 · 매주 반복 · URL /watch', () => {
    const ics = buildWeeklyReminderIcs({
      weekStart: '2026-12-27',
      weekLabel: '2026-W52',
      siteUrl: 'https://beyond-the-wall-eta.vercel.app',
      now: new Date('2026-12-29T00:30:00Z'),
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('DTSTART;TZID=Asia/Seoul:20270104T090000');
    expect(ics).toContain('DTEND;TZID=Asia/Seoul:20270104T093000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=12');
    expect(ics).toContain('URL:https://beyond-the-wall-eta.vercel.app/watch');
    expect(ics).toContain('2026-W53');
    expect(ics).toContain('UID:beyond-the-wall-weekly-reminder@beyond-the-wall');
    expect(ics).toContain('\r\n');
    expect(ics.split('\r\n').filter((l) => l.startsWith('SUMMARY:')).length).toBe(1);
    expect(reminderFileName('2026-12-27')).toBe('beyond-the-wall-weekly-2027-01-03.ics');
    // UID는 주마다 같은 안정 값 — 다음 주에 다시 받아도 같은 일정으로 갱신된다
    expect(ics.split('\r\n').some((l) => l.startsWith('UID:beyond-the-wall-weekly-reminder@'))).toBe(true);
    const ics2 = buildWeeklyReminderIcs({ weekStart: '2027-01-03', weekLabel: '2026-W53', siteUrl: 'https://beyond-the-wall.vercel.app' });
    expect(ics2.match(/UID:([^\r]+)/)?.[1]).toBe(ics.match(/UID:([^\r]+)/)?.[1]);
  });

  it('getItemBySlug(커피 1위)는 추정이 아닌 제3자 실측이며 비교 픽스처의 전제가 맞다', () => {
    const it = getItemBySlug('coffee--breville-bambino-plus-2')!;
    expect(it.spec.basis).toBe('thirdparty');
    expect(throughWallDb(it.spec.sourceDb, it.spec.spectrum, WALLS.gypsum, 10)).toBeLessThanOrEqual(NIGHT_AIR_LEQ_DB);
  });
});

describe('v4 보완 — 브랜드 페이지 · 마지막 저장 주 구분 · 저장 실패', () => {
  it('상위 50개 모든 항목이 정확히 하나의 브랜드에 묶이고 브랜드 25개 · slug가 고유하다', () => {
    const items = getAllItems();
    const brands = getBrands();
    expect(brands).toHaveLength(25);
    expect(new Set(brands.map((b) => b.id)).size).toBe(25);
    for (const it of items) {
      const rule = ruleForSlug(it.slug);
      expect(rule, it.slug).not.toBeNull();
      expect(brandForItem(it)?.id).toBe(rule!.id);
    }
    const mapped = brands.flatMap((b) => b.items.map((x) => x.item.slug));
    expect(mapped).toHaveLength(50);
    expect(new Set(mapped).size).toBe(50);
    for (const b of brands) {
      expect(b.href).toBe(brandHref(b.id));
      expect(b.items.length).toBe(b.measured + b.estimate);
      expect(b.over).toBeLessThanOrEqual(b.items.length);
      if (b.measured > 0) {
        expect(b.quietest, b.id).not.toBeNull();
        expect(b.quietest!.item.spec.basis).not.toBe('estimate');
        expect(b.quietest!.db).toBeLessThanOrEqual(Math.min(...b.items.filter((x) => x.item.spec.basis !== 'estimate').map((x) => x.db)));
      } else {
        expect(b.quietest, b.id).toBeNull();
      }
    }
  });

  it.runIf(IS_W52)('LG전자 브랜드는 여러 카테고리에 걸쳐 9개, 삼성전자 11개, Breville은 커피머신 4개를 묶는다', () => {
    const lg = getBrand('lg')!;
    expect(lg.name).toBe('LG전자');
    expect(lg.items).toHaveLength(9);
    expect(getBrand('samsung')!.items).toHaveLength(11);
    expect(lg.categoryIds.sort()).toEqual(['air', 'major', 'vacuums'].sort());
    const breville = getBrand('breville')!;
    expect(breville.items).toHaveLength(4);
    expect(breville.categoryIds).toEqual(['coffee']);
    expect(getBrand('nope')).toBeUndefined();
  });

  it('직전 주(7일 전)가 아닌 저장 스냅샷은 isPreviousWeek=false (화면은 마지막 저장 주로 표기)', () => {
    const cats = getCategories();
    const curr = buildWeekSnapshot(cats, {
      wall: { wallId: 'gypsum', cm: 10 },
      watched: cats.map((c) => c.id),
      weekStart: meta.weekStart,
      weekLabel: meta.weekLabel,
      savedAt: 'now',
    });
    const older: WeekSnapshot = { ...curr, weekStart: addDays(meta.weekStart, -14), weekLabel: isoWeekLabel(addDays(meta.weekStart, -14)) };
    const cmpOlder = compareWeekSnapshots(older, curr, cats.map((c) => c.id));
    expect(cmpOlder.isPreviousWeek).toBe(false);
    const prev: WeekSnapshot = { ...curr, weekStart: addDays(meta.weekStart, -7), weekLabel: isoWeekLabel(addDays(meta.weekStart, -7)) };
    expect(compareWeekSnapshots(prev, curr, cats.map((c) => c.id)).isPreviousWeek).toBe(true);
  });

  it('saveWatchStore는 저장에 실패하면 false를 돌려준다 (호출부가 저장 차단 안내)', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(saveWatchStore(broken, emptyWatchStore())).toBe(false);
    expect(saveWatchStore(null, emptyWatchStore())).toBe(false);
    expect(saveWatchStore(fakeStorage(), emptyWatchStore())).toBe(true);
  });
});
