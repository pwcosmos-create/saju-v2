const { pruneFortuneSectionBody, isCardScaffoldBody } = require('../core/gemma24/fortune-text-quality');
const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const card222 = data.cards.find(c => c.id === 222);

const pruned = pruneFortuneSectionBody(card222.body, { hasHourPillar: false });
console.log('Pruned body of Card 222:\n' + pruned);
console.log('\n--- Scaffold Test ---');
console.log('isCardScaffoldBody(pruned):', isCardScaffoldBody(pruned));
