import snapshotJson from './data/snapshot.json';
import { resolveSpec, evidenceFor } from './specs';
import { WALLS, NIGHT_AIR_LEQ_DB, throughWallDb, type WallId } from './acoustics';
import type { CategoryId, CategoryView, ItemView, Snapshot } from './types';

const snapshot = snapshotJson as unknown as Snapshot;

export const CATEGORY_IDS: CategoryId[] = snapshot.categories.map((c) => c.id);

let cachedCategories: CategoryView[] | null = null;

export function getSnapshot(): Snapshot {
  return snapshot;
}

export function getCategories(): CategoryView[] {
  if (!cachedCategories) {
    cachedCategories = snapshot.categories.map((c) => ({
      ...c,
      items: c.items.map<ItemView>((it) => ({
        ...it,
        categoryId: c.id,
        categoryName: c.name,
        categoryShort: c.shortName,
        weekStart: c.weekStart,
        spec: resolveSpec(c.id, it.slug),
        evidence: evidenceFor(it.slug, resolveSpec(c.id, it.slug)),
      })),
    }));
  }
  return cachedCategories;
}

export function getCategory(id: string): CategoryView | undefined {
  return getCategories().find((c) => c.id === id);
}

export function getAllItems(): ItemView[] {
  return getCategories().flatMap((c) => c.items);
}

export function getItemBySlug(slug: string): ItemView | undefined {
  return getAllItems().find((it) => it.slug === slug);
}

export function itemHref(slug: string): string {
  return `/item/${encodeURIComponent(slug)}`;
}

export function categoryHref(id: string): string {
  return `/category/${id}`;
}

export function questionHref(slug: string): string {
  return `/question/${encodeURIComponent(slug)}`;
}

export interface QuestionView {
  text: string;
  slug: string;
  category: CategoryView;
}

/** 카테고리별로 저장한 상위 질문 5개씩 (전체 25개) */
export function getAllQuestions(): QuestionView[] {
  return getCategories().flatMap((category) =>
    category.topQuestions.map((q) => ({ text: q.text, slug: q.slug, category })),
  );
}

export function getQuestion(slug: string): QuestionView | undefined {
  return getAllQuestions().find((q) => q.slug === slug);
}

/** 계측기 화면(/meter) 링크 — 상태 쿼리(c·i·w·t)를 그대로 붙인다 */
export function meterHref(params: { c?: string; i?: number; w?: string; t?: number }): string {
  const q = new URLSearchParams();
  if (params.c) q.set('c', params.c);
  if (params.i) q.set('i', String(params.i));
  if (params.w) q.set('w', params.w);
  if (params.t) q.set('t', String(params.t));
  const s = q.toString();
  return s ? `/meter?${s}` : '/meter';
}

/** 비교 화면(/compare) 링크 — 지금 선택(c·i)과 벽(w·t), 또는 비교함 제품 목록(items) */
export function compareHref(params: { c?: string; i?: number; w?: string; t?: number; items?: string[] }): string {
  const q = new URLSearchParams();
  if (params.items && params.items.length > 0) {
    q.set('items', params.items.join(','));
  } else {
    if (params.c) q.set('c', params.c);
    if (params.i) q.set('i', String(params.i));
  }
  if (params.w) q.set('w', params.w);
  if (params.t) q.set('t', String(params.t));
  const s = q.toString();
  return s ? `/compare?${s}` : '/compare';
}

/** 옛 홈 공유 링크(/?c=…&i=…&w=…&t=…)를 계측기 화면(/meter?…)으로 잇는다. 해당 쿼리가 없으면 null. */
export function legacyMeterPath(params: RawSearchParams): string | null {
  if (!params) return null;
  const q = new URLSearchParams();
  for (const key of ['c', 'i', 'w', 't'] as const) {
    const v = first(params[key]);
    if (v !== undefined && v !== '') q.set(key, v);
  }
  const s = q.toString();
  return s ? `/meter?${s}` : null;
}

export function throughDbFor(item: ItemView, wallId: WallId, cm?: number): number {
  const wall = WALLS[wallId];
  return throughWallDb(item.spec.sourceDb, item.spec.spectrum, wall, cm ?? wall.defaultCm);
}

export interface NightRankRow {
  item: ItemView;
  db: number;
  nightRank: number;
  /** 같은 dB로 공동 순위인지 (음향 차이가 없는데 순위를 갈라 주지 않는다) */
  tied: boolean;
  delta: number; // AI rank − night rank (양수면 밤 순위가 더 위)
}

