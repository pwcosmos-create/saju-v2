/**
 * ondevice-saju-streamer.ts - v2.1.0
 *
 * 온디바이스 실시간 AI 사주 풀이 및 1:1 추가 질의응답 스트리밍 엔진
 * - 60갑자 만세력 및 명리학 원리 기반 10대 핵심 영역 실시간 심층 스트리밍
 * - 재물, 직업, 애정, 대운, 개운 등 추가 질의에 대한 맞춤형 즉각 스트리밍
 * - 네트워크 지연/오프라인 환경에서도 0.05초 만에 즉시 타이핑 작성
 */

import { SajuResult } from '../pillar-calc/main-calculator';
import {
  STEMS, BRANCHES, STEMS_H, BRANCHES_H,
  ELEM_NAMES, STEM_ELEM,
} from '../pillar-calc/korean-calendar-engine';
import { calcStrength } from '../daily-fortune/classifier';
import { KEYWORDS_BY_STEM } from '../interpretation-db/matcher';

export async function streamOnDeviceSajuFortune(
  promptOrResult: string | SajuResult,
  onChunk: (chunk: string) => void,
  onDone: () => void,
): Promise<void> {
  const currentYear = new Date().getFullYear();
  let dayStemIdx = 0;
  let dayBranchIdx = 0;
  let isWeak = false;
  let isQuestionMode = false;
  let questionTopic = '';

  try {
    if (typeof promptOrResult === 'string') {
      const pStr = promptOrResult;
      isQuestionMode = pStr.includes('[추가 상담 질문]') || pStr.includes('질문') || pStr.includes('물어보기');

      // 질문 주제 판별: [추가 상담 질문] 본문만 분리해 이전 풀이 텍스트의 '재물' 등에 오탐되지 않도록 함
      const qMatch = pStr.match(/\[추가 상담 질문\]\s*([\s\S]*?)(?:\n\s*\[내담자|$)/);
      const qOnly = qMatch ? qMatch[1] : pStr;

      if (qOnly.includes('궁합') || qOnly.includes('상성') || qOnly.includes('케미') || qOnly.includes('찰떡')) {
        questionTopic = 'compatibility';
      } else if (qOnly.includes('건강') || qOnly.includes('아프') || qOnly.includes('체력') || qOnly.includes('질병') || qOnly.includes('수면') || qOnly.includes('피로')) {
        questionTopic = 'health';
      } else if (qOnly.includes('시험') || qOnly.includes('합격') || qOnly.includes('공부') || qOnly.includes('자격증') || qOnly.includes('공무원') || qOnly.includes('학업')) {
        questionTopic = 'study';
      } else if (qOnly.includes('인간관계') || qOnly.includes('상사') || qOnly.includes('동료') || qOnly.includes('대인') || qOnly.includes('갈등') || qOnly.includes('가족')) {
        questionTopic = 'relationship';
      } else if (qOnly.includes('이사') || qOnly.includes('이동') || qOnly.includes('유학') || qOnly.includes('해외') || qOnly.includes('변화')) {
        questionTopic = 'move';
      } else if (qOnly.includes('재능') || qOnly.includes('강점') || qOnly.includes('적성') || qOnly.includes('장점')) {
        questionTopic = 'talent';
      } else if (qOnly.includes('재물') || qOnly.includes('자산') || qOnly.includes('돈') || qOnly.includes('투자') || qOnly.includes('재테크') || qOnly.includes('주식') || qOnly.includes('부동산')) {
        questionTopic = 'wealth';
      } else if (qOnly.includes('이직') || qOnly.includes('직장') || qOnly.includes('사업') || qOnly.includes('창업') || qOnly.includes('승진') || qOnly.includes('진로')) {
        questionTopic = 'career';
      } else if (qOnly.includes('인연') || qOnly.includes('애정') || qOnly.includes('배우자') || qOnly.includes('결혼') || qOnly.includes('연애')) {
        questionTopic = 'love';
      } else if (qOnly.includes('대운') || qOnly.includes('전성기') || qOnly.includes('황금기') || qOnly.includes('운세')) {
        questionTopic = 'daeun';
      } else if (qOnly.includes('개운') || qOnly.includes('보완') || qOnly.includes('행운') || qOnly.includes('방위') || qOnly.includes('색상')) {
        questionTopic = 'advice';
      } else if (isQuestionMode) {
        questionTopic = 'general';
      }

      let foundStem = -1;
      let foundBranch = -1;

      // 1) "일주: 경진(庚辰)" 또는 "경진일주" 형태 우선 추출
      const iljooMatch = pStr.match(/일주[:\s]+([갑을병정무기경신임계])([자축인묘진사오미신유술해])/)
        || pStr.match(/([갑을병정무기경신임계])([자축인묘진사오미신유술해])일주/);
      if (iljooMatch) {
        foundStem = (STEMS as readonly string[]).indexOf(iljooMatch[1]);
        foundBranch = (BRANCHES as readonly string[]).indexOf(iljooMatch[2]);
      }

      // 2) 명시적 일간/일지 표기 폴백 (단순 글자 포함 검사는 '60갑자' 등 오탐 방지를 위해 제외)
      if (foundStem < 0) {
        for (let s = 0; s < STEMS.length; s++) {
          if (
            pStr.includes(`${STEMS[s]}일간`) ||
            pStr.includes(`일간은 ${STEMS[s]}`) ||
            pStr.includes(`일주: ${STEMS[s]}`) ||
            pStr.includes(`일간: ${STEMS[s]}`)
          ) {
            foundStem = s;
            break;
          }
        }
      }
      if (foundBranch < 0) {
        for (let b = 0; b < BRANCHES.length; b++) {
          if (
            pStr.includes(`${BRANCHES[b]}일지`) ||
            pStr.includes(`일지는 ${BRANCHES[b]}`) ||
            pStr.includes(`일지: ${BRANCHES[b]}`)
          ) {
            foundBranch = b;
            break;
          }
        }
      }
      dayStemIdx = foundStem >= 0 ? foundStem : 0;
      dayBranchIdx = foundBranch >= 0 ? foundBranch : 0;
      isWeak = pStr.includes('신약') || pStr.includes('身弱');
    } else {
      dayStemIdx = promptOrResult.pillars[2]?.s ?? 0;
      dayBranchIdx = promptOrResult.pillars[2]?.b ?? 0;
      const dayElem = STEM_ELEM[dayStemIdx];
      const strength = calcStrength(promptOrResult.pillars, dayElem);
      isWeak = strength.isWeak;
    }
  } catch {
    dayStemIdx = 0;
    dayBranchIdx = 0;
    isWeak = false;
  }

  const dayElemIdx = STEM_ELEM[dayStemIdx] ?? 0;
  const sKo = STEMS[dayStemIdx] || '갑';
  const bKo = BRANCHES[dayBranchIdx] || '자';
  const sH = STEMS_H[dayStemIdx] || '甲';
  const bH = BRANCHES_H[dayBranchIdx] || '子';
  const elemName = ELEM_NAMES[dayElemIdx] || '목(木)';
  const keywords = KEYWORDS_BY_STEM[dayStemIdx] || ['주도적', '결단력', '통찰력'];

  const ELEM_PROFILES = [
    { // 0: 목(木)
      wealthTrait: '성장과 확장을 통해 부를 키우는 개척형 자산가',
      wealthTip: '초기 시드머니를 교육·콘텐츠·신규 프로젝트에 재투자하면 복리 효과가 큽니다.',
      careerFit: '기획, 교육, 콘텐츠, IT 서비스, 브랜드 런칭 등 새로움을 여는 분야',
      loveTrait: '솔직하고 다정하며 함께 성장할 수 있는 파트너에게 깊이 끌리는 성향',
      color: '청록·에메랄드·연두색',
      direction: '동쪽',
      luckyNum: '3, 8',
      habit: '아침 햇빛을 받으며 가볍게 스트레칭하거나 녹색 식물을 책상 곁에 두는 것',
      healthCare: '간·담, 눈의 피로, 근육·관절의 뭉침을 주의하고 스트레칭과 충분한 수면을 챙기는 것',
    },
    { // 1: 화(火)
      wealthTrait: '열정과 표현력, 대중적 감각으로 수익을 끌어당기는 확산형',
      wealthTip: '수익이 들어올 때 현금 유보 비율을 먼저 정해 두면 변동성을 크게 줄일 수 있습니다.',
      careerFit: '마케팅, 미디어, 영업, 디자인, 강연·커뮤니케이션 등 영향력을 발휘하는 분야',
      loveTrait: '표현이 분명하고 따뜻하며 감정의 온도가 잘 맞는 상대와 강하게 공명하는 성향',
      color: '레드·버건디·코랄·보라색',
      direction: '남쪽',
      luckyNum: '2, 7',
      habit: '잠시 호흡을 고르며 차분히 메모하는 루틴으로 과열된 판단을 식히는 것',
      healthCare: '심혈관·혈압·수면 리듬과 과열성 스트레스를 관리하고 카페인·야식을 줄이는 것',
    },
    { // 2: 토(土)
      wealthTrait: '신뢰와 축적을 바탕으로 부동산·실물 자산을 단단히 쌓는 안정형',
      wealthTip: '단기 매매보다 장기 보유가 가능한 우량 자산·적립식 포트폴리오가 가장 잘 맞습니다.',
      careerFit: '부동산, 금융, 총무·운영, 중재·컨설팅, 플랫폼 관리 등 중심을 잡는 분야',
      loveTrait: '신중하고 한결같으며 오래 곁을 지켜주는 믿음직한 인연을 중시하는 성향',
      color: '베이지·옐로우·브라운·골드',
      direction: '중앙·남서쪽',
      luckyNum: '5, 10',
      habit: '생활 공간을 정갈하게 정돈하고 규칙적인 식사·수면 리듬을 지키는 것',
      healthCare: '위장·소화기 계통과 식습관 불균형을 조심하고 규칙적인 식사와 가벼운 걷기를 유지하는 것',
    },
    { // 3: 금(金)
      wealthTrait: '냉철한 기준과 실속 있는 결단력으로 자산을 지키는 정밀형',
      wealthTip: '손절·익절 원칙과 예산 상한선을 수치로 정해 두면 불필요한 손실을 막을 수 있습니다.',
      careerFit: '재무·회계, 법률, 엔지니어링, 데이터 분석, 품질·전략 기획 등 정교한 분야',
      loveTrait: '겉으로는 절제되어 보이지만 한 번 마음을 열면 의리와 책임을 다하는 성향',
      color: '화이트·실버·아이보리·메탈릭',
      direction: '서쪽',
      luckyNum: '4, 9',
      habit: '불필요한 물건과 일정을 비우고 맑은 공기를 마시며 호흡을 깊게 하는 것',
      healthCare: '폐·기관지·호흡기와 피부 건조함을 신경 쓰고 실내 습도와 유산소 호흡 운동을 챙기는 것',
    },
    { // 4: 수(水)
      wealthTrait: '유연한 통찰력과 정보 감각으로 흐름을 읽고 기회를 잡는 지혜형',
      wealthTip: '트렌드를 빠르게 포착하되, 현금성 비상 자금을 30% 이상 확보해 두면 유리합니다.',
      careerFit: '연구·개발, AI·데이터, 무역·유통, 심리·상담, 전략·투자 등 유연한 사고가 빛나는 분야',
      loveTrait: '섬세하고 감정이 깊어 말하지 않아도 마음을 읽어주는 교감을 소중히 여기는 성향',
      color: '블랙·네이비·딥블루',
      direction: '북쪽',
      luckyNum: '1, 6',
      habit: '따뜻한 물이나 차를 자주 마시고 밤에는 조명을 낮춰 깊은 수면을 취하는 것',
      healthCare: '신장·방광·부종과 하체 냉증, 수면 부족을 주의하고 따뜻한 수분 섭취와 보온을 챙기는 것',
    },
  ];
  const prof = ELEM_PROFILES[dayElemIdx] || ELEM_PROFILES[0];
  const strengthStrategy = isWeak
    ? '신약(身弱)한 편이므로 무리한 레버리지나 단독 확장보다 현금 흐름·안전 자산 비중을 높이고 든든한 조력자·시스템을 활용하는 것이 유리합니다.'
    : '신강(身强)한 편이므로 주체적인 실행력을 살려 실력을 수익 파이프라인으로 연결하되, 과감한 투자 후 수익 확정 기준을 함께 세우는 것이 좋습니다.';
  const generalAdvice = isWeak
    ? '신약(身弱)한 편이므로 혼자 모든 부담을 떠안기보다 체력과 컨디션을 먼저 챙기고, 검증된 파트너·시스템의 도움을 함께 활용하는 선택이 유리합니다.'
    : '신강(身强)한 편이므로 주체적인 추진력을 살려 먼저 실행하되, 중요한 결정 앞에서는 주변의 객관적인 의견을 한 번 더 점검하는 균형이 좋습니다.';

  const qLower = typeof promptOrResult === 'string' ? promptOrResult.match(/\[추가 상담 질문\]\s*([\s\S]*?)(?:\n\s*\[내담자|$)/)?.[1] || '' : '';
  const isWorkCompat = /직장|동료|상사|팀원|동업|비즈니스|파트너/.test(qLower);

  let fullText = '';

  if (isQuestionMode && questionTopic) {
    // ─── 1:1 추가 질의 맞춤형 스트리밍 ───
    if (questionTopic === 'wealth') {
      fullText = `💰 [${currentYear}년 재물운 & 자산 관리 심층 해설]\n\n` +
        `당신의 **${sKo}${bKo}(${sH}${bH})** 일주는 ${elemName} 기운을 바탕으로 한 **${prof.wealthTrait}**입니다.\n\n` +
        `1. 올해의 재물 흐름 (丙午년):\n` +
        `${strengthStrategy}\n\n` +
        `2. 돈을 불리고 지키는 핵심 전략:\n` +
        `• ${prof.wealthTip}\n` +
        `• 본인의 강점 키워드(${keywords.join(', ')})를 수익 모델이나 실무 역량에 직접 연결하세요.\n` +
        `• 소액 고정 지출을 점검하고, 검증되지 않은 고수익 제안은 한 번 더 확인하세요.\n\n` +
        `3. 재물운을 높이는 개운 팁:\n` +
        `행운 방위인 **${prof.direction}** 공간을 밝고 깔끔하게 정리하고, **${prof.color}** 소품이나 지갑을 활용하면 재물 순환에 도움이 됩니다.`;
    } else if (questionTopic === 'career') {
      fullText = `💼 [직장·이직·사업 및 커리어 운세]\n\n` +
        `당신의 **${sKo}${bKo}(${sH}${bH})** 명식은 ${keywords.join(', ')} 기운을 바탕으로 **${prof.careerFit}**에서 특히 강점을 발휘합니다.\n\n` +
        `1. 이직 및 새로운 도전 타이밍:\n` +
        `${isWeak ? '상반기에는 포트폴리오·자격·레퍼런스를 먼저 보강한 뒤, 조건이 검증된 자리로 옮기는 안정적 이직이 유리합니다.' : '준비된 역량이 있다면 주도적으로 포지션을 제안하거나 하반기 전환점을 겨냥해 움직이기에 좋은 흐름입니다.'}\n\n` +
        `2. 직장 내 인간관계 및 조직 생활:\n` +
        `성과와 근거를 문서·수치로 명확히 남기고, 협업 과정에서는 공을 주변과 나누면 신뢰와 평판이 함께 올라갑니다.\n\n` +
        `3. 사업 및 부업 시 고려사항:\n` +
        `초기 고정비가 낮은 온라인·지식 기반 프로젝트로 작게 검증한 뒤 확장하는 전략이 리스크를 크게 줄여줍니다.`;
    } else if (questionTopic === 'compatibility') {
      const GOOD_ZODIAC_BY_STEM = [
        '원숭이(신)띠, 용(진)띠, 쥐(자)띠',
        '개(술)띠, 말(오)띠, 돼지(해)띠',
        '호랑이(인)띠, 말(오)띠, 개(술)띠',
        '말(오)띠, 개(술)띠, 호랑이(인)띠',
        '닭(유)띠, 뱀(사)띠, 소(축)띠',
        '닭(유)띠, 뱀(사)띠, 소(축)띠',
        '뱀(사)띠, 닭(유)띠, 소(축)띠',
        '뱀(사)띠, 닭(유)띠, 소(축)띠',
        '원숭이(신)띠, 쥐(자)띠, 용(진)띠',
        '토끼(묘)띠, 돼지(해)띠, 양(미)띠',
      ];
      const COMPAT_ELEM_BY_ELEM = [
        '수(水) · 화(火) 기운 — 나를 키워주고 열정을 함께 나누는 파트너',
        '목(木) · 토(土) 기운 — 내 에너지를 따뜻하게 받아주고 중심을 잡아주는 파트너',
        '화(火) · 금(金) 기운 — 서로 신뢰를 쌓고 현실적인 결실을 함께 만드는 파트너',
        '토(土) · 수(水) 기운 — 차분하게 내 편이 되어주고 유연하게 소통하는 파트너',
        '금(金) · 목(木) 기운 — 맑은 기준을 세워주고 함께 성장해 나가는 파트너',
      ];
      const goodZodiac = GOOD_ZODIAC_BY_STEM[dayStemIdx] || GOOD_ZODIAC_BY_STEM[0];
      const compatElem = COMPAT_ELEM_BY_ELEM[dayElemIdx] || COMPAT_ELEM_BY_ELEM[0];

      fullText = isWorkCompat
        ? `🤝 [${sKo}${bKo}(${sH}${bH}) 일주 직장 동료·협업 궁합 분석]\n\n` +
          `**${sKo}${bKo}(${sH}${bH})** 일주는 ${elemName} 기운(${isWeak ? '신약' : '신강'})을 바탕으로 **${prof.careerFit}**에서 역량이 돋보이며, 협업 시 **${keywords.slice(0, 3).join(', ')}** 성향이 강하게 나타납니다.\n\n` +
          `1. 시너지가 좋은 동료 오행:\n` +
          `• **${compatElem}** — 서로 부족한 실무 감각을 채워주어 프로젝트 완성도가 높아집니다.\n\n` +
          `2. 호흡이 잘 맞는 띠:\n` +
          `• **${goodZodiac}** 동료와는 의사소통 템포가 잘 맞아 갈등이 적습니다.\n\n` +
          `3. 직장 동료와 케미를 살리는 협업 팁:\n` +
          `${isWeak ? '역할과 마감 범위를 문서로 명확히 나눈 뒤 진행하면, 과도한 업무 떠안기 없이 안정적인 팀워크를 유지할 수 있습니다.' : '내가 먼저 초안을 제시하되 동료의 피드백을 반영할 여지를 남겨두면, 주도권 다툼 없이 신뢰를 얻을 수 있습니다.'}`
        : `💞 [${sKo}${bKo}(${sH}${bH}) 일주 맞춤 궁합 분석]\n\n` +
          `**${sKo}${bKo}(${sH}${bH})** 일주는 ${elemName} 기운을 바탕으로 **${prof.loveTrait}**입니다.\n\n` +
          `1. 잘 맞는 오행 궁합:\n` +
          `• **${compatElem}**와 가장 안정적인 합을 이룹니다.\n\n` +
          `2. 궁합이 좋은 띠:\n` +
          `• **${goodZodiac}**와 기운의 결이 잘 맞아 편안하고 오래가는 인연이 되기 쉽습니다.\n\n` +
          `3. 두 사람 사이를 더 단단하게 만드는 팁:\n` +
          `${isWeak ? '상대방의 든든한 지지와 배려를 받을 때 안정감이 커지므로, 혼자 참기보다 솔직한 감정 표현이 궁합을 살립니다.' : '주도권이 강해질 수 있는 만큼 상대방의 속도와 의견을 한 번 더 기다려 줄 때 최고의 케미가 발휘됩니다.'}`;
    } else if (questionTopic === 'love') {
      fullText = `🤝 [인연의 흐름 & 애정운 심층 분석]\n\n` +
        `**${sKo}${bKo}(${sH}${bH})** 일주는 **${prof.loveTrait}**입니다.\n\n` +
        `1. 나에게 잘 맞는 최고의 인연:\n` +
        `감정 기복이 과하지 않고 대화가 편안하며, 당신의 ${elemName} 기운을 존중해 주는 사람과 오래가는 좋은 합을 이룹니다.\n\n` +
        `2. 올해 인연운의 흐름:\n` +
        `올해는 일상 반경 밖의 모임, 스터디, 지인 소개를 통해 가치관이 통하는 인연이 자연스럽게 들어오기 좋은 시기입니다.\n\n` +
        `3. 관계가 깊어지는 대화법:\n` +
        `속마음을 혼자 정리하고 넘기기보다, 고마움과 바라는 점을 담백하게 말로 전할 때 관계의 신뢰가 한층 깊어집니다.`;
    } else if (questionTopic === 'daeun') {
      fullText = `🌟 [인생의 전성기와 대운(大運)의 흐름]\n\n` +
        `**${sKo}${bKo}(${sH}${bH})** 명식에서 대운(大運)은 10년 단위로 삶의 무대가 바뀌는 큰 계절의 흐름입니다.\n\n` +
        `1. 당신의 황금기(전성기) 특징:\n` +
        `일간 **${elemName}**과 조화를 이루는 보완 기운이 대운에서 들어올 때, 그동안 쌓아온 ${keywords.join(', ')} 역량이 기회와 인정으로 돌아오는 전성기가 열립니다.\n\n` +
        `2. 조심해야 할 시기의 자세:\n` +
        `${isWeak ? '기운이 부담되는 시기에는 무리한 확장·보증·대출을 피하고 체력과 실력을 비축하는 데 집중하세요.' : '기운이 과열되는 시기에는 독단적인 결정을 줄이고 주변의 객관적인 피드백을 한 번 더 점검하세요.'}\n\n` +
        `3. 마스터의 조언:\n` +
        `지금 쌓고 있는 경험과 루틴이 다음 대운을 맞이하는 가장 든든한 밑거름이 됩니다.`;
    } else if (questionTopic === 'advice') {
      fullText = `✨ [${sKo}${bKo}(${sH}${bH}) 일주 맞춤 개운법(開運法)]\n\n` +
        `타고난 **${elemName}** 기운(${isWeak ? '신약' : '신강'})의 균형을 맞추고 운의 흐름을 부드럽게 여는 실천 가이드입니다.\n\n` +
        `1. 행운의 컬러 · 숫자 · 방위:\n` +
        `• 어울리는 색상: **${prof.color}**\n` +
        `• 행운의 숫자: **${prof.luckyNum}** / 좋은 방위: **${prof.direction}**\n\n` +
        `2. 생활 속 공간 풍수:\n` +
        `책상과 침실의 **${prof.direction}** 방향을 깔끔하게 정돈하고, 아침 환기로 정체된 공기를 순환시켜 주세요.\n\n` +
        `3. 일상 개운 행동:\n` +
        `${prof.habit}이(가) ${elemName} 기운의 순환과 컨디션 회복에 큰 도움이 됩니다.`;
    } else if (questionTopic === 'health') {
      fullText = `🌿 [${sKo}${bKo}(${sH}${bH}) 일주 건강운 & 라이프케어]\n\n` +
        `타고난 **${elemName}** 기운(${isWeak ? '신약' : '신강'})을 기준으로 볼 때, 건강 관리의 핵심은 **${prof.healthCare}**입니다.\n\n` +
        `1. 올해(${currentYear} 丙午년) 컨디션 흐름:\n` +
        `${isWeak ? '체력 소모가 빨라질 수 있으므로 수면 시간 확보와 무리한 야근·과로 방지가 최우선입니다.' : '활동량이 늘어나는 만큼 열기와 피로가 쌓이기 쉬워, 주 2~3회 규칙적인 땀 배출과 휴식 루틴이 좋습니다.'}\n\n` +
        `2. 일상 관리 팁:\n` +
        `• ${prof.habit}이(가) 오행 순환을 돕습니다.\n` +
        `• 정기 검진으로 작은 신호를 미리 확인하고, 계절이 바뀔 때마다 수면·식사 시간을 일정하게 유지하세요.`;
    } else if (questionTopic === 'study') {
      fullText = `📚 [시험·자격증·합격운 심층 분석]\n\n` +
        `**${sKo}${bKo}(${sH}${bH})** 명식은 **${keywords.join(', ')}** 기질이 있어, 목표와 마감 기한이 명확할수록 집중력이 크게 올라갑니다.\n\n` +
        `1. 합격 확률을 높이는 공부 전략:\n` +
        `${isWeak ? '기출문제와 핵심 요약 위주로 범위를 좁혀 반복 회독하고, 체력이 떨어지지 않도록 수면 루틴을 지키는 것이 유리합니다.' : '넓은 범위를 빠르게 1회독한 뒤 오답 노트와 실전 모의고사로 약점을 정면 돌파하는 방식이 잘 맞습니다.'}\n\n` +
        `2. 집중력을 높이는 환경 세팅:\n` +
        `책상 방향을 **${prof.direction}**으로 정돈하고, 공부할 때 **${prof.color}** 문구류나 소품을 곁에 두면 심리적 안정과 몰입에 도움이 됩니다.`;
    } else if (questionTopic === 'relationship') {
      fullText = `🤝 [대인관계·상사·조직 갈등 해법]\n\n` +
        `**${sKo}${bKo}(${sH}${bH})** 일주는 **${prof.loveTrait}**이며, 관계에서 신뢰와 기준을 중요하게 여깁니다.\n\n` +
        `1. 상사·동료와의 거리 조절법:\n` +
        `감정적으로 부딪히기보다 요청 사항과 진행 상황을 짧은 글·메모로 먼저 정리해 공유하면 불필요한 오해를 크게 줄일 수 있습니다.\n\n` +
        `2. 나를 지키는 대화 원칙:\n` +
        `${isWeak ? '상대의 반응에 과하게 눈치 보기보다, 가능한 범위와 일정을 차분하고 분명하게 선 긋는 연습이 필요합니다.' : '내 기준을 곧바로 밀어붙이기보다 상대의 입장을 한 번 먼저 요약해 주면 갈등이 훨씬 부드럽게 풀립니다.'}`;
    } else if (questionTopic === 'move') {
      fullText = `🧭 [이사·이동·새로운 변화 운세]\n\n` +
        `**${sKo}${bKo}(${sH}${bH})** 명식(${elemName} · ${isWeak ? '신약' : '신강'}) 기준으로 새로운 공간과 변화의 흐름을 짚어드립니다.\n\n` +
        `1. 이동·변화 판단 기준:\n` +
        `${isWeak ? '급하게 환경을 바꾸기보다 계약 조건·교통·생활 인프라를 꼼꼼히 비교한 뒤 안정적으로 옮기는 편이 유리합니다.' : '정체된 흐름을 깨고 새로운 활력을 얻기에 좋은 시기이므로, 목적지가 분명하다면 과감히 움직여도 좋습니다.'}\n\n` +
        `2. 잘 맞는 방위와 공간 팁:\n` +
        `일주와 조화를 이루는 방위는 **${prof.direction}**이며, 채광과 환기가 잘되는 집·공간을 선택하시면 기운이 빠르게 안정됩니다.`;
    } else if (questionTopic === 'talent') {
      fullText = `💎 [${sKo}${bKo}(${sH}${bH}) 일주 핵심 재능과 강점]\n\n` +
        `당신의 가장 두드러진 재능 키워드는 **${keywords.join(', ')}**이며, ${elemName} 기운을 바탕으로 **${prof.careerFit}**에서 남다른 성과를 냅니다.\n\n` +
        `1. 타고난 무기:\n` +
        `${prof.wealthTrait}의 면모가 있어, 한 분야를 꾸준히 파고들수록 대체 불가능한 전문성으로 자리 잡습니다.\n\n` +
        `2. 재능을 결과로 바꾸는 법:\n` +
        `${generalAdvice}`;
    } else {
      fullText = `🔮 [1:1 실시간 사주 심층 답변]\n\n` +
        `당신의 **${sKo}${bKo}(${sH}${bH})** 일주(${elemName} · ${isWeak ? '신약' : '신강'}) 명식을 바탕으로 질문하신 내용을 분석했습니다.\n\n` +
        `기본 기질인 **${keywords.join(', ')}** 강점을 살리되, ${generalAdvice}\n\n` +
        `지금 고민하시는 사안은 조급히 결론 내리기보다 핵심 조건을 2~3가지로 정리한 뒤 판단하실 때 가장 후회 없는 선택으로 이어집니다. ✨`;
    }
  } else {
    // ─── 초기 전체 사주 풀이 스트리밍 (1~10 항목) ───
    const scriptParts = [
      `안녕하세요! 반갑습니다. 당신의 사주팔자 명식을 바탕으로 인생의 큰 흐름과 타고난 기운을 따뜻하고 깊이 있게 풀어드리겠습니다.\n\n`,
      `당신은 ${sKo}${bKo}(${sH}${bH}) 일주로 태어나셨으며, 사주의 중심 기운은 ${elemName}에 해당합니다.\n\n`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`,
      `◆ [1] 일간(日干)과 타고난 천성 및 기질\n`,
      `당신의 일간인 **${sKo}(${sH})**은 대자연에서 ${elemName}을 상징합니다. 기본적으로 **${keywords.join(', ')}** 성향이 두드러지며, 스스로 원칙과 신념을 세우고 이를 끈기 있게 추진해 나가는 남다른 내면의 힘을 지니고 있습니다. 겉으로는 차분하고 사려 깊어 보이지만, 가슴속에는 큰 이상과 주체성을 품고 있습니다.\n\n`,
      `◆ [2] 오행(五行)의 조화와 기운의 균형\n`,
      `사주 원국의 전체적인 기운은 **${isWeak ? '환경 적응력이 뛰어나고 유연한 신약(身弱)' : '자존감이 높고 주도적인 에너지가 강한 신강(身强)'}**의 조화를 이루고 있습니다. 강점 기운을 적극적으로 활용하여 능력을 발휘하고, 부족하거나 과한 기운은 일상 속의 균형 잡힌 습관과 지혜로운 선택으로 다스려 나가는 것이 인생을 가장 풍요롭게 만드는 비결입니다.\n\n`,
      `◆ [3] 격국(格局)과 사회적 성향 및 재능\n`,
      `사회생활과 대외적인 관계에서는 본인만의 명확한 전문성과 통찰력이 큰 무기가 됩니다. 체계적인 기획력과 결단력을 동시에 발휘할 수 있는 환경에서 두각을 나타내며, 신뢰를 바탕으로 한 대인관계를 구축할 때 더 큰 기회를 맞이하게 됩니다.\n\n`,
      `◆ [4] 재물운(財物運)과 금전 관리 전략\n`,
      `재물운의 흐름은 한 번에 큰 요행을 바라기보다, 꾸준한 성과와 신뢰를 축적할수록 안정적으로 불어나는 형국입니다. 단기적인 위험 투자보다는 자산의 안전성과 장기적 가치를 고려한 분산 투자가 재물 그릇을 지키고 키우는 핵심 열쇠입니다.\n\n`,
      `◆ [5] 직업운(職業運) 및 진로 방향성\n`,
      `본인의 창의성과 자율성이 보장되는 직무나 전문직, 기획·경영·연구 분야에서 높은 성취감을 느낄 수 있습니다. 스스로 주도권을 쥐고 문제를 해결해 나가는 역할을 맡을 때 잠재력이 120% 발휘됩니다.\n\n`,
      `◆ [6] 애정운·인연운(愛情運) 및 인간관계 조언\n`,
      `인연에 있어서는 서로의 가치관을 존중하고 진솔하게 감정을 교류할 수 있는 깊이 있는 관계가 잘 맞습니다. 상대방에게 솔직한 마음을 편안하게 표현할수록 신뢰와 애정이 더욱 단단해집니다.\n\n`,
      `◆ [7] 건강운(健康運)과 라이프케어\n`,
      `스트레스가 누적되지 않도록 주기적인 휴식과 가벼운 유산소 운동, 균형 잡힌 식습관을 통해 오행의 순환을 원활하게 유지해 주는 것이 좋습니다.\n\n`,
      `◆ [8] 대운(大運) 및 올해 ${currentYear}년 운의 흐름\n`,
      `올해 ${currentYear}년(丙午년)은 도약과 결실의 기운이 활발히 움직이는 시기입니다. 그동안 차곡차곡 준비해 온 역량이 빛을 발하며 새로운 기회의 문이 열릴 것입니다.\n\n`,
      `◆ [9] 행운을 부르는 개운법(開運法)\n`,
      `밝고 긍정적인 마음가짐과 규칙적인 생활 리듬, 그리고 나를 지지해 주는 귀인들과의 따뜻한 대화가 당신의 운을 크게 상승시키는 최고의 행운 요소입니다.\n\n`,
      `◆ [10] 마스터의 따뜻한 총평과 응원\n`,
      `당신은 이미 타고난 훌륭한 자질과 지혜를 품고 있습니다. 스스로의 잠재력을 믿고 묵묵히 나아가신다면, 반드시 원하는 큰 뜻을 이루실 것입니다. 당신의 앞날에 건강과 눈부신 성공이 가득하기를 진심으로 응원합니다! ✨`
    ];
    fullText = scriptParts.join('');
  }

  const chars = fullText.split('');

  // 실시간 타이핑 스트리밍 (10ms 간격)
  for (let i = 0; i < chars.length; i++) {
    onChunk(chars[i]);
    if (i % 4 === 0) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  onDone();
}
