'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

const NAV = [
  { href: '/meter', label: '계측기' },
  { href: '/items', label: '목록' },
  { href: '/watch', label: '내 벽' },
  { href: '/method', label: '방법' },
];

/**
 * 상단 바 — 메뉴 이동이 느릴 때를 대비해 이동 중 표시(호박색 진행선)를 띄운다.
 * (라우트 loading.tsx는 SSG/SSR 첫 HTML을 스켈레톤으로 바꿔 'JS 꺼진 첫 HTML 본문'을 해치므로
 *  대신 클라이언트 내비게이션 진행 표시 + 데이터 연결 상태 컴포넌트로 느린 응답·실패를 알린다.)
 */
export function TopBar() {
  const pathname = usePathname() ?? '/';
  const [pendingTo, setPendingTo] = useState<string | null>(null);

  useEffect(() => {
    // 경로가 바뀌면 진행 표시를 잠시 뒤 끈다
    if (!pendingTo) return;
    const t = window.setTimeout(() => setPendingTo(null), 250);
    return () => window.clearTimeout(t);
  }, [pathname, pendingTo]);

  useEffect(() => {
    // 안전장치: 8초 안에 이동이 끝나지 않아도 표시를 멈춘다
    if (!pendingTo) return;
    const t = window.setTimeout(() => setPendingTo(null), 8000);
    return () => window.clearTimeout(t);
  }, [pendingTo]);

  const onNav = useCallback((href: string) => {
    setPendingTo((cur) => (cur === href ? cur : href));
  }, []);

  return (
    <header className={`topbar${pendingTo ? ' is-nav-pending' : ''}`}>
      <div className="topbar-in">
        <Link href="/" className="brand" aria-label="옆집 벽 너머 홈" onClick={() => onNav('/')}>
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">옆집 벽 너머</span>
        </Link>
        <nav className="topnav" aria-label="주요 메뉴">
          {NAV.map((n) => {
            const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined} onClick={() => onNav(n.href)}>
                {n.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {pendingTo && (
        <span className="topbar-progress" role="status" aria-live="polite">
          <span className="sr-only">화면을 불러오는 중</span>
        </span>
      )}
    </header>
  );
}
