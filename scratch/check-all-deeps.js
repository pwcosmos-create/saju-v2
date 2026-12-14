import { isLowQualityFortuneBody } from '../core/gemma24/fortune-text-quality';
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

for (let n = 1; n <= 10; n++) {
  const title = `심층·[${n}]`;
  const card = cards.find(c => c.title.startsWith(title));
  if (card) {
    const optimized = optimizeCardBodyForDisplay(card);
    const lowQuality = isLowQualityFortuneBody(optimized, query);
    console.log(`Card [${n}] (${card.title}): len=${optimized.length}, lowQuality=${lowQuality}`);
  } else {
    console.log(`Card [${n}] not found`);
  }
}
