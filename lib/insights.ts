import { NIGHT_AIR_LEQ_DB, WALLS, throughWallDb, formatDb } from './acoustics';
import { getCategories, nightOrder, throughDbFor } from './data';
import type { CategoryView, ItemView } from './types';
import { estimateSensitivity, type EstimateSensitivity } from './alternatives';

/**
 * 홈에 올리는 "우리 서비스가 아니면 알 수 없는 사실" — 모두 스냅샷 실측에서 계산한다.
 * 문장 안의 숫자는 하드코딩하지 않고 아래 값에서 만든다(주간 갱신에도 자동으로 맞춰짐).
 */

export interface CategoryOverRow {
  id: string;
  shortName: string;
  total: number;
  over: number;
}

export interface Discovery {
  /** 홈 큰 사실 한 줄 */
  headline: string;
  /** 근거 한 줄 (기준 벽·측정 주·벽별 초과 수) */
  support: string;
  total: number;
  over: number;
  byCategory: CategoryOverRow[];
  overByWall: { gypsum: number; alc: number; rc: number };
  aiTop: { total: number; over: ItemView[] };
  /** 세부 사실 (계산 카드·제출 초안용) */
  sharpest: {
    categoryShort: string;
    topName: string;
    topDb: number;
    fallerName: string;
    fallerEvidence: string;
    fallerDb: number;
    fallerNightRank: number;
  } | null;
}

const DEFAULT_CM = 10;

function countOver(wallId: 'gypsum' | 'alc' | 'rc', categories: CategoryView[]): number {
  let n = 0;
  for (const c of categories) {
    const order = nightOrder(c, wallId, WALLS[wallId].defaultCm);
    n += order.filter((r) => r.db > NIGHT_AIR_LEQ_DB).length;
  }
  return n;
}

export function getDiscovery(categories: CategoryView[] = getCategories()): Discovery {
  const byCategory: CategoryOverRow[] = categories.map((c) => {
    const order = nightOrder(c, 'gypsum', DEFAULT_CM);
    return {
      id: c.id,
      shortName: c.shortName,
      total: order.length,
      over: order.filter((r) => r.db > NIGHT_AIR_LEQ_DB).length,
    };
  });
  const total = byCategory.reduce((s, r) => s + r.total, 0);
  const over = byCategory.reduce((s, r) => s + r.over, 0);
  const overByWall = {
    gypsum: countOver('gypsum', categories),
    alc: countOver('alc', categories),
    rc: countOver('rc', categories),
  };

  const tops = categories.map((c) => c.items[0]);
  const aiTopOver = tops.filter((it) => throughDbFor(it, 'gypsum', DEFAULT_CM) > NIGHT_AIR_LEQ_DB);

  // AI 순위와 밤 순위가 가장 크게 어긋난 카테고리: AI 1위가 밤 몇 위까지 내려갔나
  let sharpest: Discovery['sharpest'] = null;
  for (const c of categories) {
    const order = nightOrder(c, 'gypsum', DEFAULT_CM);
    const top = c.items[0];
    const row = order.find((r) => r.item.slug === top.slug);
    if (!row) continue;
    if (!sharpest || row.nightRank > sharpest.fallerNightRank) {
      sharpest = {
        categoryShort: c.shortName,
        topName: top.name,
        topDb: throughDbFor(top, 'gypsum', DEFAULT_CM),
        fallerName: top.name,
        fallerEvidence: top.evidence,
        fallerDb: row.db,
        fallerNightRank: row.nightRank,
      };
    }
  }

  const speakers = byCategory.find((r) => r.id === 'speakers');
  const coffee = byCategory.find((r) => r.id === 'coffee');
  const speakerCat = categories.find((c) => c.id === 'speakers');
  const speakerDbs = speakerCat ? nightOrder(speakerCat, 'gypsum', DEFAULT_CM).map((r) => r.db) : [];
  const speakerRange = speakerDbs.length
    ? `${Math.min(...speakerDbs).toFixed(1)}~${Math.max(...speakerDbs).toFixed(1)} dB`
    : '';
  const aiTopText =
    aiTopOver.length === 1
      ? `AI 1위 다섯 개 중 야간 기준 40 dB(A)를 넘는 건 ${aiTopOver[0].name}(${formatDb(throughDbFor(aiTopOver[0], 'gypsum', DEFAULT_CM))} dB) 하나뿐인데`
      : `AI 1위 다섯 개 중 ${aiTopOver.length}개가 야간 기준 40 dB(A)를 넘는데`;

  // 커피머신에서 야간 기준을 넘은 AI 순위 최상위 제품
  const coffeeCat = categories.find((c) => c.id === 'coffee');
  const coffeeTopOver = coffeeCat
    ? nightOrder(coffeeCat, 'gypsum', DEFAULT_CM)
        .filter((r) => r.db > NIGHT_AIR_LEQ_DB)
        .sort((a, b) => a.item.rank - b.item.rank)[0]
    : undefined;

  const coffeeClause =
    coffee && coffeeTopOver
      ? `커피머신은 AI ${coffeeTopOver.item.rank}위 ${coffeeTopOver.item.name}(소음원 ${coffeeTopOver.item.spec.sourceDb} dB)가 ${formatDb(coffeeTopOver.db)} dB로 넘습니다.`
      : '';
  const speakerClause = speakers
    ? speakers.over === speakers.total
      ? `스피커는 ${speakers.total}개 전부(${speakerRange})가 넘고,`
      : `스피커는 ${speakers.total}개 중 ${speakers.over}개가 넘고,`
    : '';

  const headline = `${aiTopText}, 상위 ${total}개 전체로 넓히면 작동 중 소음으로 ${over}개가 넘습니다. ${speakerClause} ${coffeeClause}`
    .replace(/\s+/g, ' ')
    .replace(/,\s*$/, '.')
    .trim();

  const support = `기준 벽 구축 원룸 석고보드 ${DEFAULT_CM} cm · ${byCategory.map((r) => `${r.shortName} ${r.over}/${r.total}`).join(' · ')} · 벽 두꺼울수록 석고 ${overByWall.gypsum} → ALC ${overByWall.alc} → RC ${overByWall.rc}개 · 짧게 작동하는 소음(커피머신 등)은 그 순간이 5분 내내 이어졌다고 놓은 보수적 비교`;

  return { headline, support, total, over, byCategory, overByWall, aiTop: { total: tops.length, over: aiTopOver }, sharpest };
}

