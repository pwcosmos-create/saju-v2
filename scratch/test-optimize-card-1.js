import { optimizeCardBodyForDisplay } from '../core/gemma24/optimize-card-body';
import fs from 'fs';
import path from 'path';

const cardsPath = path.resolve('core/data/cards.live.json');
const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const card1 = cards.find(c => c.title.startsWith('심층·[1]'));
if (card1) {
  const optimized = optimizeCardBodyForDisplay(card1);
  console.log('Optimized body length:', optimized.length);
  console.log('Optimized body:\n', optimized);
} else {
  console.log('Card 1 not found');
}
