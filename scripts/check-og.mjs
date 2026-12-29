#!/usr/bin/env node
/**
 * 전 라우트 검색 노출(OG) 전수 점검 스크립트
 *
 * 사용법:
 *   node scripts/check-og.mjs [--base https://beyond-the-wall-eta.vercel.app] [--out docs/verification-v4-og.json]
 *
 * 하는 일
 *   1) /sitemap.xml 의 모든 URL(86개)을 읽어 각 페이지의 첫 HTML을 받는다.
 *   2) <title> · meta description · canonical · og:title · og:description · og:image · twitter:* · JSON-LD 를 뽑는다.
 *   3) 누락·중복(제목·설명·og:image)을 확인하고, 모든 og:image URL 이 실제로 200 image/png 를 돌려주는지 확인한다.
 *   4) 결과를 JSON 으로 저장하고 실패가 있으면 exit code 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

function parseArgs(argv) {
  const args = { base: process.env.CHECK_BASE || 'http://127.0.0.1:3100', out: 'docs/verification-v4-og.json' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') args.base = argv[++i];
    else if (argv[i] === '--out') args.out = argv[++i];
  }
  args.base = args.base.replace(/\/+$/, '');
  return args;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? decodeEntities(m[1]) : '';
}

function extract(html) {
  const title = decodeEntities((html.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
  const metas = html.match(/<meta\b[^>]*>/g) || [];
  const get = (key, val) => {
    for (const tag of metas) {
      const k = tag.includes(`property="${key}"`) ? 'property' : tag.includes(`name="${key}"`) ? 'name' : null;
      if (k && attr(tag, k) === key) return val === 'content' ? attr(tag, 'content') : attr(tag, val);
    }
    return '';
  };
  const canonical = decodeEntities((html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '');
  return {
    title,
    description: get('description', 'content'),
    canonical,
    ogTitle: get('og:title', 'content'),
    ogDescription: get('og:description', 'content'),
    ogImage: get('og:image', 'content'),
    ogUrl: get('og:url', 'content'),
    ogType: get('og:type', 'content'),
    twitterCard: get('twitter:card', 'content'),
    twitterTitle: get('twitter:title', 'content'),
    twitterDescription: get('twitter:description', 'content'),
    twitterImage: get('twitter:image', 'content'),
    jsonLd: (html.match(/application\/ld\+json/g) || []).length,
  };
}

async function fetchWithRetry(url, opts = {}, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, opts);
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
        last = res;
        continue;
      }
      return res;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw last instanceof Error ? last : new Error(`fetch failed: ${url}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = { base: args.base, ranAt: new Date().toISOString(), sitemapCount: 0, checks: [], routes: {}, images: {}, summary: {} };
  const check = (name, ok, detail = '') => {
    report.checks.push({ name, ok: !!ok, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
    if (!ok) console.error('FAIL', name, typeof detail === 'string' ? detail : JSON.stringify(detail));
  };

  const smRes = await fetchWithRetry(`${args.base}/sitemap.xml`);
  const sm = await smRes.text();
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1]));
  report.sitemapCount = locs.length;
  // 86 기본 라우트 + 브랜드 25 = 111 (브랜드는 lib/brands.ts 의 규칙에서 생성)
  check('sitemap has 111 URLs (86 + 25 brands)', locs.length === 111, String(locs.length));

  const titles = new Map();
  const descs = new Map();
  const ogTitles = new Map();
  const ogDescs = new Map();
  const ogImages = new Map();
  const canonicals = new Map();

  for (const loc of locs) {
    const url = new URL(loc);
    const rel = url.pathname + url.search;
    const res = await fetchWithRetry(loc);
    const html = await res.text();
    const x = extract(html);
    report.routes[rel] = { status: res.status, ...x, ogImage: x.ogImage.replace(args.base, '<base>'), canonical: x.canonical.replace(args.base, '<base>') };
    const tag = rel.length > 70 ? rel.slice(0, 67) + '…' : rel;
    check(`200 ${tag}`, res.status === 200, String(res.status));
    check(`title ${tag}`, x.title.length >= 15, `${x.title.length}자: ${x.title.slice(0, 60)}`);
    check(`description ${tag}`, x.description.length >= 50, `${x.description.length}자`);
    check(`og:title/description/image ${tag}`, x.ogTitle.length > 5 && x.ogDescription.length > 30 && /^https?:\/\//.test(x.ogImage), { ogTitle: x.ogTitle.slice(0, 40), ogDescLen: x.ogDescription.length, ogImage: x.ogImage });
    check(`twitter ${tag}`, x.twitterCard === 'summary_large_image' && x.twitterTitle.length > 5 && x.twitterDescription.length > 30 && /^https?:\/\//.test(x.twitterImage), { card: x.twitterCard });
    check(`canonical ${tag}`, x.canonical.startsWith(args.base), x.canonical);
    check(`json-ld ${tag}`, x.jsonLd >= 1, String(x.jsonLd));

    const push = (map, key, val) => map.set(key, [...(map.get(key) || []), val]);
    push(titles, x.title, rel);
    push(descs, x.description, rel);
    push(ogTitles, x.ogTitle, rel);
    push(ogDescs, x.ogDescription, rel);
    push(ogImages, x.ogImage, rel);
    push(canonicals, x.canonical, rel);
  }

  const dupes = (map) => [...map.entries()].filter(([, v]) => v.length > 1).map(([k, v]) => ({ key: k.slice(0, 80), routes: v }));
  const titleDupes = dupes(titles);
  const descDupes = dupes(descs);
  const ogTitleDupes = dupes(ogTitles);
  const ogDescDupes = dupes(ogDescs);
  const ogImageDupes = dupes(ogImages);
  const n = locs.length;
  check(`all ${n} titles unique`, titleDupes.length === 0, titleDupes);
  check(`all ${n} meta descriptions unique`, descDupes.length === 0, descDupes);
  check(`all ${n} og:titles unique`, ogTitleDupes.length === 0, ogTitleDupes);
  check(`all ${n} og:descriptions unique`, ogDescDupes.length === 0, ogDescDupes);
  check(`all ${n} og:images unique (route-specific)`, ogImageDupes.length === 0, ogImageDupes);
  check(`all ${n} canonicals unique`, dupes(canonicals).length === 0, dupes(canonicals));

  // 모든 고유 og:image 가 실제 이미지(200 image/png)인지 확인
  let okImages = 0;
  const hashes = new Map();
  for (const img of [...ogImages.keys()]) {
    try {
      const res = await fetchWithRetry(img, { headers: { Accept: 'image/png' } }, 2);
      const ct = res.headers.get('content-type') || '';
      const buf = Buffer.from(await res.arrayBuffer());
      const isPng = buf.length > 4000 && buf[0] === 0x89 && buf[1] === 0x50;
      const hash = createHash('sha256').update(buf).digest('hex').slice(0, 16);
      hashes.set(hash, [...(hashes.get(hash) || []), img.replace(args.base, '')]);
      report.images[img.replace(args.base, '<base>')] = { status: res.status, contentType: ct, bytes: buf.length, sha256_16: hash };
      if (res.status === 200 && ct.includes('image/png') && isPng) okImages += 1;
      else check(`og:image renders ${img.replace(args.base, '')}`, false, { status: res.status, ct, bytes: buf.length });
    } catch (e) {
      report.images[img.replace(args.base, '<base>')] = { error: String(e).slice(0, 120) };
      check(`og:image renders ${img.replace(args.base, '')}`, false, String(e).slice(0, 120));
    }
  }
  check(`all ${ogImages.size} unique og:image URLs return 200 image/png`, okImages === ogImages.size, `${okImages}/${ogImages.size}`);
  const hashDupes = [...hashes.entries()].filter(([, v]) => v.length > 1).map(([k, v]) => ({ hash: k, images: v }));
  check('all og:image contents are byte-distinct (sha256)', hashDupes.length === 0, hashDupes);
  report.summary = report.summary || {};

  report.summary = {
    routes: locs.length,
    checks: report.checks.length,
    passed: report.checks.filter((c) => c.ok).length,
    failed: report.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`),
    uniqueTitles: titles.size,
    uniqueDescriptions: descs.size,
    uniqueOgImages: ogImages.size,
    ogImagesRendered: okImages,
    uniqueOgImageHashes: hashes.size,
  };
  const outPath = path.resolve(process.cwd(), args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 1) + '\n');
  console.log(JSON.stringify(report.summary, null, 1));
  if (report.summary.failed.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
