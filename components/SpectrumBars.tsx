import { BANDS } from '@/lib/acoustics';

interface Props {
  source: number[];
  through: number[];
  compact?: boolean;
}

const LABELS = ['63', '125', '250', '500', '1k', '2k', '4k'];

/** 옥타브 밴드별 소음 기여 — 원본(회색) vs 벽 통과(호박색) 막대 */
export function SpectrumBars({ source, through, compact = false }: Props) {
  const max = Math.max(...source);
  const floor = max - 45;
  const heightOf = (v: number) => Math.max(2, Math.min(100, ((v - floor) / (max - floor)) * 100));

  return (
    <div className={compact ? 'spec spec--compact' : 'spec'} aria-hidden="true">
      <div className="spec-grid">
        {BANDS.map((band, i) => (
          <div className="spec-col" key={band}>
            <div className="spec-stack">
              <span className="spec-src" style={{ height: `${heightOf(source[i])}%` }} />
              <span className="spec-thr" style={{ height: `${heightOf(through[i])}%` }} />
            </div>
            <span className="spec-freq">{LABELS[i]}</span>
          </div>
        ))}
      </div>
      <div className="spec-legend">
        <span><i className="lg lg--src" /> 원본</span>
        <span><i className="lg lg--thr" /> 벽 통과</span>
        <span className="spec-unit">Hz</span>
      </div>
    </div>
  );
}
