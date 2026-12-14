const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
if (!fs.existsSync(cardsPath)) {
  console.error('File not found:', cardsPath);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const card205 = cards.find(c => c.id === 205);
const card221 = cards.find(c => c.id === 221);

if (card205) {
  console.log('=== CARD 205: ' + card205.title + ' ===');
  console.log(card205.body);
  console.log('\n');
}

if (card221) {
  console.log('=== CARD 221: ' + card221.title + ' ===');
  console.log(card221.body);
  console.log('\n');
}
