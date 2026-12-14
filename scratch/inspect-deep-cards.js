const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
if (!fs.existsSync(cardsPath)) {
  console.error('File not found:', cardsPath);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const deepCards = cards.filter(c => c.title.startsWith('심층·') || c.title.startsWith('해석·'));
console.log(`Found ${deepCards.length} deep/interpretation cards.`);
deepCards.slice(0, 10).forEach(c => {
  console.log(`- ID: ${c.id} | Title: ${c.title} | Body length: ${c.body ? c.body.length : 0}`);
  console.log(`Body (first 250 chars):\n${c.body ? c.body.slice(0, 250) : ''}\n----------------------------------`);
});
