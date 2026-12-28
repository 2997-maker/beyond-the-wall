import type { SpectrumId } from './types';

/**
 * 옥타브 밴드 중심주파수 (Hz) — 63 Hz ~ 4 kHz
 * 소음계 dB(A) 기준으로 비교하기 쉽도록 6개 밴드(125~4k)에 63 Hz를 더했다.
 */
export const BANDS = [63, 125, 250, 500, 1000, 2000, 4000] as const;

export type WallId = 'gypsum' | 'alc' | 'rc';

export interface WallPreset {
  id: WallId;
  name: string;
  material: string;
  short: string;
  /** 등가 밀도 kg/m³ — 두께(cm)와 곱해 면밀도(kg/m²)를 만든다 */
  density: number;
  /** 질량법칙 보정 dB — 스터드 공동·공진 등 실제 벽체 특성 보정 */
  offsetDb: number;
  defaultCm: number;
  minCm: number;
  maxCm: number;
  description: string;
  /** 두께 슬라이더 아래 짧은 안내 */
  hint: string;
}

/**
 * 한국 주거에서 흔한 인접 세대 벽체 3종 (근사 모델)
 * - 석고보드 칸막이: 경량 스터드 + 석고보드 두 겹, 6~20 cm
 * - ALC(오토클레이브 경량기포콘크리트): 신축 오피스텔·빌라, 8~20 cm
 * - 철근콘크리트(RC): 아파트 내력벽, 12~30 cm
 */
export const WALLS: Record<WallId, WallPreset> = {
  gypsum: {
    id: 'gypsum',
    name: '구축 원룸',
    material: '석고보드 이중 칸막이',
    short: '석고보드',
    density: 260,
    offsetDb: -7,
    defaultCm: 10,
    minCm: 6,
    maxCm: 20,
    description: '스터드 사이 빈 공간에 석고보드 두 겹. 저음이 특히 잘 뚫린다.',
    hint: '스터드 공동 보정 −7 dB',
  },
  alc: {
    id: 'alc',
    name: '신축 오피스텔',
    material: 'ALC 경량기포콘크리트',
    short: 'ALC',
    density: 600,
    offsetDb: -1.5,
    defaultCm: 12,
    minCm: 8,
    maxCm: 20,
    description: '기포가 든 경량 콘크리트 블록. 석고보다 단단하지만 RC보다 가볍다.',
    hint: 'ALC 블록 100~150 mm급',
  },
  rc: {
    id: 'rc',
    name: '아파트',
    material: '철근콘크리트 (RC)',
    short: 'RC',
    density: 2300,
    offsetDb: 0,
    defaultCm: 20,
    minCm: 12,
    maxCm: 30,
    description: '아파트 내력벽. 질량이 커서 저음까지 대부분 막힌다.',
    hint: '내력벽 150~200 mm급',
  },
};

export const WALL_ORDER: WallId[] = ['gypsum', 'alc', 'rc'];

/** 옥타브 밴드별 상대 가중치(dB, A보정 포함) — 합이 0 dB가 되도록 정규화한다 */
const RAW_SPECTRA: Record<SpectrumId, number[]> = {
  music: [-14, -5, -2, -1.5, -3, -7, -12],
  motor: [-22, -10, -4, -2, -3, -6, -10],
  air: [-30, -18, -10, -6, -3, -2, -3],
  fan: [-20, -9, -6, -5, -5, -7, -9],
  rumble: [-6, -2, -2, -4, -8, -13, -18],
  quiet: [-35, -20, -10, -6, -4, -6, -10],
  grind: [-30, -16, -6, -2, -1, -2, -6],
};

function normalize(rel: number[]): number[] {
  const energy = rel.reduce((sum, db) => sum + 10 ** (db / 10), 0);
  const offset = -10 * Math.log10(energy);
  return rel.map((db) => db + offset);
}

export const SPECTRA: Record<SpectrumId, number[]> = {
  music: normalize(RAW_SPECTRA.music),
  motor: normalize(RAW_SPECTRA.motor),
  air: normalize(RAW_SPECTRA.air),
  fan: normalize(RAW_SPECTRA.fan),
  rumble: normalize(RAW_SPECTRA.rumble),
  quiet: normalize(RAW_SPECTRA.quiet),
  grind: normalize(RAW_SPECTRA.grind),
};

export const SPECTRUM_LABEL: Record<SpectrumId, string> = {
  music: '저음 베이스 + 리듬',
  motor: '모터 웅웅 + 흡입음',
  air: '고주파 바람 소리',
  fan: '화이트노이즈 팬',
  rumble: '드럼 저주파 진동',
  quiet: '모터 없음 (거의 무음)',
  grind: '그라인더 분쇄음 (중고음)',
};

