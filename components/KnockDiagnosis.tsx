'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { WALLS, type WallId } from '@/lib/acoustics';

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
  confidence: number;
  freqHz: number;
  decayMs: number;
  lowRatio: number;
  knocks: number;
}

interface Props {
  onApply: (wallId: WallId, cm: number) => void;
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

const MAX_WAIT_MS = 16000;
const CAPTURE_MS = 620;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * 폰 마이크로 벽을 톡 두드렸을 때의 저주파 공진(Hz)과 잔향 감쇠(ms)를 추정해
 * '속이 빈 경량벽(석고)' vs '단단한 ALC/RC'를 가려 보는 실험적 보조 기능.
 */
export function KnockDiagnosis({ onApply }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [knockCount, setKnockCount] = useState(0);
  const [result, setResult] = useState<KnockResult | null>(null);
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
    return () => {
      release();
    };
  }, [release]);

  const analyze = useCallback((samples: KnockSample[]) => {
    const avg = (key: keyof KnockSample) => samples.reduce((sum, s) => sum + s[key], 0) / samples.length;
    const freqHz = avg('freqHz');
    const decayMs = avg('decayMs');
    const lowRatio = avg('lowRatio');

    const decayScore = clamp((decayMs - 40) / (230 - 40), 0, 1);
    const freqScore = clamp((360 - freqHz) / (360 - 80), 0, 1);
    const lowScore = clamp((lowRatio - 0.3) / 0.45, 0, 1);
    const hollow = 0.5 * decayScore + 0.3 * freqScore + 0.2 * lowScore;
    const pGypsum = Math.round(clamp(hollow, 0.01, 0.99) * 100);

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
      confidence: isHollow ? pGypsum : 100 - pGypsum,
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
    setKnockCount(0);

    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md || typeof md.getUserMedia !== 'function') {
      setError('이 브라우저 또는 연결에서는 마이크를 쓸 수 없습니다. 아래 벽 프리셋과 두께 슬라이더로 계속하세요.');
      setPhase('error');
      return;
    }

    setPhase('requesting');
    let stream: MediaStream;
    try {
      stream = await Promise.race<MediaStream>([
        md.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 9000)),
      ]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setError(
        msg === 'timeout'
          ? '마이크 응답이 없습니다. 권한 창을 허용했는지 확인하거나, 아래 벽 프리셋과 두께 슬라이더로 계속하세요.'
          : '마이크 권한이 거부되었거나 마이크를 찾을 수 없습니다. 아래 벽 프리셋과 두께 슬라이더로 계속하세요.',
      );
      setPhase('error');
      return;
    }

    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) {
      stream.getTracks().forEach((t) => t.stop());
      setError('이 브라우저는 Web Audio 마이크 분석을 지원하지 않습니다. 아래 벽 프리셋으로 계속하세요.');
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
        // 피크 주변 ±2빈의 파워 가중 평균으로 주파수를 다듬는다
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
          if (rms > threshold && now - lastKnockAt > 450) {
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
              if (rt.samples.length >= 2) {
                rt.cancelled = true;
                cancelAnimationFrame(rt.raf);
                setPhase('analyzing');
                window.setTimeout(() => {
                  release();
                  analyze(rt.samples);
                }, 350);
                return;
              }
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
            setError('두드리는 소리가 충분히 크게 잡히지 않았습니다. 폰 마이크를 벽에 바짝 대고, 손가락 마디나 동전으로 톡 두드려 보세요.');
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
      setError('마이크를 여는 중 문제가 생겼습니다. 아래 벽 프리셋과 두께 슬라이더로 계속하세요.');
      setPhase('error');
    }
  }, [analyze, release]);

  const cancel = useCallback(() => {
    release();
    setPhase('idle');
    setKnockCount(0);
  }, [release]);

  const applyResult = useCallback(() => {
    if (!result) return;
    onApply(result.wallId, result.cm);
    setPhase('idle');
  }, [onApply, result]);

  return (
    <div className="knock">
      <div className="knock-head">
        <span className="knock-kicker">EXPERIMENT · 휴대폰 마이크</span>
        <span className="knock-badge">추정 보조</span>
      </div>

      {phase === 'idle' && (
        <>
          <p className="knock-desc">
            폰 마이크를 벽에 바짝 대고 <b>톡, 톡 두 번</b> 두드려 보세요. 울림의 낮은 공진 주파수와 잔향이 끊기는 시간으로{' '}
            <b>속이 빈 경량벽</b>인지 <b>단단한 ALC/RC</b>인지 추정합니다.
          </p>
          <button type="button" className="knock-btn" onClick={() => void start()}>
            두드려서 벽 진단하기
          </button>
          <p className="knock-note">
            정확한 계측기가 아닙니다. 벽 두께·마감·가구·주변 소음에 따라 달라지므로 참고용으로만 쓰고, 결과는 아래 프리셋과 두께 슬라이더로
            이어서 조정하세요.
          </p>
        </>
      )}

      {phase === 'requesting' && (
        <p className="knock-status" role="status">
          마이크 권한을 기다리는 중…
        </p>
      )}

      {phase === 'listening' && (
        <>
          <p className="knock-status" role="status">
            듣는 중… 폰을 벽에 대고 <b>톡({knockCount}/2)</b>
          </p>
          <p className="knock-note">너무 세게 치지 말고, 손가락 마디나 동전으로 가볍게 두드려 주세요.</p>
          <button type="button" className="knock-btn knock-btn--ghost" onClick={cancel}>
            그만두기
          </button>
        </>
      )}

      {phase === 'analyzing' && (
        <p className="knock-status" role="status">
          울림을 분석하는 중…
        </p>
      )}

      {phase === 'result' && result && (
        <div className="knock-result" role="status">
          <p className="knock-result-label">
            추정: <b>{result.label}</b> · {result.confidence}%
          </p>
          <dl className="knock-stats">
            <div>
              <dt>공진 주파수</dt>
              <dd>{result.freqHz} Hz</dd>
            </div>
            <div>
              <dt>잔향 감쇠</dt>
              <dd>{result.decayMs} ms</dd>
            </div>
            <div>
              <dt>저역 비율</dt>
              <dd>{Math.round(result.lowRatio * 100)}%</dd>
            </div>
          </dl>
          <p className="knock-note">
            두드린 소리 {result.knocks}회 평균 · 실험적 추정치입니다. 이 벽 프리셋으로 아래 계측기를 바꿔 이어서 볼 수 있어요.
          </p>
          <div className="knock-actions">
            <button type="button" className="knock-btn" onClick={applyResult}>
              {WALLS[result.wallId].name} ({WALLS[result.wallId].short} {result.cm} cm)로 적용
            </button>
            <button type="button" className="knock-btn knock-btn--ghost" onClick={() => void start()}>
              다시 두드리기
            </button>
          </div>
        </div>
      )}

      {phase === 'error' && error && (
        <div className="knock-error" role="alert">
          <p>{error}</p>
          <div className="knock-actions">
            <button type="button" className="knock-btn" onClick={() => void start()}>
              다시 시도
            </button>
            <button type="button" className="knock-btn knock-btn--ghost" onClick={cancel}>
              프리셋으로 계속
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
