import type { CategoryId } from './types';

export type AudioMode = 'raw' | 'wall';

export interface AudioSettings {
  mode: AudioMode;
  /** 벽 통과 시 로우패스 컷오프(Hz) */
  cutoffHz: number;
  /** 벽 통과 시 게인(0~1) — 원본 대비 상대 크기 */
  gain: number;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * 카테고리별 합성음(스피커=베이스+리듬, 청소기=모터+흡입, 커피머신=그라인더+펌프,
 * 공기청정기=팬 화이트노이즈, 대형가전=드럼 저주파 진동)을 만들고,
 * 벽 두께·재질에 맞춰 로우패스 필터와 게인을 실시간으로 바꾸는 Web Audio 엔진.
 */
export class WallAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private outGain: GainNode | null = null;
  private bus: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private sources: AudioScheduledSourceNode[] = [];
  private noise: AudioBuffer | null = null;
  private playing = false;
  private category: CategoryId | null = null;
  private settings: AudioSettings = { mode: 'wall', cutoffHz: 300, gain: 0.3 };

  get isPlaying(): boolean {
    return this.playing;
  }

  get currentCategory(): CategoryId | null {
    return this.category;
  }

  async start(category: CategoryId, settings: AudioSettings): Promise<void> {
    const Ctor = getAudioContextCtor();
    if (!Ctor) throw new Error('AUDIO_CONTEXT_UNAVAILABLE');
    if (!this.ctx) this.ctx = new Ctor();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.settings = settings;
    this.category = category;
    this.teardownGraph();
    this.buildGraph(category);
    this.playing = true;
  }

  /** 재생 중 카테고리·벽 설정이 바뀔 때 호출 */
  async update(settings: AudioSettings, category?: CategoryId): Promise<void> {
    this.settings = settings;
    if (!this.playing) return;
    if (category && category !== this.category) {
      await this.start(category, settings);
      return;
    }
    this.applySettings(0.04);
  }

  stop(): void {
    this.teardownGraph();
    this.playing = false;
  }

