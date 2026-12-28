'use client';

import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * 모바일에서는 아래에서 올라오는 바텀시트, 데스크톱에서는 화면 가운데 다이얼로그.
 * 배경 클릭·Esc로 닫히고, 열려 있는 동안 배경 스크롤을 잠근다.
 */
export function Sheet({ open, onClose, title, kicker, children, className }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className={`sheet-panel${className ? ` ${className}` : ''}`}
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <div className="sheet-head-text">
            {kicker && <p className="sheet-kicker">{kicker}</p>}
            <h2 className="sheet-title">{title}</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="닫기">
            닫기 ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
