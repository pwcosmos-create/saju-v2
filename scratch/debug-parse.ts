import fs from 'fs';
import { tryCouncilHybridBase } from '../core/gemma24/council-fortune-hybrid';
import { searchCouncilDisplayCards, cardKind } from '../core/gemma24/saju-knowledge';
import { FORTUNE_DISPLAY_ORDER } from '../core/gemma24/fortune-display-order';
import { buildOfflineFortuneSection } from '../core/gemma24/council-fortune-enrich';
import { pruneFortuneSectionBody, isLowQualityFortuneBody } from '../core/gemma24/fortune-text-quality';

function splitFortuneIntro(text: string): { intro: string; body: string } {
  const m = text.match(/^([\s\S]*?)(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m);
  if (m) {
    return { intro: m[1]?.trim() ?? '', body: text.slice(m[0].length) };
  }
  return { intro: '', body: text };
}

function mergeFortuneWithSupplement(
  baseText: string,
  supplementText: string,
  replaceIds: string[],
  query = '',
): string {
  const { intro, body: baseBody } = splitFortuneIntro(baseText);

  // We write an inline version of parseFortuneSectionBlocks with logging
  const displayCards = query ? searchCouncilDisplayCards(query) : [];
  
  const baseBlocks = new Map<string, string>();
  const parts = baseBody
    .split(/(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m)
    .map((p) => p.trim())
    .filter(Boolean);

  console.log('--- Inside mergeFortuneWithSupplement parse ---');
  for (const part of parts) {
    let id: string | null = null;
    const bracket = part.match(/^\[(\d+)\]/);
    if (bracket) {
      id = bracket[1]!;
    }
    if (!id) continue;

    const body = part
      .replace(/^\[\d+\][^\n]*\n?/, '')
      .trim();
    const pruned = pruneFortuneSectionBody(body);
    const isOfflineFallback = pruned.includes('◆') && pruned.length < 200;
    const isDeep = displayCards.some((c) => cardKind(c) === `deep-${id}`);
    const lowQuality = isLowQualityFortuneBody(pruned, query, { isDeepCard: isDeep });
    
    console.log(`Part ${id}: len=${pruned.length}, isDeep=${isDeep}, lowQuality=${lowQuality}`);
    
    if (!pruned || (!isOfflineFallback && lowQuality)) {
      console.log(`  -> Filtered out!`);
      continue;
    }
    baseBlocks.set(id, part);
  }

  const supBlocks = new Map<string, string>();
  const supParts = supplementText
    .split(/(?=^(?:\[\d+\]|\d{1,2}\.)\s)/m)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of supParts) {
    let id: string | null = null;
    const bracket = part.match(/^\[(\d+)\]/);
    if (bracket) id = bracket[1]!;
    if (id) supBlocks.set(id, part);
  }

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

  mergeFortuneWithSupplement(
    base.composed.text.replace(baseFooter, '').trim(),
    supplementText,
    neededIds,
    query,
  );
}

run().catch(console.error);
