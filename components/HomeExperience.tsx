'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LabState } from '@/lib/data';
import { clampWallCm, loadSavedWall, storeSavedWall, type SavedWall } from '@/lib/prefs';
import type { CategoryView } from '@/lib/types';
import { KnockHero } from './KnockHero';
import { WallLab } from './WallLab';

interface Props {
  initial: LabState;
  categories: CategoryView[];
  weekLabel: string;
  weekStart: string;
  /** URL에 w·t가 명시돼 있으면 저장된 벽보다 URL을 우선한다 */
  hasExplicitWall: boolean;
}

/**
 * 첫 화면(두드림 진단)과 계측기가 같은 "내 벽" 상태를 공유한다.
 * 고른 벽(두드림 결과 포함)은 localStorage에 저장되어 다시 열면 첫 화면·계측기에 바로 적용된다.
 */
export function HomeExperience({ initial, categories, weekLabel, weekStart, hasExplicitWall }: Props) {
  const [state, setState] = useState<LabState>(initial);
  const [saved, setSaved] = useState<SavedWall | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const s = loadSavedWall(storage);
    setSaved(s);
    if (s && !hasExplicitWall) {
      setState((prev) => ({ ...prev, wallId: s.wallId, cm: clampWallCm(s.wallId, s.cm) }));
    }
  }, [hasExplicitWall]);

  const persist = useCallback((wallId: SavedWall['wallId'], cm: number) => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    setSaved(storeSavedWall(storage, wallId, cm));
  }, []);

  const applyWall = useCallback(
    (wallId: SavedWall['wallId'], cm: number) => {
      persist(wallId, cm);
      setState((prev) => ({ ...prev, wallId, cm: clampWallCm(wallId, cm) }));
    },
    [persist],
  );

  const handleChange = useCallback(
    (next: LabState) => {
      const prev = stateRef.current;
      if (next.wallId !== prev.wallId || next.cm !== prev.cm) persist(next.wallId, next.cm);
      setState(next);
    },
    [persist],
  );

  return (
    <>
      <KnockHero onApplyWall={applyWall} saved={saved} />
      <WallLab value={state} onChange={handleChange} categories={categories} weekLabel={weekLabel} weekStart={weekStart} />
    </>
  );
}
