'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WALLS, WALL_ORDER, type WallId } from '@/lib/acoustics';
import { genrankCategoryUrl } from '@/lib/site';
import { loadSavedWall, storeSavedWall, type SavedWall } from '@/lib/prefs';
import {
  buildWeekSnapshot,
  buildWeeklyReminderIcs,
  compareWeekSnapshots,
  latestPreviousSnapshot,
  loadWatchStore,
  nextWeekInfo,
  recordWeekSnapshot,
  reminderFileName,
  saveWatchStore,
  WATCH_STORAGE_KEY,
  type WatchStore,
} from '@/lib/weekly';
import type { CategoryView } from '@/lib/types';

interface Props {
  categories: CategoryView[];
  weekStart: string;
  weekLabel: string;
  siteUrl: string;
  /** 실측 전용 메인 발견 (서버 계산 문장) */
  measuredLine: string;
}

const DEFAULT_WALL: SavedWall = { wallId: 'gypsum', cm: WALLS.gypsum.defaultCm };

/** localStorage 접근 자체가 차단된 브라우저(사생활 보호 모드 등)에서도 화면이 죽지 않게 */
function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function clampCm(wallId: WallId, cm: number): number {
  const w = WALLS[wallId];
  return Math.min(w.maxCm, Math.max(w.minCm, Math.round(cm)));
}

/**
 * 내 벽 · 관심 카테고리 · 주간 변화 (localStorage 'btw.watch.v1').
 * - 이번 주(스냅샷 주) 상태를 이 기기에 저장
 * - 다음 측정 주 스냅샷이 반영되면 지난주 대비 초과/통과 변화를 자동 비교
 * - 과거 주차 데이터를 지어내지 않는다: 저장된 스냅샷이 없으면 없다고 표시
 */
