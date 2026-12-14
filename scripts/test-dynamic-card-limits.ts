import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { optimizeCardBodyForDisplay, mergeOptimizedCardBodies } from '../core/gemma24/optimize-card-body';
import type { Gemma24SajuCard } from '../core/gemma24/saju-knowledge';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cardsPath = path.join(root, 'core/data/cards.live.json');
const cards = JSON.parse(fs.readFileSync(cardsPath, 'utf8')).cards as Gemma24SajuCard[];
const sample =
  cards.find((c) => c.title.includes('갑목') && c.title.includes('일주'))
  ?? cards[0];

const display = optimizeCardBodyForDisplay(sample);
const merged = mergeOptimizedCardBodies([sample]);

console.log(JSON.stringify({
  title: sample.title,
  rawLen: sample.body.length,
  displayLen: display.length,
  mergedLen: merged.length,
  mergedPreview: merged.slice(0, 120),
  ratio: Number((display.length / sample.body.length).toFixed(2)),
}, null, 2));