/** 선택한 벽 조건에서 카테고리 10개를 벽 통과 dB 오름차순으로 정렬 — 같은 dB는 공동 순위 */
export function nightOrder(category: CategoryView, wallId: WallId, cm?: number): NightRankRow[] {
  const rows = category.items.map((item) => ({ item, db: throughDbFor(item, wallId, cm) }));
  rows.sort((a, b) => a.db - b.db || a.item.rank - b.item.rank);
  return rows.map((r) => {
    const nightRank = 1 + rows.filter((o) => o.db < r.db - 1e-9).length;
    const tied = rows.filter((o) => Math.abs(o.db - r.db) < 0.05).length > 1;
    return { ...r, nightRank, tied, delta: r.item.rank - nightRank };
  });
}

export function nightRankOf(category: CategoryView, slug: string, wallId: WallId, cm?: number): NightRankRow | undefined {
  return nightOrder(category, wallId, cm).find((r) => r.item.slug === slug);
}

/** AI 순위와 밤 순위가 달라진 제품 수 — 같은 dB 공동 순위에 의한 이동은 제외 */
export function flipCount(category: CategoryView, wallId: WallId, cm?: number): number {
  return nightOrder(category, wallId, cm).filter((r) => r.delta !== 0 && !r.tied).length;
}

/** 이 벽 조건에서 야간 기준(40 dB(A)) 이하로 들리는 제품 수 */
export function passCount(category: CategoryView, wallId: WallId, cm?: number): number {
  return nightOrder(category, wallId, cm).filter((r) => r.db <= NIGHT_AIR_LEQ_DB).length;
}

export interface WeeklyMover {
  item: ItemView;
  previousRank: number;
  delta: number; // 양수면 이번 주에 순위가 올라감 (예: 23 → 9 = +14)
}

/** 이번 주(스냅샷 주) GenRank AI 순위가 지난주보다 오른 제품 — 상승 폭 큰 순 */
export function weeklyMovers(categories: CategoryView[], limit = 5): WeeklyMover[] {
  const movers: WeeklyMover[] = [];
  for (const c of categories) {
    for (const it of c.items) {
      if (it.previousRank == null) continue;
      const delta = it.previousRank - it.rank;
      if (delta > 0) movers.push({ item: it, previousRank: it.previousRank, delta });
    }
  }
  return movers.sort((a, b) => b.delta - a.delta || a.item.rank - b.item.rank).slice(0, limit);
}

/** 이번 주 신규 진입(지난주 순위 없음) 제품 */
export function weeklyNewEntries(categories: CategoryView[]): ItemView[] {
  return categories.flatMap((c) => c.items.filter((it) => it.previousRank == null));
}

export interface LabState {
  categoryId: CategoryId;
  itemSlug: string;
  wallId: WallId;
  cm: number;
}

const firstCategory = getCategories()[0];

/** 첫 화면 기본 상태 — 첫 카테고리(스피커)의 AI 1위, 구축 원룸 석고보드 기본 두께 */
export const DEFAULT_STATE: LabState = {
  categoryId: firstCategory.id,
  itemSlug: firstCategory.items[0].slug,
  wallId: 'gypsum',
  cm: WALLS.gypsum.defaultCm,
};

type RawSearchParams = Record<string, string | string[] | undefined> | undefined;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** URL 쿼리(c, i, w, t)를 검증해 초기 상태로 바꾼다. 잘못된 값은 기본값으로 폴백. */
export function parseLabState(params: RawSearchParams): LabState {
  const cRaw = first(params?.c);
  const wRaw = first(params?.w);
  const tRaw = first(params?.t);
  const iRaw = first(params?.i);

  const category = (cRaw && getCategory(cRaw)) || getCategory(DEFAULT_STATE.categoryId)!;
  const wallId: WallId = wRaw === 'gypsum' || wRaw === 'alc' || wRaw === 'rc' ? wRaw : DEFAULT_STATE.wallId;
  const wall = WALLS[wallId];

  let cm = wall.defaultCm;
  const parsedT = tRaw !== undefined ? Number(tRaw) : NaN;
  if (Number.isFinite(parsedT)) cm = Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(parsedT)));

  const rankWanted = iRaw !== undefined ? Number(iRaw) : NaN;
  const byRank = Number.isFinite(rankWanted) ? category.items.find((it) => it.rank === Math.round(rankWanted)) : undefined;
  const itemSlug = byRank?.slug ?? category.items[0].slug;

  return { categoryId: category.id, itemSlug, wallId, cm };
}
