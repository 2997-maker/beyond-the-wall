export type CategoryId = 'speakers' | 'vacuums' | 'hair' | 'air' | 'major';

export type SpectrumId = 'music' | 'motor' | 'air' | 'fan' | 'rumble' | 'quiet';

export type SpecBasis = 'official' | 'thirdparty' | 'estimate';

export interface SurfaceView {
  modelId: string;
  name: string;
  role: string;
  weight: number;
}

export interface MatrixCell {
  model_id: string;
  trials: number;
  mentions: number;
}

export interface SnapshotItem {
  slug: string;
  entityId: string;
  entitySlug: string;
  name: string;
  rank: number;
  score: number;
  previousRank: number | null;
  mentions: number | null;
  trials: number | null;
  cells: MatrixCell[];
}

export interface CategorySnapshot {
  id: CategoryId;
  key: string;
  name: string;
  shortName: string;
  nameEn: string;
  description: string;
  scenario: string;
  level: number;
  questions: number;
  brands: number;
  weekStart: string;
  previousWeek: string | null;
  surfaces: SurfaceView[];
  window: { from_week: string; to_week: string; weeks?: number };
  topQuestions: string[];
  items: SnapshotItem[];
}

export interface Snapshot {
  meta: {
    source: string;
    weekStart: string;
    weekLabel: string;
    previousWeek: string;
    methodologyVersion: string;
    generatedAt: string | null;
    fetchedAt: string;
  };
  categories: CategorySnapshot[];
}

export interface ItemSpec {
  /** 제품 유형 (예: 턴테이블, 로봇청소기, 판고데기) */
  kind: string;
  /** 음향 스펙트럼 프리셋 */
  spectrum: SpectrumId;
  /** 옆집 1 m 지점, 밤 11시 기준 대표 소음도 (dB(A)) */
  sourceDb: number;
  /** dB 근거: 제조사 공식 / 제3자 측정 / 추정 */
  basis: SpecBasis;
  /** 제조사 공식 스펙 요약 (한 줄) */
  specLine: string;
  /** dB·스펙 산정 근거와 한계 */
  specNote: string;
  /** 공식 스펙 출처 URL (선택) */
  specUrl?: string;
  specUrlLabel?: string;
}

export interface ItemView extends SnapshotItem {
  categoryId: CategoryId;
  categoryName: string;
  categoryShort: string;
  weekStart: string;
  spec: ItemSpec;
}

export interface CategoryView extends Omit<CategorySnapshot, 'items'> {
  items: ItemView[];
}
