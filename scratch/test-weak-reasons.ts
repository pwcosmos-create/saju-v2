import fs from 'fs';
import { tryCouncilHybridBase, buildCouncilHybridFortuneOfflineOnly } from '../core/gemma24/council-fortune-hybrid';
import { extractSectionBody, isCardScaffoldBody, isLowQualityFortuneBody, fortuneOutputHasDefects, isTruncatedFortuneLine } from '../core/gemma24/fortune-text-quality';
import { searchCouncilDisplayCards } from '../core/gemma24/saju-knowledge';
import { FORTUNE_DISPLAY_ORDER } from '../core/gemma24/fortune-display-order';

function splitFortuneIntro(text: string): { intro: string; body: string } {
  const m = text.match(/^([\s\S]*?)(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m);
  if (m) {
    return { intro: m[1]?.trim() ?? '', body: text.slice(m[0].length) };
  }
  return { intro: '', body: text };
}

function parseFortuneSectionBlocks(text: string, query = ''): Map<string, string> {
  const blocks = new Map<string, string>();
  const parts = text
    .split(/(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    let id: string | null = null;
    const bracket = part.match(/^\[(\d+)\]/);
    if (bracket) {
      id = bracket[1]!;
    }
    if (!id) continue;
    blocks.set(id, part);
  }
  return blocks;
}

async function run() {
  const query = `일주: 경금(庚申)
용신(用神) = 토(土)
기신(忌神) = 목(木)
격국: 식신격
년주: 경오(庚午)  월주: 신사(辛巳)  일주: 경신(庚申)  시주: 기사(己巳)`;

  const base = tryCouncilHybridBase(query);
  if (!base) return;

  const result = buildCouncilHybridFortuneOfflineOnly(query, base);
  const { body: baseBody } = splitFortuneIntro(result.text);
  const blocks = parseFortuneSectionBlocks(baseBody, query);
  const displayCards = searchCouncilDisplayCards(query);

  console.log('--- Evaluation of Weak Condition per Section ---');
  for (const id of FORTUNE_DISPLAY_ORDER) {
    const block = blocks.get(id);
    const bodyOnly = block ? extractSectionBody(block) : '';
    const hasTruncatedLine = bodyOnly.split('\n').some((line) => isTruncatedFortuneLine(line));
    const isDeep = displayCards.some((c) => {
      const canonicalTitle = c.title.trim();
      const deepSec = canonicalTitle.match(/^심층·\[(\d+)\]/);
      const kind = deepSec ? `deep-${deepSec[1]}` : '';
      return kind === `deep-${id}`;
    });

    const isNoBlock = !block;
    const isScaffold1 = id === '1' && isCardScaffoldBody(bodyOnly);
    const isTruncated10 = id === '10' && hasTruncatedLine;
    const isLowQuality = isLowQualityFortuneBody(bodyOnly, query, { isDeepCard: isDeep });
    const hasDefects = fortuneOutputHasDefects(bodyOnly);

    const weak = isNoBlock || isScaffold1 || isTruncated10 || isLowQuality || hasDefects;

    console.log(`Section ${id}:
      isDeep: ${isDeep}
      bodyOnly len: ${bodyOnly.length}
      isNoBlock: ${isNoBlock}
      isScaffold1: ${isScaffold1}
      isTruncated10: ${isTruncated10}
      isLowQuality: ${isLowQuality}
      hasDefects: ${hasDefects}
      WEAK => ${weak}
    `);
  }
}

run().catch(console.error);
