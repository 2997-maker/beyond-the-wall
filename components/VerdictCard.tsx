'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BASIS_LABEL, WALLS, formatDb, type Verdict, type WallId } from '@/lib/acoustics';
import { getSiteUrl } from '@/lib/site';
import type { CategoryView, ItemView } from '@/lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  item: ItemView;
  category: CategoryView;
  wallId: WallId;
  cm: number;
  db: number;
  verdict: Verdict;
  nightRank: number;
  flipCount: number;
  shareUrl: string;
  weekLabel: string;
  weekStart: string;
}

const W = 1080;
const H = 1350;

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) return lines.slice(0, maxLines);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCard(
  canvas: HTMLCanvasElement,
  d: Props,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const wall = WALLS[d.wallId];
  const INK = '#ede8dd';
  const DIM = '#9a9488';
  const AMBER = '#e6a93c';
  const BG = '#141412';
  const F_COND = '"Barlow Condensed", "Arial Narrow", "Pretendard", sans-serif';
  const F_SANS = '"Pretendard", -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const F_MONO = '"JetBrains Mono", "SFMono-Regular", Menlo, monospace';

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // 콘크리트 질감 — 점·미세 균열
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = Math.random() * 2.2 + 0.2;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light ? `rgba(255,255,255,${Math.random() * 0.045})` : `rgba(0,0,0,${Math.random() * 0.22})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 하단 벽 단면 — 수평 층
  ctx.save();
  ctx.globalAlpha = 0.55;
  const slabGrad = ctx.createLinearGradient(0, H - 190, 0, H);
  slabGrad.addColorStop(0, '#3b3935');
  slabGrad.addColorStop(0.5, '#2a2825');
  slabGrad.addColorStop(1, '#1b1a18');
  ctx.fillStyle = slabGrad;
  ctx.fillRect(0, H - 190, W, 190);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H - 190);
  ctx.lineTo(W, H - 190);
  ctx.stroke();
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * W;
    const y = H - 190 + Math.random() * 190;
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`;
    ctx.fillRect(x, y, Math.random() * 26 + 2, Math.random() * 2 + 1);
  }
  ctx.restore();

  // 상단 호박색 띠
  ctx.fillStyle = AMBER;
  ctx.fillRect(0, 0, W, 16);

  const M = 84;
  ctx.textBaseline = 'alphabetic';

  // 헤더
  ctx.fillStyle = AMBER;
  ctx.font = `600 28px ${F_MONO}`;
  ctx.fillText(`NIGHT WALL VERDICT · ${d.weekLabel}`, M, 108);
  ctx.fillStyle = DIM;
  ctx.font = `500 28px ${F_SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText('옆집 벽 너머', W - M, 108);
  ctx.textAlign = 'left';

  // 제품명
  ctx.fillStyle = INK;
  ctx.font = `800 72px ${F_SANS}`;
  const nameLines = wrapText(ctx, d.item.name, W - M * 2, 2);
  let y = 226;
  for (const line of nameLines) {
    ctx.fillText(line, M, y);
    y += 82;
  }

  ctx.fillStyle = DIM;
  ctx.font = `500 32px ${F_SANS}`;
  ctx.fillText(`${d.category.name}  ·  GenRank AI ${d.item.rank}위  ·  점수 ${d.item.score.toFixed(1)}`, M, y + 6);

  // 큰 dB 숫자 (0은 계산 하한 아래라 "0 미만"으로 쓴다)
  const numTop = y + 46;
  ctx.fillStyle = d.verdict.id === 'silent' || d.verdict.id === 'below' ? '#f0d9a8' : AMBER;
  ctx.font = `700 250px ${F_COND}`;
  const numText = d.db <= 0 ? '0' : d.db.toFixed(1);
  ctx.fillText(numText, M - 8, numTop + 206);
  const numWidth = ctx.measureText(numText).width;
  ctx.fillStyle = DIM;
  ctx.font = `600 52px ${F_COND}`;
  ctx.fillText(d.db <= 0 ? 'dB(A) 미만' : 'dB(A)', M + numWidth + 10, numTop + 206);

  // 판정 스탬프
  const stampText = d.verdict.label;
  ctx.font = `800 42px ${F_SANS}`;
  const stampW = ctx.measureText(stampText).width + 56;
  const stampY = numTop + 234;
  if (d.verdict.id === 'over') {
    ctx.fillStyle = AMBER;
    roundRect(ctx, M, stampY, stampW, 72, 6);
    ctx.fill();
    ctx.fillStyle = BG;
  } else {
    ctx.strokeStyle = d.verdict.id === 'edge' ? AMBER : 'rgba(237,232,221,0.55)';
    ctx.lineWidth = 3;
    roundRect(ctx, M, stampY, stampW, 72, 6);
    ctx.stroke();
    ctx.fillStyle = d.verdict.id === 'edge' ? AMBER : INK;
  }
  ctx.fillText(stampText, M + 28, stampY + 50);

  // 측정 조건 — 값이 길면 글자를 줄여 오른쪽 여백을 넘지 않게 한다
  let infoY = stampY + 72 + 56;
  const rows: [string, string][] = [
    ['벽', `${wall.name} · ${wall.material} ${d.cm} cm`],
    ['밤 순위', d.nightRank === d.item.rank ? `AI ${d.item.rank}위 = 밤 ${d.nightRank}위` : `AI ${d.item.rank}위 → 밤 11시 벽 너머 ${d.nightRank}위 (10개 중)`],
    ['소음원', `${d.item.spec.sourceDb} dB(A) @1m · ${d.item.spec.kind} · ${BASIS_LABEL[d.item.spec.basis]}`],
  ];
  const maxV = W - M - (M + 170);
  for (const [k, v] of rows) {
    ctx.fillStyle = DIM;
    ctx.font = `600 25px ${F_MONO}`;
    ctx.fillText(k.toUpperCase(), M, infoY);
    let vFont = 36;
    ctx.font = `600 ${vFont}px ${F_SANS}`;
    while (ctx.measureText(v).width > maxV && vFont > 24) {
      vFont -= 2;
      ctx.font = `600 ${vFont}px ${F_SANS}`;
    }
    ctx.fillStyle = INK;
    ctx.fillText(v, M + 170, infoY + 2);
    infoY += 56;
  }

  // 게이지 20~60 dB, 기준선 40 — 하단 영역(근거·푸터)과 겹치지 않게 아래쪽 기준으로 고정
  const gx = M;
  const gy = 992;
  const gw = W - M * 2;
  ctx.fillStyle = 'rgba(237,232,221,0.16)';
  ctx.fillRect(gx, gy, gw, 14);
  const pct = Math.max(0, Math.min(1, (d.db - 20) / 40));
  ctx.fillStyle = AMBER;
  ctx.fillRect(gx, gy, gw * pct, 14);
  const limitX = gx + gw * ((40 - 20) / 40);
  ctx.fillStyle = INK;
  ctx.fillRect(limitX - 2, gy - 16, 4, 46);
  ctx.font = `600 24px ${F_MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('20', gx, gy + 46);
  ctx.fillText('60', gx + gw - 30, gy + 46);
  ctx.fillStyle = INK;
  ctx.fillText('야간 기준 40', limitX - 78, gy - 24);

  // 숫자 옆 근거 한 줄 — 브랜드·턴테이블·그라인더 등 무엇이 소리를 냈는지
  ctx.fillStyle = INK;
  ctx.font = `500 25px ${F_SANS}`;
  const evLines = wrapText(ctx, d.item.evidence, W - M * 2, 2);
  let evY = gy + 92;
  for (const line of evLines) {
    ctx.fillText(line, M, evY);
    evY += 32;
  }

  // 푸터 (하단 벽 단면 위)
  ctx.fillStyle = DIM;
  ctx.font = `500 25px ${F_SANS}`;
  ctx.fillText(`출처: GenRank.com · ${d.weekLabel} (${d.weekStart} 측정) · 질량법칙 근사 추정치`, M, H - 88);
  ctx.font = `500 23px ${F_MONO}`;
  let host = 'beyond-the-wall-eta.vercel.app';
  try {
    host = new URL(d.shareUrl).host;
  } catch {
    try {
      host = new URL(getSiteUrl()).host;
    } catch {
      /* keep default */
    }
  }
  ctx.fillText(host, M, H - 52);
  ctx.textAlign = 'right';
  ctx.fillText('오늘의 벽 상태를 측정해 보세요', W - M, H - 52);
  ctx.textAlign = 'left';
}

