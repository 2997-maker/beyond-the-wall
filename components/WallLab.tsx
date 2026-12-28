'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { itemHref, nightOrder, type LabState } from '@/lib/data';
import { genrankEntityUrl, getSiteUrl } from '@/lib/site';
import type { CategoryView } from '@/lib/types';
import { KnockDiagnosis } from './KnockDiagnosis';
import { SpectrumBars } from './SpectrumBars';
import { VerdictCard } from './VerdictCard';

interface Props {
  value: LabState;
  onChange: (next: LabState) => void;
  categories: CategoryView[];
  weekLabel: string;
  weekStart: string;
}

export function WallLab({ value, onChange, categories, weekLabel, weekStart }: Props) {
  const { categoryId: catId, itemSlug, wallId, cm } = value;
  const [sortMode, setSortMode] = useState<'ai' | 'night'>('ai');
  const [onlyPass, setOnlyPass] = useState(false);
  const [audioMode, setAudioMode] = useState<AudioMode>('wall');
  const [playing, setPlaying] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [origin, setOrigin] = useState(getSiteUrl());
  const engineRef = useRef<WallAudioEngine | null>(null);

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

  const sortedRows = useMemo(() => {
    const rows = nightRows.map((r) => ({
      item: r.item,
      db: r.db,
      nightRank: r.nightRank,
      tied: r.tied,
      delta: r.delta,
    }));
    if (sortMode === 'night') return rows.sort((a, b) => a.nightRank - b.nightRank);
    return rows.sort((a, b) => a.item.rank - b.item.rank);
  }, [nightRows, sortMode]);

  const listRows = onlyPass ? sortedRows.filter((r) => r.db <= NIGHT_AIR_LEQ_DB) : sortedRows;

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

  const shareUrl = `${origin}/?c=${catId}&i=${item.rank}&w=${wallId}&t=${cm}`;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // 주소창에 현재 상태를 반영해 공유·뒤로가기가 그대로 통하게 한다
  useEffect(() => {
    const url = `/?c=${catId}&i=${item.rank}&w=${wallId}&t=${cm}`;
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

  const selectCategory = useCallback(
    (id: string) => {
      const next = categories.find((c) => c.id === id);
      if (!next) return;
      const wantedRank = item.rank;
      const nextItem = next.items.find((it) => it.rank === wantedRank) ?? next.items[0];
      onChange({ categoryId: next.id, itemSlug: nextItem.slug, wallId, cm });
      setSortMode('ai');
      setOnlyPass(false);
    },
    [categories, cm, item.rank, onChange, wallId],
  );

  const selectWall = useCallback(
    (id: WallId) => {
      onChange({ categoryId: catId, itemSlug: item.slug, wallId: id, cm: WALLS[id].defaultCm });
    },
    [catId, item.slug, onChange],
  );

  const applyKnock = useCallback(
    (id: WallId, nextCm: number) => {
      onChange({ categoryId: catId, itemSlug: item.slug, wallId: id, cm: nextCm });
    },
    [catId, item.slug, onChange],
  );

  const onRange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = Number(e.target.value);
      if (!Number.isFinite(v)) return;
      onChange({
        categoryId: catId,
        itemSlug: item.slug,
        wallId,
        cm: Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(v))),
      });
    },
    [catId, item.slug, onChange, wall.maxCm, wall.minCm, wallId],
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
    <section className="lab" id="meter" aria-label="야간 벽 너머 소음 계측기">
      <div className="lab-rail" role="tablist" aria-label="가전 카테고리 5종">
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

      <div className="lab-grid">
        <div className="lab-instrument">
          <div className="inst-top">
            <p className="inst-scene">
              밤 11시 · {wall.name} · {wall.material} <b>{cm} cm</b>
            </p>
            <p className="inst-week">
              AI 순위 {weekStart} 측정 · {weekLabel}
            </p>
          </div>

          <div className="wallviz" aria-hidden="true">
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

          <p className="inst-evidence">{item.evidence}</p>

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
            회 언급
          </p>

          <div className="lab-actions">
            <button
              type="button"
              className={`act-btn ${onlyPass ? 'on' : ''}`}
              aria-pressed={onlyPass}
              onClick={() => setOnlyPass((v) => !v)}
            >
              이 벽에서 40 dB 이하만 보기 <b>{passRows.length}/{nightRows.length}</b>
            </button>
            <button type="button" className="act-btn" onClick={() => setCardOpen(true)}>
              판정 카드 저장
            </button>
          </div>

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
                {playing ? '정지' : '소리 재생'}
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

          <div className="inst-links">
            <Link href={itemHref(item.slug)} className="link-line">
              제품 상세 보기 →
            </Link>
            <a href={genrankEntityUrl(item.entityId)} target="_blank" rel="noreferrer noopener" className="link-line">
              GenRank 원문 ↗
            </a>
          </div>
        </div>

        <div className="lab-controls">
          <div className="block">
            <div className="block-head">
              <span className="lab-label">벽 구조</span>
            </div>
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
          </div>

          <div className="block">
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
              <span>{wall.maxCm} cm</span>
            </div>
          </div>

          <KnockDiagnosis onApply={applyKnock} />

          <div className="block">
            <div className="block-head block-head--list">
              <span className="lab-label">
                GenRank 상위 10개 · {weekStart} 측정
              </span>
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
            </div>
            <p className="block-note">
              이 벽 조건에서 순위가 바뀐 제품 <b>{flips}/10</b> <small>(같은 dB 공동 순위는 제외)</small>
              {onlyPass ? ` · 40 dB 이하 ${passRows.length}개만 표시 중` : ''}
            </p>
            {listRows.length === 0 ? (
              <p className="plist-empty">
                이 벽에서 40 dB 이하로 들리는 제품이 없습니다 ({passRows.length}/{nightRows.length}). 벽 구조를 바꿔 보세요.
              </p>
            ) : (
              <ol className="plist">
                {listRows.map((row) => (
                  <li key={row.item.slug} className="pitem">
                    <button
                      type="button"
                      className={`prow ${row.item.slug === item.slug ? 'on' : ''}`}
                      aria-pressed={row.item.slug === item.slug}
                      onClick={() => onChange({ categoryId: catId, itemSlug: row.item.slug, wallId, cm })}
                    >
                      <span className="prow-rank">{sortMode === 'ai' ? row.item.rank : row.nightRank}</span>
                      <span className="prow-body">
                        <span className="prow-name">{row.item.name}</span>
                        <span className="prow-sub">
                          {row.item.spec.kind} · AI {row.item.rank}위
                          {row.delta !== 0
                            ? ` · 밤 ${row.nightRank}위${row.tied ? '(공동)' : ''} ${row.delta > 0 ? `▲${row.delta}` : `▼${-row.delta}`}`
                            : ''}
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
            <p className="plist-foot">
              출처: GenRank.com ({weekLabel}, {weekStart} 측정) · 야간 기준 40 dB(A) 이하 {passRows.length}/{nightRows.length}
            </p>
          </div>
        </div>
      </div>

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
    </section>
  );
}
