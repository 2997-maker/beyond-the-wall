import { WALLS, throughWallDb, NIGHT_AIR_LEQ_DB, type WallId } from './acoustics';
import type { CategoryView } from './types';
import type { SavedWall } from './prefs';

/**
 * 재방문 장치 — 내 벽 · 관심 카테고리 · 주간 변화.
 *
 * 정직하게 구현하는 원칙:
 *  - 과거 주차의 변동 데이터를 지어내지 않는다. 사용자가 이 기기에서 저장한 스냅샷만 비교한다.
 *  - 이번 주(스냅샷 meta.weekStart) 기준 상태를 localStorage('btw.watch.v1')에 저장해 두고,
 *    다음 주 스냅샷이 사이트에 반영됐을 때 같은 화면이 자동으로 "지난주(저장된 주) 대비 초과/통과 변화"를 계산한다.
 *  - 비교할 저장 스냅샷이 없으면 없다고 그대로 말하고, 다음 측정 주와 .ics 리마인드를 안내한다.
 */

export const WATCH_STORAGE_KEY = 'btw.watch.v1';
export const WATCH_VERSION = 1 as const;
export const WATCH_SNAPSHOT_MAX = 8;

export interface WeekItemState {
  over: boolean;
  /** 제조사 공식·제3자 실측인지(추정 아님) */
  measured: boolean;
}

export interface WeekCategoryState {
  count: number;
  over: number;
  pass: number;
  measuredCount: number;
  measuredOver: number;
}

export interface WeekSnapshot {
  weekStart: string;
  weekLabel: string;
  /** 저장 시각 ISO 문자열 */
  savedAt: string;
  wall: SavedWall;
  /** 이 스냅샷을 저장할 때 체크해 둔 관심 카테고리 id */
  categories: string[];
  totals: WeekCategoryState;
  byCategory: Record<string, WeekCategoryState>;
  /** slug → 제품 상태 (전체 50개) */
  items: Record<string, WeekItemState>;
}

export interface WatchStore {
  version: typeof WATCH_VERSION;
  wall: SavedWall | null;
  categories: string[];
  snapshots: Record<string, WeekSnapshot>;
}

export function emptyWatchStore(): WatchStore {
  return { version: WATCH_VERSION, wall: null, categories: [], snapshots: {} };
}

// ── 날짜·주차 ────────────────────────────────────────────────────────────

const DAY_MS = 86400000;

function parseIsoDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addDays(dateStr: string, days: number): string {
  const d = parseIsoDate(dateStr);
  if (!d) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * GenRank 주는 일요일(week_start)에 시작한다. scripts/fetch-genrank.mjs 의 isoWeekLabel 과 같은 규칙:
 * 그 일요일이 속한 ISO 주(월~일, 목요일 기준) 번호로 라벨을 만든다.
 */
export function isoWeekLabel(weekStart: string): string {
  const d = parseIsoDate(weekStart);
  if (!d) return weekStart;
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export interface NextWeekInfo {
  /** 다음 측정 주 시작일(일요일) YYYY-MM-DD */
  nextWeekStart: string;
  /** 위 규칙으로 계산한 다음 주 라벨 */
  nextWeekLabel: string;
  /** 자동 수집이 도는 월요일 YYYY-MM-DD (측정 주 시작일 다음 날) */
  refreshDate: string;
  /** 화면 표기용: "2027-01-04 (월) 09:00 KST" */
  refreshLabel: string;
}

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

/** 다음 측정 주 — 이번 weekStart(일요일) + 7일, 자동 수집은 그다음 날 월요일 09:00 KST */
export function nextWeekInfo(weekStart: string): NextWeekInfo {
  const nextWeekStart = addDays(weekStart, 7);
  const refreshDate = addDays(nextWeekStart, 1);
  const d = parseIsoDate(refreshDate);
  const dow = d ? WEEKDAYS_KO[d.getUTCDay()] : '월';
  return {
    nextWeekStart,
    nextWeekLabel: isoWeekLabel(nextWeekStart),
    refreshDate,
    refreshLabel: `${refreshDate} (${dow}) 09:00 KST`,
  };
}

// ── 저장소 파싱 ──────────────────────────────────────────────────────────

function isWallId(v: unknown): v is WallId {
  return v === 'gypsum' || v === 'alc' || v === 'rc';
}

function parseSavedWallValue(v: unknown): SavedWall | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as { wallId?: unknown; cm?: unknown };
  if (!isWallId(o.wallId) || typeof o.cm !== 'number' || !Number.isFinite(o.cm)) return null;
  const w = WALLS[o.wallId];
  return { wallId: o.wallId, cm: Math.min(w.maxCm, Math.max(w.minCm, Math.round(o.cm))) };
}

function parseCatState(v: unknown): WeekCategoryState | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);
  return {
    count: num(o.count),
    over: num(o.over),
    pass: num(o.pass),
    measuredCount: num(o.measuredCount),
    measuredOver: num(o.measuredOver),
  };
}

