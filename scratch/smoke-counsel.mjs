#!/usr/bin/env node
const base = process.argv[2] || 'http://127.0.0.1:3001';
const res = await fetch(`${base}/api/saju-counsel`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    messages: [{ role: 'user', content: '오늘의 사주' }],
    sajuContext: '일간: 갑목\n년주: 갑자',
    counselorName: '유진',
    sessionStartedAt: Date.now(),
    stream: false,
  }),
});
const mode = res.headers.get('x-saju-counsel-mode');
const json = await res.json();
const text = String(json.content || json.error || '');
const waiting = text.includes('확인중입니다');
console.log('HTTP', res.status, 'mode', mode, 'waiting', waiting);
console.log('preview:', text.slice(0, 120));
