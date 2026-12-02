import { NextRequest } from 'next/server';
import { makeRateLimiter } from '../../../core/http-client/rate-limit';
import { prepareTextForTts } from '../../../lib/prepare-text-for-tts';

/** 긴 답은 여러 청크로 호출되므로 채팅보다 여유 있게 */
const checkRateLimit = makeRateLimiter(48, 60_000);
/** 요청당 최대 글자 — 비용·남용 완화 */
const TTS_BODY_MAX_CHARS = 520;

function splitTtsChunks(text: string, maxLen = 170): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let cur = '';
  for (const word of clean.split(' ')) {
    if ((cur + ' ' + word).trim().length > maxLen) {
      if (cur) chunks.push(cur.trim());
      cur = word;
    } else {
      cur = (cur + ' ' + word).trim();
    }
  }
  if (cur) chunks.push(cur.trim());
  return chunks;
}

/** 무료 한국어 TTS (API 토큰 과금 0원) */
async function synthesizeFreeKoreanMp3(text: string): Promise<Buffer> {
  const chunks = splitTtsChunks(text, 170).slice(0, 6);
  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ko&q=${encodeURIComponent(chunk)}`;
    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    });
    if (!upstream.ok) {
      throw new Error(`무료 TTS 응답 오류 (${upstream.status})`);
    }
    buffers.push(Buffer.from(await upstream.arrayBuffer()));
  }
  return Buffer.concat(buffers);
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown';
  if (!checkRateLimit(ip)) {
    return new Response(JSON.stringify({ error: 'TTS 요청 한도 초과. 잠시 후 다시 시도해주세요.' }), { status: 429 });
  }

  let body: { text?: string; counselorName?: string; ttsContext?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: '잘못된 요청 형식' }), { status: 400 });
  }

  const text = prepareTextForTts((body.text ?? '').trim());
  if (!text) {
    return new Response(JSON.stringify({ error: 'text 없음' }), { status: 400 });
  }
  if (text.length > TTS_BODY_MAX_CHARS) {
    return new Response(JSON.stringify({ error: `text는 ${TTS_BODY_MAX_CHARS}자 이하로 나누어 보내주세요` }), { status: 400 });
  }

  try {
    const mp3Buf = await synthesizeFreeKoreanMp3(text);
    if (!mp3Buf.length) {
      return new Response(JSON.stringify({ error: 'TTS 오디오 데이터 없음' }), { status: 502 });
    }
    return new Response(
      JSON.stringify({ audioBase64: mp3Buf.toString('base64'), mimeType: 'audio/mpeg' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'TTS 처리 오류' }),
      { status: 502 },
    );
  }
}
