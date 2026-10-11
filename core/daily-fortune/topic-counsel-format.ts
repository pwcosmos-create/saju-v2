import { extractPromptFacts } from '../gemma24/saju-knowledge';
import type { CounselTopicIntent } from '../gemma24/parse-counsel-intent';
import { adviseDaeunPeriod, parseDaeunFromQuery } from '../gemma24/council-fortune-daeun';
import { kstCalendarDatePlusDays } from './kst-date';
import { tryYearFortuneFromSajuContext } from './year-counsel-format';
import { computeDailyLuckyNumbers } from './lucky-numbers';
import { parseSajuInputFromContext } from './from-saju-context';
import { calculate } from '../pillar-calc/main-calculator';
import { STEM_ELEM } from '../pillar-calc/korean-calendar-engine';
import { calcStrength, classifyElements } from './classifier';
import { buildMonthlyBriefs } from './monthly-brief';

export type QuickCounselTopic = 'wealth' | 'career' | 'love' | 'daeun' | 'monthly' | 'advice';

const STEM_ELEMENT: Record<string, string> = {
  갑: '목', 을: '목', 병: '화', 정: '화', 무: '토', 기: '토', 경: '금', 신: '금', 임: '수', 계: '수',
};

const ELEMENT_COLOR: Record<string, string> = {
  목: '초록색', 화: '붉은색', 토: '황토색', 금: '흰색', 수: '남색',
};

const ELEMENT_ACTION: Record<string, string> = {
  목: '배움과 새로운 관계를 꾸준히 넓혀 보세요.',
  화: '표현할 기회를 만들되 일의 속도를 조절해 보세요.',
  토: '생활 리듬과 지출 기록처럼 안정적인 습관을 쌓아 보세요.',
  금: '우선순위를 정하고 불필요한 일을 하나씩 덜어 보세요.',
  수: '충분히 쉬면서 공부와 계획을 차분히 정리해 보세요.',
};

