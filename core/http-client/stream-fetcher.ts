/**
 * AI Saju Stream Fetcher - v3.0.0 (Gemma24 Realtime Knowledge Engine)
 * 
 * - 서버 AI 응답을 수신하고, 응답 시작 전 연결 실패 시 로컬 기본 풀이 제공
 * - 일부 수신된 답변에 다른 풀이를 중복해서 붙이지 않음
 */
import { streamOnDeviceSajuFortune } from '../ai-templates/ondevice-saju-streamer';
import { getApiBase } from '../../lib/api-base';

const LEAKED = /[\u3040-\u30FF\u3400-\u4DBF]|[ăâêôơưđ]/gi;
function filterLeaked(text: string): string {
  return text.replace(LEAKED, '');
}

export type SajuCouncilBadgeLevel = 'certified' | 'reviewed' | 'none';

export type SajuFortuneMode =
  | 'gemma24-realtime'
  | 'gemini-ai'
  | 'council-compose'
  | 'council-hybrid'
  | 'none';

export interface StreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (err: Error) => void;
  onMeta?: (meta: {
    councilBadge: SajuCouncilBadgeLevel;
    knowledgeCount: number;
    fortuneMode?: SajuFortuneMode;
    cardRequestQueued?: boolean;
  }) => void;
}

export async function fetchStream(prompt: string, callbacks: StreamCallbacks): Promise<void> {
  const { onChunk, onDone, onError, onMeta } = callbacks;

  try {
    const base = getApiBase();
    let streamedAny = false;

    // 1. 서버 EXAONE/Gemini/Groq 스트리밍 시도.
    // 서버는 모델의 완성 응답을 SSE로 감싸므로 EXAONE 32B가 첫 청크를 만들 시간을 보장한다.
    try {
      const endpoint = base ? `${base}/api/fortune-stream` : '/api/fortune-stream';
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90_000);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeoutId));

      if (res && res.ok && res.body) {
        onMeta?.({
          councilBadge: (res.headers.get('X-Saju-Council-Badge') as SajuCouncilBadgeLevel) || 'none',
          knowledgeCount: Number(res.headers.get('X-Gemma24-Knowledge-Count') || 0),
          fortuneMode: 'gemini-ai',
          cardRequestQueued: false,
        });

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finished = false;

        try {
        // 청크 수신 루프 (개별 청크 5초 타임아웃 가드)
        while (!finished) {
          let chunkTimer: ReturnType<typeof setTimeout> | undefined;
          const readPromise = reader.read();
          const timeoutPromise = new Promise<{ value?: Uint8Array; done: boolean }>((_, reject) =>
            { chunkTimer = setTimeout(() => reject(new Error('chunk timeout')), 5000); }
          );

          const { value, done } = await Promise.race([readPromise, timeoutPromise])
            .finally(() => clearTimeout(chunkTimer));
          if (done) break;
          if (!value) continue;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (raw === '[DONE]') {
              finished = true;
              break;
            }
            try {
              const json = JSON.parse(raw);
              const rawText = json.choices?.[0]?.delta?.content;
              if (rawText) {
                streamedAny = true;
                onChunk(filterLeaked(rawText));
              }
            } catch {
              /* JSON parse skip */
            }
          }
        }
        if (!finished) throw new Error('응답이 완료되기 전에 연결이 종료되었습니다.');
        } finally {
          await reader.cancel().catch(() => {});
          reader.releaseLock();
        }

        if (streamedAny) {
          onDone();
          return;
        }
      }
    } catch (error) {
      if (streamedAny) {
        onError(error instanceof Error ? error : new Error('응답 연결이 끊겼습니다. 다시 시도해 주세요.'));
        return;
      }
      // 서버 연결 실패/타임아웃 시 온디바이스 폴백으로 즉시 이동
    }

    // 2. 서버 연결 실패/오프라인 시 로컬 기본 풀이를 한 번 시도한다.
    onMeta?.({
      councilBadge: 'none',
      knowledgeCount: 0,
      fortuneMode: 'gemma24-realtime',
      cardRequestQueued: false,
    });

    await streamOnDeviceSajuFortune(prompt, onChunk, onDone);

  } catch (err) {
    onError(err instanceof Error ? err : new Error('사주 풀이 스트리밍 중 오류가 발생했습니다.'));
  }
}
