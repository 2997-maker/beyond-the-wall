import { WALLS, type WallId } from './acoustics';

/** 내 벽(두드림 진단 결과 또는 직접 고른 프리셋·두께)을 이 기기에만 저장하는 localStorage 키 */
export const WALL_STORAGE_KEY = 'btw.wall.v1';

export interface SavedWall {
  wallId: WallId;
  cm: number;
}

const WALL_IDS: WallId[] = ['gypsum', 'alc', 'rc'];

/** 프리셋 범위 안으로 두께를 자른다 */
export function clampWallCm(wallId: WallId, cm: number): number {
  const w = WALLS[wallId];
  if (!Number.isFinite(cm)) return w.defaultCm;
  return Math.min(w.maxCm, Math.max(w.minCm, Math.round(cm)));
}

/** 저장된 문자열을 검증해 SavedWall로 바꾼다. 잘못된 값은 null. */
export function parseSavedWall(raw: string | null | undefined): SavedWall | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as { wallId?: unknown; cm?: unknown };
    if (typeof obj.wallId !== 'string' || !WALL_IDS.includes(obj.wallId as WallId)) return null;
    if (typeof obj.cm !== 'number' || !Number.isFinite(obj.cm)) return null;
    const wallId = obj.wallId as WallId;
    return { wallId, cm: clampWallCm(wallId, obj.cm) };
  } catch {
    return null;
  }
}

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

export function loadSavedWall(storage: ReadableStorage | null | undefined): SavedWall | null {
  if (!storage) return null;
  try {
    return parseSavedWall(storage.getItem(WALL_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function storeSavedWall(storage: WritableStorage | null | undefined, wallId: WallId, cm: number): SavedWall | null {
  const next: SavedWall = { wallId, cm: clampWallCm(wallId, cm) };
  if (!storage) return next;
  try {
    storage.setItem(WALL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* 저장 공간이 막혀도 계산은 그대로 진행 */
  }
  return next;
}
