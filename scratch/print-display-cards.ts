import { searchCouncilDisplayCards } from '../core/gemma24/saju-knowledge';
import { calculate } from '../core/pillar-calc/main-calculator';
import { buildPrompt } from '../core/ai-templates/blueprints';
import fs from 'fs';
import path from 'path';

// Force load the correct cards file
process.env.GEMMA24_SAJU_CARDS_PATH = path.resolve('core/data/cards.live.json');

const r = calculate({ year: 1990, month: 5, day: 15, hourTotalMin: 600, gender: '남' });
const prompt = buildPrompt(r);
const cards = searchCouncilDisplayCards(prompt);

console.log('Prompt:\n', prompt);
console.log('\nMatched cards length:', cards.length);
console.log('Matched cards list:');
console.log(cards.map(c => ({ id: c.id, title: c.title, kind: c.title.split(' ')[0], certified: c.councilCertified })));
