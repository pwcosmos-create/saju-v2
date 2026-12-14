import { lacksChartPersonalization } from '../core/gemma24/council-fortune-enrich';
import { optimizeCardBodyForDisplay } from '../core/gemma24/optimize-card-body';
import fs from 'fs';
import path from 'path';

const cardsPath = path.resolve('core/data/cards.live.json');
const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const query = [
  '일주: 갑목(甲子)',
  '용신(用神) = 수(水)',
  '기신(忌神) = 토(土)',
  '격국: 식신격',
].join('\n');

const card1 = cards.find(c => c.title.startsWith('심층·[1]'));
if (card1) {
  const optimized = optimizeCardBodyForDisplay(card1);
  const lacks = lacksChartPersonalization(optimized, query);
  console.log('Lacks personalization:', lacks);
  console.log('Number of ◆ match:', (optimized.match(/^◆\s*/gm) ?? []).length);
} else {
  console.log('Card 1 not found');
}
