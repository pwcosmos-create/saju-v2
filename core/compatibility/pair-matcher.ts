import type { SajuResult } from '../pillar-calc/main-calculator';
import {
  STEMS,
  BRANCHES,
  STEMS_H,
  BRANCHES_H,
  ZODIAC,
  STEM_ELEM,
  ELEM_NAMES,
} from '../pillar-calc/korean-calendar-engine';

export type CompatRelation = 'love' | 'work';

const GENERATES = [1, 2, 3, 4, 0];
const CONTROLS = [2, 3, 4, 0, 1];

const SIX_HARMONY_PAIRS: [number, number][] = [
  [0, 1],  // 자축
  [2, 11], // 인해
  [3, 10], // 묘술
  [4, 9],  // 진유
  [5, 8],  // 사신
  [6, 7],  // 오미
];

const THREE_HARMONY_GROUPS: number[][] = [
  [8, 0, 4],  // 신자진
  [11, 3, 7], // 해묘미
  [2, 6, 10], // 인오술
  [5, 9, 1],  // 사유축
];

function isSamePair(a: number, b: number, pairs: [number, number][]): boolean {
  return pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function isSameGroup(a: number, b: number, groups: number[][]): boolean {
  return a !== b && groups.some((g) => g.includes(a) && g.includes(b));
}

export interface PairCompatibilityReport {
  score: number;
  grade: string;
  myIljoo: string;
  partnerIljoo: string;
  myZodiac: string;
  partnerZodiac: string;
  summaryText: string;
}

/**
 * 두 사람의 사주 원국(일주·년지·오행)을 비교해 연애/결혼 또는 직장/협업 궁합을 산출한다.
 */
export function evaluatePairCompatibility(
  myResult: SajuResult,
  partnerResult: SajuResult,
  relation: CompatRelation,
  partnerLabel = '상대방',
): PairCompatibilityReport {
  const myDay = myResult.pillars[2] ?? { s: 0, b: 0 };
  const ptDay = partnerResult.pillars[2] ?? { s: 0, b: 0 };
  const myYearB = myResult.pillars[0]?.b ?? 0;
  const ptYearB = partnerResult.pillars[0]?.b ?? 0;

  const myIljoo = `${STEMS[myDay.s]}${BRANCHES[myDay.b]}(${STEMS_H[myDay.s]}${BRANCHES_H[myDay.b]})`;
  const ptIljoo = `${STEMS[ptDay.s]}${BRANCHES[ptDay.b]}(${STEMS_H[ptDay.s]}${BRANCHES_H[ptDay.b]})`;
  const myZodiac = `${ZODIAC[myYearB]}띠`;
  const ptZodiac = `${ZODIAC[ptYearB]}띠`;

  const myElem = STEM_ELEM[myDay.s];
  const ptElem = STEM_ELEM[ptDay.s];
  const myElemName = ELEM_NAMES[myElem];
  const ptElemName = ELEM_NAMES[ptElem];

  let score = 72;
  const highlights: string[] = [];
  const cautions: string[] = [];

  // 1) 일간 천간합 (갑기, 을경, 병신, 정임, 무계: 인덱스 차 5)
  const stemHarmony = Math.abs(myDay.s - ptDay.s) === 5;
  if (stemHarmony) {
    score += 14;
    highlights.push(`천간합(${STEMS[myDay.s]}·${STEMS[ptDay.s]}): 첫인상과 가치관이 자연스럽게 끌리는 강한 합입니다.`);
  }

  // 2) 일간 오행 상생 / 비화 / 상극
  if (GENERATES[myElem] === ptElem) {
    score += 8;
    highlights.push(`오행 상생(${myElemName} → ${ptElemName}): 내가 상대에게 힘과 아이디어를 불어넣어 주는 관계입니다.`);
  } else if (GENERATES[ptElem] === myElem) {
    score += 10;
    highlights.push(`오행 상생(${ptElemName} → ${myElemName}): 상대방이 나를 든든하게 돕고 성장시켜 주는 복이 있습니다.`);
  } else if (myElem === ptElem) {
    score += 5;
    highlights.push(`같은 ${myElemName} 기운(비화): 사고방식과 속도가 비슷해 말하지 않아도 통하는 면이 많습니다.`);
  } else if (CONTROLS[myElem] === ptElem || CONTROLS[ptElem] === myElem) {
    score -= 4;
    cautions.push(`오행 상극(${myElemName} ↔ ${ptElemName}): 서로 다른 성향이라 역할과 기준을 먼저 합의하면 오히려 상호 보완이 됩니다.`);
  }

  // 3) 일지 육합 / 삼합 / 충
  if (isSamePair(myDay.b, ptDay.b, SIX_HARMONY_PAIRS)) {
    score += 10;
    highlights.push(`일지 육합(${BRANCHES[myDay.b]}·${BRANCHES[ptDay.b]}): 생활 리듬과 속마음이 편안하게 맞물립니다.`);
  } else if (isSameGroup(myDay.b, ptDay.b, THREE_HARMONY_GROUPS)) {
    score += 7;
    highlights.push(`일지 삼합(${BRANCHES[myDay.b]}·${BRANCHES[ptDay.b]}): 목표를 함께 추진할 때 시너지가 크게 납니다.`);
  } else if (Math.abs(myDay.b - ptDay.b) === 6) {
    score -= 7;
    cautions.push(`일지 충(${BRANCHES[myDay.b]}·${BRANCHES[ptDay.b]}): 의견 충돌이 생기기 쉬워 중요한 결정 전 하루 여유를 두는 것이 좋습니다.`);
  }

  // 4) 띠(년지) 합/충
  if (isSamePair(myYearB, ptYearB, SIX_HARMONY_PAIRS) || isSameGroup(myYearB, ptYearB, THREE_HARMONY_GROUPS)) {
    score += 5;
    highlights.push(`띠 궁합(${myZodiac} · ${ptZodiac}): 대외적 호흡과 주변 시선에서 조화가 좋습니다.`);
  } else if (Math.abs(myYearB - ptYearB) === 6) {
    score -= 4;
    cautions.push(`띠 상충(${myZodiac} · ${ptZodiac}): 생활 습관 차이를 인정하고 존중하는 태도가 필요합니다.`);
  }

  score = Math.max(48, Math.min(98, score));
  const grade =
    score >= 90 ? '천생연분급 최상 궁합' :
    score >= 80 ? '서로를 살리는 좋은 궁합' :
    score >= 70 ? '노력할수록 깊어지는 안정 궁합' :
    '다름을 이해하면 보완되는 성장형 궁합';

  const title = relation === 'work'
    ? `🤝 [2인 직장·협업 궁합] 나(${myIljoo}) × ${partnerLabel}(${ptIljoo})`
    : `💞 [2인 연애·인연 궁합] 나(${myIljoo}) × ${partnerLabel}(${ptIljoo})`;

  const highlightBlock = highlights.length
    ? highlights.map((h) => `• ${h}`).join('\n')
    : `• 두 사람 모두 각자의 개성이 뚜렷해 서로의 영역을 존중할수록 안정감이 커집니다.`;

  const cautionBlock = cautions.length
    ? `\n\n3. 주의 및 조율 포인트:\n${cautions.map((c) => `• ${c}`).join('\n')}`
    : '';

  const tip = relation === 'work'
    ? `업무 분담과 피드백 기준을 짧은 문서·메모로 먼저 맞춰 두면 두 분의 장점이 성과로 바로 이어집니다.`
    : `서운함이나 기대치를 속으로 쌓기보다 담백하게 말로 표현할 때 두 분의 신뢰와 애정이 오래 유지됩니다.`;

  const summaryText =
    `${title}\n\n` +
    `• 궁합 점수: **${score}점 (${grade})**\n` +
    `• 나: **${myIljoo}** (${myZodiac} · ${myElemName}) / ${partnerLabel}: **${ptIljoo}** (${ptZodiac} · ${ptElemName})\n\n` +
    `1. 두 사람의 핵심 시너지:\n${highlightBlock}` +
    `${cautionBlock}\n\n` +
    `2. 관계를 살리는 실전 조언:\n${tip}`;

  return {
    score,
    grade,
    myIljoo,
    partnerIljoo: ptIljoo,
    myZodiac,
    partnerZodiac: ptZodiac,
    summaryText,
  };
}
