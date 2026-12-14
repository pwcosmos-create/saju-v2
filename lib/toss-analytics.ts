'use client';

type TossEventParams = Record<string, string | number | boolean>;

/** 토스 분석 이벤트. 사주 입력값·이름 등 개인정보는 절대 전달하지 않는다. */
export function logTossClick(log_name: string, params: TossEventParams = {}): void {
  if (typeof window === 'undefined' || process.env.NEXT_PUBLIC_APPS_IN_TOSS !== '1') return;

  void import('@apps-in-toss/web-framework')
    .then(({ Analytics }) => Analytics.click({ log_name, ...params }))
    .catch(() => {});
}

/** 한 번만 보이는 중요 안내·제안 영역의 노출을 기록한다. */
export function logTossImpression(log_name: string, params: TossEventParams = {}): void {
  if (typeof window === 'undefined' || process.env.NEXT_PUBLIC_APPS_IN_TOSS !== '1') return;

  void import('@apps-in-toss/web-framework')
    .then(({ Analytics }) => Analytics.impression({ log_name, ...params }))
    .catch(() => {});
}
