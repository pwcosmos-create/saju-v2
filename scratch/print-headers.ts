import fs from 'fs';
import { tryCouncilHybridBase, buildCouncilHybridFortuneOfflineOnly } from '../core/gemma24/council-fortune-hybrid';

async function run() {
  const prompt = `일주: 갑목(甲子)
용신(用神) = 수(水)
기신(忌神) = 토(土)
격국: 식신격
년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)`;

  const base = tryCouncilHybridBase(prompt);
  if (!base) return;
  const result = buildCouncilHybridFortuneOfflineOnly(prompt, base);
  console.log(result.text);
}

run().catch(console.error);