export function WeeklyWatch({ categories, weekStart, weekLabel, siteUrl, measuredLine }: Props) {
  const allIds = useMemo(() => categories.map((c) => c.id), [categories]);
  const [ready, setReady] = useState(false);
  const [store, setStore] = useState<WatchStore | null>(null);
  const [wall, setWall] = useState<SavedWall>(DEFAULT_WALL);
  const [watched, setWatched] = useState<string[]>(allIds);
  const [savedFlash, setSavedFlash] = useState(false);
  const [icsDone, setIcsDone] = useState(false);
  /** 저장(localStorage)이 막혀 이번 방문에서만 유지되는 상태 */
  const [storageBlocked, setStorageBlocked] = useState(false);

  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) for (const it of c.items) map.set(it.slug, it.name);
    return map;
  }, [categories]);

  // 마운트 후 localStorage 상태를 읽는다 (SSR 첫 렌더와 어긋나지 않게 mount 뒤에만)
  useEffect(() => {
    const storage = safeLocalStorage();
    if (!storage) setStorageBlocked(true);
    const loaded = loadWatchStore(storage);
    const savedWall = loadSavedWall(storage);
    const initialWall = loaded.wall ?? savedWall ?? DEFAULT_WALL;
    const initialWatched = loaded.categories.length > 0 ? loaded.categories.filter((id) => allIds.some((x) => x === id)) : allIds;
    setStore(loaded);
    setWall(initialWall);
    setWatched(initialWatched.length > 0 ? initialWatched : allIds);
    setReady(true);
  }, [allIds]);

  const currentSnap = useMemo(
    () =>
      buildWeekSnapshot(categories, {
        wall,
        watched,
        weekStart,
        weekLabel,
        savedAt: '',
      }),
    [categories, wall, watched, weekStart, weekLabel],
  );

  // 이번 주 스냅샷을 자동 기록 (같은 주·같은 벽이면 유지)
  useEffect(() => {
    if (!ready) return;
    const storage = safeLocalStorage();
    const base = store ?? loadWatchStore(storage);
    const existing = base.snapshots[weekStart];
    const sameCats =
      !!existing &&
      existing.categories.length === watched.length &&
      watched.every((id) => existing.categories.includes(id));
    const same =
      !!existing &&
      sameCats &&
      existing.wall.wallId === wall.wallId &&
      existing.wall.cm === wall.cm &&
      existing.totals.over === currentSnap.totals.over &&
      existing.totals.count === currentSnap.totals.count &&
      Object.keys(existing.items).length === Object.keys(currentSnap.items).length &&
      JSON.stringify(existing.items) === JSON.stringify(currentSnap.items);
    let next: WatchStore = { ...base, wall, categories: watched };
    if (!same) {
      next = recordWeekSnapshot(next, { ...currentSnap, savedAt: new Date().toISOString() });
    }
    const ok = saveWatchStore(storage, next);
    setStorageBlocked(!ok);
    setStore(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, wall.wallId, wall.cm, weekStart, JSON.stringify(currentSnap.items), watched.join(',')]);

  const prevSnap = useMemo(() => (store ? latestPreviousSnapshot(store, weekStart) : null), [store, weekStart]);
  const comparison = useMemo(
    () => (prevSnap ? compareWeekSnapshots(prevSnap, currentSnap, watched) : null),
    [prevSnap, currentSnap, watched],
  );
  const next = useMemo(() => nextWeekInfo(weekStart), [weekStart]);

  const watchedCats = useMemo(() => categories.filter((c) => watched.includes(c.id)), [categories, watched]);
  const watchedTotals = useMemo(() => {
    let count = 0;
    let over = 0;
    let pass = 0;
    let measuredCount = 0;
    let measuredOver = 0;
    for (const c of watchedCats) {
      const s = currentSnap.byCategory[c.id];
      if (!s) continue;
      count += s.count;
      over += s.over;
      pass += s.pass;
      measuredCount += s.measuredCount;
      measuredOver += s.measuredOver;
    }
    return { count, over, pass, measuredCount, measuredOver };
  }, [watchedCats, currentSnap]);

  const saveWall = useCallback(() => {
    const storage = safeLocalStorage();
    const stored = storeSavedWall(storage, wall.wallId, wall.cm);
    setWall({ wallId: stored!.wallId, cm: stored!.cm });
    if (!storage) {
      setStorageBlocked(true);
      return;
    }
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 2600);
  }, [wall]);

  const toggleCat = useCallback(
    (id: string) => {
      setWatched((cur) => {
        const nextList = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
        return allIds.filter((x) => nextList.includes(x));
      });
    },
    [allIds],
  );

  const downloadIcs = useCallback(() => {
    const ics = buildWeeklyReminderIcs({ weekStart, weekLabel, siteUrl });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = reminderFileName(weekStart);
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setIcsDone(true);
  }, [weekStart, weekLabel, siteUrl]);

  const wallPreset = WALLS[wall.wallId];
  const snapCount = store ? Object.keys(store.snapshots).length : 0;

  return (
    <div className="watch" data-ready={ready ? 'true' : 'false'}>
      {storageBlocked && (
        <p className="watch-blocked" role="alert" data-testid="watch-storage-blocked">
          이 브라우저에서는 저장(localStorage)이 막혀 있어 <b>이번 방문에서만 유지</b>됩니다. 페이지를 닫으면 내 벽·관심 카테고리·이번 주 스냅샷이 저장되지 않습니다.
        </p>
      )}
      <section className="item-panel watch-panel" aria-labelledby="watch-wall-title">
        <h2 id="watch-wall-title">1. 내 벽 저장</h2>
        <p className="item-p">
          벽을 고르면 이 기기(localStorage <code>btw.wall.v1</code>)에 저장하고, 계측기·주간 변화가 모두 이 벽 기준으로 계산됩니다. 폰으로
          두드린 추정 벽(<code>btw.wall.v1</code>)이 있으면 그 값이 아래에 먼저 나옵니다.
        </p>
        <div className="watch-presets" role="group" aria-label="내 벽 프리셋">
          {WALL_ORDER.map((id) => {
            const w = WALLS[id];
            const on = id === wall.wallId;
            return (
              <button
                key={id}
                type="button"
                className={`preset watch-preset ${on ? 'on' : ''}`}
                aria-pressed={on}
                data-testid={`watch-wall-${id}`}
                onClick={() => setWall({ wallId: id, cm: w.defaultCm })}
              >
                <span className="preset-name">{w.name}</span>
                <span className="preset-mat">{w.material}</span>
                <span className="preset-cm">기본 {w.defaultCm} cm</span>
              </button>
            );
          })}
        </div>
        <div className="thick watch-thick">
          <div className="thick-head">
            <label htmlFor="watch-cm" className="lab-label">
              벽 두께
            </label>
            <span className="thick-val">
              <b>{wall.cm}</b> cm
            </span>
          </div>
          <input
            id="watch-cm"
            type="range"
            className="range"
            min={wallPreset.minCm}
            max={wallPreset.maxCm}
            step={1}
            value={wall.cm}
            onChange={(e) => setWall({ wallId: wall.wallId, cm: clampCm(wall.wallId, Number(e.target.value)) })}
            aria-valuetext={`${wall.cm} 센티미터`}
          />
        </div>
        <div className="watch-save-row">
          <button type="button" className="btn-solid" onClick={saveWall} data-testid="watch-wall-save">
            내 벽 저장 — {wallPreset.name} {wallPreset.short} {wall.cm} cm
          </button>
          {savedFlash && (
            <span className="watch-saved" role="status" data-testid="watch-saved-flash">
              저장됨 ✓ 이 기기에 저장했습니다
            </span>
          )}
          <Link href={`/meter?w=${wall.wallId}&t=${wall.cm}`} className="link-line">
            이 벽으로 계측기 열기 →
          </Link>
        </div>
      </section>

      <section className="item-panel watch-panel" aria-labelledby="watch-cat-title">
        <h2 id="watch-cat-title">2. 관심 카테고리 체크</h2>
        <p className="item-p">체크한 카테고리만 주간 변화와 이번 주 상태에 포함합니다. (기본: 5개 전체)</p>
        <fieldset className="watch-cats" aria-label="관심 카테고리">
          {categories.map((c) => {
            const on = watched.includes(c.id);
            const label = c.shortName.replace(/·.*$/, '');
            return (
              <label key={c.id} className={`watch-cat ${on ? 'on' : ''}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggleCat(c.id)}
                  data-testid={`watch-cat-${c.id}`}
                />
                <span>{label}</span>
                <small>상위 {c.items.length}개</small>
              </label>
            );
          })}
        </fieldset>
      </section>

      <section className="item-panel watch-panel" aria-labelledby="watch-now-title" data-testid="watch-now">
        <h2 id="watch-now-title">
          3. 이번 주 내 벽 상태 — {weekLabel} ({weekStart} 측정)
        </h2>
        <p className="item-p">
          내 벽 <b>{wallPreset.name} {wallPreset.short} {wall.cm} cm</b> · 관심 카테고리 {watchedCats.length}곳 · 밤 11시 옆집 1 m → 내 방 1 m 기준 · 야간
          기준 {40} dB(A)
        </p>
        <dl className="watch-now-stats">
          <div>
            <dt>관심 카테고리 전체</dt>
            <dd>
              <b>{watchedTotals.count}</b>개
            </dd>
            <span>
              이 벽 통과 {watchedTotals.pass} · 초과 {watchedTotals.over}
            </span>
          </div>
          <div>
            <dt>제조사 공식·제3자 실측만</dt>
            <dd>
              <b className={watchedTotals.measuredOver > 0 ? 'is-over' : ''}>{watchedTotals.measuredOver}</b>/{watchedTotals.measuredCount}
            </dd>
            <span>실측 dB가 확인된 제품 중 야간 기준 초과</span>
          </div>
          <div>
            <dt>다음 측정 주</dt>
            <dd>
              <b>{next.nextWeekLabel}</b>
            </dd>
            <span>{next.nextWeekStart} 측정 · 수집 예약 {next.refreshLabel} · 검토 후 반영</span>
          </div>
        </dl>
        <ol className="watch-cat-rows">
          {watchedCats.map((c) => {
            const s = currentSnap.byCategory[c.id];
            if (!s) return null;
            const pct = s.count > 0 ? Math.round((s.over / s.count) * 100) : 0;
            const catSlug = c.id;
            return (
              <li key={c.id} className="watch-cat-row">
                <Link href={`/category/${catSlug}`} className="watch-cat-row-name">
                  {c.shortName}
                </Link>
                <span className="watch-cat-row-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </span>
                <span className="watch-cat-row-num">
                  초과 <b>{s.over}</b>/{s.count} · 통과 {s.pass} · 실측 {s.measuredCount > 0 ? `${s.measuredOver}/${s.measuredCount}` : '없음(전부 추정)'}
                </span>
                <a
                  className="watch-cat-row-src"
                  href={genrankCategoryUrl(c.key)}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={`${c.shortName} GenRank.com 원문`}
                >
                  GenRank.com {c.shortName.replace(/·.*$/, '')} 원문 ↗ <small>{weekStart} 측정</small>
                </a>
              </li>
            );
          })}
        </ol>
        <p className="spec-foot">{measuredLine}</p>
      </section>

      <section className="item-panel watch-panel" aria-labelledby="watch-change-title" data-testid="watch-changes">
        <h2 id="watch-change-title">4. 주간 변화 확인 — {comparison && !comparison.isPreviousWeek ? '마지막 저장 주' : '지난주'} 대비 초과/통과</h2>
        {comparison && comparison.sameWall ? (
          <>
            <p className="watch-delta-line" data-testid="watch-delta">
              {comparison.isPreviousWeek ? '지난주' : '마지막 저장 주'} <b>{comparison.prevWeekLabel}</b> ({comparison.prevWeekStart} 측정) → 이번 주{' '}
              <b>{comparison.currWeekLabel}</b> ({comparison.currWeekStart} 측정) · 내 벽 {wallPreset.name} {wallPreset.short} {comparison.currWall.cm} cm · 출처:{' '}
              <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer noopener" className="link-line">
                GenRank.com ↗
              </a>
            </p>
            {!comparison.isPreviousWeek && (
              <p className="spec-foot">
                마지막으로 저장한 주가 직전 주(7일 전)가 아니라 {comparison.prevWeekStart} 주라서 ‘지난주’ 대신 ‘마지막 저장 주’로 표시합니다.
              </p>
            )}
            <dl className="watch-now-stats watch-delta-stats">
              <div>
                <dt>야간 기준 초과</dt>
                <dd>
                  <b>{comparison.prevOver} → {comparison.currOver}</b>
                </dd>
                <span className={comparison.deltaOver > 0 ? 'is-worse' : comparison.deltaOver < 0 ? 'is-better' : ''}>
                  {comparison.deltaOver === 0 ? '변화 없음' : comparison.deltaOver > 0 ? `+${comparison.deltaOver}개 늘어남` : `${comparison.deltaOver}개 줄어듦`}
                </span>
              </div>
              <div>
                <dt>통과 (40 dB 이하)</dt>
                <dd>
                  <b>{comparison.prevPass} → {comparison.currPass}</b>
                </dd>
                <span className={comparison.deltaPass > 0 ? 'is-better' : comparison.deltaPass < 0 ? 'is-worse' : ''}>
                  {comparison.deltaPass === 0 ? '변화 없음' : comparison.deltaPass > 0 ? `+${comparison.deltaPass}개 늘어남` : `${comparison.deltaPass}개 줄어듦`}
                </span>
              </div>
            </dl>
            <ul className="watch-delta-cats">
              {comparison.byCategory.map((d) => {
                const c = categories.find((x) => x.id === d.id);
                return (
                  <li key={d.id}>
                    <b>{c?.shortName ?? d.id}</b> 초과 {d.prevOver} → {d.currOver}{' '}
                    <span className={d.deltaOver > 0 ? 'is-worse' : d.deltaOver < 0 ? 'is-better' : ''}>
                      ({d.deltaOver === 0 ? '0' : d.deltaOver > 0 ? `+${d.deltaOver}` : d.deltaOver})
                    </span>
                  </li>
                );
              })}
            </ul>
            {comparison.newlyOver.length > 0 || comparison.newlyPass.length > 0 ? (
              <div className="watch-moved">
                {comparison.newlyOver.length > 0 && (
                  <p className="watch-newly watch-newly--over">
                    새로 기준 초과: <b>{comparison.newlyOver.map((s) => nameOf.get(s) ?? s).join(' · ')}</b>
                  </p>
                )}
                {comparison.newlyPass.length > 0 && (
                  <p className="watch-newly watch-newly--pass">
                    새로 통과: <b>{comparison.newlyPass.map((s) => nameOf.get(s) ?? s).join(' · ')}</b>
                  </p>
                )}
              </div>
            ) : (
              <p className="watch-unchanged">제품별 초과/통과가 바뀐 항목은 없습니다.</p>
            )}
            <p className="spec-foot">
              이 비교는 이 기기에 저장된 지난 스냅샷({comparison.prevWeekStart}, 저장 시각 {formatSavedAt(prevSnap?.savedAt)})과 현재 사이트의
              스냅샷({comparison.currWeekStart})을 같은 벽 조건으로 다시 계산한 결과입니다. 과거 주차를 지어내지 않습니다.
            </p>
          </>
        ) : comparison && !comparison.sameWall ? (
          <div className="watch-nochange" role="status">
            <p>
              지난 저장 스냅샷({comparison.prevWeekLabel} · {comparison.prevWeekStart})은 다른 벽(
              {WALLS[comparison.prevWall.wallId].name} {comparison.prevWall.cm} cm) 기준이라 지금 벽({wallPreset.name} {wall.cm} cm)과 비교하지
              않습니다. 이번 주 기준을 새로 저장했습니다 — 다음 측정 주({next.nextWeekLabel} · {next.nextWeekStart} 측정)부터 같은 벽 기준으로 비교합니다.
            </p>
          </div>
        ) : (
          <div className="watch-nochange" role="status" data-testid="watch-no-prev">
            <p>
              아직 비교할 지난 저장 스냅샷이 없습니다.{' '}
              {storageBlocked ? (
                <b>이 브라우저에서는 저장이 막혀 이번 방문에서만 유지됩니다 — 페이지를 닫으면 이번 주 스냅샷도 남지 않습니다.</b>
              ) : (
                <>이번 주(<b>{weekLabel} · {weekStart} 측정</b>) 내 벽 상태를 이 기기에 저장해 두었습니다.</>
              )}
              다음 측정 주(<b>{next.nextWeekLabel} · {next.nextWeekStart} 측정</b>) 스냅샷이 수집·검토 후 사이트에 반영되면 이 화면이 직전 주면 <b>지난주 대비</b>,
              건너뛴 경우엔 <b>마지막 저장 주 대비</b> 초과/통과 변화와 새로 기준을 넘은 제품을 보여줍니다.
            </p>
            <p className="spec-foot">
              저장된 주차 {snapCount}개 · 저장 위치 이 브라우저(localStorage <code>{WATCH_STORAGE_KEY}</code>) · 계정·서버 전송 없음
            </p>
          </div>
        )}
      </section>

      <section className="item-panel watch-panel watch-next" aria-labelledby="watch-next-title">
        <h2 id="watch-next-title">5. 다음 측정 주 알림</h2>
        <p className="watch-next-badge" data-testid="watch-next-badge">
          다음 측정 주 <b>{next.nextWeekLabel}</b> · {next.nextWeekStart} 측정 → 수집 예약 <b>{next.refreshLabel}</b> · 검토 후 병합·반영
        </p>
        <p className="item-p">
          매주 월요일 09:00(KST)에 GitHub Actions가 GenRank.com API v2에서 5개 카테고리 스냅샷을 수집해 PR을 열고, 사람이 검토 후 병합하면 이 사이트에 반영됩니다(09:00은 수집 예약 시각이며 반영 시각은 병합 시점).
          캘린더에 넣어 두면 그 주에 와서 “주간 변화 확인”을 바로 볼 수 있습니다.
        </p>
        <div className="watch-save-row">
          <button type="button" className="btn-solid" onClick={downloadIcs} data-testid="watch-ics">
            {icsDone ? '캘린더 파일 내려받음 ✓ 다시 받기' : '주간 리마인드 .ics 다운로드'}
          </button>
          <span className="spec-foot">파일명 {reminderFileName(weekStart)} · 매주 월요일 09:00 KST · 12주 반복</span>
        </div>
      </section>
    </div>
  );
}

function formatSavedAt(iso: string | undefined): string {
  if (!iso) return '방금';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '방금';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

