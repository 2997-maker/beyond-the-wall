import Link from 'next/link';
import { getCategories } from '@/lib/data';
import { categoryHref } from '@/lib/data';
import { getSnapshot } from '@/lib/data';

/** 페이지 맨 아래 공통 푸터 — 출처·한계·둘러보기 링크 */
export function SiteFoot() {
  const meta = getSnapshot().meta;
  const categories = getCategories();
  return (
    <footer className="site-foot">
      <div className="site-foot-in">
        <p className="foot-brand">옆집 벽 너머 — Beyond the Wall</p>
        <p className="foot-attr">
          랭킹·점수·AI 언급 데이터: <b>출처: GenRank.com</b> ({meta.weekLabel}, {meta.weekStart} 측정, 방법론 {meta.methodologyVersion})
        </p>
        <p className="foot-note">
          벽 통과 dB는 질량법칙 기반 근사 추정치이며 실제 현장 측정값이 아닙니다. 법정 기준은 공동주택 비교 기준선으로 인용했습니다.
        </p>
        <p className="foot-links">
          <Link href="/meter">계측기</Link>
          <Link href="/items">상위 50</Link>
          {categories.map((c) => (
            <Link key={c.id} href={categoryHref(c.id)}>
              {c.shortName.replace(/·.*$/, '')}
            </Link>
          ))}
          <Link href="/method">계산 방법</Link>
        </p>
      </div>
    </footer>
  );
}
