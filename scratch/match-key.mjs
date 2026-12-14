#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2];
const envDir = process.argv[3] || process.cwd();
if (!target) {
  console.error('usage: node match-key.mjs <key> [envDir]');
  process.exit(1);
}

const names = [
  'GOOGLE_AI_API_KEY',
  'GOOGLE_AI_COUNSEL_API_KEY',
  'GEMINI_COUNSEL_COACH_API_KEY',
  'GOOGLE_AI_TTS_API_KEY',
];

const env = {};
for (const file of ['.env', '.env.local']) {
  const p = path.join(envDir, file);
  try {
    for (const line of fs.readFileSync(p, 'utf8').split(/\n/)) {
      const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (m && m[2]) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* missing */
  }
}

let any = false;
for (const k of names) {
  const match = env[k]?.trim() === target;
  if (match) any = true;
  console.log(`${k}: ${match ? 'MATCH' : 'no'}`);
}
process.exit(any ? 0 : 1);
