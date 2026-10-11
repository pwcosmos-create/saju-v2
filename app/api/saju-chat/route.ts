import { postConsult } from '../../../core/api/consult-post';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'JSON 요청 본문이 필요합니다.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ error: '올바른 요청 본문이 필요합니다.' }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const hasValidMessages = Array.isArray(input.messages) && input.messages.length <= 50 &&
    input.messages.every(m => m && typeof m === 'object' &&
      ['user', 'assistant'].includes((m as { role?: unknown }).role as string) &&
      typeof (m as { content?: unknown }).content === 'string' &&
      (m as { content: string }).content.length <= 20_000);
  const hasValidContext =
    (input.sajuContext === undefined || (typeof input.sajuContext === 'string' && input.sajuContext.length <= 40_000)) &&
    (input.compareSajuContext === undefined || (typeof input.compareSajuContext === 'string' && input.compareSajuContext.length <= 40_000));
  const hasValidOptions =
    (input.chatMode === undefined || input.chatMode === 'single' || input.chatMode === 'compatibility') &&
    (input.quickTopic === undefined || ['wealth', 'career', 'love', 'daeun', 'monthly', 'advice'].includes(input.quickTopic as string)) &&
    (input.counselorName === undefined || (typeof input.counselorName === 'string' && input.counselorName.length <= 80)) &&
    (input.sessionStartedAt === undefined || (typeof input.sessionStartedAt === 'number' && Number.isFinite(input.sessionStartedAt)));
  if (!hasValidMessages || !hasValidContext || !hasValidOptions) {
    return Response.json({ error: '올바른 상담 메시지가 필요합니다.' }, { status: 400 });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return postConsult(ip, { ...body, stream: false });
}

export function OPTIONS() {
  return new Response(null, { status: 204 });
}
