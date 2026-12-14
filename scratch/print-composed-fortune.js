const { searchCouncilDisplayCards } = require('../core/gemma24/saju-knowledge');
const { composeCouncilFreeFortune } = require('../core/gemma24/council-fortune-compose');
const path = require('path');

process.env.GEMMA24_SAJU_CARDS_PATH = path.resolve('core/data/cards.live.json');

const query = [
  '일주: 갑목(甲子)',
  '용신(用神) = 수(水)',
  '기신(忌神) = 토(土)',
  '격국: 식신격',
  '년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)',
].join('\n');

const cards = searchCouncilDisplayCards(query);
const composed = composeCouncilFreeFortune(cards, query);

console.log('Needs supplement:', composed.needsSupplementIds);
console.log('Filled sections:', composed.filledSectionIds);
console.log('Composed text length:', composed.text.length);
console.log('Composed text:\n', composed.text);
