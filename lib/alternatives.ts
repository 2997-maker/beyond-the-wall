import { NIGHT_AIR_LEQ_DB, WALLS, WALL_ORDER, throughWallDb, type WallId } from './acoustics';
import { nightOrder } from './data';
import type { CategoryView, ItemView } from './types';

/**
 * 결과를 본 다음 행동 — "이 벽 기준 40 dB(A) 이하로 통과하는 같은 용도(카테고리) 대안".
 * 다른 카테고리 제품은 용도가 달라 '대안'이 아니므로 여기 섞지 않는다(참고 목록으로 따로 제공).
 * 모든 숫자는 nightOrder(벽 통과 근사)에서 그대로 나온다.
 */
export interface AlternativeRow {
  item: ItemView;
  db: number;
  nightRank: number;
  tied: boolean;
  sameCategory: boolean;
  /** 같은 카테고리에서 기준(40 dB)까지 줄여야 하는 양(dB). 통과 제품은 0 */
  needReduceDb: number;
}

function categoryOf(categories: CategoryView[], item: ItemView): CategoryView | undefined {
  return categories.find((c) => c.id === item.categoryId);
}

/** 같은 카테고리에서 이 벽을 통과(≤40 dB)하는 대안 — AI 순위순 */
export function passingAlternatives(
  categories: CategoryView[],
  current: ItemView,
  wallId: WallId,
  cm: number | undefined,
  limit = 3,
): AlternativeRow[] {
  const cat = categoryOf(categories, current);
  if (!cat) return [];
  return nightOrder(cat, wallId, cm)
    .filter((r) => r.item.slug !== current.slug && r.db <= NIGHT_AIR_LEQ_DB)
    .sort((a, b) => a.item.rank - b.item.rank || a.db - b.db)
    .slice(0, limit)
    .map((r) => ({ item: r.item, db: r.db, nightRank: r.nightRank, tied: r.tied, sameCategory: true, needReduceDb: 0 }));
}

/** 같은 카테고리에서 이 벽을 통과하는 대안 수 */
export function sameCategoryPassingCount(
  categories: CategoryView[],
  current: ItemView,
  wallId: WallId,
  cm?: number,
): number {
  const cat = categoryOf(categories, current);
  if (!cat) return 0;
  return nightOrder(cat, wallId, cm).filter((r) => r.db <= NIGHT_AIR_LEQ_DB && r.item.slug !== current.slug).length;
}

/** 같은 카테고리에서 통과 제품이 없을 때 — 기준 40 dB에 가장 가까운(가장 조용한) 제품들 */
export function closestInCategory(
  categories: CategoryView[],
  current: ItemView,
  wallId: WallId,
  cm: number | undefined,
  limit = 2,
): AlternativeRow[] {
  const cat = categoryOf(categories, current);
  if (!cat) return [];
  return nightOrder(cat, wallId, cm)
    .filter((r) => r.item.slug !== current.slug)
    .sort((a, b) => a.db - b.db || a.item.rank - b.item.rank)
    .slice(0, limit)
    .map((r) => ({
      item: r.item,
      db: r.db,
      nightRank: r.nightRank,
      tied: r.tied,
      sameCategory: true,
      needReduceDb: Math.max(0, Math.round((r.db - NIGHT_AIR_LEQ_DB) * 10) / 10),
    }));
}

/** 다른 카테고리에서 이 벽을 통과하는 제품(용도가 다른 참고 목록) — AI 순위순 */
export function otherCategoryPasses(
  categories: CategoryView[],
  current: ItemView,
  wallId: WallId,
  cm: number | undefined,
): AlternativeRow[] {
  const rows: AlternativeRow[] = [];
  for (const c of categories) {
    if (c.id === current.categoryId) continue;
    for (const r of nightOrder(c, wallId, cm)) {
      if (r.db > NIGHT_AIR_LEQ_DB) continue;
      rows.push({ item: r.item, db: r.db, nightRank: r.nightRank, tied: r.tied, sameCategory: false, needReduceDb: 0 });
    }
  }
  rows.sort((a, b) => a.item.rank - b.item.rank || a.db - b.db);
  return rows;
}