/**
 * 실측 전용 메인 발견 — 제조사 공식(official)·제3자 실측(thirdparty) dB가 확인된 항목만 세어
 * "추정에 기댄 계산"이 아닌 사실을 헤드라인으로 올린다. 추정(estimate)은 따로 분리한다.
 * 모든 숫자는 snapshot.json + lib/specs.ts 에서 계산하며 하드코딩하지 않는다.
 */
export interface MeasuredCategoryRow {
  id: string;
  shortName: string;
  total: number;
  over: number;
  measured: number;
  measuredOver: number;
  estimate: number;
  estimateOver: number;
}

export interface MeasuredDiscovery {
  /** 상위 50개 전체 */
  total: number;
  /** 제조사 공식 + 제3자 실측으로 dB가 확인된 항목 수 (예: 23) */
  measuredTotal: number;
  measuredOver: number;
  measuredPass: number;
  officialTotal: number;
  officialOver: number;
  thirdpartyTotal: number;
  thirdpartyOver: number;
  estimateTotal: number;
  estimateOver: number;
  /** 실측만 셀 때의 기준 초과 수 (기준 벽 석고보드 10 cm) */
  measuredOverByWall: { gypsum: number; alc: number; rc: number };
  byCategory: MeasuredCategoryRow[];
  /** 실측 항목 중 기준을 넘은 제품 목록 (석고 10 cm) */
  measuredOverItems: ItemView[];
  /** 추정까지 포함한 참고 수치 (추정 기반임을 항상 함께 표기) */
  overIncludingEstimates: number;
  /** 소음원 dB 확인(제조사 공식·제3자) 기준 헤드라인 한 문장 — 벽 통과 값은 질량법칙 근사 예상치 */
  headline: string;
  /** 실측 전용 근거 한 줄 */
  support: string;
}

