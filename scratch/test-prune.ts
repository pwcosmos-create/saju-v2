import fs from 'fs';
import { pruneFortuneSectionBody, isCardScaffoldBody, fortuneOutputHasDefects } from '../core/gemma24/fortune-text-quality';

const BROKEN_PLACEHOLDER_RE = [
  /에\s*해당하는\s*기운/,
  /지지\s*관계은?\(는\)?/,
  /운은?\(는\)?\s*일간/,
  /격국은?\(는\)?\s*일간/,
  /(?:^|[\s,.])로\s*(?:강점|완화|과잉)/,
  /(?:^|[\s,.])으(?:로만|로\s*강|을\s*분명히)/,
  /(?:^|[\s,.])와\s*맞물릴/,
  /(?:^|[\s,.])을\s*분명히/,
  /(?:^|[\s,.])처럼\s*가능성/,
  /의\s*색깔에\s*가깝습니다/,
  /를\s*보는\s*자리라고/,
  /쉽게\s*말하면\s*의\s+/,
  /^이\s*강할\s*때는/,
  /^이\s*약할\s*때는/,
  /사주팔자에서\s*이\s*년/,
  /[가-힣]{2,}[（(]\s*[）)]/,
  /[（(]\s*[）)]/,
];

function findDefectsReason(t: string): string[] {
  const reasons: string[] = [];
  if (BROKEN_PLACEHOLDER_RE.some((re) => re.test(t))) {
    const matched = BROKEN_PLACEHOLDER_RE.filter((re) => re.test(t)).map(re => re.source);
    reasons.push(`BROKEN_PLACEHOLDER_RE: ${matched.join(', ')}`);
  }
  if (/[\u4e00-\u9fff]{3,}/.test(t.replace(/[（）()]/g, ''))) {
    const matched = t.replace(/[（）()]/g, '').match(/[\u4e00-\u9fff]{3,}/g);
    reasons.push(`CONSECUTIVE_HANJA: ${matched?.join(', ')}`);
  }
  if (/表現|活動|正官|偏印|本元|劫財/.test(t)) reasons.push('BAD_HANJA_WORDS');
  if (/←/.test(t)) reasons.push('ARROW');
  if (/[가-힣]{2,}\(\s*\)/.test(t)) reasons.push('EMPTY_PARENS');
  if (t.split('\n').some((line) => line.trim().endsWith('—') || line.trim().endsWith('는') || line.trim().endsWith('은'))) reasons.push('TRUNCATED_LINE');
  if (/\([土金水木火]을\(를\)/.test(t)) reasons.push('ELEM_PARTICLE');
  if (isCardScaffoldBody(t)) reasons.push('SCAFFOLD');
  return reasons;
}

async function run() {
  const data = JSON.parse(fs.readFileSync('core/data/cards.live.json', 'utf8'));
  for (let id = 138; id <= 147; id++) {
    const card = data.cards.find((c: any) => c.id === id);
    if (!card) continue;
    const pruned = pruneFortuneSectionBody(card.body);
    const defects = fortuneOutputHasDefects(pruned);
    const reasons = findDefectsReason(pruned);
    console.log(`Card ${id} (${card.title}): len=${pruned.length}, hasDefects=${defects}, reasons=[${reasons.join(' | ')}]`);
  }
}

run().catch(console.error);
