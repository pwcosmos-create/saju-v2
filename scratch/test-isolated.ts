import { searchCouncilDisplayCards } from '../core/gemma24/saju-knowledge';
import { composeCouncilFreeFortune } from '../core/gemma24/council-fortune-compose';

async function run() {
  const prompt = `일주: 갑목(甲子)
용신(用神) = 수(水)
기신(忌神) = 토(土)
격국: 식신격
년주: 경오(庚午)  월주: 신사(辛巳)  일주: 갑자(甲子)  시주: 기사(己巳)`;

  const cards = searchCouncilDisplayCards(prompt);
  console.log('Cards matched:', cards.length);
  console.log('Cards details:', cards.map(c => ({ id: c.id, title: c.title, len: c.body.length })));

  const composed = composeCouncilFreeFortune(cards, prompt);
  console.log('Composed text len:', composed.text.length);
  console.log('Needs supplement:', composed.needsSupplementIds);
  console.log('Composed preview:\n', composed.text.slice(0, 1500));
}

run().catch(console.error);
