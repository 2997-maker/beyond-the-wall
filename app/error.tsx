'use client';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="ab-error">
      <p className="eyebrow">ERROR</p>
      <h1>계측기가 잠시 멈췄습니다</h1>
      <p>화면을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.</p>
      <button type="button" className="btn-solid" onClick={reset}>
        다시 불러오기
      </button>
    </main>
  );
}