function parseSnapshot(v: unknown): WeekSnapshot | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.weekStart !== 'string' || !parseIsoDate(o.weekStart)) return null;
  if (typeof o.weekLabel !== 'string' || o.weekLabel.length === 0) return null;
  const wall = parseSavedWallValue(o.wall);
  const totals = parseCatState(o.totals);
  if (!wall || !totals) return null;
  if (!o.byCategory || typeof o.byCategory !== 'object') return null;
  const byCategory: Record<string, WeekCategoryState> = {};
  for (const [k, raw] of Object.entries(o.byCategory as Record<string, unknown>)) {
    const s = parseCatState(raw);
    if (s) byCategory[k] = s;
  }
  if (!o.items || typeof o.items !== 'object') return null;
  const items: Record<string, WeekItemState> = {};
  for (const [slug, raw] of Object.entries(o.items as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') continue;
    const it = raw as { over?: unknown; measured?: unknown };
    items[slug] = { over: it.over === true, measured: it.measured === true };
  }
  const categories = Array.isArray(o.categories) ? o.categories.filter((c): c is string => typeof c === 'string') : [];
  return {
    weekStart: o.weekStart,
    weekLabel: o.weekLabel,
    savedAt: typeof o.savedAt === 'string' ? o.savedAt : '',
    wall,
    categories,
    totals,
    byCategory,
    items,
  };
}

/** localStorage 문자열 → WatchStore. 잘못된 값은 버리고 빈 저장소로 시작한다. */
export function parseWatchStore(raw: string | null | undefined): WatchStore {
  const empty = emptyWatchStore();
  if (!raw) return empty;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (!o || typeof o !== 'object') return empty;
    const wall = parseSavedWallValue(o.wall);
    const categories = Array.isArray(o.categories) ? o.categories.filter((c): c is string => typeof c === 'string') : [];
    const snapshots: Record<string, WeekSnapshot> = {};
    if (o.snapshots && typeof o.snapshots === 'object') {
      for (const [k, rawSnap] of Object.entries(o.snapshots as Record<string, unknown>)) {
        const s = parseSnapshot(rawSnap);
        if (s && s.weekStart === k) snapshots[k] = s;
      }
    }
    return { version: WATCH_VERSION, wall, categories, snapshots };
  } catch {
    return empty;
  }
}

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

export function loadWatchStore(storage: ReadableStorage | null | undefined): WatchStore {
  if (!storage) return emptyWatchStore();
  try {
    return parseWatchStore(storage.getItem(WATCH_STORAGE_KEY));
  } catch {
    return emptyWatchStore();
  }
}

/**
 * 저장 성공 여부를 돌려준다. 저장 공간이 막혔거나 storage가 없으면 false —
 * 호출부(WeeklyWatch)는 false일 때 "이번 방문에서만 유지됩니다"를 화면에 표시한다.
 */