export function getMeasuredDiscovery(categories: CategoryView[] = getCategories()): MeasuredDiscovery {
  const byCategory: MeasuredCategoryRow[] = categories.map((c) => {
    const order = nightOrder(c, 'gypsum', DEFAULT_CM);
    const measuredRows = order.filter((r) => r.item.spec.basis !== 'estimate');
    const estimateRows = order.filter((r) => r.item.spec.basis === 'estimate');
    return {
      id: c.id,
      shortName: c.shortName,
      total: order.length,
      over: order.filter((r) => r.db > NIGHT_AIR_LEQ_DB).length,
      measured: measuredRows.length,
      measuredOver: measuredRows.filter((r) => r.db > NIGHT_AIR_LEQ_DB).length,
      estimate: estimateRows.length,
      estimateOver: estimateRows.filter((r) => r.db > NIGHT_AIR_LEQ_DB).length,
    };
  });

  const countMeasuredOver = (wallId: 'gypsum' | 'alc' | 'rc') => {
    let n = 0;
    for (const c of categories) {
      for (const r of nightOrder(c, wallId, WALLS[wallId].defaultCm)) {
        if (r.item.spec.basis !== 'estimate' && r.db > NIGHT_AIR_LEQ_DB) n += 1;
      }
    }
    return n;
  };

  const measuredOverItems: ItemView[] = [];
  let officialTotal = 0;
  let officialOver = 0;
  let thirdpartyTotal = 0;
  let thirdpartyOver = 0;
  let estimateTotal = 0;
  let estimateOver = 0;
  for (const c of categories) {
    for (const r of nightOrder(c, 'gypsum', DEFAULT_CM)) {
      const over = r.db > NIGHT_AIR_LEQ_DB;
      if (r.item.spec.basis === 'official') {
        officialTotal += 1;
        if (over) officialOver += 1;
      } else if (r.item.spec.basis === 'thirdparty') {
        thirdpartyTotal += 1;
        if (over) thirdpartyOver += 1;
      } else {
        estimateTotal += 1;
        if (over) estimateOver += 1;
      }
      if (over && r.item.spec.basis !== 'estimate') measuredOverItems.push(r.item);
    }
  }
  measuredOverItems.sort((a, b) => (a.categoryId === b.categoryId ? a.rank - b.rank : 0));

  const measuredTotal = officialTotal + thirdpartyTotal;
  const measuredOver = officialOver + thirdpartyOver;
  const overIncludingEstimates = measuredOver + estimateOver;

  const catClause = byCategory
    .filter((r) => r.measured > 0)
    .map((r) => `${r.shortName} ${r.measuredOver}/${r.measured}`)
    .join(' · ');
  const zeroMeasured = byCategory.filter((r) => r.measured === 0).map((r) => r.shortName);
  const zeroTotal = byCategory.find((r) => r.measured === 0)?.total ?? 0;
  const grandTotal = categories.reduce((s, c) => s + c.items.length, 0);

  const headline =
    `GenRank 상위 ${grandTotal}개 중 소음원 dB가 확인된 ${measuredTotal}개(제조사 공식 ${officialTotal}·제3자 실측 ${thirdpartyTotal})를 석고보드 ${DEFAULT_CM} cm 벽에 통과시켜 보면 ${measuredOver}개가 야간 ${NIGHT_AIR_LEQ_DB} dB(A)를 넘을 것으로 예상됩니다 — ${catClause}. ` +
    (zeroMeasured.length > 0
      ? `${zeroMeasured.join('·')} ${zeroTotal}개는 모두 제조사 dB가 공개되지 않아 소음원 dB 확인 0개라 실측만으로는 판정하지 않으며, `
      : '') +
    `추정 ${estimateTotal}개(예상 초과 ${estimateOver}개)까지 넓혀 참고하면 상위 ${grandTotal}개 중 ${overIncludingEstimates}개가 넘을 것으로 예상됩니다(추정 포함 수치).`;

  const support =
    `소음원 dB 확인 ${measuredTotal} = 제조사 공식 ${officialTotal}(예상 초과 ${officialOver}) + 제3자 실측 ${thirdpartyTotal}(예상 초과 ${thirdpartyOver}) · ` +
    `${byCategory.filter((r) => r.measured > 0).map((r) => `${r.shortName} ${r.measuredOver}/${r.measured}`).join(' · ')} · ` +
    `벽 통과 예상 초과 석고 ${countMeasuredOver('gypsum')} → ALC ${countMeasuredOver('alc')} → RC ${countMeasuredOver('rc')}개 · ` +
    `추정 ${estimateTotal}개는 추정 배지로 분리 표시(포함 시 예상 ${overIncludingEstimates}/${grandTotal}) · 소음원 dB는 제조사·제3자 자료이고 벽 통과 값은 질량법칙 근사 예상치`;

  return {
    total: categories.reduce((s, c) => s + c.items.length, 0),
    measuredTotal,
    measuredOver,
    measuredPass: measuredTotal - measuredOver,
    officialTotal,
    officialOver,
    thirdpartyTotal,
    thirdpartyOver,
    estimateTotal,
    estimateOver,
    measuredOverByWall: { gypsum: countMeasuredOver('gypsum'), alc: countMeasuredOver('alc'), rc: countMeasuredOver('rc') },
    byCategory,
    measuredOverItems,
    overIncludingEstimates,
    headline,
    support,
  };
}