/** 빠른 상담 버튼: 카드 주제와 확정 명식·세운·대운 데이터로 바로 답한다. */
export function buildQuickCounselReply(
  sajuContext: string,
  counselorName: string,
  topic: QuickCounselTopic,
): string | null {
  if (!sajuContext.trim()) return null;
  const facts = extractPromptFacts(sajuContext);
  const { periods } = parseDaeunFromQuery(sajuContext);
  const today = kstCalendarDatePlusDays(0);
  const year = today.getUTCFullYear();
  const annual = tryYearFortuneFromSajuContext(sajuContext, year);
  const current = periods.find((p) => year >= p.startYear && year <= p.endYear);
  const who = counselorName ? `『${counselorName}』입니다. ` : '';
  const basis = [facts.stemKo ? `일간 ${facts.stemKo}` : '', facts.yongsinElem ? `용신 ${facts.yongsinElem}` : '']
    .filter(Boolean).join(' · ');
  const periodText = (p: (typeof periods)[number]) => `${p.age}세(${p.startYear}~${p.endYear}) ${p.label}`;
  const annualText = annual
    ? `${year}년 ${annual.seunKo} 세운은 ${annual.level} 흐름이며, 일간 기준 ${annual.yearSipsin} 기운이 들어옵니다.`
    : `${year}년 세운을 계산할 입력 정보가 부족해 시기를 단정하지 않겠습니다.`;

  if (topic === 'monthly') {
    const input = parseSajuInputFromContext(sajuContext);
    if (!input) return `${who}${annualText}\n월별 운세를 계산할 생년월일 정보가 부족합니다.`;
    try {
      const natal = calculate(input);
      const dayStem = natal.pillars[2]?.s;
      if (dayStem === undefined) return `${who}월별 운세를 계산할 일주 정보가 부족합니다.`;
      const { isWeak } = calcStrength(natal.pillars, STEM_ELEM[dayStem]);
      const cls = classifyElements(dayStem, isWeak, natal.ohaeng.counts);
      const months = buildMonthlyBriefs(natal, cls, year);
      return [
        `${who}${year}년 세운과 월별 운세를 ${basis || '입력한 명식'}으로 살펴보겠습니다.`,
        '', '◆ 올해 세운', annualText, '',
        '◆ 1월부터 12월까지의 월운',
        ...months.map((month) => `${month.month}월 · ${month.ganjiStr} · ${month.level}: ${month.oneLiner}`),
        '', '— 월운은 절기 기준으로 바뀌므로 월초에는 이전 달의 기운이 이어질 수 있습니다.',
      ].join('\n');
    } catch {
      return `${who}${annualText}\n월별 운세를 계산하지 못했습니다. 잠시 후 다시 시도해 주세요.`;
    }
  }

  if (topic === 'wealth') {
    const moneyFlow = annual && /정재|편재/.test(annual.yearSipsin)
      ? '재성 기운을 수입 기회로 살피되, 실제 성과와 지출을 함께 확인하는 편이 좋습니다.'
      : '새 수입을 무리하게 늘리기보다 현재의 수입·지출 흐름을 먼저 점검하는 편이 좋습니다.';
    return [
      `${who}${year}년 재물운을 ${basis || '입력한 명식'}과 세운으로 살펴보겠습니다.`, '',
      `◆ ${year}년 재물 흐름`, annualText, moneyFlow,
      current ? `현재 ${periodText(current)} 대운에서는 ${adviseDaeunPeriod(current, facts.yongsinElem, facts.gisinElems)}입니다.` : '',
      '', '◆ 돈을 불리고 지키는 방법',
      '— 수입을 늘릴 선택은 한 번에 크게 벌리기보다 검증한 일부터 단계적으로 시도하세요.',
      '— 고정비와 충동 지출을 먼저 살피고, 중요한 금전 결정은 실제 조건을 비교해 정하세요.',
    ].filter((line) => line !== undefined).join('\n');
  }

  if (topic === 'career') {
    const timing = annual && /좋음/.test(annual.level)
      ? '올해는 준비한 승진·이직 계획을 구체적인 조건과 함께 검토해 볼 만합니다.'
      : '올해는 급한 퇴사나 창업보다 역량·자금·제안을 먼저 점검하는 편이 안정적입니다.';
    return [
      `${who}이직·직장운은 ${basis || '입력한 명식'}과 현재 대운을 함께 보겠습니다.`, '',
      '◆ 일과 변화의 시기', annualText,
      current ? `현재 ${periodText(current)} 대운: ${adviseDaeunPeriod(current, facts.yongsinElem, facts.gisinElems)}.` : '',
      timing, '', '◆ 선택할 때',
      '— 승진은 맡을 역할과 보상, 이직은 새 조직의 조건, 창업은 현금 흐름을 각각 확인하세요.',
      '— 세운은 방향을 보는 참고이며 실제 제안과 계약 조건을 우선해 결정하세요.',
    ].join('\n');
  }

  if (topic === 'love') {
    const dayPillar = sajuContext.match(/일주:\s*([^\s/]+)/)?.[1] ?? null;
    return [
      `${who}연애·인연운은 ${dayPillar ? `일주 ${dayPillar}` : basis || '입력한 명식'}과 관계의 흐름을 함께 보겠습니다.`, '',
      '◆ 배우자 복과 관계의 바탕',
      facts.yongsinElem
        ? `용신 ${facts.yongsinElem} 기운을 살리는 안정적인 소통과 신뢰가 관계를 오래 이어 가는 데 도움이 됩니다.`
        : '상대와의 속도와 표현 방식이 맞는지 천천히 살피는 편이 좋습니다.',
      '◆ 앞으로의 인연 흐름', annualText,
      current ? `현재 ${periodText(current)} 대운은 ${adviseDaeunPeriod(current, facts.yongsinElem, facts.gisinElems)}로 읽습니다.` : '',
      '— 특정 만남이나 결혼을 단정하기보다, 서로의 생활 리듬과 가치관이 맞는 인연을 살펴보세요.',
    ].join('\n');
  }

  if (topic === 'daeun') {
    const favorable = facts.yongsinElem
      ? periods.find((p) => STEM_ELEMENT[p.label.charAt(0)] === facts.yongsinElem)
      : null;
    const caution = periods.find((p) => facts.gisinElems.includes(STEM_ELEMENT[p.label.charAt(0)]));
    return [
      `${who}대운·전성기는 10년 구간과 ${basis || '입력한 명식'}을 맞춰 읽겠습니다.`, '',
      '◆ 현재 대운',
      current ? `${periodText(current)}: ${adviseDaeunPeriod(current, facts.yongsinElem, facts.gisinElems)}.` : '현재 구간을 확인할 대운 데이터가 부족합니다.',
      '◆ 힘을 쓰기 좋은 구간',
      favorable ? `${periodText(favorable)}는 용신 ${facts.yongsinElem}과 같은 천간 기운이 들어와 전성기 후보로 볼 수 있습니다.` : '용신과 맞는 구간을 특정하기 어려워 전성기를 단정하지 않겠습니다.',
      '◆ 조심할 구간',
      caution ? `${periodText(caution)}는 기신 ${STEM_ELEMENT[caution.label.charAt(0)]} 기운이 들어와 무리한 확장을 줄이는 편이 좋습니다.` : '기신과 겹치는 구간이 확인되지 않으면 각 시기의 실제 환경을 함께 살펴야 합니다.',
      '— 대운의 유불리는 연도별 세운과 실제 선택을 함께 보아야 합니다.',
    ].join('\n');
  }

  const counts = [...sajuContext.matchAll(/([목화토금수])(?:\([^)]+\))?\s*(\d+)개/g)];
  const lacking = counts.filter((m) => Number(m[2]) === 0).map((m) => m[1]);
  const color = facts.yongsinElem ? ELEMENT_COLOR[facts.yongsinElem] : null;
  const numbers = facts.yongsinElem ? computeDailyLuckyNumbers(facts.yongsinElem, facts.stemKo, today) : [];
  return [
    `${who}맞춤 개운법은 ${basis || '입력한 명식'}을 기준으로 살펴보겠습니다.`, '',
    '◆ 오행 균형',
    lacking.length ? `명식에서 ${lacking.join('·')} 기운이 적게 나타납니다. 다만 부족한 오행이 언제나 용신은 아닙니다.` : '오행 개수만으로 좋은 기운을 단정하지 않고 용신을 함께 봅니다.',
    facts.yongsinElem ? `생활 속 보완 방향은 용신 ${facts.yongsinElem} 기운을 참고하세요.` : '용신을 확인할 데이터가 부족해 특정 오행을 권하지 않겠습니다.',
    '◆ 색상·숫자·실천',
    color ? `— ${color} 계열 소품을 취향에 맞게 활용해 보세요.` : '— 색상은 편안하게 느끼는 것을 고르세요.',
    numbers.length ? `— 오늘의 참고 숫자: ${numbers.join(' · ')}. 숫자는 상징적 참고입니다.` : '— 숫자는 명식 데이터가 준비되면 안내할 수 있습니다.',
    `— ${facts.yongsinElem ? ELEMENT_ACTION[facts.yongsinElem] : '수면·식사·활동 리듬을 꾸준히 챙겨 보세요.'}`,
  ].join('\n');
}

