import { POST as consultPost } from '../saju-chat/route';
import { tossBridgeHtml } from '../../../core/http-client/toss-bridge-html';

export async function POST(request: Request) {
  let body: unknown;
  try {
    if (request.headers.get('content-type')?.includes('application/json')) {
      body = await request.json();
    } else {
      const payload = (await request.formData()).get('payload');
      if (typeof payload !== 'string') throw new Error('Missing payload');
      body = JSON.parse(payload);
    }
  } catch {
    return tossBridgeHtml({ ok: false, error: '잘못된 요청 형식입니다.' }, 400);
  }
  try {
    const response = await consultPost(new Request(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': request.headers.get('x-forwarded-for') ?? 'unknown' },
      body: JSON.stringify(body),
    }));
    const data = await response.json();
    if (!response.ok || data.error) {
      return tossBridgeHtml({ ok: false, error: data.error || '상담 응답을 받지 못했습니다.' }, response.status);
    }
    if (typeof data.content !== 'string' || !data.content.trim()) {
      return tossBridgeHtml({ ok: false, error: '답변이 비어 있습니다. 다시 질문해 주세요.' }, 502);
    }
    return tossBridgeHtml({ ok: true, content: data.content });
  } catch {
    return tossBridgeHtml({ ok: false, error: '상담 연결이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.' }, 502);
  }
}

export { OPTIONS } from '../saju-chat/route';
