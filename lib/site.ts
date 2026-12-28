export const SITE_NAME = '옆집 벽 너머';
export const SITE_NAME_EN = 'Beyond the Wall';
export const SITE_TAGLINE = 'AI가 1위로 추천한 가전, 밤 11시 벽 너머로 몇 dB인지 재는 계측기 — 폰으로 벽을 두드려 내 벽을 먼저 진단합니다';
export const SITE_DESCRIPTION =
  'AI는 가전을 "1위"로 추천하지만, 그 소리가 밤 11시 내 원룸 벽 너머로 몇 dB까지 들리는지는 말해 주지 않습니다. 폰을 벽에 대고 두 번 두드리면 울림으로 벽을 추정(실험적)하고, GenRank.com 2026-W52 국내 지수의 가전 5개 카테고리(스피커·청소기·커피머신·공기청정·냉난방·대형 가전) 상위 50개 제품을 실제 벽체 구조(석고보드 10 cm · ALC 12 cm · 철근콘크리트 20 cm)의 질량법칙 근사로 통과시켜 야간 공기전달 기준 40 dB(A)와 비교합니다.';
export const SITE_KEYWORDS = [
  '옆집 벽 너머',
  'Beyond the Wall',
  '층간소음',
  '벽간소음',
  '야간 소음 기준',
  '공기전달소음',
  '원룸 방음',
  '가전 소음',
  'GenRank',
  '로봇청소기 소음',
  '스피커 소음',
  '드라이기 소음',
  '공기청정기 소음',
  '세탁기 소음',
];

/** Public origin for canonical URLs, Open Graph images, robots.txt and sitemap.xml. */
export function getSiteUrl(): string {
  const explicit = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? '').trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercel = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL ?? '').trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export const GENRANK_WEB_BASE = 'https://www.genrank.com';

export function genrankEntityUrl(entityId: string): string {
  return `${GENRANK_WEB_BASE}/ko-kr/e/${encodeURIComponent(entityId)}`;
}

export function genrankCategoryUrl(key: string): string {
  return `${GENRANK_WEB_BASE}/ko-kr/c/${encodeURIComponent(key)}`;
}

export function genrankQuestionUrl(slug: string): string {
  return `${GENRANK_WEB_BASE}/ko-kr/q/${encodeURIComponent(slug)}`;
}