export interface FlipHighlight {
  id: string;
  shortName: string;
  topName: string;
  topRank: number;
  nightRank: number;
  db: number;
  flips: number;
  total: number;
}

/** 카테고리별 "AI 1위 → 밤 순위" 요약 (홈 순위 뒤집기 표) */
export function getFlipHighlights(categories: CategoryView[] = getCategories()): FlipHighlight[] {
  return categories.map((c) => {
    const order = nightOrder(c, 'gypsum', DEFAULT_CM);
    const top = c.items[0];
    const row = order.find((r) => r.item.slug === top.slug);
    return {
      id: c.id,
      shortName: c.shortName,
      topName: top.name,
      topRank: top.rank,
      nightRank: row?.nightRank ?? top.rank,
      db: row?.db ?? throughDbFor(top, 'gypsum', DEFAULT_CM),
      flips: order.filter((r) => r.delta !== 0 && !r.tied).length,
      total: order.length,
    };
  });
}

/** AI 1위가 밤에도 1위를 지킨 카테고리 수 */
export function topKeptCount(categories: CategoryView[] = getCategories()): number {
  return getFlipHighlights(categories).filter((r) => r.nightRank === 1).length;
}

/** 특정 벽에서 제품 1개의 벽 통과 dB (다른 모듈에서 쓰는 얇은 래퍼) */
export function throughDb(item: ItemView, wallId: 'gypsum' | 'alc' | 'rc', cm: number): number {
  return throughWallDb(item.spec.sourceDb, item.spec.spectrum, WALLS[wallId], cm);
}

/** GenRank.com 질문 중 "소음"을 묻는 질문이 몇 개인가 — AI에게 소음은 아예 묻지 않는다 */
export interface QuestionNoiseGap {
  total: number;
  noise: number;
  /** 카테고리별 상위 질문 수(질문 풀 전체 크기) */
  categoryQuestions: number;
}

export function getQuestionNoiseGap(categories: CategoryView[] = getCategories()): QuestionNoiseGap {
  const all = categories.flatMap((c) => c.topQuestions);
  const noise = all.filter((q) => /소음|조용|데시벨|dB|시끄럽|방음/i.test(q.text)).length;
  return {
    total: all.length,
    noise,
    categoryQuestions: categories.reduce((s, c) => s + c.questions, 0),
  };
}

/** AI 표면 6곳이 각자 가장 많이 부른 제품 — 카테고리마다 의견이 얼마나 갈리는가 */
export interface SurfaceLeader {
  surface: string;
  weight: number;
  items: { name: string; slug: string; mentions: number }[];
}

export interface SurfaceSplitRow {
  id: string;
  shortName: string;
  distinctTops: number;
  surfaceCount: number;
  leaders: SurfaceLeader[];
}

export function getSurfaceSplit(categories: CategoryView[] = getCategories()): SurfaceSplitRow[] {
  return categories.map((c) => {
    const leaders: SurfaceLeader[] = c.surfaces.map((s) => {
      let max = 0;
      for (const it of c.items) {
        const cell = it.cells.find((x) => x.model_id === s.modelId);
        const m = cell?.mentions ?? 0;
        if (m > max) max = m;
      }
      const tops = c.items
        .map((it) => ({ it, m: it.cells.find((x) => x.model_id === s.modelId)?.mentions ?? 0 }))
        .filter((x) => x.m > 0 && x.m === max)
        .map((x) => ({ name: x.it.name, slug: x.it.slug, mentions: x.m }));
      return { surface: s.name, weight: s.weight, items: tops };
    });
    const distinct = new Set<string>();
    for (const l of leaders) for (const it of l.items) distinct.add(it.slug);
    return { id: c.id, shortName: c.shortName, distinctTops: distinct.size, surfaceCount: c.surfaces.length, leaders };
  });
}

/** 표본별 1순위 제품 수의 최댓값 (예: 커피머신 6개) */
export function maxSurfaceSplit(categories: CategoryView[] = getCategories()): SurfaceSplitRow | null {
  let best: SurfaceSplitRow | null = null;
  for (const r of getSurfaceSplit(categories)) {
    if (!best || r.distinctTops > best.distinctTops) best = r;
  }
  return best;
}

/** 추정 제품에 −3 dB를 일괄 적용해도 결론이 유지되는지 (기준 벽 석고 10 cm) */
export function getSensitivity(categories: CategoryView[] = getCategories()): EstimateSensitivity {
  return estimateSensitivity(categories, 'gypsum', WALLS.gypsum.defaultCm, 3);
}