const TOPIC_SECTION: Record<
  number,
  (facts: ReturnType<typeof extractPromptFacts>) => string[]
> = {
  8: (f) => [
    '관계에서는 속도 차이·표현 방식 차이를 먼저 맞추는 것이 중요합니다.',
    f.yongsinElem
      ? `용신 ${f.yongsinElem} 기운에 맞게 안정·신뢰를 쌓을수록 인연이 부드럽습니다.`
      : '상대와의 리듬을 존중하면 갈등이 줄어듭니다.',
    '중요한 약속·고백은 기운이 안정된 날에 맞추면 좋습니다.',
  ],
  7: (f) => [
    '재물은 한 번에 크게 벌기보다 흐름을 읽고 관리·저축 습관이 핵심입니다.',
    f.gyeokguk ? `${f.gyeokguk} 명식에서는 역할에 맞는 수입 구조를 만드는 것이 유리합니다.` : '',
    f.gisinElems.length
      ? `기신 ${f.gisinElems.join('·')} 기운이 강할 때는 투자·대출을 보수적으로 접근하세요.`
      : '지출과 수입의 균형을 주기적으로 점검하세요.',
  ],
  9: (f) => [
    '직업·사업은 역할과 강점이 드러나는 분야에서 성과가 나기 쉽습니다.',
    f.stemKo ? `${f.stemKo.split('')[0]} 일간의 추진 방식에 맞는 업무 환경을 선택하세요.` : '',
    '이직·전환은 대운·세운이 바뀌는 시기 전후 1~2년을 의식해 무리하지 않는 편이 좋습니다.',
  ],
  10: () => [
    '건강은 과로·불규칙한 수면을 줄이고, 몸의 신호에 맞춰 리듬을 조절하세요.',
    '무리한 다이어트·과한 운동보다 꾸준한 습관이 장기적으로 유리합니다.',
    '스트레스는 대화·기록으로 풀어내는 것이 도움이 됩니다.',
  ],
  6: (f) => [
    '시기는 10년 대운 → 1년 세운 → 월운 순으로 읽는 것이 정확합니다.',
    f.yongsinElem
      ? `용신 ${f.yongsinElem} 방향에 맞춘 선택이 흐름을 태우기 쉽습니다.`
      : '급한 결정보다 기반을 다진 뒤 실행하는 편이 안정에 가깝습니다.',
    '올해·내년 운세는 연도·월 단위로 따로 질문하시면 더 구체적으로 풀어 드립니다.',
  ],
  1: (f) => [
    f.stemKo
      ? `일간 ${f.stemKo}의 성향은 표현·추진 방식의 기본 틀입니다.`
      : '일주(日柱)를 중심으로 성향과 관계 습관을 읽습니다.',
    '성격만으로 모든 것을 단정하지 않고, 격·용신·대운과 함께 보세요.',
  ],
  5: (f) => [
    f.yongsinElem
      ? `용신 ${f.yongsinElem}은 보완·균형의 기준입니다.`
      : '용신·기신은 명식마다 달라 확정 데이터를 기준으로 합니다.',
    f.gisinElems.length ? `기신 ${f.gisinElems.join('·')}은 과할 때 조절이 필요합니다.` : '',
  ],
  4: () => [
    '오행은 과다·부족을 보완하는 방향으로 생활 습관을 맞추면 좋습니다.',
    '한 가지 오행만 강조하기보다 전체 균형을 봅니다.',
  ],
  3: (f) => [
    f.gyeokguk ? `격국 ${f.gyeokguk}에 맞는 역할·재물·관계 패턴이 있습니다.` : '십신·격국은 사회·일의 역할을 읽는 데 씁니다.',
    '격과 용신이 충돌하지 않게 선택을 조율하세요.',
  ],
  2: () => [
    '사주팔자는 년·월·일·시 네 기둥이 각각 가문·사회·본인·말년을 가리킵니다.',
    '시주가 없으면 일·월주를 중심으로 해석합니다.',
  ],
};

