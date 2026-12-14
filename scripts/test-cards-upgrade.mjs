#!/usr/bin/env node
/**
 * Upgraded Gemma24 cards smoke test (local compose + production API)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const cardsPath = path.join(root, 'core/data/cards.live.json');

function analyzeCardsJson(label, data) {
  const cards = data.cards ?? [];
  const pass = cards.filter((c) => c.council_pass === true || c.council_status === 'pass');
  const withBody = pass.filter((c) => typeof c.body === 'string' && c.body.trim());
  const avg = Math.round(withBody.reduce((s, c) => s + c.body.length, 0) / Math.max(withBody.length, 1));
  return {
    label,
    updated_at: data.updated_at ?? data.exported_at ?? null,
    total: cards.length,
    pass: pass.length,
    avgBodyLen: avg,
    body800plus: withBody.filter((c) => c.body.length >= 800).length,
  };
}

async function fetchJson(url, opts) {
  const res = await fetch(url, opts);
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

async function testProduction() {
  console.log('\n--- Production API (saju.coupax.co.kr) ---');
  const summary = await fetchJson('https://saju.coupax.co.kr/api/gemma24-cards?summary=1');
  console.log('gemma24-cards status:', summary.status);
  if (summary.ok) {
    const j = JSON.parse(summary.text);
    console.log(JSON.stringify({
      source: j.source,
      updatedAt: j.updatedAt,
      fileMtime: j.fileMtime,
      total: j.total,
      certified: j.certified,
      byKind: j.byKind,
    }, null, 2));
  } else {
    console.log('summary error:', summary.text.slice(0, 300));
  }

  const promptBody = {
    prompt: [
      '일주: 갑목(甲子)',
      '용신(用神) = 수(水)',
      '기신(忌神) = 토(土)',
      '격국: 식신격',
      '년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)',
    ].join('\n'),
  };

  const bridge = await fetchJson('https://saju.coupax.co.kr/api/fortune-bridge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(promptBody),
  });
  console.log('\nfortune-bridge status:', bridge.status, 'bytes:', bridge.text.length);

  const okMatch = bridge.text.match(/"ok"\s*:\s*true/);
  const errMatch = bridge.text.match(/"error"\s*:\s*"([^"]+)"/);
  const councilMatch = bridge.text.includes('사주위원회 인증');
  const sectionMatch = bridge.text.match(/\[1\]/);

  if (okMatch) {
    console.log('fortune-bridge: ok=true');
    console.log('contains council badge text:', councilMatch);
    console.log('contains [1] section:', Boolean(sectionMatch));
    const contentMatch = bridge.text.match(/"content"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (contentMatch) {
      const raw = contentMatch[1]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
      console.log('content length (approx):', raw.length);
      console.log('preview:\n', raw.slice(0, 500));
    }
  } else {
    console.log('fortune-bridge failed. error:', errMatch?.[1] ?? bridge.text.slice(0, 400));
  }
}

function testLocalCompose() {
  console.log('\n--- Local compose (tsx) ---');
  if (!fs.existsSync(cardsPath)) {
    console.log('SKIP: no cards.live.json');
    return;
  }
  const local = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
  console.log('local file:', JSON.stringify(analyzeCardsJson('local', local), null, 2));

  const env = {
    ...process.env,
    GEMMA24_SAJU_CARDS_PATH: cardsPath,
  };
  const tsxScript = `
import { calculate } from './core/pillar-calc/main-calculator.ts';
import { buildPrompt } from './core/ai-templates/blueprints.ts';
import { searchCouncilDisplayCards, getGemma24KnowledgeMeta } from './core/gemma24/saju-knowledge.ts';
import { composeCouncilFreeFortune } from './core/gemma24/council-fortune-compose.ts';
import { tryCouncilHybridBase } from './core/gemma24/council-fortune-hybrid.ts';
import { optimizeCardBodyForDisplay } from './core/gemma24/optimize-card-body.ts';

const r = calculate({ year: 1990, month: 5, day: 15, hourTotalMin: 600, gender: '남' });
const prompt = buildPrompt(r);
const meta = getGemma24KnowledgeMeta();
const cards = searchCouncilDisplayCards(prompt);
const composed = composeCouncilFreeFortune(cards, prompt);
const hybrid = tryCouncilHybridBase(prompt);

console.log(JSON.stringify({
  meta,
  matchedCount: cards.length,
  matched: cards.map(c => ({
    id: c.id,
    title: c.title,
    rawLen: c.body.length,
    displayLen: optimizeCardBodyForDisplay(c).length,
  })),
  compose: {
    cardCount: composed.cardCount,
    filledSectionIds: composed.filledSectionIds,
    needsSupplementIds: composed.needsSupplementIds,
    outputLen: composed.text.length,
  },
  hybridMissing: hybrid?.missingSections ?? [],
  preview: composed.text.slice(0, 400),
}, null, 2));
`;
  const r = spawnSync('npx', ['--yes', 'tsx', '-e', tsxScript], {
    cwd: root,
    env,
    encoding: 'utf8',
    shell: true,
    timeout: 120_000,
  });
  if (r.status !== 0) {
    console.error('tsx failed:', r.stderr?.slice(0, 800) || r.stdout?.slice(0, 800));
    return;
  }
  console.log(r.stdout);
}

await testProduction();
testLocalCompose();
