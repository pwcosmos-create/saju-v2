const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

const card1 = cards.find(c => c.title.startsWith('심층·[1]'));
if (card1) {
  console.log('Title:', card1.title);
  console.log('Body length:', card1.body.length);
  console.log('Body snippet:\n', card1.body.slice(0, 1000));
} else {
  console.log('Card 1 not found');
}
