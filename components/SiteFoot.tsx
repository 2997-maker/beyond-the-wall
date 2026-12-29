import Link from 'next/link';
import { categoryHref, getCategories, getSnapshot } from '@/lib/data';
import { genrankCategoryUrl } from '@/lib/site';

/** 페이지 맨 아래 공통 푸터 — 출처·자동 갱신·한계·둘러보기 링크 (GenRank.com 원문 카테고리 링크 포함) */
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
        <p className="foot-auto">
          주간 자동 수집: GitHub Actions가 <b>매주 월요일 09:00 (KST)</b>에 수집을 예약해 GenRank.com API v2에서 5개 카테고리의 랭킹·매트릭스·질문 스냅샷을 받아{' '}
          <code>lib/data/snapshot.json</code>을 갱신할 PR을 만듭니다(사람이 검토 후 병합하면 반영 · 09:00은 수집 예약 시각).
        </p>
        <p className="foot-genrank">
          GenRank.com 원문:{' '}
          {categories.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ' · '}
              <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noreferrer noopener">
                {c.shortName.replace(/·.*$/, '')} ↗
              </a>
            </span>
          ))}
        </p>
        <p className="foot-note">
          벽 통과 dB는 질량법칙 기반 근사 추정치이며 실제 현장 측정값이 아닙니다. 법정 기준은 공동주택 비교 기준선으로 인용했습니다.
        </p>
        <p className="foot-links">
          <Link href="/meter">계측기</Link>
          <Link href="/compare">대안 비교</Link>
          <Link href="/items">상위 50</Link>
          <Link href="/watch">내 벽 · 주간 변화</Link>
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
