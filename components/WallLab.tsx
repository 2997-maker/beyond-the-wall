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
  initial: LabState;
  categories: CategoryView[];
  weekLabel: string;
}

const CATEGORY_READING: Record<string, string> = {
  speakers:
    '음악은 저음(63–250 Hz)에 에너지가 실려 있어 석고보드 같은 가벼운 벽을 잘 통과합니다. 턴테이블은 자체 스피커가 없어 연결 스피커 음량(72 dB 가정)으로 계산했고, 사운드바(82 dB 가정)는 같은 벽에서도 더 크게 남습니다.',
  vacuums:
    '청소기 소리는 모터의 중저음(125–500 Hz)에 몰려 있어 석고보드 벽에서는 30–40 dB대로 남지만 ALC·RC에서는 대부분 사라집니다. 제조사가 저소음 모드 dB를 공개한 제품이 밤 순위에서 유리합니다.',
  hair: '드라이기의 고주파 바람(1–4 kHz)은 벽을 잘 통과하지 못해 석고보드에서도 34–36 dB대입니다. 모터가 없는 고데기·판고데기는 사실상 무음에 가깝습니다.',
  air: '공기청정기·제습기의 팬 소음은 400–1,000 Hz에 퍼져 있어 표준 풍량이어도 벽 너머로는 10 dB 안팎에 그칩니다. 수면모드 25 dB 제품은 사실상 들리지 않습니다.',
  major:
    '세탁기·건조기의 드럼 저주파(48–125 Hz)는 질량이 큰 RC 벽도 일부 통과하지만 석고보드에서는 30 dB대까지 올라갑니다. 반대로 식기세척기·의류관리기는 고주파 팬·스팀 소음이라 훨씬 적게 남습니다.',
};

export function WallLab({ initial, categories, weekLabel }: Props) {
  const [catId, setCatId] = useState(initial.categoryId);
  const [itemSlug, setItemSlug] = useState(initial.itemSlug);
  const [wallId, setWallId] = useState<WallId>(initial.wallId);
  const [cm, setCm] = useState(initial.cm);
  const [sortMode, setSortMode] = useState<'ai' | 'night'>('ai');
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
  const flips = nightRows.filter((r) => r.delta !== 0).length;

  const sortedRows = useMemo(() => {
    const rows = nightRows.map((r) => ({
      item: r.item,
      db: r.db,
      nightRank: r.nightRank,
      delta: r.delta,
    }));
    if (sortMode === 'night') return rows.sort((a, b) => a.nightRank - b.nightRank);
    return rows.sort((a, b) => a.item.rank - b.item.rank);
  }, [nightRows, sortMode]);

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
      setCatId(next.id);
      setItemSlug(nextItem.slug);
      setSortMode('ai');
    },
    [categories, item.rank],
  );

  const selectWall = useCallback((id: WallId) => {
    setWallId(id);
    setCm(WALLS[id].defaultCm);
  }, []);

  const applyKnock = useCallback((id: WallId, nextCm: number) => {
    setWallId(id);
    setCm(nextCm);
  }, []);

  const onRange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = Number(e.target.value);
      if (!Number.isFinite(v)) return;
      setCm(Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(v))));
    },
    [wall.maxCm, wall.minCm],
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
      setAudioNotice('이 브라우저에서는 소리를 재생할 수 없습니다(Web Audio 미지원 또는 차단). 표와 dB 값으로 계속 확인해 주세요.');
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
            <span className="rail-name">{c.shortName}</span>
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
            <p className="inst-week">GenRank {weekLabel}</p>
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
                {db.toFixed(1)}
              </span>
              <span className="readout-unit">dB(A)</span>
            </div>
            <span className={`verdict verdict--${verdict.id}`}>
              {verdict.label}
              <small>{verdict.stamp}</small>
            </span>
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

          <p className="inst-verdict-line">{verdict.description}</p>

          <div className="flip-line">
            <span className="flip-chip">AI {item.rank}위</span>
            <span className="flip-arrow" aria-hidden="true">
              →
            </span>
            <span className="flip-chip flip-chip--night">밤 벽 너머 {currentRow.nightRank}위</span>
            {currentRow.delta !== 0 && (
              <span className={`flip-delta ${currentRow.delta > 0 ? 'up' : 'down'}`}>
                {currentRow.delta > 0 ? `▲${currentRow.delta}` : `▼${-currentRow.delta}`}
              </span>
            )}
            <span className="flip-note">이 카테고리 10개 중</span>
          </div>

          <p className="inst-meta">
            {item.spec.kind} · 점수 <b>{item.score.toFixed(1)}</b> · AI 6곳 중{' '}
            <b>
              {item.mentions}/{item.trials}
            </b>
            회 언급 · 소음원 <b>{item.spec.sourceDb} dB</b>({BASIS_LABEL[item.spec.basis]})
          </p>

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
                이어폰·헤드폰은 작은 음량으로. 원본과 벽 통과를 번갈아 들어 보세요. 실제 음압이 아니라 음색과 상대 크기를 재생합니다.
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
            <button type="button" className="link-line link-btn" onClick={() => setCardOpen(true)}>
              옆집 통과 판정 카드
            </button>
          </div>

          <div className="inst-reading">
            <span className="lab-label">이 숫자를 읽는 법</span>
            <p className="inst-reading-now">
              지금 고른 제품 · {item.name} — AI {item.rank}위 → 이 벽({wall.short} {cm} cm)에서 10개 중 {currentRow.nightRank}위,{' '}
              {db.toFixed(1)} dB(A)
              {currentRow.delta !== 0 ? ` (${currentRow.delta > 0 ? `▲${currentRow.delta}` : `▼${-currentRow.delta}`})` : ''}
            </p>
            <p className="inst-reading-dim">{CATEGORY_READING[category.id]}</p>
          </div>
        </div>

        <div className="lab-controls">
          <div className="block">
            <div className="block-head">
              <span className="lab-label">벽 구조</span>
              <span className="block-note">한국 주거 3종 프리셋</span>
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
              <span>{wall.hint}</span>
              <span>{wall.maxCm} cm</span>
            </div>
          </div>

          <KnockDiagnosis onApply={applyKnock} />

          <div className="block">
            <div className="block-head block-head--list">
              <span className="lab-label">GenRank 상위 10개</span>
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
              이 벽 조건에서 순위가 바뀐 제품 <b>{flips}/10</b>
            </p>
            <ol className="plist">
              {sortedRows.map((row) => (
                <li key={row.item.slug}>
                  <button
                    type="button"
                    className={`prow ${row.item.slug === item.slug ? 'on' : ''}`}
                    aria-pressed={row.item.slug === item.slug}
                    onClick={() => setItemSlug(row.item.slug)}
                  >
                    <span className="prow-rank">{sortMode === 'ai' ? row.item.rank : row.nightRank}</span>
                    <span className="prow-body">
                      <span className="prow-name">{row.item.name}</span>
                      <span className="prow-sub">
                        {row.item.spec.kind} · AI {row.item.rank}위
                        {row.delta !== 0
                          ? ` · 밤 ${row.nightRank}위 ${row.delta > 0 ? `▲${row.delta}` : `▼${-row.delta}`}`
                          : ''}
                      </span>
                    </span>
                    <span className="prow-db">
                      {row.db.toFixed(1)}
                      <small>dB</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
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
      />
    </section>
  );
}
