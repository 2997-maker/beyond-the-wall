#!/usr/bin/env node
/**
 * GenRank.com API v2 → lib/data/snapshot.json 주간 갱신 스크립트
 *
 * 사용법:
 *   GENRANK_API_KEY=... node scripts/fetch-genrank.mjs [--week 2026-12-27] [--out lib/data/snapshot.json]
 *
 * 하는 일
 *   1) GET /api/v2/categories?language=ko            — 5개 가전 카테고리가 실제 있는지 확인
 *   2) GET /api/v2/categories/{key}/rankings         — 최신(또는 --week) 주 상위 10개
 *   3) GET /api/v2/categories/{key}/matrix           — 6개 AI 표면별 4주 언급/시도
 *   4) GET /api/v2/categories/{key}/questions        — 카테고리 질문
 *   5) snapshot.json 작성 (스펙·dB 근거는 lib/specs.ts 에 따로 있음)
 *
 * 키 값은 환경변수로만 읽고 출력·저장하지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BASE = (process.env.GENRANK_API_BASE || 'https://www.genrank.com/api/v2').replace(/\/+$/, '');

const CATEGORIES = [
  {
    id: 'speakers',
    key: 'products-electronics-speakers',
    name: '스피커 및 홈오디오',
    shortName: '스피커',
    nameEn: 'Speakers & Home Audio',
    description: '턴테이블·포터블 스피커·사운드바·액티브 스피커. GenRank 국내 지수에서 AI가 가장 많이 부른 상위 10개.',
    scenario: '밤 11시, 옆집에서 음악을 일반 볼륨으로 듣는다고 가정',
  },
  {
    id: 'vacuums',
    key: 'products-home-vacuums',
    name: '청소기 및 로봇청소기',
    shortName: '청소기',
    nameEn: 'Vacuums & Robot Vacuums',
    description: '로봇청소기·무선청소기·침구청소기. GenRank 국내 지수에서 AI가 가장 많이 부른 상위 10개.',
    scenario: '밤 11시, 로봇청소기나 무선청소기를 표준 모드로 돌린다고 가정',
  },
  {
    id: 'coffee',
    key: 'products-home-coffee-machines',
    name: '커피머신',
    shortName: '커피머신',
    nameEn: 'Coffee & Espresso Machines',
    description: '에스프레소 머신·전자동 커피머신·캡슐 머신. GenRank 국내 지수에서 AI가 가장 많이 부른 상위 10개.',
    scenario: '밤 11시, 커피머신으로 커피 한 잔을 내린다고 가정 (그라인딩·추출·스팀은 30~60초)',
  },
  {
    id: 'air',
    key: 'products-home-air',
    name: '공기청정기 및 냉난방 가전',
    shortName: '공기청정·냉난방',
    nameEn: 'Air Purifiers & Climate',
    description: '공기청정기·제습기·에어컨·서큘레이터. GenRank 국내 지수에서 AI가 가장 많이 부른 상위 10개.',
    scenario: '밤 11시, 공기청정기나 제습기를 켜 둔 채 잠들려 한다고 가정',
  },
  {
    id: 'major',
    key: 'products-home-appliances-major',
    name: '대형 가전',
    shortName: '대형 가전',
    nameEn: 'Major Appliances',
    description: '세탁기·건조기·의류관리기·식기세척기·에어컨. GenRank 국내 지수에서 AI가 가장 많이 부른 상위 10개.',
    scenario: '밤 11시, 세탁기·건조기·식기세척기를 돌린다고 가정',
  },
];

function parseArgs(argv) {
  const args = { week: null, out: path.join(ROOT, 'lib', 'data', 'snapshot.json') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--week') args.week = argv[++i] || null;
    else if (a === '--out') args.out = path.resolve(process.cwd(), argv[++i] || args.out);
  }
  return args;
}

function isoWeekLabel(weekStart) {
  // GenRank 주는 일요일 시작. 그 일요일이 속한 ISO 주(월~일)로 라벨을 만든다.
  const d = new Date(`${weekStart}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return weekStart;
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiGet(pathname, params, key) {
  const url = `${BASE}${pathname}?${new URLSearchParams(params).toString()}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'User-Agent': 'beyond-the-wall-refresh/1.0' },
    });
    if (res.status === 429 || res.status === 503) {
      const retryAfter = Number(res.headers.get('retry-after') || '0');
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : 8000 * (attempt + 1);
      console.log(`  ${res.status} — ${Math.round(waitMs / 1000)}s 뒤 재시도`);
      await sleep(waitMs);
      continue;
    }
    if (!res.ok) {
      const body = (await res.text()).slice(0, 200);
      throw new Error(`GenRank ${res.status} on ${pathname}: ${body}`);
    }
    return res.json();
  }
  throw new Error(`GenRank retries exhausted on ${pathname}`);
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const key = process.env.GENRANK_API_KEY;
  if (!key) {
    console.error('GENRANK_API_KEY 환경변수가 필요합니다. (키는 출력·저장하지 않습니다)');
    process.exit(1);
  }

  console.log('1) 카테고리 목록 확인…');
  const catList = await apiGet('/categories', { language: 'ko', limit: 1000 }, key);
  const byKey = new Map((catList.categories || []).map((c) => [c.key, c]));
  for (const c of CATEGORIES) {
    if (!byKey.has(c.key)) throw new Error(`카테고리를 찾지 못했습니다: ${c.key}`);
  }
  await sleep(1100);

  const categories = [];
  let weekStart = args.week;
  let generatedAt = null;
  let previousWeek = null;
  let methodologyVersion = null;

  for (const def of CATEGORIES) {
    console.log(`2) ${def.key} …`);
    const rankingParams = { language: 'ko', limit: '10' };
    if (args.week) rankingParams.week = args.week;
    const rk = await apiGet(`/categories/${def.key}/rankings`, rankingParams, key);
    await sleep(1100);
    const mx = await apiGet(`/categories/${def.key}/matrix`, { language: 'ko', limit: '10' }, key);
    await sleep(1100);
    const qs = await apiGet(`/categories/${def.key}/questions`, { language: 'ko', limit: '50' }, key);
    await sleep(1100);

    weekStart = rk.week_start || weekStart;
    generatedAt = rk.meta?.generated_at || generatedAt;
    previousWeek = rk.previous_week || previousWeek;
    methodologyVersion = rk.methodology_version || methodologyVersion;

    const rows = new Map((mx.rows || []).map((r) => [r.id, r]));
    const items = (rk.rankings || []).slice(0, 10).map((r) => {
      const row = rows.get(r.id);
      return {
        slug: `${def.id}--${r.slug}`,
        entityId: r.id,
        entitySlug: r.slug,
        name: r.name,
        rank: r.rank,
        score: round4(r.score),
        previousRank: r.previous_rank ?? null,
        mentions: row ? row.total.mentions : null,
        trials: row ? row.total.trials : null,
        cells: row ? row.cells : [],
      };
    });

    categories.push({
      ...def,
      level: byKey.get(def.key)?.level ?? null,
      questions: (qs.questions || []).length,
      brands: rk.total,
      weekStart: rk.week_start,
      previousWeek: rk.previous_week ?? null,
      surfaces: (mx.surfaces || []).map((s) => ({ modelId: s.model_id, name: s.name, role: s.role, weight: s.weight })),
      window: mx.window,
      topQuestions: (qs.questions || []).slice(0, 5).map((q) => ({ text: q.text, slug: q.slug })),
      items,
    });
  }

  if (!weekStart) throw new Error('week_start 를 응답에서 찾지 못했습니다.');

  const snapshot = {
    meta: {
      source: 'GenRank.com API v2',
      weekStart,
      weekLabel: isoWeekLabel(weekStart),
      previousWeek: previousWeek || '',
      methodologyVersion: methodologyVersion || '',
      generatedAt: generatedAt || null,
      fetchedAt: new Date().toISOString().slice(0, 10),
    },
    categories,
  };

  // 응답 생성 시각(generatedAt)만 달라진 경우 파일을 그대로 둬 불필요한 PR을 막는다
  let toWrite = snapshot;
  let changed = true;
  try {
    const prev = JSON.parse(fs.readFileSync(args.out, 'utf8'));
    if (prev?.meta?.weekStart === snapshot.meta.weekStart && JSON.stringify(prev.categories) === JSON.stringify(snapshot.categories)) {
      toWrite = prev;
      changed = false;
    }
  } catch {
    /* 기존 파일 없음 */
  }

  if (changed) {
    fs.mkdirSync(path.dirname(args.out), { recursive: true });
    fs.writeFileSync(args.out, JSON.stringify(toWrite, null, 1) + '\n', 'utf8');
  }
  const totalItems = categories.reduce((s, c) => s + c.items.length, 0);
  console.log(`${changed ? '갱신' : '변경 없음'}: ${path.relative(process.cwd(), args.out)} — ${snapshot.meta.weekLabel} (${weekStart}), ${categories.length}개 카테고리, ${totalItems}개 제품`);
}

main().catch((err) => {
  console.error('실패:', err.message);
  process.exit(1);
});
