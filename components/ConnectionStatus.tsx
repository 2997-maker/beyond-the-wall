'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type ConnState = 'checking' | 'ok' | 'slow' | 'error';

interface Props {
  weekLabel: string;
  weekStart: string;
}

/**
 * 저장 데이터 상태 — 빈 결과·느린 응답·실패를 화면에서 명시적으로 알린다.
 * 이 값은 저장된 스냅샷(/api/health)이 정상인지이고, GenRank.com API 자체의 실시간 상태가 아니다.
 * (GenRank API는 주간 수집 스크립트에서만 호출하고, 사이트는 항상 스냅샷으로 계산한다.)
 * - 확인 중 → 1.8초 넘게 걸리면 "응답이 느립니다" (스냅샷 숫자로 계속 계산)
 * - 실패(네트워크 오류·5초 타임아웃·HTTP 오류) → "상태 확인 실패" + 다시 확인 버튼
 * 페이지 숫자는 항상 저장된 스냅샷으로 렌더되므로, 연결 상태와 무관하게 결과는 그대로 보인다.
 */
export function ConnectionStatus({ weekLabel, weekStart }: Props) {
  const [state, setState] = useState<ConnState>('checking');
  const [detail, setDetail] = useState<string>('');
  const runRef = useRef(0);
  const ctrlRef = useRef<AbortController | null>(null);

  const check = useCallback(async () => {
    const run = ++runRef.current;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setState('checking');
    setDetail('');
    const slowTimer = window.setTimeout(() => {
      if (runRef.current === run) setState((s) => (s === 'checking' ? 'slow' : s));
    }, 1800);
    const killTimer = window.setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('/api/health', { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { ok?: boolean; week?: string; items?: number };
      if (data?.ok !== true) throw new Error('bad payload');
      if (runRef.current !== run) return;
      setState('ok');
      setDetail(`${data.week ?? weekLabel} · ${data.items ?? 50}개 항목`);
    } catch {
      if (runRef.current !== run) return;
      setState('error');
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(killTimer);
    }
  }, [weekLabel]);

  useEffect(() => {
    void check();
    return () => ctrlRef.current?.abort();
  }, [check]);

  return (
    <p className={`conn conn--${state}`} role="status" aria-live="polite" data-conn-state={state}>
      <span className="conn-dot" aria-hidden="true" />
      {state === 'checking' && <span>저장 데이터 상태 확인 중…</span>}
      {state === 'ok' && (
        <span>
          저장 데이터 정상 · 스냅샷 {detail} ({weekStart} 측정) · 다음 수집 예약 매주 월 09:00 KST · 검토 후 반영
        </span>
      )}
      {state === 'slow' && <span>응답이 느립니다 — 저장된 스냅샷 숫자로 계속 표시 중…</span>}
      {state === 'error' && (
        <>
          <span>상태 확인 실패 — 마지막 스냅샷({weekLabel}, {weekStart} 측정) 값으로 표시 중</span>
          <button type="button" className="conn-retry" onClick={() => void check()}>
            다시 확인
          </button>
        </>
      )}
    </p>
  );
}
