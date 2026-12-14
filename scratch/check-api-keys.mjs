#!/usr/bin/env node
/**
 * API 키 존재·동작 점검 (값은 출력하지 않음)
 * Usage: node scratch/check-api-keys.mjs [envDir]
 */
import fs from 'node:fs';
import path from 'node:path';

const envDir = process.argv[2] || process.cwd();
const env = { ...process.env };

for (const file of ['.env', '.env.local']) {
  const p = path.join(envDir, file);
  try {
    for (const line of fs.readFileSync(p, 'utf8').split(/\n/)) {
      const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (m && m[2]) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* missing file */
  }
}

const WATCH = [
  'GOOGLE_AI_API_KEY',
  'GOOGLE_AI_COUNSEL_API_KEY',
  'GEMINI_COUNSEL_COACH_API_KEY',
  'GOOGLE_AI_TTS_API_KEY',
  'GROQ_API_KEY',
  'GROQ_API_KEY_1',
  'KASI_SERVICE_KEY',
];

const FLAGS = [
  'GEMMA24_COUNSEL_GEMINI_ONLY',
  'GEMMA24_COUNSEL_LLM_FALLBACK',
  'GEMMA24_COUNSEL_CARD_ONLY',
  'GEMMA24_SAJU_CARDS_PATH',
];

function presence(k) {
  const v = env[k]?.trim();
  return v ? `SET (len=${v.length})` : 'MISSING';
}

console.log(`=== API keys @ ${envDir} ===`);
for (const k of WATCH) console.log(`${k.padEnd(32)} ${presence(k)}`);

console.log('\n=== Flags ===');
for (const k of FLAGS) console.log(`${k.padEnd(32)} ${env[k]?.trim() || '(unset)'}`);

const counselKey =
  env.GOOGLE_AI_COUNSEL_API_KEY?.trim()
  || env.GEMINI_COUNSEL_COACH_API_KEY?.trim()
  || env.GOOGLE_AI_API_KEY?.trim()
  || '';

const ttsKey = env.GOOGLE_AI_TTS_API_KEY?.trim() || counselKey;

async function testGemini(label, key) {
  if (!key) {
    console.log(`\n${label}: SKIP (no key)`);
    return;
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: 'ok' }] }] }),
  });
  const text = await res.text();
  let errMsg = '';
  try {
    errMsg = JSON.parse(text).error?.message ?? '';
  } catch {
    /* ignore */
  }
  console.log(`\n${label}: HTTP ${res.status}`);
  if (res.status === 200) {
    console.log('  -> OK');
  } else {
    console.log(`  -> ${errMsg.slice(0, 200) || text.slice(0, 200)}`);
  }
}

async function testGroq(key) {
  if (!key) {
    console.log('\nGROQ: SKIP (no key)');
    return;
  }
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: 'hi' }],
      max_tokens: 3,
    }),
  });
  const text = await res.text();
  console.log(`\nGROQ: HTTP ${res.status}`);
  if (res.status !== 200) {
    try {
      console.log(`  -> ${JSON.parse(text).error?.message?.slice(0, 200) ?? text.slice(0, 200)}`);
    } catch {
      console.log(`  -> ${text.slice(0, 200)}`);
    }
  } else {
    console.log('  -> OK');
  }
}

console.log('\n=== Live API tests ===');
await testGemini('MAIN (GOOGLE_AI_API_KEY)', env.GOOGLE_AI_API_KEY?.trim());
await testGemini('COUNSEL (resolved)', counselKey);
if (ttsKey && ttsKey !== counselKey) {
  await testGemini('TTS (GOOGLE_AI_TTS_API_KEY)', ttsKey);
}
await testGroq(env.GROQ_API_KEY?.trim() || env.GROQ_API_KEY_1?.trim());
