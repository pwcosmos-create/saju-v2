#!/usr/bin/env node
import fs from 'node:fs';

const envPath = '/home/ubuntu/saju-v2/.env.local';
const raw = fs.readFileSync(envPath, 'utf8');
const get = (k) => raw.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.replace(/^["']|["']$/g, '').trim() || '';

const keys = [
  ['GOOGLE_AI_TTS_API_KEY', get('GOOGLE_AI_TTS_API_KEY')],
  ['GOOGLE_AI_COUNSEL_API_KEY', get('GOOGLE_AI_COUNSEL_API_KEY')],
  ['GEMINI_COUNSEL_COACH_API_KEY', get('GEMINI_COUNSEL_COACH_API_KEY')],
  ['GOOGLE_AI_API_KEY', get('GOOGLE_AI_API_KEY')],
].filter(([, v]) => v);

const model = 'gemini-2.5-flash-preview-tts';
const text = '안녕하세요 음성 테스트';

for (const [label, key] of keys) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
      },
    }),
  });
  const body = await res.text();
  let msg = '';
  try { msg = JSON.parse(body).error?.message?.slice(0, 100) || ''; } catch {}
  const hasAudio = body.includes('inlineData') || body.includes('inline_data');
  console.log(label, 'HTTP', res.status, hasAudio ? 'AUDIO_OK' : msg);
}
