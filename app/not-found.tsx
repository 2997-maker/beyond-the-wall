import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="ab-error">
      <p className="eyebrow">404 · WALL NOT FOUND</p>
      <h1>이 벽은 여기 없습니다</h1>
      <p>찾으시는 주소가 없습니다. 측정기에서 카테고리와 제품을 다시 골라 보세요.</p>
      <Link href="/meter" className="btn-solid">
        측정기 열기
      </Link>
    </main>
  );
}