export function saveWatchStore(storage: WritableStorage | null | undefined, store: WatchStore): boolean {
  if (!storage) return false;
  try {
    storage.setItem(WATCH_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

// ── 스냅샷 생성·기록·비교 ────────────────────────────────────────────────

function emptyCatState(): WeekCategoryState {
  return { count: 0, over: 0, pass: 0, measuredCount: 0, measuredOver: 0 };
}

/** 현재 스냅샷(GenRank 주)과 내 벽으로 이번 주 상태를 계산한다. */
export function buildWeekSnapshot(
  categories: CategoryView[],
  opts: { wall: SavedWall; watched: string[]; weekStart: string; weekLabel: string; savedAt: string },
): WeekSnapshot {
  const wall = WALLS[opts.wall.wallId];
  const items: Record<string, WeekItemState> = {};
  const byCategory: Record<string, WeekCategoryState> = {};
  const totals = emptyCatState();

  for (const c of categories) {
    const cs = emptyCatState();
    for (const it of c.items) {
      const db = throughWallDb(it.spec.sourceDb, it.spec.spectrum, wall, opts.wall.cm);
      const over = db > NIGHT_AIR_LEQ_DB;
      const measured = it.spec.basis !== 'estimate';
      items[it.slug] = { over, measured };
      cs.count += 1;
      cs.over += over ? 1 : 0;
      cs.pass += over ? 0 : 1;
      cs.measuredCount += measured ? 1 : 0;
      cs.measuredOver += measured && over ? 1 : 0;
      totals.count += 1;
      totals.over += over ? 1 : 0;
      totals.pass += over ? 0 : 1;
      totals.measuredCount += measured ? 1 : 0;
      totals.measuredOver += measured && over ? 1 : 0;
    }
    byCategory[c.id] = cs;
  }

  return {
    weekStart: opts.weekStart,
    weekLabel: opts.weekLabel,
    savedAt: opts.savedAt,
    wall: { wallId: opts.wall.wallId, cm: opts.wall.cm },
    categories: [...new Set(opts.watched)],
    totals,
    byCategory,
    items,
  };
}

/** 이번 주 스냅샷을 저장소에 기록(같은 주는 덮어씀). 최근 WATCH_SNAPSHOT_MAX주만 유지. */
export function recordWeekSnapshot(store: WatchStore, snap: WeekSnapshot): WatchStore {
  const snapshots: Record<string, WeekSnapshot> = { ...store.snapshots, [snap.weekStart]: snap };
  const keys = Object.keys(snapshots).sort();
  while (keys.length > WATCH_SNAPSHOT_MAX) {
    const drop = keys.shift();
    if (drop) delete snapshots[drop];
  }
  return { ...store, snapshots };
}

/** 현재 주보다 이전에 저장된 스냅샷 중 가장 최근 것 (정확히 지난주가 아닐 수 있다 — isPreviousWeek로 구분) */
export function latestPreviousSnapshot(store: WatchStore, currentWeekStart: string): WeekSnapshot | null {
  const keys = Object.keys(store.snapshots)
    .filter((k) => k < currentWeekStart)
    .sort();
  if (keys.length === 0) return null;
  return store.snapshots[keys[keys.length - 1]] ?? null;
}

export interface CategoryChange {
  id: string;
  prevOver: number;
  currOver: number;
  deltaOver: number;
  prevPass: number;
  currPass: number;
  deltaPass: number;
  count: number;
}

export interface WeekComparison {
  prevWeekStart: string;
  prevWeekLabel: string;
  currWeekStart: string;
  currWeekLabel: string;
  /** 같은 내 벽 조건에서 잰 것인지 — 벽이 다르면 비교하지 않는다 */
  sameWall: boolean;
  /** prev가 정확히 7일 전(직전 측정 주)인지. false면 화면에서 '지난주' 대신 '마지막 저장 주'로 표기한다 */
  isPreviousWeek: boolean;
  prevWall: SavedWall;
  currWall: SavedWall;
  prevOver: number;
  currOver: number;
  deltaOver: number;
  prevPass: number;
  currPass: number;
  deltaPass: number;
  count: number;
  byCategory: CategoryChange[];
  /** 지난 스냅샷에서 통과였는데 이번 주 초과로 바뀐 제품 slug */
  newlyOver: string[];
  /** 지난 스냅샷에서 초과였는데 이번 주 통과로 바뀐 제품 slug */
  newlyPass: string[];
}

function catOfSlug(slug: string): string {
  const i = slug.indexOf('--');
  return i > 0 ? slug.slice(0, i) : '';
}

/**
 * 지난 스냅샷(prev)과 이번 주(현재 사이트 스냅샷으로 계산한 curr)을 관심 카테고리 범위에서 비교한다.
 * 벽(종류·두께)이 다르면 비교를 거부하고 sameWall=false 를 돌려준다.
 */
export function compareWeekSnapshots(prev: WeekSnapshot, curr: WeekSnapshot, watched: string[]): WeekComparison {
  const sameWall = prev.wall.wallId === curr.wall.wallId && prev.wall.cm === curr.wall.cm;
  const watchSet = new Set(watched.length > 0 ? watched : [...Object.keys(curr.byCategory)]);
  const byCategory: CategoryChange[] = [];
  const newlyOver: string[] = [];
  const newlyPass: string[] = [];
  let prevOver = 0;
  let currOver = 0;
  let prevPass = 0;
  let currPass = 0;
  let count = 0;

  for (const id of Object.keys(curr.byCategory)) {
    if (!watchSet.has(id)) continue;
    const p = prev.byCategory[id] ?? emptyCatState();
    const c = curr.byCategory[id] ?? emptyCatState();
    byCategory.push({
      id,
      prevOver: p.over,
      currOver: c.over,
      deltaOver: c.over - p.over,
      prevPass: p.pass,
      currPass: c.pass,
      deltaPass: c.pass - p.pass,
      count: c.count,
    });
    prevOver += p.over;
    currOver += c.over;
    prevPass += p.pass;
    currPass += c.pass;
    count += c.count;
  }

  if (sameWall) {
    for (const [slug, c] of Object.entries(curr.items)) {
      if (!watchSet.has(catOfSlug(slug))) continue;
      const p = prev.items[slug];
      if (!p) continue;
      if (!p.over && c.over) newlyOver.push(slug);
      if (p.over && !c.over) newlyPass.push(slug);
    }
  }

  return {
    prevWeekStart: prev.weekStart,
    prevWeekLabel: prev.weekLabel,
    currWeekStart: curr.weekStart,
    currWeekLabel: curr.weekLabel,
    sameWall,
    isPreviousWeek: prev.weekStart === addDays(curr.weekStart, -7),
    prevWall: prev.wall,
    currWall: curr.wall,
    prevOver,
    currOver,
    deltaOver: currOver - prevOver,
    prevPass,
    currPass,
    deltaPass: currPass - prevPass,
    count,
    byCategory,
    newlyOver: newlyOver.sort(),
    newlyPass: newlyPass.sort(),
  };
}

// ── .ics 리마인드 ────────────────────────────────────────────────────────

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/**
 * 다음 측정 주 자동 수집(월요일 09:00 KST)에 맞춘 주간 반복 일정(.ics).
 * 첫 일정은 다음 주 월요일 09:00 KST, 12주 반복. (Asia/Seoul 고정 표기)
 */
export function buildWeeklyReminderIcs(opts: { weekStart: string; weekLabel: string; siteUrl: string; now?: Date }): string {
  const next = nextWeekInfo(opts.weekStart);
  const start = `${next.refreshDate.replace(/-/g, '')}T090000`;
  const end = `${next.refreshDate.replace(/-/g, '')}T093000`;
  const stamp = (opts.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const url = `${opts.siteUrl.replace(/\/+$/, '')}/watch`;
  const summary = '옆집 벽 너머 — GenRank 새 측정 주 확인 (내 벽 주간 변화)';
  const description =
    `GenRank.com ${next.nextWeekLabel} (${next.nextWeekStart} 측정) 스냅샷 주간 수집이 예약된 날(월요일 09:00 KST)입니다. ` +
    `수집 후 PR을 검토·병합하면 사이트에 반영되며, ${url} 에서 내 벽 기준 마지막 저장 주 대비 초과/통과 변화를 확인하세요. ` +
    `(이번 기준: ${opts.weekLabel} · ${opts.weekStart} 측정)`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beyond the Wall//Night Wall Meter//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:beyond-the-wall-weekly-reminder@beyond-the-wall',
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Seoul:${start}`,
    `DTEND;TZID=Asia/Seoul:${end}`,
    'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=12',
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function reminderFileName(weekStart: string): string {
  return `beyond-the-wall-weekly-${nextWeekInfo(weekStart).nextWeekStart}.ics`;
}
