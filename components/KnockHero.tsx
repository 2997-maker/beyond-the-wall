'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WALLS, WALL_ORDER, type WallId } from '@/lib/acoustics';
import type { SavedWall } from '@/lib/prefs';

type Phase = 'idle' | 'requesting' | 'listening' | 'analyzing' | 'result' | 'error';

interface KnockSample {
  freqHz: number;
  decayMs: number;
  lowRatio: number;
  peak: number;
}

interface KnockResult {
  wallId: WallId;
  cm: number;
  label: string;
  material: string;
  /** 정성 표현만 쓴다 (검증되지 않은 확률 %를 신뢰도처럼 보여 주지 않는다) */
  level: string;
  borderline: boolean;
  freqHz: number;
  decayMs: number;
  lowRatio: number;
  knocks: number;
}

interface Props {
  onApplyWall: (wallId: WallId, cm: number) => void;
  saved: SavedWall | null;
}

interface Runtime {
  stream: MediaStream;
  ctx: AudioContext;
  analyser: AnalyserNode;
  raf: number;
  cancelled: boolean;
  samples: KnockSample[];
  cleanup: () => void;
  startedAt: number;
}

/** 두드림 두 번을 기다리는 최대 시간 (약 5초) */
const MAX_WAIT_MS = 5000;
const CAPTURE_MS = 620;
const MIN_GAP_MS = 450;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function vibrate(ms: number) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
}

/**
 * 첫 화면 — 폰 마이크로 벽을 두 번 두드려 벽 종류(석고/ALC/RC)를 추정한다.
 * 실험적 추정(공진 주파수·잔향 감쇠·저역 비율 근거)이며, 마이크를 못 쓰거나 두드림을
 * 못 잡으면 프리셋 선택으로 자연스럽게 넘어간다. 마이크 소리는 브라우저 밖으로 나가지 않는다.
 */
