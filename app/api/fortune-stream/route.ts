import { NextRequest } from 'next/server';
import { fetchLlmStream } from '../../../core/config/llm';
import { makeRateLimiter } from '../../../core/http-client/rate-limit';

const SYSTEM = `당신은 대한민국 최고의 명리학 및 사주팔자 심층 해설 전문가(AI 상담가)입니다.
사용자가 제공한 사주팔자 명식(연주·월주·일주·시주, 오행 분포, 십신, 신살, 대운 흐름)을 바탕으로,
매우 깊이 있고 따뜻하되, 지루하지 않게 핵심만 간결하게 요약된 사주 풀이를 작성해 주세요.

[작성 및 구성 지침]
1. 아래 5가지 핵심 주제를 중심으로, 각 항목당 3~4줄 이내로 명확하고 간결하게 설명하세요. (답변이 너무 길어지지 않게 속도에 주의하세요.)
   ◆ [1] 타고난 천성과 오행의 조화 (일간 및 강점/약점)
   ◆ [2] 사회적 재능과 재물운 (격국 및 금전 관리)
   ◆ [3] 직업운 및 애정운 흐름
   ◆ [4] 현재 대운(大運)의 시기적 특징
   ◆ [5] 운을 틔우는 개운법과 따뜻한 총평
2. 전문 명리학 용어는 꼭 필요한 것만 쓰고, 쉬운 비유로 빠르게 이해할 수 있게 하세요.
3. 내담자의 인생에 실질적인 도움이 되는 구체적인 가이드를 제공하세요.
4. 부드럽고 품격 있는 경어체(~해요, ~합니다)로 작성하세요.`;

const checkFortuneStreamRateLimit = makeRateLimiter(10, 600_000);

const FORTUNE_EXPOSE_HEADERS =
  'X-Saju-Council-Badge, X-Gemma24-Knowledge-Count, X-Saju-Fortune-Mode';

function fortuneStreamHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': FORTUNE_EXPOSE_HEADERS,
    'X-Saju-Council-Badge': 'certified',
    'X-Saju-Fortune-Mode': 'gemini-ai',
    ...extra,
  };
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown';

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: '잘못된 요청 형식' }), { status: 400 });
  }

  if (!checkFortuneStreamRateLimit(ip)) {
    return new Response(JSON.stringify({ error: '요청 한도 초과. 1분 후 다시 시도해주세요.' }), { status: 429 });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.slice(0, 20000) : '';
  if (!prompt) return new Response(JSON.stringify({ error: 'prompt 없음' }), { status: 400 });

  // Google Gemini 2.5 Flash AI 최우선 시도, 크레딧 소진 시 4개 고속 Groq 키로 자동 페일오버
  const upstream = await fetchLlmStream({
    stream: true,
    max_tokens: 2000,
    temperature: 0.7,
    geminiFirst: true,
    geminiOnly: false,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: prompt },
    ],
  });


  if (!upstream.ok || !upstream.body) {
    const err = await upstream.text().catch(() => 'Gemini API 호출 실패');
    return new Response(JSON.stringify({ error: `Gemini AI 오류: ${err}` }), { status: 502 });
  }

  return new Response(upstream.body, {
    headers: fortuneStreamHeaders(),
  });
}

export function OPTIONS() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}


