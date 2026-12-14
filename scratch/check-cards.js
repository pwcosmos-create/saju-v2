const fs = require('fs');
const path = require('path');

const cardsPath = path.join(__dirname, '../core/data/cards.live.json');
if (!fs.existsSync(cardsPath)) {
  console.error('File not found:', cardsPath);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(cardsPath, 'utf8'));
const cards = data.cards || [];

console.log('Total cards:', cards.length);
console.log('Kinds distribution:');
const kinds = {};
cards.forEach(c => {
  const k = c.title.trim().split(' ')[0] || 'other';
  kinds[k] = (kinds[k] || 0) + 1;
});
console.log(JSON.stringify(kinds, null, 2));

console.log('\nSample deep cards:');
const deeps = cards.filter(c => c.title.startsWith('심층·'));
console.log(deeps.map(c => ({ id: c.id, title: c.title, bodyLen: c.body?.length, council_pass: c.council_pass })));
