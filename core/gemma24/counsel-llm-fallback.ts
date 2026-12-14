/** 명시적으로 요청한 경우에만 카드 조회를 건너뛰고 Gemini를 사용한다. */
export function isCounselGeminiOnlyMode(): boolean {
  if (process.env.GEMMA24_COUNSEL_CARD_ONLY === '1') return false;
  return process.env.GEMMA24_COUNSEL_GEMINI_ONLY === '1';
}

export type CounselLlmFallbackMode = '0' | '1' | 'auto';

export function counselLlmFallbackMode(): CounselLlmFallbackMode {
  const raw = (process.env.GEMMA24_COUNSEL_LLM_FALLBACK ?? 'auto').trim();
  if (raw === '1') return '1';
  if (raw === '0') return '0';
  return 'auto';
}


function hasLlmApiKeys(): boolean {
  return Boolean(
    process.env.EXAONE_API_BASE_URL?.trim()
    ||
    process.env.GROQ_API_KEY
    || process.env.GROQ_API_KEY_1
    || getCounselGeminiApiKey(),
  );
}

/** IAP 결제 후 시작된 상담 세션 */
export function isPaidCounselSession(sessionStartedAt: number | null): boolean {
  return sessionStartedAt != null && Number.isFinite(sessionStartedAt) && sessionStartedAt > 0;
}

/** Gemini 전용 설정을 켠 경우에만 상담 카드 조합을 생략한다. */
export function useCounselGeminiLlm(_sessionStartedAt: number | null): boolean {
  return isCounselGeminiOnlyMode();
}

/** 카드·엔진으로 답 못 줄 때 Groq/Gemini 사용 여부 */
export function shouldUseCounselLlmFallback(sessionStartedAt: number | null = null): boolean {
  if (useCounselGeminiLlm(sessionStartedAt)) {
    return Boolean(getCounselGeminiApiKey() || process.env.EXAONE_API_BASE_URL?.trim());
  }
  if (process.env.GEMMA24_COUNSEL_CARD_ONLY === '1') return false;
  const mode = counselLlmFallbackMode();
  if (mode === '0') return false;
  if (mode === '1') return true;
  return hasLlmApiKeys();
}

/** 유료 상담 LLM — 풀이용 GOOGLE_AI_API_KEY 와 분리 (429·지연 완화) */
export function getCounselGeminiApiKey(): string {
  return (
    process.env.GOOGLE_AI_COUNSEL_API_KEY?.trim()
    || process.env.GEMINI_COUNSEL_COACH_API_KEY?.trim()
    || process.env.GOOGLE_AI_API_KEY?.trim()
    || ''
  );
}