/** 이 벽 전체(50개)에서 40 dB 이하로 통과하는 제품 수 (지금 제품 포함 여부 무관) */
export function totalPassing(categories: CategoryView[], wallId: WallId, cm?: number): number {
  let n = 0;
  for (const c of categories) n += nightOrder(c, wallId, cm).filter((r) => r.db <= NIGHT_AIR_LEQ_DB).length;
  return n;
}

/** 한 제품이 이 벽(두께 포함)을 40 dB 이하로 통과하려면 무엇이 필요한가 */
export interface PassRequirement {
  kind: 'thicker' | 'other-wall';
  wallId: WallId;
  cm: number;
  db: number;
}

export function passRequirement(item: ItemView, wallId: WallId, cm: number): PassRequirement | null {
  const wall = WALLS[wallId];
  const dbAt = (w: WallId, c: number) => throughWallDb(item.spec.sourceDb, item.spec.spectrum, WALLS[w], c);
  if (dbAt(wallId, cm) <= NIGHT_AIR_LEQ_DB) return null;
  // ① 같은 벽에서 두께만 늘려 통과하는 최소 두께
  for (let c = cm + 1; c <= wall.maxCm; c++) {
    const db = dbAt(wallId, c);
    if (db <= NIGHT_AIR_LEQ_DB) return { kind: 'thicker', wallId, cm: c, db };
  }
  // ② 다른 벽 프리셋에서 통과하는 조건 (기본 두께부터, 그다음 최소~최대 탐색)
  const others = [...WALL_ORDER].sort((a, b) => WALLS[b].density - WALLS[a].density);
  for (const w of others) {
    if (w === wallId) continue;
    const def = WALLS[w].defaultCm;
    const db = dbAt(w, def);
    if (db <= NIGHT_AIR_LEQ_DB) return { kind: 'other-wall', wallId: w, cm: def, db };
    for (let c = WALLS[w].minCm; c <= WALLS[w].maxCm; c++) {
      const d = dbAt(w, c);
      if (d <= NIGHT_AIR_LEQ_DB) return { kind: 'other-wall', wallId: w, cm: c, db: d };
    }
  }
  return null;
}

/** 외부 공식 스펙·가격 검색 링크 (네이버 검색 · 다나와) */
export function itemSearchLinks(item: ItemView): { naver: string; danawa: string; query: string } {
  const query = `${item.name} ${item.spec.kind}`.trim();
  return {
    query,
    naver: `https://search.naver.com/search.naver?query=${encodeURIComponent(query)}`,
    danawa: `https://search.danawa.com/dsearch.php?query=${encodeURIComponent(query)}`,
  };
}

/** 오차 민감도 — 추정 제품의 소음원 dB를 −N dB 낮춰도 "야간 기준 초과" 결론이 유지되는가 */
export interface EstimateSensitivity {
  deltaDb: number;
  over: number;
  /** 추정 항목에만 −deltaDb를 적용했을 때의 기준 초과 수 */
  overWithMargins: number;
  estimateTotal: number;
  estimateOver: number;
  estimateOverWithMargins: number;
}

export function estimateSensitivity(
  categories: CategoryView[],
  wallId: WallId = 'gypsum',
  cm?: number,
  deltaDb = 3,
): EstimateSensitivity {
  const wall = WALLS[wallId];
  let over = 0;
  let overWithMargins = 0;
  let estimateTotal = 0;
  let estimateOver = 0;
  let estimateOverWithMargins = 0;
  for (const c of categories) {
    for (const r of nightOrder(c, wallId, cm)) {
      const isOver = r.db > NIGHT_AIR_LEQ_DB;
      if (isOver) over += 1;
      let dB = r.db;
      if (r.item.spec.basis === 'estimate') {
        estimateTotal += 1;
        dB = throughWallDb(r.item.spec.sourceDb - deltaDb, r.item.spec.spectrum, wall, cm ?? wall.defaultCm);
        if (isOver) estimateOver += 1;
        if (dB > NIGHT_AIR_LEQ_DB) estimateOverWithMargins += 1;
      }
      if (dB > NIGHT_AIR_LEQ_DB) overWithMargins += 1;
    }
  }
  return { deltaDb, over, overWithMargins, estimateTotal, estimateOver, estimateOverWithMargins };
}