/** 벽을 통과하기 전, 옆집 1 m 지점의 대표 소음도에 대한 밴드별 기여 dB */
export function sourceBandLevels(sourceDb: number, spectrum: SpectrumId): number[] {
  return SPECTRA[spectrum].map((rel) => sourceDb + rel);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * 질량법칙(mass law) 근사에 따른 주파수별 투과손실(dB).
 *   TL(f) = 20·log10(m·f) − 47 + offset
 * m = 면밀도(kg/m²) = 등가 밀도 × 두께(m), f = Hz.
 * 현장 측정이 아닌 근사 모델이며, 6~68 dB로 제한한다.
 */
export function bandTlDb(wall: WallPreset, cm: number, freqHz: number): number {
  const surfaceMass = wall.density * (cm / 100);
  const tl = 20 * Math.log10(surfaceMass * freqHz) - 47 + wall.offsetDb;
  return clamp(tl, 6, 68);
}

/** 벽 통과 후 내 방 1 m 지점의 밴드별 소음 기여(dB(A)) — 각각 0 dB 하한 */
export function throughBandLevels(
  sourceDb: number,
  spectrum: SpectrumId,
  wall: WallPreset,
  cm: number,
): number[] {
  const rel = SPECTRA[spectrum];
  return BANDS.map((freq, i) => sourceDb + rel[i] - bandTlDb(wall, cm, freq));
}

/** 내 방 거리·흡음 보정(dB) — 옆집 벽 앞 0.5 m → 내 방 1 m 정도를 단순화 */
export const ROOM_LOSS_DB = 3;

/**
 * 벽 통과 후 내 방 1 m 지점의 전체 소음도(dB(A)).
 * 밴드별 에너지를 합산하고 거리·흡음 보정(−3 dB)을 뺀다. 0 dB 미만은 0으로 고정.
 */
export function throughWallDb(
  sourceDb: number,
  spectrum: SpectrumId,
  wall: WallPreset,
  cm: number,
): number {
  const levels = throughBandLevels(sourceDb, spectrum, wall, cm);
  const energy = levels.reduce((sum, db) => sum + 10 ** (db / 10), 0);
  const total = 10 * Math.log10(energy) - ROOM_LOSS_DB;
  return Math.max(0, Math.round(total * 10) / 10);
}

/**
 * 소리 재생용 로우패스 컷오프(Hz). TL(1 kHz)가 클수록 더 먹먹하게.
 * 벽 통과 소리의 '음색'을 흉내 내기 위한 것이고 계산값과 1:1 대응하지 않는다.
 */
export function audioCutoffHz(wall: WallPreset, cm: number): number {
  const tl1k = bandTlDb(wall, cm, 1000);
  return clamp(600 * 10 ** (-(tl1k - 24) / 30), 70, 2400);
}

/** 원본 대비 벽 통과 재생 게인(0~1) — 실제 음압이 아니라 상대 크기 비교용 */
export function audioWallGain(throughDb: number, sourceDb: number): number {
  const delta = throughDb - sourceDb;
  return clamp(10 ** ((delta + 22) / 20), 0.004, 1);
}

// ── 야간 기준 (환경부·국토교통부 공동부령 「공동주택 층간소음의 범위와 기준에 관한 규칙」 별표) ──

export const NIGHT_AIR_LEQ_DB = 40; // 공기전달소음 5분 등가소음도, 야간(22:00~06:00)
export const DAY_AIR_LEQ_DB = 45; // 공기전달소음 5분 등가소음도, 주간(06:00~22:00)
export const NIGHT_IMPACT_LEQ_DB = 34; // 직접충격소음 1분 등가소음도, 야간
export const NIGHT_IMPACT_LMAX_DB = 52; // 직접충격소음 최고소음도, 야간

export type VerdictId = 'silent' | 'below' | 'edge' | 'over';

export interface Verdict {
  id: VerdictId;
  label: string;
  stamp: string;
  description: string;
}

export function verdictOf(db: number): Verdict {
  if (db < 20) {
    return {
      id: 'silent',
      label: '거의 들리지 않음',
      stamp: 'SILENT',
      description: db <= 0 ? '0 dB 미만 — 계산 하한 아래, 사실상 들리지 않음' : '20 dB대 아래 — 거의 들리지 않음',
    };
  }
  if (db < 31) {
    return {
      id: 'below',
      label: '기준 아래',
      stamp: 'BELOW',
      description: '야간 기준 40 dB(A) 아래',
    };
  }
  if (db <= NIGHT_AIR_LEQ_DB) {
    return {
      id: 'edge',
      label: '기준선 부근',
      stamp: 'EDGE',
      description: '야간 기준 40 dB(A) 부근',
    };
  }
  return {
    id: 'over',
    label: '야간 기준 초과',
    stamp: 'OVER',
    description: '야간 기준 40 dB(A) 초과',
  };
}

/**
 * 화면 표기용 dB 문자열.
 * 0은 "소리가 정확히 0"이 아니라 계산 하한(에너지 합산 −3 dB 보정 후 0 미만)이라
 * "0 미만"으로 쓴다.
 */
export function formatDb(db: number): string {
  return db <= 0 ? '0 미만' : db.toFixed(1);
}

/**
 * 짧게 작동하는 소음(커피머신 그라인더·스팀 등)을 5분 등가소음도(Leq)로 환산한 값.
 * 5분(300초) 중 dutySec초만 같은 크기로 울리고 나머지는 무음이라고 놓으면
 * Leq = L + 10·log10(dutySec / 300) 만큼 낮아진다.
 */
export function leq5MinDb(db: number, dutySec?: number): number {
  if (!dutySec || dutySec <= 0 || dutySec >= 300) return db;
  return Math.max(0, Math.round((db + 10 * Math.log10(dutySec / 300)) * 10) / 10);
}

/** 0~100% 게이지 위치 (20~60 dB 스케일) */
export function meterPercent(db: number): number {
  return clamp(((db - 20) / (60 - 20)) * 100, 0, 100);
}

export const BASIS_LABEL: Record<string, string> = {
  official: '제조사 공식 dB',
  thirdparty: '제3자 측정',
  estimate: '추정',
};
