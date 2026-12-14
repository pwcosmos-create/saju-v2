const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
if (!fs.existsSync(cardsPath)) {
  console.error('File not found:', cardsPath);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const gyeongCards = cards.filter(c => c.title.includes('경금'));
console.log(`Found ${gyeongCards.length} cards matching "경금":`);
gyeongCards.forEach(c => {
  console.log(`- ID: ${c.id} | Title: ${c.title} | Body length: ${c.body ? c.body.length : 0}`);
  console.log(`Body:\n${c.body}\n`);
});
