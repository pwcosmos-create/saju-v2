import { lacksChartPersonalization } from '../core/gemma24/council-fortune-enrich';
import { optimizeCardBodyForDisplay } from '../core/gemma24/optimize-card-body';
import fs from 'fs';
import path from 'path';

const cardsPath = path.resolve('core/data/cards.live.json');
const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const query = [
  '일주: 경금(庚戌)',
  '용신(用神) = 토(土)',
  '기신(忌神) = 목(木)',
  '격국: 정재격',
].join('\n');

const card1 = cards.find(c => c.title.startsWith('심층·[1]'));
if (card1) {
  const optimized = optimizeCardBodyForDisplay(card1);
  const lacks = lacksChartPersonalization(optimized, query);
  console.log('For 경금, lacks personalization:', lacks);
} else {
  console.log('Card 1 not found');
}
