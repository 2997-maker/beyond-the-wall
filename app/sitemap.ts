import type { MetadataRoute } from 'next';
import { getAllItems, getAllQuestions, getCategories, itemHref, categoryHref, questionHref } from '@/lib/data';
import { getBrands, brandHref } from '@/lib/brands';
import { getSiteUrl } from '@/lib/site';

export const dynamic = 'force-static';

/** `/` + `/meter` + `/compare` + `/items` + `/watch` + `/method` + 카테고리 5 + 질문 25 + 제품 50 + 브랜드 25 = 111 URL */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const lastModified = new Date('2026-12-28T00:00:00.000Z');
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/meter`, lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/compare`, lastModified, changeFrequency: 'daily', priority: 0.85 },
    { url: `${base}/items`, lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/watch`, lastModified, changeFrequency: 'daily', priority: 0.85 },
    { url: `${base}/method`, lastModified, changeFrequency: 'weekly', priority: 0.7 },
  ];
  for (const c of getCategories()) {
    entries.push({ url: `${base}${categoryHref(c.id)}`, lastModified, changeFrequency: 'weekly', priority: 0.8 });
  }
  for (const q of getAllQuestions()) {
    entries.push({ url: `${base}${questionHref(q.slug)}`, lastModified, changeFrequency: 'weekly', priority: 0.65 });
  }
  for (const it of getAllItems()) {
    entries.push({ url: `${base}${itemHref(it.slug)}`, lastModified, changeFrequency: 'weekly', priority: 0.6 });
  }
  for (const b of getBrands()) {
    entries.push({ url: `${base}${brandHref(b.id)}`, lastModified, changeFrequency: 'weekly', priority: 0.65 });
  }
  return entries;
}
