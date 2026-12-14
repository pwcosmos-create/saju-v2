import { tryCouncilHybridBase, buildCouncilHybridFortuneOfflineOnly } from '../core/gemma24/council-fortune-hybrid';
import { extractSectionBody } from '../core/gemma24/fortune-text-quality';

function getSections(text: string) {
  const parts = text
    .split(/(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m)
    .map((p) => p.trim())
    .filter(Boolean);
  const out: Record<string, number> = {};
  for (const part of parts) {
    const bracket = part.match(/^\[(\d+)\]/);
    if (bracket) {
      const id = bracket[1];
      const body = part.replace(/^\[\d+\][^\n]*\n?/, '').trim();
      out[id] = body.length;
    }
  }
  return out;
}

async function run() {
  const prompt = `일주: 갑목(甲子)
용신(用神) = 수(水)
기신(忌神) = 토(土)
격국: 식신격
년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)`;

  const base = tryCouncilHybridBase(prompt);
  if (!base) {
    console.error('base is null');
    return;
  }
  console.log('Composed text length:', base.composed.text.length);
  console.log('Composed sections:', getSections(base.composed.text));

  const result = buildCouncilHybridFortuneOfflineOnly(prompt, base);
  console.log('Final text length:', result.text.length);
  console.log('Final sections:', getSections(result.text));
}

run().catch(console.error);
