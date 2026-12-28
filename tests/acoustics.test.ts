import { describe, expect, it } from 'vitest';
import {
  BANDS,
  NIGHT_AIR_LEQ_DB,
  SPECTRA,
  WALLS,
  WALL_ORDER,
  audioCutoffHz,
  audioWallGain,
  bandTlDb,
  meterPercent,
  throughBandLevels,
  throughWallDb,
  verdictOf,
} from '@/lib/acoustics';

describe('acoustics — 벽 통과 모델', () => {
  it('옥타브 밴드는 7개(63 Hz~4 kHz)다', () => {
    expect([...BANDS]).toEqual([63, 125, 250, 500, 1000, 2000, 4000]);
  });

  it('스펙트럼 가중치는 합계 0 dB로 정규화되어 있다', () => {
    for (const rel of Object.values(SPECTRA)) {
      const total = 10 * Math.log10(rel.reduce((s, db) => s + 10 ** (db / 10), 0));
      expect(Math.abs(total)).toBeLessThan(1e-9);
    }
  });

  it('질량법칙 TL은 주파수가 두 배가 되면 약 6 dB 오른다', () => {
    const w = WALLS.rc;
    const a = bandTlDb(w, 20, 250);
    const b = bandTlDb(w, 20, 500);
    // 500 Hz에서 68 dB 상한에 걸리지 않는 구간
    expect(a).toBeLessThan(60);
    expect(b - a).toBeCloseTo(6.02, 1);
  });

  it('두께가 두꺼울수록, 벽이 무거울수록 벽 통과 dB가 낮거나 같다', () => {
    const scenarios: [number, 'music' | 'motor' | 'air' | 'fan' | 'rumble' | 'quiet'][] = [
      [78, 'music'],
      [64, 'motor'],
      [70, 'air'],
      [38, 'fan'],
      [57, 'rumble'],
    ];
    for (const [src, sp] of scenarios) {
      for (const id of WALL_ORDER) {
        const w = WALLS[id];
        let prev = Infinity;
        for (let cm = w.minCm; cm <= w.maxCm; cm++) {
          const db = throughWallDb(src, sp, w, cm);
          expect(db).toBeLessThanOrEqual(prev + 0.05);
          expect(db).toBeGreaterThanOrEqual(0);
          prev = db;
        }
      }
      const gy = throughWallDb(src, sp, WALLS.gypsum, WALLS.gypsum.defaultCm);
      const alc = throughWallDb(src, sp, WALLS.alc, WALLS.alc.defaultCm);
      const rc = throughWallDb(src, sp, WALLS.rc, WALLS.rc.defaultCm);
      expect(gy).toBeGreaterThanOrEqual(alc - 0.05);
      expect(alc).toBeGreaterThanOrEqual(rc - 0.05);
    }
  });

  it('저음(125 Hz)이 고음(4 kHz)보다 벽을 더 잘 통과한다 (석고보드)', () => {
    const w = WALLS.gypsum;
    expect(bandTlDb(w, w.defaultCm, 125)).toBeLessThan(bandTlDb(w, w.defaultCm, 4000));
    const levels = throughBandLevels(78, 'music', w, w.defaultCm);
    expect(levels[1]).toBeGreaterThan(levels[6]);
  });

  it('야간 기준 40 dB(A) 경계 판정이 정확하다', () => {
    expect(NIGHT_AIR_LEQ_DB).toBe(40);
    expect(verdictOf(0).id).toBe('silent');
    expect(verdictOf(19.9).id).toBe('silent');
    expect(verdictOf(20).id).toBe('below');
    expect(verdictOf(30.9).id).toBe('below');
    expect(verdictOf(31).id).toBe('edge');
    expect(verdictOf(40).id).toBe('edge');
    expect(verdictOf(40.1).id).toBe('over');
    expect(verdictOf(53.2).stamp).toBe('OVER');
  });

  it('게이지 퍼센트는 20~60 dB 범위를 0~100으로 자른다', () => {
    expect(meterPercent(10)).toBe(0);
    expect(meterPercent(20)).toBe(0);
    expect(meterPercent(40)).toBe(50);
    expect(meterPercent(60)).toBe(100);
    expect(meterPercent(90)).toBe(100);
  });

  it('소리 재생 필터는 벽이 무거울수록 컷오프가 낮고 게인도 작다', () => {
    const gy = audioCutoffHz(WALLS.gypsum, 10);
    const rc = audioCutoffHz(WALLS.rc, 20);
    expect(gy).toBeGreaterThan(rc);
    expect(rc).toBeGreaterThanOrEqual(70);
    expect(audioWallGain(47.2, 72)).toBeGreaterThan(audioWallGain(15.3, 72));
    expect(audioWallGain(15.3, 72)).toBeGreaterThanOrEqual(0.004);
  });
});