export function VerdictCard(props: Props) {
  const { open, onClose, shareUrl } = props;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      drawCard(canvasRef.current, props);
    };
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(draw).catch(draw);
    } else {
      draw();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shareUrl, props.db, props.wallId, props.cm, props.item.slug, props.nightRank, props.weekLabel]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // 카드가 열려 있는 동안 배경 스크롤을 잠근다
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const download = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `beyond-the-wall-${props.item.categoryId}-${props.item.rank}위.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'image/png');
  }, [props.item.categoryId, props.item.rank]);

  const copyLink = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setToast('공유 링크를 복사했어요');
        return;
      }
    } catch {
      /* fall through */
    }
    const ta = document.createElement('textarea');
    ta.value = shareUrl;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      setToast('공유 링크를 복사했어요');
    } catch {
      setToast('복사에 실패했어요. 주소창의 링크를 복사해 주세요.');
    }
    ta.remove();
  }, [shareUrl]);

  const share = useCallback(async () => {
    const nav = navigator as Navigator & { share?: (data: { title: string; text: string; url: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({
          title: `옆집 벽 너머 — ${props.item.name}`,
          text: `밤 11시 ${WALLS[props.wallId].name} ${props.cm} cm 벽 너머 ${formatDb(props.db)} dB(A)`,
          url: shareUrl,
        });
      } catch {
        /* user cancelled */
      }
    } else {
      void copyLink();
    }
  }, [copyLink, props.cm, props.db, props.item.name, props.wallId, shareUrl]);

  if (!open) return null;

  return (
    <div className="card-overlay" role="dialog" aria-modal="true" aria-label="옆집 통과 판정 카드" onClick={onClose}>
      <div className="card-modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-modal-top">
          <span className="card-modal-title">옆집 통과 판정 카드</span>
          <button type="button" className="card-close" onClick={onClose} aria-label="닫기">
            닫기 ✕
          </button>
        </div>
        <div className="card-canvas-wrap">
          <canvas ref={canvasRef} width={W} height={H} className="card-canvas" aria-label="판정 카드 이미지" />
        </div>
        <div className="card-actions">
          <button type="button" className="btn-solid" onClick={download}>
            PNG 저장
          </button>
          <button type="button" className="btn-line" onClick={() => void copyLink()}>
            링크 복사
          </button>
          <button type="button" className="btn-line" onClick={() => void share()}>
            공유
          </button>
        </div>
        <p className="card-url" title={shareUrl}>
          {shareUrl}
        </p>
        {toast && (
          <p className="card-toast" role="status">
            {toast}
          </p>
        )}
      </div>
    </div>
  );
}
