import fs from 'fs';
import { tryCouncilHybridBase } from '../core/gemma24/council-fortune-hybrid';
import { searchCouncilDisplayCards, cardKind } from '../core/gemma24/saju-knowledge';
import { FORTUNE_DISPLAY_ORDER } from '../core/gemma24/fortune-display-order';
import { buildOfflineFortuneSection } from '../core/gemma24/council-fortune-enrich';
import { pruneFortuneSectionBody, isLowQualityFortuneBody, extractSectionBody, isTruncatedFortuneLine, isCardScaffoldBody, fortuneOutputHasDefects } from '../core/gemma24/fortune-text-quality';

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

  const displayCards = query ? searchCouncilDisplayCards(query) : [];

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

function mergeFortuneWithSupplement(
  baseText: string,
  supplementText: string,
  replaceIds: string[],
  query = '',
): string {
  const { intro, body: baseBody } = splitFortuneIntro(baseText);

  const baseBlocks = parseFortuneSectionBlocks(baseBody, query);
  const supBlocks = parseFortuneSectionBlocks(supplementText, query);
  const replace = new Set(replaceIds);

  for (const id of replace) baseBlocks.delete(id);
  for (const [id, block] of supBlocks) baseBlocks.set(id, block);

  const ordered = FORTUNE_DISPLAY_ORDER.map((id) => baseBlocks.get(id)).filter(Boolean);

  return [
    intro || '✦ AI 심층 풀이 — ✓ 사주위원회 인증\n\n입력하신 사주에 맞춰 인증 지식·심층 카드를 조합했습니다.',
    '',
    ...ordered,
  ].join('\n');
}

function debugFinalize(query: string, text: string): string {
  const { intro, body: baseBody } = splitFortuneIntro(text);

  const blocks = parseFortuneSectionBlocks(baseBody, query);
  const merged = new Map<string, string>();
  const displayCards = searchCouncilDisplayCards(query);

  console.log('--- Inside debugFinalize loop ---');
  console.log('Blocks keys present in input:', [...blocks.keys()]);

  for (const id of FORTUNE_DISPLAY_ORDER) {
    const block = blocks.get(id);
    const bodyOnly = block ? extractSectionBody(block) : '';
    const hasTruncatedLine = bodyOnly.split('\n').some((line) => isTruncatedFortuneLine(line));
    const isDeep = displayCards.some((c) => cardKind(c) === `deep-${id}`);
    
    const isNoBlock = !block;
    const isScaffold1 = id === '1' && !isDeep && isCardScaffoldBody(bodyOnly);
    const isTruncated10 = id === '10' && hasTruncatedLine;
    const isLowQuality = isLowQualityFortuneBody(bodyOnly, query, { isDeepCard: isDeep });
    const hasDefects = !isDeep && fortuneOutputHasDefects(bodyOnly);

    const weak = isNoBlock || isScaffold1 || isTruncated10 || isLowQuality || hasDefects;

    console.log(`ID ${id}: isNoBlock=${isNoBlock}, isScaffold1=${isScaffold1}, isTruncated10=${isTruncated10}, isLowQuality=${isLowQuality}, hasDefects=${hasDefects} -> WEAK=${weak}`);

    if (weak) {
      const offline = buildOfflineFortuneSection(query, id);
      console.log(`  WEAK is true for ${id}. Offline fallback generated? ${Boolean(offline)}`);
      if (offline) merged.set(id, offline);
      else if (block) merged.set(id, block);
      continue;
    }
    if (block) merged.set(id, block);
  }

  // After loop, check if any display order keys are missing and print
  console.log('Keys in merged Map before second pass:', [...merged.keys()]);

  for (const id of FORTUNE_DISPLAY_ORDER) {
    if (!merged.has(id)) {
      const offline = buildOfflineFortuneSection(query, id);
      console.log(`  Key ${id} missing in merged Map. Offline generated? ${Boolean(offline)}`);
      if (offline) merged.set(id, offline);
    }
  }

  console.log('Keys in merged Map after second pass:', [...merged.keys()]);
  return '';
}

async function run() {
  const query = `일주: 갑목(甲子)
용신(用神) = 수(水)
기신(忌神) = 토(土)
격국: 식신격
년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)`;

  const base = tryCouncilHybridBase(query);
  if (!base) return;

  const baseFooter = '참고용 풀이이며 전문 상담을 대체하지 않습니다.';
  const neededIds = base.composed.needsSupplementIds;

  const parts = neededIds
    .map((id) => buildOfflineFortuneSection(query, id))
    .filter(Boolean) as string[];
  const supplementText = parts.join('\n\n');

  const mergedText = mergeFortuneWithSupplement(
    base.composed.text.replace(baseFooter, '').trim(),
    supplementText,
    neededIds,
    query,
  );

  debugFinalize(query, mergedText);
}

run().catch(console.error);
