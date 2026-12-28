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
import { compareHref, meterHref, nightOrder } from '@/lib/data';
import { genrankEntityUrl } from '@/lib/site';
import type { CategoryView, ItemView } from '@/lib/types';
import { SpectrumBars } from './SpectrumBars';

interface Props {
  item: ItemView;
  category: CategoryView;
}

export function ItemMeter({ item, category }: Props) {
  const [wallId, setWallId] = useState<WallId>('gypsum');
  const [cm, setCm] = useState(WALLS.gypsum.defaultCm);
  const [audioMode, setAudioMode] = useState<AudioMode>('wall');
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const engineRef = useRef<WallAudioEngine | null>(null);

  const wall = WALLS[wallId];
  const db = useMemo(
    () => throughWallDb(item.spec.sourceDb, item.spec.spectrum, wall, cm),
    [item.spec.sourceDb, item.spec.spectrum, wall, cm],
  );
  const verdict = verdictOf(db);
  const rows = useMemo(() => nightOrder(category, wallId, cm), [category, wallId, cm]);
  const currentRow = rows.find((r) => r.item.slug === item.slug);
  const nightRank = currentRow?.nightRank ?? item.rank;
  const bandSource = useMemo(() => sourceBandLevels(item.spec.sourceDb, item.spec.spectrum), [item]);
  const bandThrough = useMemo(
    () => throughBandLevels(item.spec.sourceDb, item.spec.spectrum, wall, cm).map((v) => Math.max(0, v)),
    [item, wall, cm],
  );
  const settings: AudioSettings = useMemo(
    () => ({ mode: audioMode, cutoffHz: audioCutoffHz(wall, cm), gain: audioWallGain(db, item.spec.sourceDb) }),
    [audioMode, wall, cm, db, item.spec.sourceDb],
  );

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.isPlaying) return;
    void engine.update(settings).catch(() => undefined);
  }, [settings]);

  useEffect(() => {
    return () => {
      const engine = engineRef.current;
      if (engine) void engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const selectWall = (id: WallId) => {
    setWallId(id);
    setCm(WALLS[id].defaultCm);
  };

  const togglePlay = useCallback(async () => {
    setNotice(null);
    if (playing) {
      engineRef.current?.stop();
      setPlaying(false);
      return;
    }
    try {
      if (!engineRef.current) engineRef.current = new WallAudioEngine();
      await engineRef.current.start(item.categoryId, settings);
      setPlaying(true);
    } catch {
      setPlaying(false);
      setNotice('이 브라우저에서는 소리를 재생할 수 없습니다.');
    }
  }, [item.categoryId, playing, settings]);

  return (
    <div className="imini">
      <div className="imini-controls">
        <div className="presets" role="group" aria-label="벽 프리셋">
          {WALL_ORDER.map((id) => {
            const w = WALLS[id];
            const on = id === wallId;
            return (
              <button key={id} type="button" className={`preset ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => selectWall(id)}>
                <span className="preset-name">{w.name}</span>
                <span className="preset-mat">{w.material}</span>
              </button>
            );
          })}
        </div>
        <div className="block">
          <div className="thick-head">
            <label htmlFor="item-wall-cm" className="lab-label">
              벽 두께
            </label>
            <span className="thick-val">
              <b>{cm}</b> cm
            </span>
          </div>
          <input
            id="item-wall-cm"
            type="range"
            className="range"
            min={wall.minCm}
            max={wall.maxCm}
            step={1}
            value={cm}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) setCm(Math.min(wall.maxCm, Math.max(wall.minCm, Math.round(v))));
            }}
          />
          <div className="range-scale" aria-hidden="true">
            <span>{wall.minCm} cm</span>
            <span>{wall.maxCm} cm</span>
          </div>
        </div>
      </div>

      <div className="imini-meter">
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
            밤 벽 너머 {nightRank}위{currentRow?.tied ? ' (공동)' : ''}
          </span>
          <span className="flip-note">
            {wall.name} {cm} cm · AI 순위 {item.weekStart} 측정
          </span>
        </div>
        {item.spec.dutySec && (
          <p className="inst-burst">
            1회 {item.spec.dutyLabel ?? '작동'} 약 {item.spec.dutySec}초 · 그 순간이 5분 내내 이어졌다고 놓은 보수적 비교 → 5분 등가{' '}
            <b>{formatDb(leq5MinDb(db, item.spec.dutySec))} dB(A)</b>
          </p>
        )}

        <div className="listen">
          <div className="listen-head">
            <span className="lab-label">벽 너머 미리 듣기</span>
            <span className="listen-kind">{SPECTRUM_LABEL[item.spec.spectrum]}</span>
          </div>
          <div className="listen-row">
            <button type="button" className={`playbtn ${playing ? 'is-on' : ''}`} onClick={() => void togglePlay()} aria-pressed={playing}>
              <span className="playbtn-ico" aria-hidden="true">
                {playing ? '■' : '▶'}
              </span>
              {playing ? '정지' : '소리 재생'}
            </button>
            <div className="seg" role="group" aria-label="듣기 모드">
              <button type="button" aria-pressed={audioMode === 'raw'} className={audioMode === 'raw' ? 'on' : ''} onClick={() => setAudioMode('raw')}>
                원본
              </button>
              <button type="button" aria-pressed={audioMode === 'wall'} className={audioMode === 'wall' ? 'on' : ''} onClick={() => setAudioMode('wall')}>
                벽 통과
              </button>
            </div>
          </div>
          {notice && (
            <p className="listen-warn" role="alert">
              {notice}
            </p>
          )}
          <SpectrumBars source={bandSource} through={bandThrough} compact />
        </div>

        <p className="inst-meta">
          소음원 <b>{item.spec.sourceDb} dB(A)</b> · 밤 11시 · 옆집 1 m 기준
        </p>
        <p className="imini-links">
          <Link href={compareHref({ c: item.categoryId, i: item.rank, w: wallId, t: cm })} className="link-line">
            이 벽 기준 대안과 나란히 비교 →
          </Link>
          <Link href={meterHref({ c: item.categoryId, i: item.rank, w: wallId, t: cm })} className="link-line">
            측정기에서 이 제품으로 보기 →
          </Link>
          <a href={genrankEntityUrl(item.entityId)} target="_blank" rel="noreferrer noopener" className="link-line">
            GenRank 원문 ↗
          </a>
        </p>
      </div>
    </div>
  );
}
