'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { WALLS, WALL_ORDER, type WallId } from '@/lib/acoustics';
import { loadSavedWall, storeSavedWall, type SavedWall } from '@/lib/prefs';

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

function meterUrl(wallId: WallId, cm: number): string {
  return `/meter?w=${wallId}&t=${cm}`;
}

/**
 * 첫 화면(`/`) — 풀스크린 두드림 진단 전용.
 * 폰 마이크로 벽을 두 번 두드려 벽 종류(석고/ALC/RC)를 추정하고,
 * 결과를 기기에 저장한 뒤 계측기 화면(/meter)으로 넘긴다.
 * 마이크 소리는 브라우저 밖으로 나가지 않는다.
 */
export function KnockGate() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [knockCount, setKnockCount] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [weakWarn, setWeakWarn] = useState(false);
  const [result, setResult] = useState<KnockResult | null>(null);
  const [saved, setSaved] = useState<SavedWall | null>(null);
  /** 마이크 없이 체험하는 샘플 두드림인지 (결과에 '샘플 예시' 배지를 달고 실제 진단과 구분) */
  const [sample, setSample] = useState(false);
  const runtimeRef = useRef<Runtime | null>(null);
  const sampleTimers = useRef<number[]>([]);

  const clearSampleTimers = useCallback(() => {
    for (const t of sampleTimers.current) window.clearTimeout(t);
    sampleTimers.current = [];
  }, []);

  const persist = useCallback((wallId: WallId, cm: number) => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    setSaved(storeSavedWall(storage, wallId, cm));
  }, []);

  // 저장된 벽 읽기 — 계측기에서 바꾸고 돌아왔을 때도 최신값을 보여 준다
  useEffect(() => {
    const refresh = () => {
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      setSaved(loadSavedWall(storage));
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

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
    return () => {
      release();
      clearSampleTimers();
    };
  }, [release, clearSampleTimers]);

  const analyze = useCallback((samples: KnockSample[], fromSample = false) => {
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
    setSample(fromSample);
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

  /**
   * 마이크 없이 바로 눌러 보는 샘플 두드림 체험 — 같은 듣기 카운트·펄스·결과 화면을 거치되
   * 결과 배지에 '샘플 예시'를 달아 실제 마이크 진단과 구분한다. (소리·가속도 데이터 전송 없음)
   */
  const runSample = useCallback(() => {
    release();
    clearSampleTimers();
    setError(null);
    setResult(null);
    setWeakWarn(false);
    setSample(true);
    setKnockCount(0);
    setPhase('listening');
    setPulse((p) => p + 1);
    const sampleKnocks: KnockSample[] = [
      { freqHz: 142, decayMs: 168, lowRatio: 0.52, peak: 0.21 },
      { freqHz: 148, decayMs: 162, lowRatio: 0.5, peak: 0.2 },
    ];
    sampleTimers.current.push(
      window.setTimeout(() => {
        setKnockCount(1);
        setPulse((p) => p + 1);
        vibrate(28);
      }, 420),
      window.setTimeout(() => {
        setKnockCount(2);
        setPulse((p) => p + 1);
        vibrate(28);
        setPhase('analyzing');
      }, 880),
      window.setTimeout(() => {
        analyze(sampleKnocks, true);
      }, 1220),
    );
  }, [analyze, clearSampleTimers, release]);

  const start = useCallback(async () => {
    clearSampleTimers();
    setError(null);
    setResult(null);
    setSample(false);
    setKnockCount(0);
    setWeakWarn(false);
    setPulse((p) => p + 1);

    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md || typeof md.getUserMedia !== 'function') {
      setError('이 브라우저에서는 마이크를 쓸 수 없어요. 아래에서 벽을 골라 주세요.');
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
          ? '마이크 응답이 없어요. 권한 창을 허용했는지 확인하거나, 아래에서 벽을 골라 주세요.'
          : '마이크 권한이 없거나 마이크를 찾지 못했어요. 아래에서 벽을 골라 주세요.',
      );
      setPhase('error');
      return;
    }

    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) {
      stream.getTracks().forEach((t) => t.stop());
      setError('이 브라우저는 마이크 분석을 지원하지 않아요. 아래에서 벽을 골라 주세요.');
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
                ? '소리가 너무 작았어요. 아래에서 벽을 골라 주세요.'
                : '소리를 못 들었어요. 아래에서 벽을 골라 주세요.',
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
      setError('마이크를 여는 중 문제가 생겼어요. 아래에서 벽을 골라 주세요.');
      setPhase('error');
    }
  }, [analyze, release, clearSampleTimers]);

  const cancel = useCallback(() => {
    release();
    clearSampleTimers();
    setPhase('idle');
    setKnockCount(0);
    setSample(false);
  }, [release, clearSampleTimers]);

  const openMeter = useCallback(
    (wallId: WallId, cm: number) => {
      persist(wallId, cm);
      router.push(meterUrl(wallId, cm));
    },
    [persist, router],
  );

  const applyResult = useCallback(() => {
    if (!result) return;
    openMeter(result.wallId, result.cm);
  }, [openMeter, result]);

  const presetLink = (id: WallId) => (
    <Link
      key={id}
      href={meterUrl(id, WALLS[id].defaultCm)}
      className="gate-preset"
      onClick={() => persist(id, WALLS[id].defaultCm)}
    >
      <span>{WALLS[id].name}</span>
      <small>
        {WALLS[id].short} {WALLS[id].defaultCm} cm
      </small>
    </Link>
  );

  return (
    <section className={`gate-knock gate-knock--${phase}`} aria-label="폰으로 벽 두드려 진단">
      <div className="gate-pad-wrap">
        <button
          type="button"
          className="gate-pad"
          onClick={() => void start()}
          aria-label="폰을 벽에 대고 두 번 두드려 벽 종류 진단 시작"
        >
          <span key={pulse} className={`gate-pulse ${phase === 'listening' ? 'is-on' : ''}`} aria-hidden="true" />
          {phase === 'idle' && (
            <>
              <span className="gate-pad-kicker">TAP · TAP</span>
              <span className="gate-pad-title">폰을 벽에 대고 톡, 톡 — 두 번이면 벽이 나옵니다</span>
              <span className="gate-pad-sub">눌러서 마이크를 켜면 최대 5초 동안 두드림을 듣습니다 · 소리는 기기 밖으로 나가지 않음</span>
            </>
          )}
          {phase === 'requesting' && <span className="gate-pad-title">마이크 권한을 기다리는 중…</span>}
          {phase === 'listening' && (
            <>
              <span className="gate-pad-count" aria-live="polite">
                {knockCount}/2
              </span>
              <span className="gate-pad-title">{sample ? '샘플 두드림을 보내는 중…' : '듣는 중… 폰을 벽에 대고 톡 두드리세요'}</span>
              <span className="gate-pad-sub">{sample ? '샘플 두드림 두 번이 끝나면 예시 결과가 나옵니다' : '두 번 두드리면 바로 분석합니다'}</span>
            </>
          )}
          {phase === 'analyzing' && <span className="gate-pad-title">벽 울림을 분석하는 중…</span>}
          {phase === 'result' && result && (
            <>
              <span className={`gate-badge ${sample ? 'gate-badge--sample' : ''}`}>{sample ? '샘플 예시' : '추정'}</span>
              <span className="gate-pad-title gate-pad-title--result">{result.label}</span>
              <span className="gate-pad-conf">{result.level}</span>
            </>
          )}
          {phase === 'error' && (
            <>
              <span className="gate-pad-title">소리를 못 들었어요</span>
              <span className="gate-pad-sub">아래에서 벽을 골라 주세요 · 다시 두드리려면 여기를 누르세요</span>
            </>
          )}
        </button>
      </div>

      {weakWarn && phase === 'listening' && (
        <p className="gate-warn" role="status">
          벽에 더 세게 대고 두드려 보세요
        </p>
      )}

      {phase === 'listening' && (
        <div className="gate-row-center">
          <button type="button" className="link-line link-btn" onClick={cancel}>
            그만두기
          </button>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="gate-result" role="status">
          {sample && (
            <p className="gate-sample-note" data-testid="sample-note">
              체험용 샘플입니다 — 실제 마이크 진단이 아니라 두드림 체험이 어떤 결과를 주는지 보여 주는 예시(석고보드 계열)입니다.
            </p>
          )}
          <p className="gate-result-label">
            <b>
              {WALLS[result.wallId].name} · {result.material}
            </b>{' '}
            — 두께는 기본값 {result.cm} cm로 계산합니다. 두께는 계측기 슬라이더에서 바꾸세요.
          </p>
          <p className="gate-stats">
            공진 {result.freqHz} Hz · 잔향 {result.decayMs} ms · 저역 {Math.round(result.lowRatio * 100)}% · 두드림{' '}
            {result.knocks}회 평균
          </p>
          <div className="gate-actions">
            <button type="button" className="gate-cta" onClick={applyResult}>
              이 벽으로 계측기 열기 →
            </button>
            <button type="button" className="link-line link-btn" onClick={() => (sample ? runSample() : void start())}>
              {sample ? '샘플 다시 보기' : '다시 두드리기'}
            </button>
          </div>
        </div>
      )}

      {phase === 'error' && error && (
        <div className="gate-result gate-result--error" role="alert">
          <p className="gate-result-label">{error}</p>
        </div>
      )}

      {phase === 'idle' &&
        (saved ? (
          <p className="gate-saved">
            <Link href={meterUrl(saved.wallId, saved.cm)} onClick={() => persist(saved.wallId, saved.cm)}>
              저장된 벽: {WALLS[saved.wallId].name} {saved.cm} cm · 바로 열기 →
            </Link>
          </p>
        ) : (
          <p className="gate-saved">실험적 추정 · 마이크 소리는 기기 밖으로 나가지 않습니다</p>
        ))}

      {(phase === 'idle' || phase === 'error' || phase === 'result') && (
        <div className="gate-presets">
          <div className="gate-presets-head">
            <span className="gate-presets-label">{phase === 'result' ? '다른 벽으로 바꾸기' : '두드리기 어렵다면'}</span>
            {phase !== 'result' && (
              <button type="button" className="gate-sample-btn" onClick={runSample} data-testid="sample-knock">
                마이크 없이 샘플 두드림 체험 →
              </button>
            )}
          </div>
          <div className="gate-preset-row" role="group" aria-label="벽 프리셋">
            {WALL_ORDER.map((id) => presetLink(id))}
          </div>
        </div>
      )}
    </section>
  );
}