  async dispose(): Promise<void> {
    this.stop();
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        /* ignore */
      }
      this.ctx = null;
      this.noise = null;
    }
  }

  private teardownGraph(): void {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
      try {
        s.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.sources = [];
    if (this.bus) {
      try {
        this.bus.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (this.outGain) {
      try {
        this.outGain.disconnect();
      } catch {
        /* ignore */
      }
    }
    for (const f of this.filters) {
      try {
        f.disconnect();
      } catch {
        /* ignore */
      }
    }
    if (this.master) {
      try {
        this.master.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.filters = [];
    this.bus = null;
    this.outGain = null;
    this.master = null;
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    return this.noise;
  }

  private buildGraph(category: CategoryId): void {
    const ctx = this.ctx!;

    const master = ctx.createGain();
    master.gain.value = 0.85;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 8;
    comp.attack.value = 0.01;
    comp.release.value = 0.2;

    master.connect(comp);
    comp.connect(ctx.destination);

    const out = ctx.createGain();
    const lp1 = ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.Q.value = 0.6;
    const lp2 = ctx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.Q.value = 0.6;

    out.connect(lp1);
    lp1.connect(lp2);
    lp2.connect(master);

    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(out);

    this.master = master;
    this.outGain = out;
    this.filters = [lp1, lp2];
    this.bus = bus;

    this.applySettings(0);

    const addSource = (n: AudioScheduledSourceNode) => {
      n.start();
      this.sources.push(n);
    };

    const tone = (type: OscillatorType, freq: number, gainVal: number, dest: AudioNode = bus) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      o.connect(g);
      g.connect(dest);
      addSource(o);
      return { o, g };
    };

    const noise = (
      gainVal: number,
      filterType: BiquadFilterType,
      freq: number,
      q = 0.7,
      dest: AudioNode = bus,
    ) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoise(ctx);
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      addSource(src);
      return { src, f, g };
    };

    const lfo = (freq: number, depth: number, target: AudioParam, base: number, type: OscillatorType = 'sine') => {
      target.value = base;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = depth;
      o.connect(g);
      g.connect(target);
      addSource(o);
      return { o, g };
    };

    switch (category) {
      case 'speakers': {
        // 저음 베이스(55 Hz) + 리듬(120 BPM 펄스) + 하이햇
        const bass = tone('sine', 55, 0.3);
        lfo(2, 0.14, bass.g.gain, 0.3);
        tone('triangle', 110, 0.09);
        const mid = tone('sawtooth', 220, 0.035);
        const midLp = ctx.createBiquadFilter();
        midLp.type = 'lowpass';
        midLp.frequency.value = 520;
        mid.g.disconnect();
        mid.g.connect(midLp);
        midLp.connect(bus);
        const hat = noise(0.04, 'highpass', 5200, 0.7);
        lfo(4, 0.035, hat.g.gain, 0.045, 'triangle');
        break;
      }
      case 'vacuums': {
        // 모터 웅웅(90 Hz 톱니 + 180 Hz) + 흡입 바람
        const motor = tone('sawtooth', 90, 0.2);
        const motorLp = ctx.createBiquadFilter();
        motorLp.type = 'lowpass';
        motorLp.frequency.value = 780;
        motor.g.disconnect();
        motor.g.connect(motorLp);
        motorLp.connect(bus);
        lfo(5.5, 0.04, motor.g.gain, 0.2);
        tone('square', 180, 0.055);
        noise(0.14, 'bandpass', 1200, 0.9);
        tone('sine', 880, 0.012);
        break;
      }
      case 'coffee': {
        // 그라인더 모터(140 Hz) + 원두 갈리는 중고음 + 추출 펌프 쉿
        const motor = tone('sawtooth', 140, 0.16);
        const motorLp = ctx.createBiquadFilter();
        motorLp.type = 'lowpass';
        motorLp.frequency.value = 900;
        motor.g.disconnect();
        motor.g.connect(motorLp);
        motorLp.connect(bus);
        lfo(6, 0.03, motor.g.gain, 0.16);
        const burr = noise(0.2, 'bandpass', 1900, 1.1);
        lfo(3.5, 0.05, burr.g.gain, 0.2);
        noise(0.08, 'highpass', 3600, 0.7);
        break;
      }
      case 'air': {
        // 팬 화이트노이즈
        const fan = noise(0.28, 'lowpass', 900, 0.7);
        lfo(0.35, 0.06, fan.g.gain, 0.28);
        noise(0.16, 'bandpass', 380, 0.6);
        break;
      }
      case 'major': {
        // 드럼 저주파 진동 + 회전 whoosh
        const drum = tone('sine', 48, 0.34);
        lfo(1.6, 0.12, drum.g.gain, 0.34);
        const low = tone('sawtooth', 96, 0.05);
        const lowLp = ctx.createBiquadFilter();
        lowLp.type = 'lowpass';
        lowLp.frequency.value = 260;
        low.g.disconnect();
        low.g.connect(lowLp);
        lowLp.connect(bus);
        const breath = noise(0.1, 'lowpass', 320, 0.7);
        lfo(0.8, 0.04, breath.g.gain, 0.1);
        break;
      }
    }
  }

  private applySettings(timeConstant: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.outGain || this.filters.length === 0) return;
    const now = ctx.currentTime;
    const isWall = this.settings.mode === 'wall';
    const cutoff = isWall ? this.settings.cutoffHz : 20000;
    const gain = isWall ? 0.5 * this.settings.gain : 0.5;
    for (const f of this.filters) {
      if (timeConstant <= 0) f.frequency.value = cutoff;
      else f.frequency.setTargetAtTime(cutoff, now, timeConstant);
    }
    if (timeConstant <= 0) this.outGain.gain.value = gain;
    else this.outGain.gain.setTargetAtTime(gain, now, timeConstant);
  }
}