const BUSINESS_FORTUNE_RE =
  /사업운|사업\s*운|창업운|매출운|거래운|사업\s*(?:은|가|를|좀|어때|어떤|궁금)/;

function businessFortuneTips(
  facts: ReturnType<typeof extractPromptFacts>,
): string[] {
  return [
    '사업운은 재물(편재·정재)과 역할(식상·관성)을 함께 봅니다. 확장과 관리의 균형이 핵심입니다.',
    facts.gyeokguk
      ? `${facts.gyeokguk} 명식에서는 무리한 확장보다 검증된 수익 구조를 쌓는 편이 유리합니다.`
      : '한 번에 크게 키우기보다 현금 흐름·거래 리듬을 점검하세요.',
    facts.yongsinElem
      ? `용신 ${facts.yongsinElem} 방향(환경·파트너·시기)에 맞추면 사업 판단이 덜 흔들립니다.`
      : '중요한 계약·투자는 기운이 안정된 시기에 맞추면 좋습니다.',
    '구체적인 시기·연도는 「올해 운세」「2027년 운세」처럼 따로 질문하시면 이어서 풀어 드립니다.',
  ].filter(Boolean) as string[];
}

/** 인증 카드 없을 때 — 명식 데이터 기반 주제 맞춤 상담 (LLM 없음) */
export function buildTopicCounselReply(
  sajuContext: string,
  userMessage: string,
  counselorName: string,
  intent: CounselTopicIntent,
): string | null {
  if (!sajuContext.trim()) return null;

  const facts = extractPromptFacts(sajuContext);
  const { periods, birthYear } = parseDaeunFromQuery(sajuContext);
  const who = counselorName ? `『${counselorName}』입니다. ` : '';
  const topic = intent.label;

  if (topic === '부부운세') {
    const annual = tryYearFortuneFromSajuContext(sajuContext, kstCalendarDatePlusDays(0).getUTCFullYear());
    const dayPillar = sajuContext.match(/일주:\s*([^\s/]+)/)?.[1];
    return [
      `${who}질문: ${userMessage.trim()}`, '',
      `답변: ${dayPillar ? `일주 ${dayPillar}` : '입력한 명식'}를 바탕으로 올해 부부운세를 살펴보겠습니다.`,
      '', '◆ 부부 관계의 바탕',
      facts.yongsinElem
        ? `용신 ${facts.yongsinElem} 기운을 살리는 안정적인 대화와 서로의 생활 리듬을 존중하는 태도가 관계에 도움이 됩니다.`
        : '서로의 표현 방식과 생활 리듬을 확인하며 대화하는 것이 관계의 바탕이 됩니다.',
      '', '◆ 올해의 관계 흐름',
      annual
        ? `${annual.year}년 세운 ${annual.seunKo}(${annual.yearSipsin})은 ${annual.level} 흐름입니다. 중요한 이야기는 감정이 가라앉은 때에 나누고, 함께 결정할 일은 조건을 확인해 보세요.`
        : '올해의 세운을 계산할 정보가 부족해 특정 시기를 단정하지 않겠습니다.',
      '', '◆ 함께 실천할 점',
      '— 돈·가사·가족 문제는 서로 기대하는 역할을 말로 확인하고 작은 약속부터 맞춰 보세요.',
      '— 배우자의 명식이 없으므로 두 사람의 궁합이나 상대의 마음을 단정하지 않습니다.',
    ].join('\n');
  }

  const lines = [
    `${who}질문: ${userMessage.trim()}`, '',
    `답변: ${topic}에 대해 입력하신 사주 명식으로 풀어 보겠습니다.`,
    '',
    `◆ ${topic} 한눈에`,
  ];

  if (facts.stemKo || facts.gyeokguk) {
    const bits = [
      facts.stemKo ? `일주 ${facts.stemKo}` : '',
      facts.gyeokguk ? `격 ${facts.gyeokguk}` : '',
      facts.yongsinElem ? `용신 ${facts.yongsinElem}` : '',
    ].filter(Boolean);
    if (bits.length) lines.push(`— ${bits.join(' · ')}`);
  }

  const primaryId = intent.deepIds[0] ?? 6;
  const useBusiness =
    primaryId === 9
    && (intent.label === '사업운' || BUSINESS_FORTUNE_RE.test(userMessage));
  const tips = (
    useBusiness
      ? businessFortuneTips(facts)
      : (TOPIC_SECTION[primaryId] ?? TOPIC_SECTION[6]!)(facts)
  ).filter(Boolean);
  lines.push('', `◆ ${topic}에서 참고할 점`);
  for (const tip of tips.slice(0, 4)) {
    lines.push(`— ${tip}`);
  }

  if (birthYear && periods.length) {
    const age = new Date().getFullYear() - birthYear;
    const cur = periods.find((p) => age >= p.age && age < p.age + 10) ?? periods[0];
    if (cur) {
      lines.push('', '◆ 지금 대운과의 관계');
      lines.push(
        `— ${cur.age}세(${cur.startYear}~${cur.endYear}) ${cur.label}: ${adviseDaeunPeriod(cur, facts.yongsinElem, facts.gisinElems)}`,
      );
    }
  }

  lines.push(
    '',
    `◆ 실천`,
    '— 중요한 결정은 서두르지 말고, 몸과 마음의 리듬을 맞춘 뒤 진행하세요.',
    '— 더 구체적인 날짜·연도 운세는 「오늘 운세」「2027년 운세」처럼 질문해 주시면 이어서 풀어 드립니다.',
    '',
    `위 내용은 ${topic} 주제와 사주 데이터를 바탕으로 한 참고 풀이입니다.`,
  );

  return lines.join('\n');
}
