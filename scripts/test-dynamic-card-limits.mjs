import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cardsPath = path.join(root, 'core/data/cards.live.json');
const cards = JSON.parse(fs.readFileSync(cardsPath, 'utf8')).cards;
const sample = cards.find((c) => c.title.includes('갑목') && c.title.includes('일주')) ?? cards[0];

const ts = `
import { optimizeCardBodyForDisplay, mergeOptimizedCardBodies } from './core/gemma24/optimize-card-body.ts';
import type { Gemma24SajuCard } from './core/gemma24/saju-knowledge.ts';

const card = ${JSON.stringify({ ...sample, councilCertified: true })} as Gemma24SajuCard;
const display = optimizeCardBodyForDisplay(card);
const merged = mergeOptimizedCardBodies([card]);
console.log(JSON.stringify({
  title: card.title,
  rawLen: card.body.length,
  displayLen: display.length,
  mergedLen: merged.length,
  ratio: Number((display.length / card.body.length).toFixed(2)),
}, null, 2));
`;

const r = spawnSync('npx', ['--yes', 'tsx', '-e', ts], {
  cwd: root,
  env: { ...process.env, GEMMA24_SAJU_CARDS_PATH: cardsPath },
  encoding: 'utf8',
  shell: true,
  timeout: 60_000,
});
if (r.status !== 0) {
  console.error(r.stderr || r.stdout);
  process.exit(1);
}
console.log(r.stdout);
