#!/usr/bin/env node
const base = process.argv[2] || 'http://127.0.0.1:3001';
const res = await fetch(`${base}/api/tts`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: '안녕하세요. 오늘의 운세 음성 테스트입니다.',
    counselorName: '유진',
  }),
});
const json = await res.json();
console.log('HTTP', res.status);
if (json.error) console.log('ERROR', json.error.slice(0, 300));
else console.log('OK mime', json.mimeType, 'b64len', json.audioBase64?.length ?? 0);