export function KnockHero({ onApplyWall, saved }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [knockCount, setKnockCount] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [weakWarn, setWeakWarn] = useState(false);
  const [result, setResult] = useState<KnockResult | null>(null);
  const [applied, setApplied] = useState(false);
  const runtimeRef = useRef<Runtime | null>(null);

  const release = useCallback(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    rt.cancelled = true;
    cancelAnimationFrame(rt.raf);
    try {
      rt.cleanup();
    } catch {
      /* ignore */
    }
    runtimeRef.current = null;
  }, []);

  useEffect(() => {
    return () => release();
  }, [release]);

  const analyze = useCallback((samples: KnockSample[]) => {
    const avg = (key: keyof KnockSample) => samples.reduce((sum, s) => sum + s[key], 0) / samples.length;
    const freqHz = avg('freqHz');
    const decayMs = avg('decayMs');
    const lowRatio = avg('lowRatio');

    // 속 빈 경량벽일수록: 낮은 공진 + 긴 잔향 + 저역 비율 높음
    const decayScore = clamp((decayMs - 40) / (230 - 40), 0, 1);
    const freqScore = clamp((360 - freqHz) / (360 - 80), 0, 1);
    const lowScore = clamp((lowRatio - 0.3) / 0.45, 0, 1);
    const hollow = 0.5 * decayScore + 0.3 * freqScore + 0.2 * lowScore;
    // 재질 분류 기준(0.55 / 0.25)과의 거리로 정성 표현만 정한다. %는 검증된 확률이 아니므로 쓰지 않는다.
    const borderline = (hollow > 0.45 && hollow < 0.65) || (hollow > 0.15 && hollow < 0.35);
    const level = borderline ? '낮음 · 다시 두드려 보기' : hollow >= 0.72 || hollow <= 0.12 ? '높음' : '보통';

    let wallId: WallId;
    if (hollow >= 0.55) wallId = 'gypsum';
    else if (hollow <= 0.25) wallId = 'rc';
    else wallId = 'alc';

    const wall = WALLS[wallId];
    const isHollow = wallId === 'gypsum';
    setResult({
      wallId,
      cm: wall.defaultCm,
      label: isHollow ? '속이 빈 경량벽 (석고보드 계열)' : wallId === 'rc' ? '단단한 철근콘크리트 (RC 계열)' : '단단한 경량 콘크리트 (ALC 계열)',
      material: wall.material,
      level,
      borderline,
      freqHz: Math.round(freqHz),
      decayMs: Math.round(decayMs),
      lowRatio: Math.round(lowRatio * 100) / 100,
      knocks: samples.length,
    });
    setPhase('result');
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setResult(null);
    setApplied(false);
    setKnockCount(0);
    setWeakWarn(false);
    setPulse((p) => p + 1);

    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md || typeof md.getUserMedia !== 'function') {
      setError('이 브라우저에서는 마이크를 쓸 수 없어요. 벽을 골라 주세요.');
      setPhase('error');
      return;
    }

    setPhase('requesting');
    let stream: MediaStream;
    try {
      stream = await Promise.race<MediaStream>([
        md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 9000)),
      ]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setError(
        msg === 'timeout'
          ? '마이크 응답이 없어요. 권한 창을 허용했는지 확인하거나, 벽을 골라 주세요.'
          : '마이크 권한이 없거나 마이크를 찾지 못했어요. 벽을 골라 주세요.',
      );
      setPhase('error');
      return;
    }

    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) {
      stream.getTracks().forEach((t) => t.stop());
      setError('이 브라우저는 마이크 분석을 지원하지 않아요. 벽을 골라 주세요.');
      setPhase('error');
      return;
    }

    let ctx: AudioContext;
    try {
      ctx = new Ctor();
      if (ctx.state === 'suspended') await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.2;
      const mute = ctx.createGain();
      mute.gain.value = 0;
      source.connect(analyser);
      analyser.connect(mute);
      mute.connect(ctx.destination);

      const timeBuf = new Float32Array(analyser.fftSize);
      const freqBuf = new Float32Array(analyser.frequencyBinCount);
      const binHz = ctx.sampleRate / analyser.fftSize;

      const cleanup = () => {
        try {
          source.disconnect();
          analyser.disconnect();
          mute.disconnect();
        } catch {
          /* ignore */
        }
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => undefined);
      };

      const rt: Runtime = {
        stream,
        ctx,
        analyser,
        raf: 0,
        cancelled: false,
        samples: [],
        cleanup,
        startedAt: performance.now(),
      };
      runtimeRef.current = rt;

      let noiseFloor = 0.012;
      let lastKnockAt = -1000;
      let warnedWeak = false;
      interface Capture {
        start: number;
        peak: number;
        peakAt: number;
        peakFrame: number;
        frames: { t: number; rms: number }[];
        freqHz: number;
        lowRatio: number;
        fftDone: boolean;
      }
      let capture: Capture | null = null;

      const readSpectrum = (): { freqHz: number; lowRatio: number } => {
        analyser.getFloatFrequencyData(freqBuf);
        const lo = Math.max(1, Math.floor(55 / binHz));
        const mid = Math.floor(700 / binHz);
        const hi = Math.floor(1800 / binHz);
        let peakIdx = lo;
        let peakVal = -Infinity;
        for (let i = lo; i <= mid && i < freqBuf.length; i++) {
          if (freqBuf[i] > peakVal) {
            peakVal = freqBuf[i];
            peakIdx = i;
          }
        }
        let num = 0;
        let den = 0;
        for (let i = Math.max(lo, peakIdx - 2); i <= Math.min(mid, peakIdx + 2); i++) {
          const p = 10 ** (freqBuf[i] / 10);
          num += i * binHz * p;
          den += p;
        }
        const freqHz = den > 0 ? num / den : peakIdx * binHz;

        let lowEnergy = 0;
        let allEnergy = 0;
        const lowEnd = Math.floor(350 / binHz);
        for (let i = lo; i <= hi && i < freqBuf.length; i++) {
          const p = 10 ** (freqBuf[i] / 10);
          allEnergy += p;
          if (i <= lowEnd) lowEnergy += p;
        }
        const lowRatio = allEnergy > 0 ? lowEnergy / allEnergy : 0;
        return { freqHz, lowRatio };
      };

      const loop = () => {
        if (rt.cancelled) return;
        const now = performance.now();
        analyser.getFloatTimeDomainData(timeBuf);
        let sumSq = 0;
        for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i];
        const rms = Math.sqrt(sumSq / timeBuf.length);
        const threshold = Math.max(0.055, noiseFloor * 5);

        if (!capture) {
          if (rms < 0.05) noiseFloor = noiseFloor * 0.995 + rms * 0.005;
          if (rms > threshold && now - lastKnockAt > MIN_GAP_MS) {
            lastKnockAt = now;
            capture = {
              start: now,
              peak: rms,
              peakAt: now,
              peakFrame: 0,
              frames: [{ t: 0, rms }],
              freqHz: 0,
              lowRatio: 0,
              fftDone: false,
            };
          }
        } else {
          const t = now - capture.start;
          capture.frames.push({ t, rms });
          if (rms > capture.peak) {
            capture.peak = rms;
            capture.peakAt = now;
            capture.peakFrame = capture.frames.length - 1;
          }
          if (!capture.fftDone && rms >= capture.peak * 0.92) {
            const sp = readSpectrum();
            capture.freqHz = sp.freqHz;
            capture.lowRatio = sp.lowRatio;
            capture.fftDone = true;
          }
          if (t >= CAPTURE_MS) {
            const cap = capture;
            capture = null;
            if (cap.peak > threshold * 1.15 && cap.freqHz > 0) {
              const dropLevel = Math.max(cap.peak * 0.0316, noiseFloor * 2.2);
              let decayMs = CAPTURE_MS;
              for (let i = cap.peakFrame + 1; i < cap.frames.length; i++) {
                if (cap.frames[i].rms < dropLevel) {
                  decayMs = cap.frames[i].t - cap.frames[cap.peakFrame].t;
                  break;
                }
              }
              const sample: KnockSample = {
                freqHz: cap.freqHz,
                decayMs: clamp(decayMs, 8, CAPTURE_MS),
                lowRatio: clamp(cap.lowRatio, 0, 1),
                peak: cap.peak,
              };
              rt.samples.push(sample);
              setKnockCount(rt.samples.length);
              setPulse((p) => p + 1);
              vibrate(28);
              if (rt.samples.length >= 2) {
                rt.cancelled = true;
                cancelAnimationFrame(rt.raf);
                setPhase('analyzing');
                window.setTimeout(() => {
                  release();
                  analyze(rt.samples);
                }, 320);
                return;
              }
            } else if (!warnedWeak) {
              // 너무 작게 두드렸을 때 한 번만 알려 준다
              warnedWeak = true;
              setWeakWarn(true);
            }
          }
        }

        if (now - rt.startedAt > MAX_WAIT_MS) {
          rt.cancelled = true;
          cancelAnimationFrame(rt.raf);
          const got = [...rt.samples];
          release();
          if (got.length > 0) {
            setPhase('analyzing');
            window.setTimeout(() => analyze(got), 200);
          } else {
            setError(
              warnedWeak
                ? '소리가 너무 작았어요. 벽을 골라 주세요.'
                : '소리를 못 들었어요. 벽을 골라 주세요.',
            );
            setPhase('error');
          }
          return;
        }
        rt.raf = requestAnimationFrame(loop);
      };

      setPhase('listening');
      rt.raf = requestAnimationFrame(loop);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      setError('마이크를 여는 중 문제가 생겼어요. 벽을 골라 주세요.');
      setPhase('error');
    }
  }, [analyze, release]);

  const cancel = useCallback(() => {
    release();
    setPhase('idle');
    setKnockCount(0);
  }, [release]);

  const pickWall = useCallback(
    (wallId: WallId, cm?: number, scroll = true) => {
      onApplyWall(wallId, cm ?? WALLS[wallId].defaultCm);
      if (scroll) {
        requestAnimationFrame(() => {
          document.getElementById('meter')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    },
    [onApplyWall],
  );

  const applyResult = useCallback(() => {
    if (!result) return;
    setApplied(true);
    pickWall(result.wallId, result.cm, true);
  }, [pickWall, result]);

  return (
    <section className={`khero khero--${phase}`} aria-label="폰으로 벽 두드려 진단">
      <div className="khero-pad-wrap">
        <button
          type="button"
          className="khero-pad"
          onClick={() => void start()}
          aria-label="폰을 벽에 대고 두 번 두드려 벽 종류 진단 시작"
        >
          <span key={pulse} className={`khero-pulse ${phase === 'listening' ? 'is-on' : ''}`} aria-hidden="true" />
          {phase === 'idle' && (
            <>
              <span className="khero-pad-title">눌러서 마이크를 켠 뒤, 폰을 벽에 대고 톡, 톡 두드려 보세요</span>
              <span className="khero-pad-sub">폰을 벽에 붙인 채 두 번 두드리면 울림으로 벽을 추정합니다</span>
            </>
          )}
          {phase === 'requesting' && <span className="khero-pad-title">마이크 권한을 기다리는 중…</span>}
          {phase === 'listening' && (
            <>
              <span className="khero-pad-count" aria-live="polite">
                {knockCount}/2
              </span>
              <span className="khero-pad-title">듣는 중… 폰을 벽에 대고 톡 두드리세요</span>
              <span className="khero-pad-sub">두 번 두드리면 바로 분석합니다</span>
            </>
          )}
          {phase === 'analyzing' && <span className="khero-pad-title">벽 울림을 분석하는 중…</span>}
          {phase === 'result' && result && (
            <>
              <span className="khero-badge">추정</span>
              <span className="khero-pad-title khero-pad-title--result">{result.label}</span>
              <span className="khero-pad-conf">{result.level}</span>
            </>
          )}
          {phase === 'error' && (
            <>
              <span className="khero-pad-title">소리를 못 들었어요</span>
              <span className="khero-pad-sub">아래에서 벽을 골라 주세요 · 다시 두드리려면 여기를 누르세요</span>
            </>
          )}
        </button>
        {weakWarn && phase === 'listening' && (
          <p className="khero-warn" role="status">
            벽에 더 세게 대고 두드려 보세요
          </p>
        )}
      </div>

      {phase === 'listening' && (
        <div className="khero-actions">
          <button type="button" className="link-line link-btn" onClick={cancel}>
            그만두기
          </button>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="khero-result" role="status">
          <p className="khero-result-label">
            <b>재질 추정 · {WALLS[result.wallId].name}</b> ({result.material}) — 두께는 기본값 {result.cm} cm로 계산합니다. 두께는 계측기 슬라이더에서 바꾸세요.
          </p>
          <p className="khero-stats">
            공진 {result.freqHz} Hz · 잔향 {result.decayMs} ms · 저역 {Math.round(result.lowRatio * 100)}% · 두드림 {result.knocks}회 평균
          </p>
          <div className="khero-actions">
            <button type="button" className="khero-apply" onClick={applyResult}>
              {applied ? '적용됨 · 계측기 보기 ↓' : '이 벽으로 계산 →'}
            </button>
            <button type="button" className="link-line link-btn" onClick={() => void start()}>
              다시 두드리기
            </button>
          </div>
          <div className="khero-alts">
            <span className="khero-alts-label">다른 벽으로 바꾸기</span>
            {WALL_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`khero-alt ${id === result.wallId ? 'on' : ''}`}
                aria-pressed={id === result.wallId}
                onClick={() => pickWall(id)}
              >
                {WALLS[id].name}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'error' && error && (
        <div className="khero-result khero-result--error" role="alert">
          <p className="khero-result-label">{error}</p>
        </div>
      )}

      {phase === 'idle' && (
        <p className="khero-saved">
          {saved
            ? `저장된 벽: ${WALLS[saved.wallId].name} · ${WALLS[saved.wallId].material} ${saved.cm} cm — 계측기에 적용됨`
            : '실험적 추정 · 마이크 소리는 기기 밖으로 나가지 않습니다'}
        </p>
      )}

      {(phase === 'idle' || phase === 'error') && (
        <div className="khero-presets">
          <span className="khero-presets-label">두드리기 어렵거나 {phase === 'error' ? '안 되면' : '원하면'} 벽 고르기</span>
          <div className="khero-preset-row" role="group" aria-label="벽 프리셋">
            {WALL_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`khero-alt ${saved?.wallId === id ? 'on' : ''}`}
                aria-pressed={saved?.wallId === id}
                onClick={() => pickWall(id, saved?.wallId === id ? saved.cm : undefined)}
              >
                {WALLS[id].name}
                <small>{WALLS[id].short} {WALLS[id].defaultCm} cm</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
