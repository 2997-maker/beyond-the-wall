import { WALLS, NIGHT_AIR_LEQ_DB, throughWallDb } from './acoustics';
import { getAllItems } from './data';
import type { CategoryId, ItemView } from './types';

/**
 * 브랜드별 독립 페이지 (`/brand/[id]`) — GenRank 상위 50개 항목 중 브랜드가 특정되는 항목을 묶는다.
 * GenRank 항목에는 'LG전자'처럼 브랜드 이름 자체가 오른 항목과, 'Breville Barista Express'처럼
 * 제품 이름이 오른 항목이 섞여 있어 slug 접두사 규칙으로 브랜드를 정한다.
 * (규칙에 없는 새 제품은 resolveSpec의 FALLBACK처럼 브랜드 페이지 없이 제품 페이지만 열린다.)
 */
export interface BrandRule {
  id: string;
  name: string;
  nameEn?: string;
  /** slug(`${categoryId}--${entitySlug}`) 접두사 목록 */
  prefixes: string[];
}

export const BRAND_RULES: BrandRule[] = [
  { id: 'audio-technica', name: '오디오테크니카', nameEn: 'Audio-Technica', prefixes: ['speakers--오디오테크니카', 'speakers--at-lp60xbt'] },
  { id: 'jbl', name: 'JBL', prefixes: ['speakers--jbl'] },
  { id: 'edifier', name: '에디파이어', nameEn: 'Edifier', prefixes: ['speakers--에디파이어'] },
  { id: 'sony', name: '소니', nameEn: 'Sony', prefixes: ['speakers--sony'] },
  {
    id: 'samsung',
    name: '삼성전자',
    nameEn: 'Samsung',
    prefixes: ['speakers--hw-q990h', 'vacuums--삼성', 'vacuums--samsung-electronics-2', 'air--samsung-electronics-2', 'major--삼성', 'major--samsung-electronics-2'],
  },
  { id: 'denon', name: '데논', nameEn: 'Denon', prefixes: ['speakers--데논'] },
  { id: 'sonos', name: 'Sonos', prefixes: ['speakers--sonos'] },
  { id: 'kef', name: 'KEF', prefixes: ['speakers--kef'] },
  { id: 'roborock', name: '로보락', nameEn: 'Roborock', prefixes: ['vacuums--로보락'] },
  { id: 'lg', name: 'LG전자', nameEn: 'LG Electronics', prefixes: ['vacuums--lg전자', 'air--lg', 'major--lg'] },
  { id: 'dyson', name: '다이슨', nameEn: 'Dyson', prefixes: ['vacuums--dyson'] },
  { id: 'panasonic', name: '파나소닉', nameEn: 'Panasonic', prefixes: ['vacuums--파나소닉'] },
  { id: 'hankyunghee', name: '한경희생활과학', prefixes: ['vacuums--한경희'] },
  { id: 'breville', name: 'Breville', prefixes: ['coffee--breville'] },
  { id: 'delonghi', name: '드롱기', nameEn: 'De’Longhi', prefixes: ['coffee--드롱기'] },
  { id: 'philips', name: '필립스', nameEn: 'Philips', prefixes: ['coffee--필립스'] },
  { id: 'nespresso', name: '네스프레소', nameEn: 'Nespresso', prefixes: ['coffee--네스프레소'] },
  { id: 'nescafe-dolce-gusto', name: '네스카페 돌체구스토', nameEn: 'Nescafé Dolce Gusto', prefixes: ['coffee--네스카페'] },
  { id: 'winix', name: '위닉스', nameEn: 'Winix', prefixes: ['air--위닉스'] },
  { id: 'navien', name: '경동나비엔', nameEn: 'Kyungdong Navien', prefixes: ['air--경동나비엔'] },
  { id: 'carrier', name: '캐리어', prefixes: ['air--캐리어'] },
  { id: 'paseco', name: '파세코', prefixes: ['air--파세코'] },
  { id: 'ilwol', name: '일월', prefixes: ['air--일월'] },
  { id: 'steamboy', name: '스팀보이', prefixes: ['air--스팀보이'] },
  { id: 'speed-queen', name: 'Speed Queen', prefixes: ['major--speed-queen'] },
];

export function ruleForSlug(slug: string): BrandRule | null {
  for (const r of BRAND_RULES) {
    if (r.prefixes.some((p) => slug.startsWith(p))) return r;
  }
  return null;
}

export interface BrandItem {
  item: ItemView;
  /** 석고보드 10 cm 벽 통과 예상 dB(A) */
  db: number;
  over: boolean;
}

export interface BrandView {
  id: string;
  name: string;
  nameEn?: string;
  href: string;
  items: BrandItem[];
  categoryIds: CategoryId[];
  /** 소음원 dB가 제조사 공식·제3자 실측으로 확인된 항목 수 */
  measured: number;
  estimate: number;
  /** 석고보드 10 cm 기준 야간 40 dB(A) 초과 예상 항목 수 */
  over: number;
  measuredOver: number;
  /** 소음원 dB가 확인된 항목 중 벽 통과 예상 dB가 가장 낮은 것 (없으면 null — 추정만으로 ‘가장 조용한’ 추천을 하지 않는다) */
  quietest: BrandItem | null;
}

let cached: BrandView[] | null = null;

export function getBrands(): BrandView[] {
  if (cached) return cached;
  const items = getAllItems();
  const list: BrandView[] = [];
  for (const rule of BRAND_RULES) {
    const mine: BrandItem[] = items
      .filter((it) => ruleForSlug(it.slug)?.id === rule.id)
      .map((it) => {
        const db = throughWallDb(it.spec.sourceDb, it.spec.spectrum, WALLS.gypsum, WALLS.gypsum.defaultCm);
        return { item: it, db, over: db > NIGHT_AIR_LEQ_DB };
      })
      .sort((a, b) => a.item.categoryId.localeCompare(b.item.categoryId) || a.item.rank - b.item.rank);
    if (mine.length === 0) continue;
    const measured = mine.filter((x) => x.item.spec.basis !== 'estimate').length;
    const measuredItems = mine.filter((x) => x.item.spec.basis !== 'estimate');
    const quietest = measuredItems.length
      ? [...measuredItems].sort((a, b) => a.db - b.db || a.item.rank - b.item.rank)[0] ?? null
      : null;
    list.push({
      id: rule.id,
      name: rule.name,
      nameEn: rule.nameEn,
      href: brandHref(rule.id),
      items: mine,
      categoryIds: [...new Set(mine.map((x) => x.item.categoryId))],
      measured,
      estimate: mine.length - measured,
      over: mine.filter((x) => x.over).length,
      measuredOver: mine.filter((x) => x.over && x.item.spec.basis !== 'estimate').length,
      quietest,
    });
  }
  cached = list;
  return list;
}

export function brandHref(id: string): string {
  return `/brand/${id}`;
}

export function getBrand(id: string): BrandView | undefined {
  return getBrands().find((b) => b.id === id);
}

export function brandForItem(item: ItemView): BrandView | undefined {
  const rule = ruleForSlug(item.slug);
  return rule ? getBrand(rule.id) : undefined;
}
