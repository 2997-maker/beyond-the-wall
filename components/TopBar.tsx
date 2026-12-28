'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/meter', label: '계측기' },
  { href: '/items', label: '목록' },
  { href: '/method', label: '방법' },
];

export function TopBar() {
  const pathname = usePathname() ?? '/';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand" aria-label="옆집 벽 너머 홈">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">옆집 벽 너머</span>
        </Link>
        <nav className="topnav" aria-label="주요 메뉴">
          {NAV.map((n) => {
            const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? 'page' : undefined}>
                {n.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
