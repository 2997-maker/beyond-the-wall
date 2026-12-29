'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BASIS_LABEL,
  NIGHT_AIR_LEQ_DB,
  SPECTRUM_LABEL,
  WALLS,
  WALL_ORDER,
  audioCutoffHz,
  audioWallGain,
  formatDb,
  leq5MinDb,
  meterPercent,
  sourceBandLevels,
  throughBandLevels,
  throughWallDb,
  verdictOf,
  type WallId,
} from '@/lib/acoustics';
import { WallAudioEngine, type AudioMode, type AudioSettings } from '@/lib/audio';
import {
  closestInCategory,
  itemSearchLinks,
  otherCategoryPasses,
  passRequirement,
  passingAlternatives,
  sameCategoryPassingCount,
} from '@/lib/alternatives';
import { categoryHref, compareHref, itemHref, meterHref, nightOrder, type LabState } from '@/lib/data';
import { clampWallCm, loadSavedWall, storeSavedWall } from '@/lib/prefs';
import { genrankCategoryUrl, genrankEntityUrl, getSiteUrl } from '@/lib/site';
import type { CategoryView } from '@/lib/types';
import { CompareTrayBar, TrayButton } from './CompareTray';
import { ConnectionStatus } from './ConnectionStatus';
import { Sheet } from './Sheet';
import { SpectrumBars } from './SpectrumBars';
import { VerdictCard } from './VerdictCard';

interface Props {
  initial: LabState;
  categories: CategoryView[];
  weekLabel: string;
  weekStart: string;
  /** URL에 w·t가 명시돼 있으면 저장된 벽보다 URL을 우선한다 */
  hasExplicitWall: boolean;
}

/**
 * 계측기 화면(`/meter`) — 벽이 정해져 들어오는 실제 계측기.
 * 중앙에 큰 dB(A) 숫자와 벽 단면·두께 슬라이더, 옆/아래에 듣기·동작·제품 선택 목록.
 * 벽 변경은 바텀시트(데스크톱에서는 다이얼로그)로 분리하고, 판정 카드는 모달로 띄운다.
 */
