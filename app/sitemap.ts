import type { MetadataRoute } from 'next';
import { getAllItems, getAllQuestions, getCategories, itemHref, categoryHref, questionHref } from '@/lib/data';
import { getSiteUrl } from '@/lib/site';

export const dynamic = 'force-static';

/** `/` + `/meter` + `/compare` + `/items` + `/method` + 카테고리 5개 + 질문 25개 + 제품 50개 = 85 URL */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const lastModified = new Date('2026-12-28T00:00:00.000Z');
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/meter`, lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/compare`, lastModified, changeFrequency: 'daily', priority: 0.85 },
    { url: `${base}/items`, lastModified, changeFrequency: 'daily', priority: 0.9 },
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
  return entries;
}
