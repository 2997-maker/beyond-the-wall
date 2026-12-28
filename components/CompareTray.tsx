'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { WallId } from '@/lib/acoustics';
import { compareHref } from '@/lib/data';
import { TRAY_MAX, TRAY_STORAGE_KEY, loadTray, toggleTray } from '@/lib/prefs';

const TRAY_EVENT = 'btw-tray-change';

function notifyTray() {
  window.dispatchEvent(new Event(TRAY_EVENT));
}

/** 제품 하나를 "내 비교함"에 담고 빼는 버튼 (localStorage · 최대 3개) */
export function TrayButton({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const [inTray, setInTray] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const refresh = () => setInTray(loadTray(window.localStorage).includes(slug));
    refresh();
    window.addEventListener(TRAY_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(TRAY_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [slug]);

  const onClick = () => {
    const before = loadTray(window.localStorage);
    if (!inTray && before.length >= TRAY_MAX) {
      setFull(true);
      window.setTimeout(() => setFull(false), 2500);
      return;
    }
    toggleTray(window.localStorage, slug);
    notifyTray();
  };

  return (
    <button
      type="button"
      className={`tray-btn ${inTray ? 'on' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={inTray}
      onClick={onClick}
      title={full ? `비교함은 최대 ${TRAY_MAX}개까지 담을 수 있습니다` : undefined}
    >
      {inTray ? '비교함에 담김 ✓' : full ? `비교함 가득 참 (${TRAY_MAX}/${TRAY_MAX})` : '비교함에 담기'}
      <span className="sr-only"> — {name}</span>
    </button>
  );
}

interface TrayProduct {
  slug: string;
  name: string;
}

interface BarProps {
  wallId: WallId;
  cm: number;
  /** slug → 이름 (사이트 전체 제품) */
  products: TrayProduct[];
  current?: { catId: string; rank: number };
  alwaysShow?: boolean;
}

/** 비교함 줄 — 담은 제품이 있으면 "나란히 비교" 링크, 없으면 짧은 안내 */
export function CompareTrayBar({ wallId, cm, products, current, alwaysShow = false }: BarProps) {
  const [slugs, setSlugs] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => setSlugs(loadTray(window.localStorage));
    refresh();
    window.addEventListener(TRAY_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(TRAY_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const nameOf = new Map(products.map((p) => [p.slug, p.name]));
  const valid = slugs.filter((s) => nameOf.has(s));

  const clear = () => {
    try {
      window.localStorage.removeItem(TRAY_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    notifyTray();
  };

  if (valid.length === 0 && !alwaysShow) return null;

  return (
    <section className="tray-bar" aria-label="내 비교함">
      <div className="tray-head">
        <p className="tray-title">
          내 비교함 <b>{valid.length}</b>/{TRAY_MAX}
        </p>
        {valid.length > 0 && (
          <button type="button" className="tray-clear" onClick={clear}>
            비우기
          </button>
        )}
      </div>
      {valid.length === 0 ? (
        <p className="tray-empty">비어 있음 — 제품 옆 ‘비교함에 담기’로 최대 {TRAY_MAX}개까지 담아 이 벽 기준으로 나란히 비교합니다.</p>
      ) : (
        <ol className="tray-list">
          {valid.map((s) => (
            <li key={s}>{nameOf.get(s)}</li>
          ))}
        </ol>
      )}
      <div className="tray-actions">
        {valid.length > 0 && (
          <Link href={compareHref({ items: valid, w: wallId, t: cm })} className="next-primary tray-go">
            비교함 {valid.length}개 나란히 비교 →
          </Link>
        )}
        {current && (
          <Link href={compareHref({ c: current.catId, i: current.rank, w: wallId, t: cm })} className="link-line">
            지금 선택 vs 40 dB 이하 대안 비교 →
          </Link>
        )}
      </div>
    </section>
  );
}
