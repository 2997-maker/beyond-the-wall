import Link from 'next/link';

export function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand" aria-label="옆집 벽 너머 홈">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">옆집 벽 너머</span>
          <span className="brand-en">BEYOND THE WALL</span>
        </Link>
        <nav className="topnav" aria-label="주요 메뉴">
          <Link href="/#meter">측정기</Link>
          <Link href="/#index">상위 50</Link>
          <Link href="/method">방법</Link>
        </nav>
      </div>
    </header>
  );
}