export function MeterApp({ initial, categories, weekLabel, weekStart, hasExplicitWall }: Props) {
  const [state, setState] = useState<LabState>(initial);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [sortMode, setSortMode] = useState<'ai' | 'night'>('ai');
  const [onlyPass, setOnlyPass] = useState(false);
  /** 제조사 공식·제3자 실측 dB만 보기 (추정 제외) */
  const [onlyMeasured, setOnlyMeasured] = useState(false);
  const [audioMode, setAudioMode] = useState<AudioMode>('wall');
  const [playing, setPlaying] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [wallOpen, setWallOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [origin, setOrigin] = useState(getSiteUrl());
  const engineRef = useRef<WallAudioEngine | null>(null);

  const { categoryId: catId, itemSlug, wallId, cm } = state;
  const category = categories.find((c) => c.id === catId) ?? categories[0];
  const item = category.items.find((i) => i.slug === itemSlug) ?? category.items[0];
  const wall = WALLS[wallId];

  const db = useMemo(
    () => throughWallDb(item.spec.sourceDb, item.spec.spectrum, wall, cm),
    [item.spec.sourceDb, item.spec.spectrum, wall, cm],
  );
  const verdict = useMemo(() => verdictOf(db), [db]);
  const nightRows = useMemo(() => nightOrder(category, wallId, cm), [category, wallId, cm]);
  const currentRow = nightRows.find((r) => r.item.slug === item.slug) ?? nightRows[0];
  const flips = nightRows.filter((r) => r.delta !== 0 && !r.tied).length;
  const passRows = nightRows.filter((r) => r.db <= NIGHT_AIR_LEQ_DB);
  // 결과를 보고 바로 할 일 — 이 벽을 통과하는 대안(같은 카테고리 우선)과 외부 검색 링크
  const alternatives = useMemo(
    () => passingAlternatives(categories, item, wallId, cm, 3),
    [categories, item, wallId, cm],
  );
  const samePassCount = useMemo(
    () => sameCategoryPassingCount(categories, item, wallId, cm),
    [categories, item, wallId, cm],
  );
  // 같은 카테고리 통과 제품이 없을 때: 기준에 가장 가까운 같은 용도 제품과 '통과하려면 필요한 조건'
  const closest = useMemo(
    () => (samePassCount === 0 ? closestInCategory(categories, item, wallId, cm, 2) : []),
    [categories, item, wallId, cm, samePassCount],
  );
  const closestReq = useMemo(
    () => closest.map((c) => ({ ...c, req: passRequirement(c.item, wallId, cm) })),
    [closest, wallId, cm],
  );
  const otherPassCount = useMemo(
    () => otherCategoryPasses(categories, item, wallId, cm).length,
    [categories, item, wallId, cm],
  );
  const shortCat = category.shortName.replace(/·.*$/, '');
  const searchLinks = useMemo(() => itemSearchLinks(item), [item]);
  const allProducts = useMemo(
    () => categories.flatMap((c) => c.items.map((it) => ({ slug: it.slug, name: it.name }))),
    [categories],
  );

  const sortedRows = useMemo(() => {
    const rows = nightRows.map((r) => ({
      item: r.item,
      db: r.db,
      nightRank: r.nightRank,
      tied: r.tied,
      delta: r.delta,
    }));
    if (sortMode === 'night') return rows.sort((a, b) => a.nightRank - b.nightRank || a.item.rank - b.item.rank);
    return rows.sort((a, b) => a.item.rank - b.item.rank);
  }, [nightRows, sortMode]);

  const listRows = sortedRows.filter(
    (r) => (!onlyPass || r.db <= NIGHT_AIR_LEQ_DB) && (!onlyMeasured || r.item.spec.basis !== 'estimate'),
  );
  const measuredRows = sortedRows.filter((r) => r.item.spec.basis !== 'estimate');
  const estimateRows = sortedRows.filter((r) => r.item.spec.basis === 'estimate');
  const bothFilters = onlyPass && onlyMeasured;

  const bandSource = useMemo(() => sourceBandLevels(item.spec.sourceDb, item.spec.spectrum), [item]);
  const bandThrough = useMemo(
    () =>
      throughBandLevels(item.spec.sourceDb, item.spec.spectrum, wall, cm).map((v) => Math.max(0, v)),
    [item, wall, cm],
  );
  const cutoff = audioCutoffHz(wall, cm);
  const wallGain = audioWallGain(db, item.spec.sourceDb);
  const settings: AudioSettings = useMemo(
    () => ({ mode: audioMode, cutoffHz: cutoff, gain: wallGain }),
    [audioMode, cutoff, wallGain],
  );

  const shareUrl = `${origin}/meter?c=${catId}&i=${item.rank}&w=${wallId}&t=${cm}`;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // 저장된 내 벽을 처음에 한 번 불러온다 (URL에 w·t가 있으면 URL 우선)
  useEffect(() => {
    if (hasExplicitWall) return;
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const s = loadSavedWall(storage);
    if (s) {
      setState((prev) => ({ ...prev, wallId: s.wallId, cm: clampWallCm(s.wallId, s.cm) }));
    }
  }, [hasExplicitWall]);

  // 주소창에 현재 상태를 반영해 공유·뒤로가기가 그대로 통하게 한다
  useEffect(() => {
    const url = `/meter?c=${catId}&i=${item.rank}&w=${wallId}&t=${cm}`;
    window.history.replaceState(null, '', url);
  }, [catId, item.rank, wallId, cm]);

  // 재생 중 벽·두께·모드·카테고리 변경을 소리 필터에 실시간 반영
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.isPlaying) return;
    void engine.update(settings, catId).catch(() => undefined);
  }, [settings, catId]);

  useEffect(() => {
    return () => {
      const engine = engineRef.current;
      if (engine) void engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const persistWall = useCallback((nextWallId: WallId, nextCm: number) => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    storeSavedWall(storage, nextWallId, nextCm);
  }, []);

  const applyState = useCallback(
    (next: LabState) => {
      const prev = stateRef.current;
      if (next.wallId !== prev.wallId || next.cm !== prev.cm) persistWall(next.wallId, next.cm);
      setState(next);
    },
    [persistWall],
  );

  const selectCategory = useCallback(
    (id: string) => {
      const next = categories.find((c) => c.id === id);
      if (!next) return;
      const wantedRank = item.rank;
      const nextItem = next.items.find((it) => it.rank === wantedRank) ?? next.items[0];
      applyState({ categoryId: next.id, itemSlug: nextItem.slug, wallId, cm });
      setSortMode('ai');
      setOnlyPass(false);
      setOnlyMeasured(false);
    },
    [applyState, categories, cm, item.rank, wallId],
  );

  const selectWall = useCallback(
    (id: WallId) => {
      applyState({ categoryId: catId, itemSlug: item.slug, wallId: id, cm: WALLS[id].defaultCm });
    },
    [applyState, catId, item.slug],
  );

  const onRange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = Number(e.target.value);
      if (!Number.isFinite(v)) return;
      applyState({
        categoryId: catId,
        itemSlug: item.slug,
        wallId,
        cm: Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(v))),
      });
    },
    [applyState, catId, item.slug, wall.maxCm, wall.minCm, wallId],
  );

  const selectItem = useCallback(
    (slug: string) => {
      if (slug === item.slug) return;
      applyState({ categoryId: catId, itemSlug: slug, wallId, cm });
      requestAnimationFrame(() => {
        if (window.scrollY > 160) {
          document.getElementById('meter')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    },
    [applyState, catId, cm, item.slug, wallId],
  );

  const togglePlay = useCallback(async () => {
    setAudioNotice(null);
    if (playing) {
      engineRef.current?.stop();
      setPlaying(false);
      return;
    }
    try {
      if (!engineRef.current) engineRef.current = new WallAudioEngine();
      await engineRef.current.start(catId, settings);
      setPlaying(true);
    } catch {
      setPlaying(false);
      setAudioNotice('이 브라우저에서는 소리를 재생할 수 없습니다. dB 값으로 계속 확인해 주세요.');
    }
  }, [catId, playing, settings]);

  return (
    <main className="meter-page" id="meter">
      <header className="meter-head">
        <div className="meter-head-text">
          <p className="eyebrow">
            AI 순위 {weekStart} 측정 · <span className="nowrap">{weekLabel}</span>
          </p>
          <h1 className="meter-title">밤 11시 벽 너머 계측기</h1>
        </div>
        <button
          type="button"
          className="wall-btn"
          onClick={() => setWallOpen(true)}
          aria-haspopup="dialog"
          aria-label={`벽 바꾸기 — 지금 ${wall.name} ${cm} cm`}
        >
          <small>벽 바꾸기</small>
          <b>
            {wall.name} · {cm} cm
          </b>
        </button>
      </header>

      <div className="meter-rail" role="tablist" aria-label="가전 카테고리 5종">
        {categories.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === catId}
            className={`rail-tab ${c.id === catId ? 'on' : ''}`}
            onClick={() => selectCategory(c.id)}
          >
            <span className="rail-no">0{idx + 1}</span>
            <span className="rail-name">{c.shortName.replace(/·.*$/, '')}</span>
            <span className="rail-count">{c.items.length}</span>
          </button>
        ))}
      </div>

      <div className="meter-grid">
        <div className="meter-col meter-col--inst">
          <div className="meter-scene">
            <p className="inst-scene">
              밤 11시 · {wall.name} {wall.short} <b>{cm} cm</b> · 옆집 1 m → 내 방 1 m
            </p>
          </div>

          <div className="wallviz meter-viz" aria-hidden="true">
            <div className="wallviz-side wallviz-side--up">
              <span className="wallviz-tag">옆집</span>
              <span className="wallviz-dev">{item.name}</span>
            </div>
            <div className="wallviz-slab" style={{ height: `${Math.round(18 + cm * 2.6)}px` }}>
              <span className="wallviz-mat">{wall.short}</span>
              <span className="wallviz-dim">{cm} cm</span>
            </div>
            <div className="wallviz-side wallviz-side--down">
              <span className="wallviz-tag">내 방</span>
              <span className="wallviz-me">침대에서 1 m</span>
            </div>
          </div>

          <div className="thick meter-thick">
            <div className="thick-head">
              <label htmlFor="wall-cm" className="lab-label">
                벽 두께
              </label>
              <span className="thick-val">
                <b>{cm}</b> cm
              </span>
            </div>
            <input
              id="wall-cm"
              type="range"
              className="range"
              min={wall.minCm}
              max={wall.maxCm}
              step={1}
              value={cm}
              onChange={onRange}
              aria-valuetext={`${cm} 센티미터`}
            />
            <div className="range-scale" aria-hidden="true">
              <span>{wall.minCm} cm</span>
              <span>{wall.material}</span>
              <span>{wall.maxCm} cm</span>
            </div>
          </div>

          <div className="readout">
            <div className="readout-main">
              <span className="readout-num" data-verdict={verdict.id}>
                {db <= 0 ? '0' : db.toFixed(1)}
              </span>
              <span className="readout-unit">{db <= 0 ? 'dB(A) 미만' : 'dB(A)'}</span>
            </div>
            <span className={`verdict verdict--${verdict.id}`}>
              {verdict.label}
              <small>{verdict.stamp}</small>
            </span>
          </div>

          <div className="evidence-row">
            <p className="inst-evidence">{item.evidence}</p>
            <button type="button" className="info-btn" onClick={() => setInfoOpen(true)} aria-haspopup="dialog">
              이 숫자를 읽는 법
            </button>
          </div>

          <div className="gauge" aria-hidden="true">
            <div className="gauge-track">
              <span className="gauge-fill" style={{ width: `${meterPercent(db)}%` }} />
              <span className="gauge-limit" style={{ left: `${((NIGHT_AIR_LEQ_DB - 20) / 40) * 100}%` }} />
            </div>
            <div className="gauge-scale">
              <span>20</span>
              <span>30</span>
              <span>40 · 야간 기준</span>
              <span>50</span>
              <span>60</span>
            </div>
          </div>

          <div className="flip-line">
            <span className="flip-chip">AI {item.rank}위</span>
            <span className="flip-arrow" aria-hidden="true">
              →
            </span>
            <span className="flip-chip flip-chip--night">
              밤 벽 너머 {currentRow.nightRank}위{currentRow.tied ? ' (공동)' : ''}
            </span>
            {currentRow.delta !== 0 && !currentRow.tied && (
              <span className={`flip-delta ${currentRow.delta > 0 ? 'up' : 'down'}`}>
                {currentRow.delta > 0 ? `▲${currentRow.delta}` : `▼${-currentRow.delta}`}
              </span>
            )}
            <span className="flip-note">이 카테고리 10개 중</span>
          </div>

          {item.spec.dutySec && (
            <p className="inst-burst">
              1회 {item.spec.dutyLabel ?? '작동'} 약 {item.spec.dutySec}초 · 그 순간이 5분 내내 이어졌다고 놓은 보수적 비교 → 5분 등가{' '}
              <b>{formatDb(leq5MinDb(db, item.spec.dutySec))} dB(A)</b>
            </p>
          )}

          <p className="inst-meta">
            {item.spec.kind} · GenRank 점수 <b>{item.score.toFixed(1)}</b> · AI 6곳 중{' '}
            <b>
              {item.mentions}/{item.trials}
            </b>
            회 언급 ·{' '}
            <a href={genrankCategoryUrl(category.key)} target="_blank" rel="noreferrer noopener" className="inst-genrank">
              GenRank.com {category.shortName} 랭킹 ↗
            </a>
          </p>

          <section className="next-step" aria-labelledby="next-title">
            <header className="next-head">
              <p className="eyebrow">결과를 보고 할 일</p>
              <h2 id="next-title" className="next-title">
                이 벽({wall.name} {wall.short} {cm} cm) 기준 다음 행동
              </h2>
            </header>
            <div className="next-primary-row">
              <Link
                href={compareHref({ c: catId, i: item.rank, w: wallId, t: cm })}
                className="next-primary"
                data-testid="compare-cta"
              >
                {samePassCount > 0
                  ? `지금 선택 vs 40 dB 이하 ${shortCat} 대안 ${samePassCount}개 비교 →`
                  : `이 벽 통과 ${shortCat} 0개 — 가장 조용한 ${shortCat}와 비교 →`}
              </Link>
              <button type="button" className="act-btn" onClick={() => setCardOpen(true)} aria-haspopup="dialog">
                판정 카드 저장·공유
              </button>
            </div>

            <div className="next-alts">
              <p className="next-sub">
                {samePassCount > 0
                  ? `같은 카테고리에서 이 벽을 통과하는 제품 (${samePassCount}개 중 AI 순위순)`
                  : `같은 카테고리(${shortCat}) 통과 0개 — 기준에 가장 가까운 제품과 필요한 조건`}
              </p>
              {alternatives.length > 0 ? (
                <ol className="next-alt-list">
                  {alternatives.map((a) => (
                    <li key={a.item.slug} className="next-alt">
                      <span className="next-alt-flag">같은 카테고리</span>
                      <Link
                        href={compareHref({ c: a.item.categoryId, i: a.item.rank, w: wallId, t: cm })}
                        className="next-alt-name"
                      >
                        {a.item.name}
                      </Link>
                      <span className="next-alt-db" data-verdict={a.db <= 0 ? 'silent' : 'below'}>
                        {formatDb(a.db)} dB
                      </span>
                      <span className="next-alt-meta">
                        AI {a.item.rank}위 → 밤 {a.nightRank}위{a.tied ? '(공동)' : ''} · {a.item.evidence}
                      </span>
                      <span className="next-alt-links">
                        <Link href={meterHref({ c: a.item.categoryId, i: a.item.rank, w: wallId, t: cm })}>측정기에서 보기</Link>
                        <a href={genrankEntityUrl(a.item.entityId)} target="_blank" rel="noreferrer noopener">
                          GenRank 원문 ↗
                        </a>
                        <TrayButton slug={a.item.slug} name={a.item.name} />
                        <a href={itemSearchLinks(a.item).danawa} target="_blank" rel="noreferrer noopener">
                          다나와 가격 ↗
                        </a>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <ul className="next-alt-list">
                  {closestReq.map((c) => (
                    <li key={c.item.slug} className="next-alt next-alt--closest">
                      <span className="next-alt-flag">같은 카테고리 · 최근접</span>
                      <Link
                        href={compareHref({ c: c.item.categoryId, i: c.item.rank, w: wallId, t: cm })}
                        className="next-alt-name"
                      >
                        {c.item.name}
                      </Link>
                      <span className="next-alt-db" data-verdict="over">
                        {formatDb(c.db)} dB
                      </span>
                      <span className="next-alt-meta">
                        기준까지 −{c.needReduceDb.toFixed(1)} dB 부족 ·{' '}
                        {c.req
                          ? c.req.kind === 'thicker'
                            ? `이 벽 두께를 ${c.req.cm} cm로 늘리면 ${formatDb(c.req.db)} dB로 통과`
                            : `${WALLS[c.req.wallId].name} ${WALLS[c.req.wallId].short} ${c.req.cm} cm면 ${formatDb(c.req.db)} dB로 통과`
                          : '이 벽 범위에서는 통과하지 못합니다'}
                      </span>
                      <span className="next-alt-links">
                        <Link href={meterHref({ c: c.item.categoryId, i: c.item.rank, w: wallId, t: cm })}>측정기에서 보기</Link>
                        <a href={genrankEntityUrl(c.item.entityId)} target="_blank" rel="noreferrer noopener">
                          GenRank 원문 ↗
                        </a>
                        <TrayButton slug={c.item.slug} name={c.item.name} />
                        <a href={itemSearchLinks(c.item).danawa} target="_blank" rel="noreferrer noopener">
                          다나와 가격 ↗
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {samePassCount === 0 && otherPassCount > 0 && (
                <p className="next-other">
                  다른 카테고리(용도가 다른 제품) 중 이 벽을 통과하는 제품 {otherPassCount}개는{' '}
                  <Link href={compareHref({ c: catId, i: item.rank, w: wallId, t: cm })}>비교 페이지</Link>에 참고로 따로 모았습니다.
                </p>
              )}
            </div>

            <div className="next-shop">
              <p className="next-sub">공식 스펙·가격 검색 · 비교함</p>
              <div className="next-shop-links">
                <a className="shop-link" href={searchLinks.naver} target="_blank" rel="noreferrer noopener">
                  네이버에서 {item.name} 가격·스펙 검색 ↗
                </a>
                <a className="shop-link" href={searchLinks.danawa} target="_blank" rel="noreferrer noopener">
                  다나와에서 {item.name} 가격·스펙 검색 ↗
                </a>
                <TrayButton slug={item.slug} name={item.name} className="tray-btn--inline" />
              </div>
            </div>
          </section>
        </div>

        <aside className="meter-col meter-col--side" aria-label="소리 듣기와 동작">
          <div className="listen">
            <div className="listen-head">
              <span className="lab-label">벽 너머 미리 듣기</span>
              <span className="listen-kind">{SPECTRUM_LABEL[item.spec.spectrum]}</span>
            </div>
            <div className="listen-row">
              <button
                type="button"
                className={`playbtn ${playing ? 'is-on' : ''}`}
                onClick={() => void togglePlay()}
                aria-pressed={playing}
              >
                <span className="playbtn-ico" aria-hidden="true">
                  {playing ? '■' : '▶'}
                </span>
                {playing ? '정지' : '소리 듣기'}
              </button>
              <div className="seg" role="group" aria-label="듣기 모드">
                <button
                  type="button"
                  aria-pressed={audioMode === 'raw'}
                  className={audioMode === 'raw' ? 'on' : ''}
                  onClick={() => setAudioMode('raw')}
                >
                  원본
                </button>
                <button
                  type="button"
                  aria-pressed={audioMode === 'wall'}
                  className={audioMode === 'wall' ? 'on' : ''}
                  onClick={() => setAudioMode('wall')}
                >
                  벽 통과
                </button>
              </div>
            </div>
            {playing && (
              <p className="listen-hint" role="status">
                이어폰은 작은 음량으로 · 합성음, 음색과 상대 크기만 재생
              </p>
            )}
            {audioNotice && (
              <p className="listen-warn" role="alert">
                {audioNotice}
              </p>
            )}
            <SpectrumBars source={bandSource} through={bandThrough} />
          </div>

          <div className="lab-actions">
            <button
              type="button"
              className={`act-btn ${onlyPass ? 'on' : ''}`}
              aria-pressed={onlyPass}
              onClick={() => setOnlyPass((v) => !v)}
            >
              40 dB 이하만 보기 <b>{passRows.length}/{nightRows.length}</b>
            </button>
            <button
              type="button"
              className={`act-btn ${onlyMeasured ? 'on' : ''}`}
              aria-pressed={onlyMeasured}
              onClick={() => setOnlyMeasured((v) => !v)}
              data-testid="only-measured"
            >
              실측만 보기 <b>{measuredRows.length}/{nightRows.length}</b>
            </button>
            <button type="button" className="act-btn" onClick={() => setCardOpen(true)} aria-haspopup="dialog">
              판정 카드
            </button>
          </div>

          <div className="inst-links">
            <Link href={itemHref(item.slug)} className="link-line">
              제품 상세 →
            </Link>
            <a href={genrankEntityUrl(item.entityId)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank 원문 ↗
            </a>
          </div>
          <p className="inst-source">
            출처: GenRank.com ({weekLabel}, {weekStart} 측정) · AI 6곳 중 {item.mentions}/{item.trials}회 언급
          </p>
        </aside>
      </div>

      <section className="pick" aria-labelledby="pick-title">
        <header className="pick-head">
          <div>
            <p className="eyebrow">
              {category.name} · GENRANK AI 상위 {nightRows.length}개 ·{' '}
              <a href={genrankCategoryUrl(category.key)} target="_blank" rel="noreferrer noopener" className="pick-srclink">
                GenRank.com 카테고리 원문 ↗
              </a>
            </p>
            <h2 id="pick-title" className="pick-title">
              {category.shortName} 상위 10개
            </h2>
          </div>
          <div className="seg seg--sort" role="group" aria-label="목록 정렬">
            <button
              type="button"
              aria-pressed={sortMode === 'ai'}
              className={sortMode === 'ai' ? 'on' : ''}
              onClick={() => setSortMode('ai')}
            >
              AI 순위
            </button>
            <button
              type="button"
              aria-pressed={sortMode === 'night'}
              className={sortMode === 'night' ? 'on' : ''}
              onClick={() => setSortMode('night')}
            >
              밤 통과 순위
            </button>
          </div>
        </header>
        <p className="block-note">
          이 벽({wall.name} {cm} cm)에서 순위가 바뀐 제품 <b>{flips}/10</b>{' '}
          <small>(같은 dB 공동 순위는 제외)</small>
          {' · '}실측 dB <b>{measuredRows.length}</b>개(제조사 공식·제3자) · 추정 <b>{estimateRows.length}</b>개
          {bothFilters
            ? ` · 실측 + 40 dB 이하 동시 조건 ${listRows.length}개만 표시 중`
            : onlyPass
              ? ` · 40 dB 이하 ${passRows.length}개만 표시 중`
              : onlyMeasured
                ? ` · 실측 ${measuredRows.length}개만 표시 중`
                : ''}
        </p>
        <p className="pick-note">
          옆 숫자는 밤 11시 {wall.name} {wall.short} {cm} cm 벽 너머 벽 통과 예상 dB(A)입니다. 10개는 모델·시리즈·브랜드 항목을 포함한 GenRank AI
          상위 10개 항목이고, ↗는 GenRank.com 원문입니다. 각 행의 배지는 소음원 dB 근거(공식·제3자 실측·추정)입니다. 벽 통과 dB는 질량법칙 근사 추정치입니다.
        </p>
        <div className="pick-body">
          {listRows.length === 0 ? (
            <div className="plist-empty" role="status" data-testid="plist-empty">
              {onlyMeasured && measuredRows.length === 0 ? (
                <>
                  <p>
                    이 카테고리 상위 {nightRows.length}개는 모두 제조사 dB가 공개되지 않아 <b>실측 0/{nightRows.length}</b> — 전부 추정으로 계산했습니다. 실측만 보기를
                    끄면 추정 결과를 볼 수 있고, 추정에는 ‘추정’ 배지가 붙습니다.
                  </p>
                  <div className="next-primary-row">
                    <button type="button" className="act-btn" onClick={() => setOnlyMeasured(false)}>
                      실측만 보기 끄기
                    </button>
                    <Link href={compareHref({ c: catId, i: item.rank, w: wallId, t: cm })} className="link-line">
                      전체 50개 중 통과 대안 보기 →
                    </Link>
                  </div>
                </>
              ) : bothFilters ? (
                <>
                  <p>
                    조건을 둘 다 켜면 이 벽에서 표시할 제품이 없습니다 — 실측(제조사 공식·제3자) {measuredRows.length}개 · 40 dB 이하 {passRows.length}개 중{' '}
                    <b>동시에 만족하는 제품 0개</b>. 필터를 하나만 켜 보세요.
                  </p>
                  <div className="next-primary-row">
                    <button type="button" className="act-btn" onClick={() => setOnlyPass(false)}>
                      40 dB 이하만 보기 끄기
                    </button>
                    <button type="button" className="act-btn" onClick={() => setOnlyMeasured(false)}>
                      실측만 보기 끄기
                    </button>
                    <Link href={compareHref({ c: catId, i: item.rank, w: wallId, t: cm })} className="link-line">
                      전체 50개 중 통과 대안 보기 →
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    이 벽에서 40 dB 이하로 들리는 제품이 없습니다 ({passRows.length}/{nightRows.length}). 벽 구조를 바꾸거나 더 두껍게 해 보세요.
                  </p>
                  <div className="next-primary-row">
                    <button type="button" className="act-btn" onClick={() => setWallOpen(true)} aria-haspopup="dialog">
                      벽 바꾸기
                    </button>
                    <Link href={compareHref({ c: catId, i: item.rank, w: wallId, t: cm })} className="link-line">
                      전체 50개 중 통과 대안 보기 →
                    </Link>
                  </div>
                </>
              )}
            </div>
          ) : (
            <ol className="plist">
              {listRows.map((row) => (
                <li key={row.item.slug} className="pitem">
                  <button
                    type="button"
                    className={`prow ${row.item.slug === item.slug ? 'on' : ''}`}
                    aria-pressed={row.item.slug === item.slug}
                    onClick={() => selectItem(row.item.slug)}
                  >
                    <span className="prow-rank">{sortMode === 'ai' ? row.item.rank : row.nightRank}</span>
                    <span className="prow-body">
                      <span className="prow-name">{row.item.name}</span>
                      <span className="prow-sub">
                        {row.item.spec.kind} · AI {row.item.rank}위
                        {row.delta !== 0
                          ? ` · 밤 ${row.nightRank}위${row.tied ? '(공동)' : ''} ${row.delta > 0 ? `▲${row.delta}` : `▼${-row.delta}`}`
                          : ''}{' '}
                        <span className={`basis basis--${row.item.spec.basis} prow-basis`}>{BASIS_LABEL[row.item.spec.basis]}</span>
                      </span>
                    </span>
                    <span className="prow-db">
                      {row.db <= 0 ? '0 미만' : row.db.toFixed(1)}
                      <small>dB</small>
                    </span>
                  </button>
                  <a
                    className="prow-src"
                    href={genrankEntityUrl(row.item.entityId)}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`${row.item.name} GenRank 원문`}
                  >
                    ↗
                  </a>
                </li>
              ))}
            </ol>
          )}
        </div>
        <p className="plist-foot">
          출처: GenRank.com ({weekLabel}, {weekStart} 측정) · 야간 기준 40 dB(A) 이하 {passRows.length}/{nightRows.length} ·{' '}
          <Link href={categoryHref(category.id)}>카테고리 페이지 →</Link> ·{' '}
          <Link href="/items">상위 50 전체 →</Link>
        </p>
      </section>

      <CompareTrayBar
        wallId={wallId}
        cm={cm}
        products={allProducts}
        current={{ catId, rank: item.rank }}
      />
      <ConnectionStatus weekLabel={weekLabel} weekStart={weekStart} />

      <Sheet
        open={wallOpen}
        onClose={() => setWallOpen(false)}
        title="벽 바꾸기"
        kicker={`지금 내 벽 · ${wall.name} · ${wall.material} ${cm} cm`}
      >
        <div className="presets" role="group" aria-label="벽 프리셋">
          {WALL_ORDER.map((id) => {
            const w = WALLS[id];
            const on = id === wallId;
            return (
              <button
                key={id}
                type="button"
                className={`preset ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => selectWall(id)}
              >
                <span className="preset-name">{w.name}</span>
                <span className="preset-mat">{w.material}</span>
                <span className="preset-cm">기본 {w.defaultCm} cm</span>
              </button>
            );
          })}
        </div>
        <div className="thick sheet-thick">
          <div className="thick-head">
            <label htmlFor="wall-cm-sheet" className="lab-label">
              벽 두께
            </label>
            <span className="thick-val">
              <b>{cm}</b> cm
            </span>
          </div>
          <input
            id="wall-cm-sheet"
            type="range"
            className="range"
            min={wall.minCm}
            max={wall.maxCm}
            step={1}
            value={cm}
            onChange={onRange}
            aria-valuetext={`${cm} 센티미터`}
          />
          <div className="range-scale" aria-hidden="true">
            <span>{wall.minCm} cm</span>
            <span>{wall.maxCm} cm</span>
          </div>
        </div>
        <p className="sheet-note">
          {wall.description} · {wall.hint}
        </p>
        <div className="sheet-actions">
          <Link href="/" className="btn-line sheet-link">
            다시 두드리기 →
          </Link>
          <button type="button" className="btn-solid" onClick={() => setWallOpen(false)}>
            완료
          </button>
        </div>
      </Sheet>

      <Sheet
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title="이 숫자를 읽는 법"
        kicker={`${item.name} · ${formatDb(db)} dB(A)`}
      >
        <dl className="info-list">
          <div>
            <dt>야간 기준 40 dB(A)</dt>
            <dd>
              「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표의 공기전달소음 5분 등가소음도 야간(22:00~06:00) 기준입니다. 원룸·오피스텔에는 법이
              직접 적용되지 않을 수 있어 비교 기준선으로 씁니다.
            </dd>
          </div>
          <div>
            <dt>벽 통과 계산</dt>
            <dd>
              질량법칙 근사 TL(f) = 20·log10(m·f) − 47 + 벽 보정({wall.name} {wall.offsetDb} dB)을 7개 옥타브 밴드(63 Hz~4 kHz)에 적용하고, 내 방 거리·흡음
              보정 −3 dB를 뺀 값입니다. 현장 측정이 아닌 추정치입니다.
            </dd>
          </div>
          <div>
            <dt>
              소음원 dB · {BASIS_LABEL[item.spec.basis]}
            </dt>
            <dd>
              옆집 1 m, 밤 11시 기준 {item.spec.sourceDb} dB(A) · {item.spec.kind} · {SPECTRUM_LABEL[item.spec.spectrum]}. {item.spec.specLine}.{' '}
              {item.spec.specNote}
              {item.spec.specUrl && (
                <>
                  {' '}
                  <a href={item.spec.specUrl} target="_blank" rel="noreferrer noopener">
                    {item.spec.specUrlLabel ?? '공식 스펙'} ↗
                  </a>
                </>
              )}
            </dd>
          </div>
          {item.spec.dutySec && (
            <div>
              <dt>5분 등가 환산</dt>
              <dd>
                1회 {item.spec.dutyLabel ?? '작동'} 약 {item.spec.dutySec}초만 같은 크기로 울리고 5분 내내 이어졌다고 놓으면 5분 등가{' '}
                {formatDb(leq5MinDb(db, item.spec.dutySec))} dB(A)입니다. 짧게 작동하는 소음원의 보수적 비교입니다.
              </dd>
            </div>
          )}
          <div>
            <dt>AI 순위와 밤 순위</dt>
            <dd>
              GenRank.com {weekLabel} ({weekStart} 측정) AI 상위 10개 기준입니다. 같은 dB는 공동 순위로 묶고, 공동 순위에 의한 이동은 순위 변동 수에서
              제외합니다.
            </dd>
          </div>
        </dl>
        <p className="sheet-note">
          <Link href="/method" className="link-line" onClick={() => setInfoOpen(false)}>
            계산 방법·한계 전체 보기 →
          </Link>
        </p>
      </Sheet>

      <VerdictCard
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        item={item}
        category={category}
        wallId={wallId}
        cm={cm}
        db={db}
        verdict={verdict}
        nightRank={currentRow.nightRank}
        flipCount={flips}
        shareUrl={shareUrl}
        weekLabel={weekLabel}
        weekStart={weekStart}
      />
    </main>
  );
}
